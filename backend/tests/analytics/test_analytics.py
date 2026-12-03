"""Dashboard rules: care staff and admins see de-identified totals; small groups stay hidden."""

import uuid
from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

import pytest
from sqlalchemy.orm import Session

from app.modules.identity_access.models import User
from app.modules.identity_access.service import Role
from app.modules.pathways.models import CarePathway, MilestoneKind, PathwayMilestone, PathwayStatus
from app.modules.questionnaires.models import (
    Instrument,
    QuestionnaireResponse,
    SessionEvaluation,
)
from app.modules.scheduling.models import Appointment, AppointmentStatus

THIS_MONTH = datetime.now(UTC).strftime("%Y-%m")
LOW = dict.fromkeys(["physical", "psychological", "emotional", "sexual", "socio_professional"], 1)
HIGH = {**LOW, "physical": 3, "emotional": 2}
SATISFIED = {"welcome": 4, "coordination": 4, "information": 3, "care": 4, "overall": 4}


def add_quality_of_life(db: Session, count: int, score: float) -> None:
    for _ in range(count):
        db.add(
            QuestionnaireResponse(
                patient_id=uuid.uuid4(),
                instrument=Instrument.QUALITY_OF_LIFE,
                period=THIS_MONTH,
                answers={},
                score=score,
                submitted_at=datetime.now(UTC),
            )
        )
    db.commit()


def add_satisfaction(db: Session, count: int) -> None:
    for _ in range(count):
        db.add(
            QuestionnaireResponse(
                patient_id=uuid.uuid4(),
                instrument=Instrument.SATISFACTION,
                period=str(uuid.uuid4()),
                answers=SATISFIED,
                score=95.0,
                submitted_at=datetime.now(UTC),
            )
        )
    db.commit()


def add_finished_pathways(db: Session, count: int) -> None:
    for _ in range(count):
        pathway = CarePathway(
            patient_id=uuid.uuid4(),
            coordinator_id=uuid.uuid4(),
            opened_at=datetime.now(UTC),
            status=PathwayStatus.CLOSED,
        )
        db.add(pathway)
        db.flush()
        for kind, scores in ((MilestoneKind.INTAKE, LOW), (MilestoneKind.FINAL, HIGH)):
            db.add(
                PathwayMilestone(
                    pathway_id=pathway.id,
                    kind=kind,
                    recorded_at=datetime.now(UTC),
                    recorded_by=pathway.coordinator_id,
                    **scores,
                )
            )
    db.commit()


def add_appointments(
    db: Session, status: AppointmentStatus, count: int, patient_id: uuid.UUID | None = None
) -> None:
    for i in range(count):
        starts_at = datetime.now(UTC) - timedelta(days=1, hours=i)
        db.add(
            Appointment(
                patient_id=patient_id or uuid.uuid4(),
                professional_id=uuid.uuid4(),
                starts_at=starts_at,
                ends_at=starts_at + timedelta(minutes=45),
                status=status,
                created_by=uuid.uuid4(),
            )
        )
    db.commit()


@pytest.mark.parametrize("role", [Role.PROFESSIONAL, Role.COORDINATOR, Role.ADMIN])
def test_care_staff_and_admins_see_the_dashboard(db, client_as, role):
    response = client_as(role).get("/api/v1/analytics/dashboard")

    assert response.status_code == 200
    assert response.json()["min_group_size"] == 5


@pytest.mark.parametrize("role", [Role.PATIENT, Role.SECRETARY])
def test_patients_and_reception_do_not(db, client_as, role):
    response = client_as(role).get("/api/v1/analytics/dashboard")

    assert response.status_code == 403


def test_small_groups_hide_their_counts_and_averages(db, client_as):
    add_quality_of_life(db, 4, 80.0)
    add_satisfaction(db, 4)
    add_finished_pathways(db, 4)
    add_appointments(db, AppointmentStatus.NO_SHOW, 1)

    body = client_as(Role.ADMIN).get("/api/v1/analytics/dashboard").json()

    assert body["quality_of_life"] == [{"period": THIS_MONTH, "respondents": None, "average": None}]
    assert body["satisfaction"]["respondents"] is None
    assert body["satisfaction"]["average"] is None
    assert body["self_assessment"]["pathways"] is None
    assert {d["average_change"] for d in body["self_assessment"]["by_dimension"]} == {None}
    assert body["attendance"]["no_show"] is None
    assert body["attendance"]["no_show_rate"] is None


