"""Phone follow-up: the call log, the lost-to-follow-up rules and the coordinator's decision."""

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.audit import AuditEvent
from app.modules.care_team.models import CareAssignment
from app.modules.identity_access.models import User
from app.modules.identity_access.service import Role
from app.modules.pathways.models import CarePathway
from app.modules.patients.models import Patient
from app.modules.reception.models import CALL_NOTE_MAX_LENGTH, CallAttempt
from app.modules.reception.service import (
    LOST_AFTER_MISSED_IN_A_ROW,
    LOST_AFTER_QUIET_PERIOD,
    LOST_AFTER_UNANSWERED_CALLS,
)
from app.modules.scheduling.models import Appointment, AppointmentStatus

NOW = datetime.now(UTC)


def add_patient(db: Session) -> Patient:
    patient = Patient(
        first_name="Alex", last_name="Synthetic", birth_date=datetime(1975, 5, 5).date()
    )
    db.add(patient)
    db.commit()
    return patient


def add_appointment(
    db: Session, patient: Patient, starts_at: datetime, status: AppointmentStatus
) -> None:
    db.add(
        Appointment(
            patient_id=patient.id,
            professional_id=uuid.uuid4(),
            starts_at=starts_at,
            ends_at=starts_at + timedelta(minutes=45),
            status=status,
            created_by=uuid.uuid4(),
        )
    )
    db.commit()


def add_missed(db: Session, patient: Patient, count: int) -> None:
    for day in range(count):
        add_appointment(db, patient, NOW - timedelta(days=3 + day), AppointmentStatus.NO_SHOW)


def add_staff(db: Session, role: Role, patient: Patient | None = None) -> uuid.UUID:
    user = User(
        auth_subject=str(uuid.uuid4()),
        email=f"{uuid.uuid4().hex[:8]}@example.test",
        full_name="Sam Synthetic",
        role=role,
    )
    db.add(user)
    db.commit()
    if patient is not None:
        db.add(CareAssignment(patient_id=patient.id, professional_id=user.id))
        db.commit()
    return user.id


def add_calls(db: Session, patient: Patient, outcomes: list[str]) -> None:
    """Oldest first."""
    for minutes, outcome in enumerate(outcomes):
        db.add(
            CallAttempt(
                patient_id=patient.id,
                called_by=uuid.uuid4(),
                called_at=NOW - timedelta(days=1) + timedelta(minutes=minutes),
                outcome=outcome,
            )
        )
    db.commit()


def audit_actions(db: Session) -> list[str]:
    return list(db.scalars(select(AuditEvent.action)))


def lost_for(client) -> dict[str, dict]:
    return {p["patient_id"]: p for p in client.get("/api/v1/reception/lost-to-follow-up").json()}


# --- logging a call -------------------------------------------------------


def test_secretary_logs_a_call_and_it_is_audited(db, client_as):
    patient = add_patient(db)
    secretary = add_staff(db, Role.SECRETARY)

    response = client_as(Role.SECRETARY, secretary).post(
        "/api/v1/reception/call-attempts",
        json={"patient_id": str(patient.id), "outcome": "message_left", "note": " Après 17h "},
    )

    assert response.status_code == 201
    body = response.json()
    assert body["outcome"] == "message_left"
    assert body["note"] == "Après 17h"
    assert body["called_by_name"] == "Sam Synthetic"
    assert audit_actions(db) == ["call_attempt.create"]


def test_coordinator_in_the_care_team_logs_a_call(db, client_as):
    patient = add_patient(db)
    coordinator = add_staff(db, Role.COORDINATOR, patient)

    response = client_as(Role.COORDINATOR, coordinator).post(
        "/api/v1/reception/call-attempts",
        json={"patient_id": str(patient.id), "outcome": "no_answer"},
    )

    assert response.status_code == 201
    assert response.json()["note"] is None


