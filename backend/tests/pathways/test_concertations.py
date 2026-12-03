"""Concertation: the weekly coordination meeting and RCT. Who plans, proposes, withdraws,
records outcomes and reads them. Synthetic data only."""

import uuid
from datetime import UTC, date, datetime, timedelta

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.audit import AuditEvent
from app.modules.identity_access.service import Role
from app.modules.notifications.models import Notification, Template
from app.modules.pathways import service
from app.modules.pathways.models import (
    ConcertationItem,
    ConcertationMeeting,
    MeetingKind,
    MeetingStatus,
    Task,
)
from tests.pathways.test_pathways import add_account, add_patient, assign

URL = "/api/v1/pathways/concertations"


def audit_actions(db: Session) -> list[str]:
    return list(db.scalars(select(AuditEvent.action).order_by(AuditEvent.occurred_at)))


def add_meeting(
    db: Session,
    kind: MeetingKind = MeetingKind.RCT,
    meeting_on: date | None = None,
    held: bool = False,
) -> ConcertationMeeting:
    meeting = ConcertationMeeting(
        kind=kind,
        meeting_on=meeting_on or date.today() + timedelta(days=3),
        status=MeetingStatus.HELD if held else MeetingStatus.PLANNED,
        created_by=uuid.uuid4(),
        created_at=datetime.now(UTC),
        held_at=datetime.now(UTC) if held else None,
    )
    db.add(meeting)
    db.commit()
    return meeting


def add_item(
    db: Session, meeting: ConcertationMeeting, patient_id: uuid.UUID, proposed_by: uuid.UUID
) -> ConcertationItem:
    item = ConcertationItem(
        meeting_id=meeting.id,
        patient_id=patient_id,
        reason="Fatigue persistante, revoir le plan",
        proposed_by=proposed_by,
        proposed_at=datetime.now(UTC),
    )
    db.add(item)
    db.commit()
    return item


# --- planning and holding meetings --------------------------------------------


def test_coordinator_plans_a_meeting(db, client_as):
    coordinator = add_account(db, Role.COORDINATOR)
    day = date.today() + timedelta(days=5)

    response = client_as(Role.COORDINATOR, coordinator.id).post(
        URL, json={"kind": "coordination", "meeting_on": day.isoformat()}
    )

    assert response.status_code == 201
    body = response.json()
    assert body["kind"] == "coordination"
    assert body["status"] == "planned"
    assert body["items"] == []
    assert body["can_hold"] is True
    assert audit_actions(db) == ["concertation.plan"]


def test_the_same_meeting_cannot_be_planned_twice_on_one_day(db, client_as):
    coordinator = add_account(db, Role.COORDINATOR)
    meeting = add_meeting(db)

    response = client_as(Role.COORDINATOR, coordinator.id).post(
        URL, json={"kind": "rct", "meeting_on": meeting.meeting_on.isoformat()}
    )

    assert response.status_code == 409


def test_a_meeting_cannot_be_planned_in_the_past(db, client_as):
    coordinator = add_account(db, Role.COORDINATOR)

    response = client_as(Role.COORDINATOR, coordinator.id).post(
        URL, json={"kind": "rct", "meeting_on": (date.today() - timedelta(days=2)).isoformat()}
    )

    assert response.status_code == 400


@pytest.mark.parametrize("role", [Role.PROFESSIONAL, Role.SECRETARY, Role.ADMIN, Role.PATIENT])
def test_only_coordinators_plan_meetings(db, client_as, role):
    day = date.today() + timedelta(days=5)

    response = client_as(role).post(URL, json={"kind": "rct", "meeting_on": day.isoformat()})

    assert response.status_code == 403
    assert audit_actions(db) == ["concertation.plan.denied"]


def test_coordinator_marks_a_meeting_held(db, client_as):
    coordinator = add_account(db, Role.COORDINATOR)
    patient = add_patient(db)
    meeting = add_meeting(db)
    add_item(db, meeting, patient.id, coordinator.id)

    response = client_as(Role.COORDINATOR, coordinator.id).post(f"{URL}/{meeting.id}/hold")

    assert response.status_code == 200
    assert response.json()["status"] == "held"
    assert response.json()["can_hold"] is False
    assert audit_actions(db) == ["concertation.hold"]


def test_a_held_meeting_cannot_be_held_again(db, client_as):
    coordinator = add_account(db, Role.COORDINATOR)
    meeting = add_meeting(db, held=True)

    response = client_as(Role.COORDINATOR, coordinator.id).post(f"{URL}/{meeting.id}/hold")

    assert response.status_code == 409