def test_large_enough_groups_show_their_averages(db, client_as):
    add_quality_of_life(db, 5, 80.0)
    add_satisfaction(db, 5)
    add_finished_pathways(db, 5)

    body = client_as(Role.COORDINATOR).get("/api/v1/analytics/dashboard").json()

    assert body["quality_of_life"][0]["average"] == 80.0
    assert body["satisfaction"]["average"] == 95.0
    assert body["satisfaction"]["by_question"][2] == {
        "question": "Les informations reçues sur votre parcours",
        "average": 75.0,
    }
    changes = {d["dimension"]: d["average_change"] for d in body["self_assessment"]["by_dimension"]}
    assert changes["physical"] == 2.0
    assert changes["emotional"] == 1.0
    assert changes["sexual"] == 0.0


def test_attendance_counts_done_and_no_shows(db, client_as):
    add_appointments(db, AppointmentStatus.DONE, 4)
    add_appointments(db, AppointmentStatus.NO_SHOW, 1)
    add_appointments(db, AppointmentStatus.CANCELLED, 3)

    body = client_as(Role.ADMIN).get("/api/v1/analytics/dashboard").json()

    assert body["attendance"]["done"] == 4
    assert body["attendance"]["no_show"] == 1
    assert body["attendance"]["no_show_rate"] == 20.0


def test_active_pathways_are_counted(db, client_as):
    db.add(
        CarePathway(
            patient_id=uuid.uuid4(), coordinator_id=uuid.uuid4(), opened_at=datetime.now(UTC)
        )
    )
    db.commit()
    add_finished_pathways(db, 2)

    body = client_as(Role.ADMIN).get("/api/v1/analytics/dashboard").json()

    assert body["active_pathways"] == 1


def test_attendance_of_fewer_than_five_patients_is_hidden_however_many_appointments(db, client_as):
    one_patient = uuid.uuid4()
    add_appointments(db, AppointmentStatus.NO_SHOW, 6, patient_id=one_patient)

    body = client_as(Role.ADMIN).get("/api/v1/analytics/dashboard").json()

    assert body["attendance"]["no_show"] is None
    assert body["attendance"]["no_show_rate"] is None


def add_session_ratings(db: Session, patients: int, sessions_each: int, satisfaction: int) -> None:
    for _ in range(patients):
        patient_id = uuid.uuid4()
        for _ in range(sessions_each):
            db.add(
                SessionEvaluation(
                    appointment_id=uuid.uuid4(),
                    patient_id=patient_id,
                    professional_id=uuid.uuid4(),
                    patient_difficulty=2,
                    patient_satisfaction=satisfaction,
                    patient_rated_at=datetime.now(UTC),
                )
            )
    db.commit()


def test_session_satisfaction_is_hidden_below_five_patients_however_many_ratings(db, client_as):
    add_session_ratings(db, patients=4, sessions_each=10, satisfaction=4)

    body = client_as(Role.PROFESSIONAL).get("/api/v1/analytics/dashboard").json()

    assert body["session_satisfaction"] == {"patients": None, "ratings": None, "average": None}


def test_session_satisfaction_is_shown_out_of_100(db, client_as):
    add_session_ratings(db, patients=5, sessions_each=2, satisfaction=3)

    body = client_as(Role.ADMIN).get("/api/v1/analytics/dashboard").json()

    assert body["session_satisfaction"] == {"patients": 5, "ratings": 10, "average": 75.0}


PARIS = ZoneInfo("Europe/Paris")
STAMP = datetime(2026, 1, 5, 9, 0, tzinfo=UTC)


def add_pathway(
    db: Session,
    milestones: dict[MilestoneKind, tuple[int, int]],
    status: PathwayStatus = PathwayStatus.CLOSED,
) -> None:
    """A pathway with milestones recorded `day` days after STAMP, every dimension at `score`."""
    pathway = CarePathway(
        patient_id=uuid.uuid4(), coordinator_id=uuid.uuid4(), opened_at=STAMP, status=status
    )
    db.add(pathway)
    db.flush()
    for kind, (day, score) in milestones.items():
        db.add(
            PathwayMilestone(
                pathway_id=pathway.id,
                kind=kind,
                recorded_at=STAMP + timedelta(days=day),
                recorded_by=pathway.coordinator_id,
                **dict.fromkeys(LOW, score),
            )
        )
    db.commit()


def add_seen(
    db: Session, professional_id: uuid.UUID, statuses: list[AppointmentStatus], ago: timedelta
) -> None:
    """One appointment per status, each with a different patient, `ago` before now."""
    for i, status in enumerate(statuses):
        starts_at = datetime.now(UTC) - ago - timedelta(minutes=i)
        db.add(
            Appointment(
                patient_id=uuid.uuid4(),
                professional_id=professional_id,
                starts_at=starts_at,
                ends_at=starts_at + timedelta(minutes=45),
                status=status,
                created_by=uuid.uuid4(),
            )
        )
    db.commit()


