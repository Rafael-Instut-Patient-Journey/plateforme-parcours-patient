"""Questionnaire rules: what is due at each pathway milestone, answering once, scoring, and who
sees results. Synthetic."""

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.audit import AuditEvent
from app.modules.care_team.models import CareAssignment
from app.modules.identity_access.models import User
from app.modules.identity_access.service import Role
from app.modules.pathways.models import CarePathway, PathwayStatus
from app.modules.patients.models import Patient
from app.modules.questionnaires import service
from app.modules.questionnaires.models import Instrument, Milestone, QuestionnaireResponse

QOL_ANSWERS = {
    "energy": 2,
    "sleep": 3,
    "mood": 2,
    "daily_activities": 3,
    "relationships": 4,
    "overall": 2,
}
SATISFACTION_ANSWERS = {"welcome": 4, "coordination": 4, "information": 3, "care": 4, "overall": 4}


def add_account(db: Session, role: Role) -> User:
    account = User(
        auth_subject=str(uuid.uuid4()),
        email=f"{uuid.uuid4().hex}@example.com",
        full_name="Alex Synthetic",
        role=role,
    )
    db.add(account)
    db.commit()
    return account


@pytest.fixture
def patient(db: Session) -> tuple[Patient, User]:
    """A patient with a login and an open pathway."""
    account = add_account(db, Role.PATIENT)
    record = Patient(
        first_name="Alex",
        last_name="Synthetic",
        birth_date=datetime(1975, 5, 5).date(),
        user_id=account.id,
    )
    db.add(record)
    db.commit()
    db.add(
        CarePathway(patient_id=record.id, coordinator_id=uuid.uuid4(), opened_at=datetime.now(UTC))
    )
    db.commit()
    return record, account


def pathway_of(db: Session, patient_id: uuid.UUID) -> CarePathway:
    return db.scalar(select(CarePathway).where(CarePathway.patient_id == patient_id))


def open_days_ago(db: Session, patient_id: uuid.UUID, days: int) -> CarePathway:
    """Move the pathway's opening back, as if it had opened `days` days ago."""
    pathway = pathway_of(db, patient_id)
    pathway.opened_at = datetime.now(UTC) - timedelta(days=days)
    db.commit()
    return pathway


def add_milestone_answer(db: Session, patient_id: uuid.UUID, milestone: Milestone) -> None:
    pathway = pathway_of(db, patient_id)
    db.add(
        QuestionnaireResponse(
            patient_id=patient_id,
            instrument=Instrument.QUALITY_OF_LIFE,
            period=f"{pathway.id}:{milestone.value}",
            milestone=milestone,
            answers=QOL_ANSWERS,
            score=60.0,
            submitted_at=datetime.now(UTC),
        )
    )
    db.commit()


def due_milestones(client) -> list[str | None]:
    return [q["milestone"] for q in client.get("/api/v1/questionnaires/due").json()]


def close_pathway(db: Session, patient_id: uuid.UUID) -> None:
    pathway = db.scalar(select(CarePathway).where(CarePathway.patient_id == patient_id))
    pathway.status = PathwayStatus.CLOSED
    pathway.closed_at = datetime.now(UTC)
    db.commit()


def add_score(
    db: Session,
    patient_id: uuid.UUID,
    period: str,
    score: float,
    milestone: Milestone | None = None,
    submitted_at: datetime | None = None,
) -> None:
    db.add(
        QuestionnaireResponse(
            patient_id=patient_id,
            instrument=Instrument.QUALITY_OF_LIFE,
            period=period,
            milestone=milestone,
            answers={},
            score=score,
            submitted_at=submitted_at or datetime.now(UTC),
        )
    )
    db.commit()


def audit_actions(db: Session) -> list[str]:
    return list(db.scalars(select(AuditEvent.action)))


# --- what is due ----------------------------------------------------------


def test_intake_questionnaire_is_due_when_the_pathway_opens_and_the_read_is_audited(
    db, client_as, patient
):
    _, account = patient

    body = client_as(Role.PATIENT, account.id).get("/api/v1/questionnaires/due").json()

    assert [(q["instrument"], q["milestone"]) for q in body] == [("quality_of_life", "intake")]
    assert len(body[0]["questions"]) == len(QOL_ANSWERS)
    assert "questionnaire.due.read" in audit_actions(db)


def test_nothing_is_due_between_the_intake_and_the_review_window(db, client_as, patient):
    record, account = patient
    open_days_ago(db, record.id, 80)
    add_milestone_answer(db, record.id, Milestone.INTAKE)

    assert due_milestones(client_as(Role.PATIENT, account.id)) == []


def test_review_questionnaire_is_due_from_a_week_before_three_months(db, client_as, patient):
    record, account = patient
    open_days_ago(db, record.id, 85)
    add_milestone_answer(db, record.id, Milestone.INTAKE)

    assert due_milestones(client_as(Role.PATIENT, account.id)) == ["review"]