@pytest.mark.parametrize("role", [Role.PROFESSIONAL, Role.SECRETARY, Role.ADMIN, Role.PATIENT])
def test_only_coordinators_mark_a_meeting_held(db, client_as, role):
    meeting = add_meeting(db)

    response = client_as(role).post(f"{URL}/{meeting.id}/hold")

    assert response.status_code == 403
    assert audit_actions(db) == ["concertation.hold.denied"]
    assert db.get(ConcertationMeeting, meeting.id).status == MeetingStatus.PLANNED


# --- proposing and withdrawing ------------------------------------------------


@pytest.mark.parametrize("role", [Role.PROFESSIONAL, Role.COORDINATOR])
def test_care_team_member_proposes_a_patient_with_a_reason(db, client_as, role):
    member = add_account(db, role, "Sophie Sophrologie")
    patient = add_patient(db)
    assign(db, member.id, patient.id)
    meeting = add_meeting(db)

    response = client_as(role, member.id).post(
        f"{URL}/{meeting.id}/items",
        json={"patient_id": str(patient.id), "reason": "  Sommeil dégradé depuis un mois  "},
    )

    assert response.status_code == 201
    body = response.json()
    assert body["patient_name"] == "Alex Synthetic"
    assert body["reason"] == "Sommeil dégradé depuis un mois"
    assert body["proposed_by_name"] == "Sophie Sophrologie"
    assert body["meeting_kind"] == "rct"
    assert body["can_withdraw"] is True
    assert audit_actions(db) == ["concertation.propose"]


def test_a_proposal_needs_a_reason(db, client_as):
    member = add_account(db, Role.PROFESSIONAL)
    patient = add_patient(db)
    assign(db, member.id, patient.id)
    meeting = add_meeting(db)

    response = client_as(Role.PROFESSIONAL, member.id).post(
        f"{URL}/{meeting.id}/items", json={"patient_id": str(patient.id), "reason": "   "}
    )

    assert response.status_code == 422


def test_professional_outside_care_team_cannot_propose_the_patient(db, client_as):
    outsider = add_account(db, Role.PROFESSIONAL)
    patient = add_patient(db)
    meeting = add_meeting(db)

    response = client_as(Role.PROFESSIONAL, outsider.id).post(
        f"{URL}/{meeting.id}/items", json={"patient_id": str(patient.id), "reason": "Revoir"}
    )

    assert response.status_code == 403
    assert audit_actions(db) == ["concertation.propose.denied"]


@pytest.mark.parametrize("role", [Role.SECRETARY, Role.ADMIN, Role.PATIENT])
def test_other_roles_cannot_propose_a_patient(db, client_as, role):
    account = add_account(db, role)
    patient = add_patient(db)
    assign(db, account.id, patient.id)
    meeting = add_meeting(db)

    response = client_as(role, account.id).post(
        f"{URL}/{meeting.id}/items", json={"patient_id": str(patient.id), "reason": "Revoir"}
    )

    assert response.status_code == 403
    assert audit_actions(db) == ["concertation.propose.denied"]


def test_a_patient_is_on_a_meeting_agenda_only_once(db, client_as):
    member = add_account(db, Role.PROFESSIONAL)
    patient = add_patient(db)
    assign(db, member.id, patient.id)
    meeting = add_meeting(db)
    add_item(db, meeting, patient.id, member.id)

    response = client_as(Role.PROFESSIONAL, member.id).post(
        f"{URL}/{meeting.id}/items", json={"patient_id": str(patient.id), "reason": "Encore"}
    )

    assert response.status_code == 409


def test_nobody_proposes_for_a_held_meeting(db, client_as):
    member = add_account(db, Role.PROFESSIONAL)
    patient = add_patient(db)
    assign(db, member.id, patient.id)
    meeting = add_meeting(db, held=True)

    response = client_as(Role.PROFESSIONAL, member.id).post(
        f"{URL}/{meeting.id}/items", json={"patient_id": str(patient.id), "reason": "Revoir"}
    )

    assert response.status_code == 409


def test_the_proposer_withdraws_their_proposal(db, client_as):
    member = add_account(db, Role.PROFESSIONAL)
    patient = add_patient(db)
    assign(db, member.id, patient.id)
    item = add_item(db, add_meeting(db), patient.id, member.id)

    response = client_as(Role.PROFESSIONAL, member.id).delete(f"{URL}/items/{item.id}")

    assert response.status_code == 204
    assert db.scalars(select(ConcertationItem)).all() == []
    assert audit_actions(db) == ["concertation.withdraw"]