@pytest.mark.parametrize("role", [Role.PATIENT, Role.PROFESSIONAL, Role.COORDINATOR, Role.ADMIN])
def test_other_roles_and_coordinators_outside_the_team_cannot_log_a_call(db, client_as, role):
    patient = add_patient(db)

    response = client_as(role).post(
        "/api/v1/reception/call-attempts",
        json={"patient_id": str(patient.id), "outcome": "no_answer"},
    )

    assert response.status_code == 403
    assert audit_actions(db) == ["call_attempt.create.denied"]
    assert db.scalar(select(CallAttempt.id)) is None


def test_a_practitioner_in_the_care_team_cannot_log_a_call(db, client_as):
    patient = add_patient(db)
    practitioner = add_staff(db, Role.PROFESSIONAL, patient)

    response = client_as(Role.PROFESSIONAL, practitioner).post(
        "/api/v1/reception/call-attempts",
        json={"patient_id": str(patient.id), "outcome": "no_answer"},
    )

    assert response.status_code == 403


def test_a_note_at_the_length_limit_is_kept_and_a_longer_one_refused(db, client_as):
    patient = add_patient(db)
    client = client_as(Role.SECRETARY)
    url = "/api/v1/reception/call-attempts"

    at_limit = client.post(
        url,
        json={"patient_id": str(patient.id), "outcome": "no_answer", "note": "x" * 200},
    )
    too_long = client.post(
        url,
        json={"patient_id": str(patient.id), "outcome": "no_answer", "note": "x" * 201},
    )

    assert CALL_NOTE_MAX_LENGTH == 200
    assert at_limit.status_code == 201
    assert too_long.status_code == 422


def test_an_outcome_outside_the_list_is_refused(db, client_as):
    patient = add_patient(db)

    response = client_as(Role.SECRETARY).post(
        "/api/v1/reception/call-attempts",
        json={"patient_id": str(patient.id), "outcome": "sorted"},
    )

    assert response.status_code == 422


def test_a_call_to_an_unknown_patient_is_not_found(db, client_as):
    response = client_as(Role.SECRETARY).post(
        "/api/v1/reception/call-attempts",
        json={"patient_id": str(uuid.uuid4()), "outcome": "no_answer"},
    )

    assert response.status_code == 404


# --- reading the call history ---------------------------------------------


def test_secretary_reads_a_patients_calls_newest_first(db, client_as):
    patient = add_patient(db)
    add_calls(db, patient, ["no_answer", "rebooked"])

    response = client_as(Role.SECRETARY).get(
        f"/api/v1/reception/patients/{patient.id}/call-attempts"
    )

    assert [a["outcome"] for a in response.json()] == ["rebooked", "no_answer"]
    assert audit_actions(db) == ["call_attempt.read"]


@pytest.mark.parametrize("role", [Role.PROFESSIONAL, Role.COORDINATOR])
def test_the_care_team_reads_a_patients_calls(db, client_as, role):
    patient = add_patient(db)
    member = add_staff(db, role, patient)
    add_calls(db, patient, ["no_answer"])

    response = client_as(role, member).get(f"/api/v1/reception/patients/{patient.id}/call-attempts")

    assert response.status_code == 200
    assert len(response.json()) == 1


@pytest.mark.parametrize("role", [Role.PATIENT, Role.PROFESSIONAL, Role.COORDINATOR, Role.ADMIN])
def test_others_cannot_read_a_patients_calls_and_it_is_audited(db, client_as, role):
    patient = add_patient(db)
    add_calls(db, patient, ["no_answer"])

    response = client_as(role).get(f"/api/v1/reception/patients/{patient.id}/call-attempts")

    assert response.status_code == 403
    assert audit_actions(db) == ["call_attempt.read.denied"]


def test_the_call_back_list_carries_the_calls_and_the_flag(db, client_as):
    patient = add_patient(db)
    add_missed(db, patient, LOST_AFTER_MISSED_IN_A_ROW)
    add_calls(db, patient, ["no_answer"])

    body = client_as(Role.SECRETARY).get("/api/v1/reception/call-backs").json()

    assert [a["outcome"] for a in body[0]["attempts"]] == ["no_answer"]
    assert body[0]["follow_up"] == {
        "status": "possibly_lost",
        "reasons": ["missed_in_a_row"],
        "decided_at": None,
        "decided_by_name": None,
    }
    assert "call_attempt.read" in audit_actions(db)