def test_review_is_not_due_once_answered(db, client_as, patient):
    record, account = patient
    open_days_ago(db, record.id, 120)
    add_milestone_answer(db, record.id, Milestone.INTAKE)
    add_milestone_answer(db, record.id, Milestone.REVIEW)

    assert due_milestones(client_as(Role.PATIENT, account.id)) == []


def test_final_questionnaire_is_due_from_a_week_before_six_months(db, client_as, patient):
    record, account = patient
    open_days_ago(db, record.id, 176)
    add_milestone_answer(db, record.id, Milestone.INTAKE)
    add_milestone_answer(db, record.id, Milestone.REVIEW)

    assert due_milestones(client_as(Role.PATIENT, account.id)) == ["final"]


def test_a_skipped_milestone_is_missed_and_the_current_one_is_due(db, client_as, patient):
    record, account = patient
    open_days_ago(db, record.id, 100)
    client = client_as(Role.PATIENT, account.id)

    milestones = client.get("/api/v1/questionnaires/milestones/mine").json()

    assert due_milestones(client) == ["review"]
    assert [m["status"] for m in milestones] == ["missed", "due", "upcoming"]


def test_satisfaction_is_due_once_pathway_is_closed_and_quality_of_life_no_longer_is(
    db, client_as, patient
):
    record, account = patient
    close_pathway(db, record.id)

    body = client_as(Role.PATIENT, account.id).get("/api/v1/questionnaires/due").json()

    assert [(q["instrument"], q["milestone"]) for q in body] == [("satisfaction", None)]


def test_nothing_is_due_without_a_pathway(db, client_as):
    account = add_account(db, Role.PATIENT)
    db.add(
        Patient(
            first_name="Camille",
            last_name="Exemple",
            birth_date=datetime(1980, 1, 1).date(),
            user_id=account.id,
        )
    )
    db.commit()

    body = client_as(Role.PATIENT, account.id).get("/api/v1/questionnaires/due").json()

    assert body == []


# --- answering ------------------------------------------------------------


def test_patient_answers_and_gets_a_score_out_of_one_hundred(db, client_as, patient):
    _, account = patient
    client = client_as(Role.PATIENT, account.id)

    response = client.post(
        "/api/v1/questionnaires/quality_of_life/responses", json={"answers": QOL_ANSWERS}
    )

    assert response.status_code == 201
    assert response.json()["score"] == 66.7
    assert client.get("/api/v1/questionnaires/due").json() == []
    assert "questionnaire.quality_of_life" in audit_actions(db)


def test_an_answer_keeps_its_milestone(db, client_as, patient):
    record, account = patient
    open_days_ago(db, record.id, 90)
    client = client_as(Role.PATIENT, account.id)

    client.post("/api/v1/questionnaires/quality_of_life/responses", json={"answers": QOL_ANSWERS})

    saved = db.scalar(select(QuestionnaireResponse))
    assert saved.milestone == Milestone.REVIEW
    assert client.get("/api/v1/questionnaires/scores/mine").json()[0]["milestone"] == "review"


def test_quality_of_life_cannot_be_answered_between_milestones(db, client_as, patient):
    record, account = patient
    open_days_ago(db, record.id, 40)
    add_milestone_answer(db, record.id, Milestone.INTAKE)

    response = client_as(Role.PATIENT, account.id).post(
        "/api/v1/questionnaires/quality_of_life/responses", json={"answers": QOL_ANSWERS}
    )

    assert response.status_code == 409


def test_same_milestone_cannot_be_answered_twice(db, client_as, patient):
    _, account = patient
    client = client_as(Role.PATIENT, account.id)
    url = "/api/v1/questionnaires/quality_of_life/responses"
    client.post(url, json={"answers": QOL_ANSWERS})

    response = client.post(url, json={"answers": QOL_ANSWERS})

    assert response.status_code == 409


def test_incomplete_or_out_of_range_answers_are_refused(db, client_as, patient):
    _, account = patient
    client = client_as(Role.PATIENT, account.id)
    url = "/api/v1/questionnaires/quality_of_life/responses"

    missing = client.post(url, json={"answers": {"energy": 2}})
    out_of_range = client.post(url, json={"answers": {**QOL_ANSWERS, "energy": 9}})

    assert missing.status_code == 400
    assert out_of_range.status_code == 400


def test_satisfaction_cannot_be_answered_before_the_end(db, client_as, patient):
    _, account = patient

    response = client_as(Role.PATIENT, account.id).post(
        "/api/v1/questionnaires/satisfaction/responses", json={"answers": SATISFACTION_ANSWERS}
    )

    assert response.status_code == 409