def test_someone_else_in_the_team_cannot_withdraw_the_proposal(db, client_as):
    proposer = add_account(db, Role.PROFESSIONAL)
    coordinator = add_account(db, Role.COORDINATOR)
    patient = add_patient(db)
    assign(db, proposer.id, patient.id)
    assign(db, coordinator.id, patient.id)
    item = add_item(db, add_meeting(db), patient.id, proposer.id)

    response = client_as(Role.COORDINATOR, coordinator.id).delete(f"{URL}/items/{item.id}")

    assert response.status_code == 403
    assert db.get(ConcertationItem, item.id) is not None
    assert audit_actions(db) == ["concertation.withdraw.denied"]


def test_a_proposal_cannot_be_withdrawn_once_the_meeting_is_held(db, client_as):
    member = add_account(db, Role.PROFESSIONAL)
    patient = add_patient(db)
    assign(db, member.id, patient.id)
    item = add_item(db, add_meeting(db, held=True), patient.id, member.id)

    response = client_as(Role.PROFESSIONAL, member.id).delete(f"{URL}/items/{item.id}")

    assert response.status_code == 409
    assert db.get(ConcertationItem, item.id) is not None


# --- outcomes ------------------------------------------------------------------


def test_team_coordinator_records_the_outcome_with_a_follow_up_task(db, client_as):
    coordinator = add_account(db, Role.COORDINATOR, "Claire Coordination")
    colleague = add_account(db, Role.PROFESSIONAL, "Nadia Diététique")
    patient = add_patient(db)
    assign(db, coordinator.id, patient.id)
    assign(db, colleague.id, patient.id)
    item = add_item(db, add_meeting(db), patient.id, colleague.id)

    response = client_as(Role.COORDINATOR, coordinator.id).post(
        f"{URL}/items/{item.id}/outcome",
        json={
            "decision": "Ajouter un suivi diététique",
            "task": {"title": "Proposer un créneau diététique", "assigned_to": str(colleague.id)},
        },
    )

    assert response.status_code == 200
    body = response.json()
    assert body["outcome"] == "Ajouter un suivi diététique"
    assert body["outcome_by_name"] == "Claire Coordination"
    task = db.get(Task, uuid.UUID(body["task_id"]))
    assert task.patient_id == patient.id
    assert task.assigned_to == colleague.id
    sent = db.scalars(select(Notification).where(Notification.recipient_id == colleague.id))
    assert [n.template for n in sent] == [Template.TASK_ASSIGNED]
    assert audit_actions(db) == ["task.create", "concertation.outcome"]


def test_the_outcome_can_be_corrected_but_the_task_is_created_once(db, client_as):
    coordinator = add_account(db, Role.COORDINATOR)
    patient = add_patient(db)
    assign(db, coordinator.id, patient.id)
    item = add_item(db, add_meeting(db), patient.id, coordinator.id)
    client = client_as(Role.COORDINATOR, coordinator.id)
    task = {"title": "Rappeler", "assigned_to": str(coordinator.id)}
    client.post(f"{URL}/items/{item.id}/outcome", json={"decision": "A", "task": task})

    corrected = client.post(f"{URL}/items/{item.id}/outcome", json={"decision": "B"})
    second_task = client.post(
        f"{URL}/items/{item.id}/outcome", json={"decision": "C", "task": task}
    )

    assert corrected.status_code == 200
    assert corrected.json()["outcome"] == "B"
    assert second_task.status_code == 409
    assert len(db.scalars(select(Task)).all()) == 1


def test_a_professional_cannot_record_an_outcome(db, client_as):
    member = add_account(db, Role.PROFESSIONAL)
    patient = add_patient(db)
    assign(db, member.id, patient.id)
    item = add_item(db, add_meeting(db), patient.id, member.id)

    response = client_as(Role.PROFESSIONAL, member.id).post(
        f"{URL}/items/{item.id}/outcome", json={"decision": "Décidé"}
    )

    assert response.status_code == 403
    assert db.get(ConcertationItem, item.id).outcome is None
    assert audit_actions(db) == ["concertation.outcome.denied"]


def test_a_coordinator_outside_the_care_team_cannot_record_an_outcome(db, client_as):
    coordinator = add_account(db, Role.COORDINATOR)
    patient = add_patient(db)
    item = add_item(db, add_meeting(db), patient.id, uuid.uuid4())

    response = client_as(Role.COORDINATOR, coordinator.id).post(
        f"{URL}/items/{item.id}/outcome", json={"decision": "Décidé"}
    )

    assert response.status_code == 403
    assert audit_actions(db) == ["concertation.outcome.denied"]