# --- the lost-to-follow-up rules ------------------------------------------


@pytest.fixture
def coordinator_view(db, client_as):
    """A patient in a coordinator's care team, and the coordinator's lost-to-follow-up list."""
    patient = add_patient(db)
    coordinator = add_staff(db, Role.COORDINATOR, patient)
    client = client_as(Role.COORDINATOR, coordinator)
    return patient, lambda: lost_for(client).get(str(patient.id)), client


def test_missed_appointments_in_a_row_flag_a_patient_at_the_threshold(db, coordinator_view):
    patient, view, _ = coordinator_view
    add_missed(db, patient, LOST_AFTER_MISSED_IN_A_ROW - 1)
    assert view() is None

    add_appointment(db, patient, NOW - timedelta(days=10), AppointmentStatus.NO_SHOW)

    assert view()["follow_up"]["reasons"] == ["missed_in_a_row"]
    assert view()["follow_up"]["status"] == "possibly_lost"


def test_missed_appointments_with_a_visit_in_between_do_not_count_as_in_a_row(db, coordinator_view):
    patient, view, _ = coordinator_view
    add_appointment(db, patient, NOW - timedelta(days=3), AppointmentStatus.NO_SHOW)
    add_appointment(db, patient, NOW - timedelta(days=5), AppointmentStatus.DONE)
    add_appointment(db, patient, NOW - timedelta(days=7), AppointmentStatus.NO_SHOW)

    assert view() is None


def test_missed_appointments_with_something_booked_do_not_flag(db, coordinator_view):
    patient, view, _ = coordinator_view
    add_missed(db, patient, LOST_AFTER_MISSED_IN_A_ROW)
    add_appointment(db, patient, NOW + timedelta(days=4), AppointmentStatus.SCHEDULED)

    assert view() is None


def test_unanswered_calls_flag_a_patient_at_the_threshold(db, coordinator_view):
    patient, view, _ = coordinator_view
    add_appointment(db, patient, NOW + timedelta(days=4), AppointmentStatus.SCHEDULED)
    add_calls(db, patient, ["no_answer"] * (LOST_AFTER_UNANSWERED_CALLS - 1))
    assert view() is None

    add_calls(db, patient, ["wrong_number"])

    assert view()["follow_up"]["reasons"] == ["unanswered_calls"]
    assert len(view()["attempts"]) == LOST_AFTER_UNANSWERED_CALLS


def test_an_email_sent_instead_counts_as_not_reached(db, coordinator_view):
    # The team e-mails patients it can't reach by phone [S11].
    patient, view, _ = coordinator_view
    add_appointment(db, patient, NOW + timedelta(days=4), AppointmentStatus.SCHEDULED)
    add_calls(db, patient, ["email_sent"] * LOST_AFTER_UNANSWERED_CALLS)

    assert view()["follow_up"]["reasons"] == ["unanswered_calls"]


def test_reaching_the_patient_resets_the_unanswered_calls(db, coordinator_view):
    patient, view, _ = coordinator_view
    add_calls(db, patient, ["no_answer", "message_left", "rebooked", "no_answer"])

    assert view() is None


def test_a_patient_who_declines_is_flagged_for_the_coordinator(db, coordinator_view):
    patient, view, _ = coordinator_view
    add_calls(db, patient, ["declined"])

    assert view()["follow_up"]["reasons"] == ["declined"]


def test_no_appointment_for_the_quiet_period_with_an_open_pathway_flags(db, coordinator_view):
    patient, view, _ = coordinator_view
    db.add(CarePathway(patient_id=patient.id, coordinator_id=uuid.uuid4(), opened_at=NOW))
    db.commit()
    add_appointment(
        db, patient, NOW - LOST_AFTER_QUIET_PERIOD + timedelta(days=1), AppointmentStatus.DONE
    )
    assert view() is None

    db.execute(delete(Appointment))
    db.commit()
    add_appointment(
        db, patient, NOW - LOST_AFTER_QUIET_PERIOD - timedelta(days=1), AppointmentStatus.DONE
    )

    assert view()["follow_up"]["reasons"] == ["no_recent_appointment"]
    assert view()["last_appointment_at"] is not None