def add_practitioner(db: Session, discipline: str) -> uuid.UUID:
    account = User(
        auth_subject=str(uuid.uuid4()),
        email=f"{uuid.uuid4()}@example.org",
        full_name="Sam Synthetic",
        role=Role.PROFESSIONAL,
        discipline=discipline,
    )
    db.add(account)
    db.commit()
    return account.id


def indicators(client_as) -> dict:
    return (
        client_as(Role.COORDINATOR).get("/api/v1/analytics/dashboard").json()["pathway_indicators"]
    )


def test_pathway_indicators_count_pathways_and_time_between_milestones(db, client_as):
    for review_day in (80, 90, 91, 95, 120):
        add_pathway(
            db,
            {
                MilestoneKind.INTAKE: (0, 1),
                MilestoneKind.REVIEW: (review_day, 2),
                MilestoneKind.FINAL: (review_day + 90, 3),
            },
        )
    add_pathway(db, {MilestoneKind.INTAKE: (0, 1)})
    add_pathway(db, {MilestoneKind.INTAKE: (0, 1)}, status=PathwayStatus.OPEN)

    body = indicators(client_as)

    assert body["since"] == "2026-01-05"
    assert body["pathways"] == {
        "open": 1,
        "closed": 6,
        "closed_patients": 6,
        "closed_with_final_rate": 83.3,
    }
    assert body["intake_to_review"] == {"patients": 5, "median_days": 91.0}
    assert body["review_to_final"] == {"patients": 5, "median_days": 90.0}


def test_pathway_quality_of_life_compares_intake_with_the_latest_milestone(db, client_as):
    for _ in range(3):
        add_pathway(db, {MilestoneKind.INTAKE: (0, 1), MilestoneKind.FINAL: (180, 3)})
    add_pathway(db, {MilestoneKind.INTAKE: (0, 2), MilestoneKind.REVIEW: (90, 2)})
    # The final review counts over the review when both are there.
    add_pathway(
        db,
        {
            MilestoneKind.INTAKE: (0, 2),
            MilestoneKind.REVIEW: (90, 4),
            MilestoneKind.FINAL: (180, 1),
        },
    )
    add_pathway(db, {MilestoneKind.INTAKE: (0, 4)})

    body = indicators(client_as)

    assert body["quality_of_life"] == {
        "patients": 5,
        "intake_average": 1.4,
        "latest_average": 2.4,
        "improved_rate": 60.0,
    }


def test_pathway_figures_about_fewer_than_five_patients_are_hidden(db, client_as):
    for _ in range(4):
        add_pathway(
            db,
            {
                MilestoneKind.INTAKE: (0, 1),
                MilestoneKind.REVIEW: (90, 2),
                MilestoneKind.FINAL: (180, 3),
            },
        )

    body = indicators(client_as)

    assert body["pathways"] == {
        "open": 0,
        "closed": 4,
        "closed_patients": None,
        "closed_with_final_rate": None,
    }
    assert body["intake_to_review"] == {"patients": None, "median_days": None}
    assert body["review_to_final"] == {"patients": None, "median_days": None}
    assert body["quality_of_life"] == {
        "patients": None,
        "intake_average": None,
        "latest_average": None,
        "improved_rate": None,
    }


def test_no_show_rate_is_given_for_each_of_the_last_six_months(db, client_as):
    practitioner = add_practitioner(db, "Sophrologie")
    seen = [AppointmentStatus.DONE] * 4 + [AppointmentStatus.NO_SHOW]
    add_seen(db, practitioner, seen, timedelta(minutes=5))
    add_seen(db, practitioner, seen[:4], timedelta(days=400))
    this_month = (datetime.now(UTC) - timedelta(minutes=5)).astimezone(PARIS).strftime("%Y-%m")

    months = indicators(client_as)["attendance_by_month"]

    assert len(months) == 6
    assert months[-1] == {
        "period": this_month,
        "patients": 5,
        "appointments": 5,
        "no_show_rate": 20.0,
    }
    assert {m["no_show_rate"] for m in months[:-1]} == {None}


def test_no_show_rate_per_discipline_leaves_out_small_disciplines(db, client_as):
    sophrology = add_practitioner(db, "Sophrologie")
    yoga = add_practitioner(db, "Yoga")
    add_seen(
        db,
        sophrology,
        [AppointmentStatus.DONE] * 3 + [AppointmentStatus.NO_SHOW] * 2,
        timedelta(hours=1),
    )
    add_seen(db, yoga, [AppointmentStatus.NO_SHOW] * 4, timedelta(hours=1))
    add_seen(db, yoga, [AppointmentStatus.CANCELLED] * 3, timedelta(hours=1))

    body = indicators(client_as)

    assert body["attendance_by_discipline"] == [
        {"discipline": "Sophrologie", "patients": 5, "appointments": 5, "no_show_rate": 40.0}
    ]
    assert body["hidden_disciplines"] == 1