@pytest.mark.parametrize("role", [Role.SECRETARY, Role.ADMIN, Role.PATIENT])
def test_other_roles_cannot_record_an_outcome(db, client_as, role):
    account = add_account(db, role)
    patient = add_patient(db)
    item = add_item(db, add_meeting(db), patient.id, uuid.uuid4())

    response = client_as(role, account.id).post(
        f"{URL}/items/{item.id}/outcome", json={"decision": "Décidé"}
    )

    assert response.status_code == 403
    assert audit_actions(db) == ["concertation.outcome.denied"]


def test_a_held_meeting_is_read_only(db, client_as):
    coordinator = add_account(db, Role.COORDINATOR)
    patient = add_patient(db)
    assign(db, coordinator.id, patient.id)
    item = add_item(db, add_meeting(db, held=True), patient.id, coordinator.id)

    response = client_as(Role.COORDINATOR, coordinator.id).post(
        f"{URL}/items/{item.id}/outcome", json={"decision": "Trop tard"}
    )

    assert response.status_code == 409
    assert db.get(ConcertationItem, item.id).outcome is None


# --- reading -----------------------------------------------------------------


def test_board_shows_only_items_about_the_readers_care_team_patients(db, client_as):
    member = add_account(db, Role.PROFESSIONAL)
    mine, other = add_patient(db), add_patient(db)
    assign(db, member.id, mine.id)
    meeting = add_meeting(db)
    add_item(db, meeting, mine.id, member.id)
    add_item(db, meeting, other.id, uuid.uuid4())
    add_meeting(db, MeetingKind.COORDINATION, date.today() - timedelta(days=4), held=True)

    response = client_as(Role.PROFESSIONAL, member.id).get(URL)

    assert response.status_code == 200
    body = response.json()
    [upcoming] = body["upcoming"]
    assert [i["patient_id"] for i in upcoming["items"]] == [str(mine.id)]
    assert upcoming["other_items"] == 1
    assert upcoming["can_hold"] is False
    assert [m["kind"] for m in body["past"]] == ["coordination"]
    assert body["can_plan"] is False
    assert body["suggestions"] == []
    events = db.scalars(select(AuditEvent)).all()
    assert [(e.action, e.patient_id) for e in events] == [("concertation.read", mine.id)]


def test_coordinators_get_a_suggested_date_a_week_after_the_last_meeting(db, client_as):
    coordinator = add_account(db, Role.COORDINATOR)
    last = date.today() - timedelta(days=2)
    add_meeting(db, MeetingKind.RCT, last, held=True)

    body = client_as(Role.COORDINATOR, coordinator.id).get(URL).json()

    assert body["can_plan"] is True
    assert body["suggestions"] == [
        {"kind": "rct", "meeting_on": (last + service.MEETING_INTERVAL).isoformat()}
    ]


@pytest.mark.parametrize("role", [Role.SECRETARY, Role.ADMIN, Role.PATIENT])
def test_reception_admins_and_patients_cannot_read_the_board(db, client_as, role):
    add_meeting(db)

    response = client_as(role).get(URL)

    assert response.status_code == 403
    assert audit_actions(db) == ["concertation.read.denied"]


def test_patient_file_lists_past_items_and_upcoming_meetings(db, client_as):
    member = add_account(db, Role.PROFESSIONAL)
    patient = add_patient(db)
    assign(db, member.id, patient.id)
    held = add_meeting(db, MeetingKind.COORDINATION, date.today() - timedelta(days=7), held=True)
    add_item(db, held, patient.id, member.id)
    upcoming = add_meeting(db)

    response = client_as(Role.PROFESSIONAL, member.id).get(
        f"/api/v1/pathways/patients/{patient.id}/concertations"
    )

    assert response.status_code == 200
    body = response.json()
    [item] = body["items"]
    assert item["meeting_kind"] == "coordination"
    assert item["meeting_status"] == "held"
    assert item["can_withdraw"] is False
    assert item["can_record_outcome"] is False
    assert [m["id"] for m in body["upcoming"]] == [str(upcoming.id)]
    assert audit_actions(db) == ["concertation.read"]


def test_professional_outside_care_team_cannot_read_the_patients_concertations(db, client_as):
    outsider = add_account(db, Role.PROFESSIONAL)
    patient = add_patient(db)

    response = client_as(Role.PROFESSIONAL, outsider.id).get(
        f"/api/v1/pathways/patients/{patient.id}/concertations"
    )

    assert response.status_code == 403
    assert audit_actions(db) == ["concertation.read.denied"]


@pytest.mark.parametrize("role", [Role.SECRETARY, Role.ADMIN, Role.PATIENT])
def test_other_roles_cannot_read_a_patients_concertations(db, client_as, role):
    patient = add_patient(db)

    response = client_as(role).get(f"/api/v1/pathways/patients/{patient.id}/concertations")

    assert response.status_code == 403
    assert audit_actions(db) == ["concertation.read.denied"]