def test_no_recent_appointment_without_an_open_pathway_does_not_flag(db, coordinator_view):
    patient, view, _ = coordinator_view
    add_appointment(db, patient, NOW - timedelta(days=90), AppointmentStatus.DONE)

    assert view() is None


def test_the_list_only_holds_the_coordinators_own_patients_and_is_audited(db, coordinator_view):
    patient, view, _ = coordinator_view
    stranger = add_patient(db)
    add_missed(db, patient, LOST_AFTER_MISSED_IN_A_ROW)
    add_missed(db, stranger, LOST_AFTER_MISSED_IN_A_ROW)

    assert view() is not None
    actions = list(db.execute(select(AuditEvent.action, AuditEvent.patient_id)))
    assert ("follow_up.read", patient.id) in actions
    assert all(patient_id != stranger.id for _, patient_id in actions)


@pytest.mark.parametrize("role", [Role.PATIENT, Role.PROFESSIONAL, Role.SECRETARY, Role.ADMIN])
def test_other_roles_cannot_see_the_lost_to_follow_up_list(db, client_as, role):
    response = client_as(role).get("/api/v1/reception/lost-to-follow-up")

    assert response.status_code == 403
    assert audit_actions(db) == ["follow_up.read.denied"]


# --- the coordinator's decision -------------------------------------------


def test_coordinator_confirms_a_patient_lost_and_it_stays_until_resumed(db, coordinator_view):
    patient, view, client = coordinator_view
    add_missed(db, patient, LOST_AFTER_MISSED_IN_A_ROW)
    url = "/api/v1/reception/follow-up-reviews"

    confirmed = client.post(url, json={"patient_id": str(patient.id), "decision": "confirmed_lost"})

    assert confirmed.status_code == 201
    flag = view()["follow_up"]
    assert flag["status"] == "confirmed_lost"
    assert flag["decided_by_name"] == "Sam Synthetic"
    assert "follow_up.review" in audit_actions(db)

    client.post(url, json={"patient_id": str(patient.id), "decision": "resumed"})

    assert view() is None


def test_after_resuming_only_later_events_flag_again(db, coordinator_view):
    patient, view, client = coordinator_view
    add_missed(db, patient, LOST_AFTER_MISSED_IN_A_ROW)
    client.post(
        "/api/v1/reception/follow-up-reviews",
        json={"patient_id": str(patient.id), "decision": "resumed"},
    )
    assert view() is None

    for _ in range(LOST_AFTER_UNANSWERED_CALLS):
        db.add(CallAttempt(patient_id=patient.id, called_by=uuid.uuid4(), outcome="no_answer"))
    db.commit()

    assert view()["follow_up"]["reasons"] == ["unanswered_calls"]


def test_the_flag_is_never_confirmed_automatically(db, coordinator_view):
    patient, view, _ = coordinator_view
    add_missed(db, patient, 5)
    add_calls(db, patient, ["no_answer"] * 5)

    assert view()["follow_up"]["status"] == "possibly_lost"


@pytest.mark.parametrize("role", [Role.PATIENT, Role.PROFESSIONAL, Role.SECRETARY, Role.ADMIN])
def test_other_roles_cannot_decide(db, client_as, role):
    patient = add_patient(db)
    user_id = add_staff(db, role, patient) if role == Role.PROFESSIONAL else None

    response = client_as(role, user_id).post(
        "/api/v1/reception/follow-up-reviews",
        json={"patient_id": str(patient.id), "decision": "confirmed_lost"},
    )

    assert response.status_code == 403
    assert audit_actions(db) == ["follow_up.review.denied"]


def test_a_coordinator_outside_the_care_team_cannot_decide(db, client_as):
    patient = add_patient(db)
    outsider = add_staff(db, Role.COORDINATOR)

    response = client_as(Role.COORDINATOR, outsider).post(
        "/api/v1/reception/follow-up-reviews",
        json={"patient_id": str(patient.id), "decision": "resumed"},
    )

    assert response.status_code == 403
    assert audit_actions(db) == ["follow_up.review.denied"]