@pytest.mark.parametrize("role", [Role.PROFESSIONAL, Role.COORDINATOR, Role.SECRETARY, Role.ADMIN])
def test_only_patients_answer(db, client_as, role):
    response = client_as(role).post(
        "/api/v1/questionnaires/quality_of_life/responses", json={"answers": QOL_ANSWERS}
    )

    assert response.status_code == 403


# --- results --------------------------------------------------------------


def test_patient_sees_own_scores_with_change(db, client_as, patient):
    record, account = patient
    earlier = datetime.now(UTC) - timedelta(days=60)
    add_score(db, record.id, "2030-01", 50.0, submitted_at=earlier)
    add_score(db, record.id, "2030-02", 62.5)

    body = client_as(Role.PATIENT, account.id).get("/api/v1/questionnaires/scores/mine").json()

    assert [(s["period"], s["milestone"], s["score"], s["change"]) for s in body] == [
        ("2030-01", None, 50.0, None),
        ("2030-02", None, 62.5, 12.5),
    ]


def test_scores_compare_the_milestones_in_order(db, client_as, patient):
    record, account = patient
    pathway = pathway_of(db, record.id)
    start = datetime.now(UTC) - timedelta(days=180)
    for days, milestone, score in [
        (0, Milestone.INTAKE, 40.0),
        (91, Milestone.REVIEW, 55.0),
        (178, Milestone.FINAL, 70.0),
    ]:
        add_score(
            db,
            record.id,
            f"{pathway.id}:{milestone.value}",
            score,
            milestone=milestone,
            submitted_at=start + timedelta(days=days),
        )

    body = client_as(Role.PATIENT, account.id).get("/api/v1/questionnaires/scores/mine").json()

    assert [(s["milestone"], s["change"]) for s in body] == [
        ("intake", None),
        ("review", 15.0),
        ("final", 15.0),
    ]


# --- milestones -----------------------------------------------------------


def test_patient_sees_when_each_milestone_questionnaire_comes_and_it_is_audited(
    db, client_as, patient
):
    record, account = patient
    pathway = open_days_ago(db, record.id, 30)
    add_milestone_answer(db, record.id, Milestone.INTAKE)
    opened = pathway.opened_at.astimezone(service._time_zone()).date()

    body = client_as(Role.PATIENT, account.id).get("/api/v1/questionnaires/milestones/mine").json()

    assert [(m["milestone"], m["status"]) for m in body] == [
        ("intake", "answered"),
        ("review", "upcoming"),
        ("final", "upcoming"),
    ]
    assert body[1]["planned_on"] == str(opened + timedelta(days=91))
    assert body[1]["opens_on"] == str(opened + timedelta(days=84))
    assert "questionnaire.milestones.read" in audit_actions(db)


def test_no_milestones_without_an_open_pathway(db, client_as, patient):
    record, account = patient
    close_pathway(db, record.id)

    body = client_as(Role.PATIENT, account.id).get("/api/v1/questionnaires/milestones/mine").json()

    assert body == []


@pytest.mark.parametrize("role", [Role.PROFESSIONAL, Role.COORDINATOR, Role.SECRETARY, Role.ADMIN])
def test_only_patients_see_their_milestones(db, client_as, role):
    response = client_as(role).get("/api/v1/questionnaires/milestones/mine")

    assert response.status_code == 403


def test_analytics_groups_quality_of_life_by_the_month_it_was_answered(db, patient):
    record, _ = patient
    pathway = pathway_of(db, record.id)
    moment = datetime(2030, 3, 10, 9, tzinfo=UTC)
    add_score(db, record.id, f"{pathway.id}:intake", 40.0, Milestone.INTAKE, moment)
    add_score(db, uuid.uuid4(), "legacy", 60.0, submitted_at=moment)

    rows = service.monthly_quality_of_life(db, "2030-01")

    assert rows == [("2030-03", 2, 50.0)]


def test_care_team_sees_patient_scores_and_it_is_audited(db, client_as, patient):
    record, _ = patient
    professional = add_account(db, Role.PROFESSIONAL)
    db.add(CareAssignment(professional_id=professional.id, patient_id=record.id))
    db.commit()
    add_score(db, record.id, "2030-01", 50.0)

    response = client_as(Role.PROFESSIONAL, professional.id).get(
        f"/api/v1/questionnaires/patients/{record.id}/scores"
    )

    assert response.json()[0]["score"] == 50.0
    assert audit_actions(db) == ["questionnaire.read"]


@pytest.mark.parametrize(
    "role", [Role.PROFESSIONAL, Role.COORDINATOR, Role.SECRETARY, Role.PATIENT, Role.ADMIN]
)
def test_outsiders_cannot_see_scores_and_it_is_audited(db, client_as, patient, role):
    record, _ = patient

    response = client_as(role).get(f"/api/v1/questionnaires/patients/{record.id}/scores")

    assert response.status_code == 403
    assert audit_actions(db) == ["questionnaire.read.denied"]
