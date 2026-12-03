"""Questionnaires: what each patient has to answer, scoring, and results over time.

Nothing is assigned by hand: a quality-of-life questionnaire is due at each milestone of the
patient's open pathway (intake, review around 3 months, final review around 6 months), and a
satisfaction questionnaire once its pathway is closed. Each quality-of-life answer keeps its
milestone, so the care team can compare the intake with the review and the final review.

Access policy:
- patient                                → answer their own, see their own quality-of-life scores
                                           and when their milestone questionnaires come
- professional or coordinator in the team → the patient's quality-of-life scores
- satisfaction answers                   → nobody individually; analytics shows averages only

Session evaluations, after each finished session:
- patient                                → rate their own session once (difficulty, satisfaction)
- the practitioner who led it            → record how the patient coped and the intensity
- professional or coordinator in the team → every evaluation of the patient's sessions
"""

import uuid
from collections import defaultdict
from datetime import UTC, date, datetime, timedelta
from statistics import mean
from typing import NoReturn
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import audit
from app.config import get_settings
from app.errors import AppError, ConflictError, ForbiddenError, NotFoundError
from app.modules.care_team import service as care_team
from app.modules.identity_access.service import CurrentUser, Role
from app.modules.pathways import service as pathways
from app.modules.patients import service as patients
from app.modules.questionnaires.models import (
    Instrument,
    Milestone,
    QuestionnaireResponse,
    SessionEvaluation,
)
from app.modules.questionnaires.schemas import (
    Choice,
    MilestoneQuestionnaire,
    MilestoneStatus,
    PatientRating,
    PractitionerRating,
    Question,
    Questionnaire,
    ResponseCreate,
    ScoreOut,
    SessionOut,
    SubmittedOut,
)
from app.modules.scheduling import service as scheduling
from app.modules.scheduling.service import AppointmentOut, AppointmentStatus

CARE_ROLES = {Role.PROFESSIONAL, Role.COORDINATOR}
# A session can be rated by the patient for two weeks: later, nobody remembers how it felt.
RATING_WINDOW = timedelta(days=14)

# Assumption, to confirm with the Institute (V-17): quality-of-life questionnaires are filled at
# the three pathway milestones only (intake at the HDJ, about 3 months, end of pathway at about
# 6 months) [S10][S11], not monthly as an older page said [S02]. Planned from the day the
# pathway opens, with the same offsets as the pathways module's review and final review.
MILESTONE_PLANNED_AFTER_OPENING = {
    Milestone.INTAKE: timedelta(0),
    Milestone.REVIEW: timedelta(days=91),
    Milestone.FINAL: timedelta(days=182),
}
# Assumption, to confirm with the Institute (V-17): a milestone's questionnaire can be answered
# from a week before its planned date until it is answered, or until the next one opens.
MILESTONE_OPENS_BEFORE = timedelta(days=7)

# Short questionnaires written by the team, not validated instruments. The Institute uses the
# EORTC QLQ-C30, whose questions can't be copied without EORTC's permission.
QUESTIONNAIRES = {
    Instrument.QUALITY_OF_LIFE: Questionnaire(
        instrument=Instrument.QUALITY_OF_LIFE,
        title="Votre qualité de vie en ce moment",
        introduction=(
            "Pour chaque point, choisissez la réponse qui décrit le mieux les dernières semaines. "
            "Il n’y a pas de bonne ou de mauvaise réponse."
        ),
        questions=[
            Question(id="energy", text="Votre niveau d’énergie"),
            Question(id="sleep", text="Votre sommeil"),
            Question(id="mood", text="Votre humeur"),
            Question(
                id="daily_activities", text="Votre capacité à faire vos activités du quotidien"
            ),
            Question(id="relationships", text="Vos relations avec vos proches"),
            Question(id="overall", text="Votre qualité de vie en général"),
        ],
        choices=[
            Choice(value=0, label="Très mauvais"),
            Choice(value=1, label="Mauvais"),
            Choice(value=2, label="Moyen"),
            Choice(value=3, label="Bon"),
            Choice(value=4, label="Très bon"),
        ],
    ),
    Instrument.SATISFACTION: Questionnaire(
        instrument=Instrument.SATISFACTION,
        title="Votre avis sur votre parcours",
        introduction=(
            "Votre avis nous aide à améliorer l’accompagnement. Vos réponses ne sont pas "
            "transmises individuellement à votre équipe de soins."
        ),
        questions=[
            Question(id="welcome", text="L’accueil à l’Institut"),
            Question(
                id="coordination", text="L’accompagnement par votre coordinatrice ou coordinateur"
            ),
            Question(id="information", text="Les informations reçues sur votre parcours"),
            Question(id="care", text="Les soins reçus"),
            Question(id="overall", text="Votre parcours dans son ensemble"),
        ],
        choices=[
            Choice(value=0, label="Pas du tout satisfait(e)"),
            Choice(value=1, label="Peu satisfait(e)"),
            Choice(value=2, label="Moyennement satisfait(e)"),
            Choice(value=3, label="Satisfait(e)"),
            Choice(value=4, label="Très satisfait(e)"),
        ],
    ),
}


def list_due(db: Session, user: CurrentUser) -> list[Questionnaire]:
    """What the patient should answer now, ready to display."""
    patient_id = _own_patient_id(db, user)
    due = []
    for instrument, questionnaire in QUESTIONNAIRES.items():
        found = _due_period(db, user, patient_id, instrument)
        if found is not None:
            due.append(questionnaire.model_copy(update={"milestone": found[1]}))
    audit.record(db, user.id, "questionnaire.due.read", patient_id)
    db.commit()
    return due


def list_my_milestones(db: Session, user: CurrentUser) -> list[MilestoneQuestionnaire]:
    """The open pathway's three quality-of-life questionnaires, so the patient knows when the
    next one comes. Empty without an open pathway."""
    patient_id = _own_patient_id(db, user)
    pathway = _open_pathway(db, user)
    milestones = [] if pathway is None else _milestones(db, patient_id, *pathway)
    audit.record(db, user.id, "questionnaire.milestones.read", patient_id)
    db.commit()
    return milestones


def submit_response(
    db: Session, user: CurrentUser, instrument: Instrument, data: ResponseCreate
) -> SubmittedOut:
    patient_id = _own_patient_id(db, user)
    found = _due_period(db, user, patient_id, instrument)
    if found is None:
        raise ConflictError("This questionnaire isn't due")
    _check_answers(QUESTIONNAIRES[instrument], data.answers)

    period, milestone = found
    response = QuestionnaireResponse(
        patient_id=patient_id,
        instrument=instrument,
        period=period,
        milestone=milestone,
        answers=data.answers,
        score=round(mean(data.answers.values()) / 4 * 100, 1),
        submitted_at=datetime.now(UTC),
    )
    db.add(response)
    audit.record(db, user.id, f"questionnaire.{instrument.value}", patient_id)
    db.commit()
    return SubmittedOut.model_validate(response, from_attributes=True)


def list_my_scores(db: Session, user: CurrentUser) -> list[ScoreOut]:
    patient_id = _own_patient_id(db, user)
    scores = _quality_of_life_scores(db, patient_id)
    audit.record(db, user.id, "questionnaire.read", patient_id)
    db.commit()
    return scores


def list_patient_scores(db: Session, user: CurrentUser, patient_id: uuid.UUID) -> list[ScoreOut]:
    """Quality-of-life results over time, for the patient's care team."""
    if user.role not in CARE_ROLES or not care_team.is_in_care_team(db, user.id, patient_id):
        _deny(db, user, patient_id)
    scores = _quality_of_life_scores(db, patient_id)
    audit.record(db, user.id, "questionnaire.read", patient_id)
    db.commit()
    return scores


def list_sessions_to_rate(db: Session, user: CurrentUser) -> list[SessionOut]:
    """The patient's finished sessions of the last two weeks that they haven't rated yet."""
    patient_id = _own_patient_id(db, user)
    since = datetime.now(UTC) - RATING_WINDOW
    sessions = _sessions_out(db, scheduling.list_done_sessions(db, patient_id, since))
    audit.record(db, user.id, "session_evaluation.due.read", patient_id)
    db.commit()
    return [s for s in sessions if s.patient_satisfaction is None]


def rate_session_as_patient(
    db: Session, user: CurrentUser, appointment_id: uuid.UUID, data: PatientRating
) -> SessionOut:
    patient_id = _own_patient_id(db, user)
    appointment = _finished_session(db, appointment_id)
    if appointment.patient_id != patient_id:
        audit.record(db, user.id, "session_evaluation.rate.denied", appointment.patient_id)
        db.commit()
        raise ForbiddenError("This is not your session")
    if appointment.starts_at < datetime.now(UTC) - RATING_WINDOW:
        raise ConflictError("This session is too old to rate")
    evaluation = _evaluation_for(db, appointment)
    if evaluation.patient_rated_at is not None:
        raise ConflictError("You have already rated this session")
    evaluation.patient_difficulty = data.difficulty
    evaluation.patient_satisfaction = data.satisfaction
    evaluation.patient_rated_at = datetime.now(UTC)
    audit.record(db, user.id, "session_evaluation.patient", patient_id)
    db.commit()
    return _sessions_out(db, [appointment])[0]


def rate_session_as_practitioner(
    db: Session, user: CurrentUser, appointment_id: uuid.UUID, data: PractitionerRating
) -> SessionOut:
    """Only the practitioner who led the session; they may correct their rating later."""
    appointment = _finished_session(db, appointment_id)
    if user.role not in CARE_ROLES or appointment.professional_id != user.id:
        audit.record(db, user.id, "session_evaluation.rate.denied", appointment.patient_id)
        db.commit()
        raise ForbiddenError("Only the practitioner who led this session can rate it")
    evaluation = _evaluation_for(db, appointment)
    evaluation.coping = data.coping
    evaluation.intensity_mets = data.intensity_mets
    evaluation.practitioner_rated_at = datetime.now(UTC)
    audit.record(db, user.id, "session_evaluation.practitioner", appointment.patient_id)
    db.commit()
    return _sessions_out(db, [appointment])[0]


def list_patient_sessions(
    db: Session, user: CurrentUser, patient_id: uuid.UUID
) -> list[SessionOut]:
    """Every finished session of the patient and its evaluation, newest first."""
    if user.role not in CARE_ROLES or not care_team.is_in_care_team(db, user.id, patient_id):
        _deny(db, user, patient_id)
    sessions = _sessions_out(db, scheduling.list_done_sessions(db, patient_id))
    audit.record(db, user.id, "session_evaluation.read", patient_id)
    db.commit()
    return sessions


def session_satisfaction(db: Session) -> tuple[int, list[int]]:
    """For analytics: how many patients rated sessions, and every satisfaction rating, with
    nothing that identifies anyone."""
    rated = SessionEvaluation.patient_satisfaction.is_not(None)
    patient_count = db.scalar(
        select(func.count(func.distinct(SessionEvaluation.patient_id))).where(rated)
    )
    values = db.scalars(select(SessionEvaluation.patient_satisfaction).where(rated))
    return patient_count or 0, [value for value in values if value is not None]


def monthly_quality_of_life(db: Session, since: str) -> list[tuple[str, int, float]]:
    """For analytics: per month the answers were given, from `since` ("2026-01"), respondents
    and average score. Grouped in Python: the month is the Institute's, whatever the database."""
    start = datetime.fromisoformat(f"{since}-01").replace(tzinfo=_time_zone())
    query = select(
        QuestionnaireResponse.patient_id,
        QuestionnaireResponse.score,
        QuestionnaireResponse.submitted_at,
    ).where(
        QuestionnaireResponse.instrument == Instrument.QUALITY_OF_LIFE,
        QuestionnaireResponse.submitted_at >= start,
    )
    by_month: dict[str, list[tuple[uuid.UUID, float]]] = defaultdict(list)
    for patient_id, score, submitted_at in db.execute(query):
        by_month[_month_of(submitted_at)].append((patient_id, score))
    return [
        (month, len({patient for patient, _ in rows}), mean(score for _, score in rows))
        for month, rows in sorted(by_month.items())
    ]


def satisfaction_answers(db: Session) -> list[dict[str, int]]:
    """For analytics: every satisfaction answer set, with nothing that identifies the patient."""
    query = select(QuestionnaireResponse.answers).where(
        QuestionnaireResponse.instrument == Instrument.SATISFACTION
    )
    return list(db.scalars(query))


def _due_period(
    db: Session, user: CurrentUser, patient_id: uuid.UUID, instrument: Instrument
) -> tuple[str, Milestone | None] | None:
    """The period (and milestone) this questionnaire is due for, or None if nothing is due."""
    if instrument == Instrument.QUALITY_OF_LIFE:
        pathway = _open_pathway(db, user)
        if pathway is None:
            return None
        due = [m for m in _milestones(db, patient_id, *pathway) if m.status == MilestoneStatus.DUE]
        return (_milestone_period(pathway[0], due[0].milestone), due[0].milestone) if due else None
    closed = pathways.get_last_closed_pathway_id(db, patient_id)
    if closed is None:
        return None
    answered = select(QuestionnaireResponse.id).where(
        QuestionnaireResponse.patient_id == patient_id,
        QuestionnaireResponse.instrument == instrument,
        QuestionnaireResponse.period == str(closed),
    )
    return None if db.scalar(answered) is not None else (str(closed), None)


def _open_pathway(db: Session, user: CurrentUser) -> tuple[uuid.UUID, date] | None:
    """The patient's open pathway and the day it opened, in the Institute's time zone."""
    for pathway in pathways.list_my_pathways(db, user):
        if pathway.status == "open":
            return pathway.id, _local(pathway.opened_at).date()
    return None


def _milestones(
    db: Session, patient_id: uuid.UUID, pathway_id: uuid.UUID, opened_on: date
) -> list[MilestoneQuestionnaire]:
    """Each milestone's dates and status. Only the latest milestone already open can be due:
    an earlier one left unanswered is missed, not answered late as if it were the intake."""
    periods = [_milestone_period(pathway_id, m) for m in MILESTONE_PLANNED_AFTER_OPENING]
    query = select(QuestionnaireResponse.period).where(
        QuestionnaireResponse.patient_id == patient_id,
        QuestionnaireResponse.instrument == Instrument.QUALITY_OF_LIFE,
        QuestionnaireResponse.period.in_(periods),
    )
    answered = set(db.scalars(query))
    today = _local(datetime.now(UTC)).date()
    planned = {m: opened_on + after for m, after in MILESTONE_PLANNED_AFTER_OPENING.items()}
    opened = [m for m, day in planned.items() if day - MILESTONE_OPENS_BEFORE <= today]
    current = opened[-1] if opened else None

    def status_of(milestone: Milestone) -> MilestoneStatus:
        if _milestone_period(pathway_id, milestone) in answered:
            return MilestoneStatus.ANSWERED
        if milestone == current:
            return MilestoneStatus.DUE
        return MilestoneStatus.MISSED if milestone in opened else MilestoneStatus.UPCOMING

    return [
        MilestoneQuestionnaire(
            milestone=milestone,
            planned_on=day,
            opens_on=day - MILESTONE_OPENS_BEFORE,
            status=status_of(milestone),
        )
        for milestone, day in planned.items()
    ]


def _milestone_period(pathway_id: uuid.UUID, milestone: Milestone) -> str:
    return f"{pathway_id}:{milestone.value}"


def _time_zone() -> ZoneInfo:
    return ZoneInfo(get_settings().institute_time_zone)


def _local(moment: datetime) -> datetime:
    """In the Institute's time zone. SQLite hands back naive datetimes, stored in UTC."""
    aware = moment if moment.tzinfo is not None else moment.replace(tzinfo=UTC)
    return aware.astimezone(_time_zone())


def _month_of(moment: datetime) -> str:
    return _local(moment).strftime("%Y-%m")


def _check_answers(questionnaire: Questionnaire, answers: dict[str, int]) -> None:
    question_ids = {q.id for q in questionnaire.questions}
    values = {c.value for c in questionnaire.choices}
    if set(answers) != question_ids or not set(answers.values()) <= values:
        raise AppError("Answer every question with one of the proposed choices")


def _quality_of_life_scores(db: Session, patient_id: uuid.UUID) -> list[ScoreOut]:
    query = (
        select(QuestionnaireResponse)
        .where(
            QuestionnaireResponse.patient_id == patient_id,
            QuestionnaireResponse.instrument == Instrument.QUALITY_OF_LIFE,
        )
        .order_by(QuestionnaireResponse.submitted_at)
    )
    scores: list[ScoreOut] = []
    for response in db.scalars(query):
        previous = scores[-1].score if scores else None
        scores.append(
            ScoreOut(
                id=response.id,
                # Before milestones the period was already the month; now it is derived.
                period=response.period
                if response.milestone is None
                else _month_of(response.submitted_at),
                milestone=response.milestone,
                score=response.score,
                change=round(response.score - previous, 1) if previous is not None else None,
                submitted_at=response.submitted_at,
            )
        )
    return scores


def _finished_session(db: Session, appointment_id: uuid.UUID) -> AppointmentOut:
    appointment = scheduling.get_appointment(db, appointment_id)
    if appointment.status != AppointmentStatus.DONE:
        raise ConflictError("Only a finished session can be rated")
    return appointment


def _evaluation_for(db: Session, appointment: AppointmentOut) -> SessionEvaluation:
    """The session's evaluation row, created on first rating. Locked until commit."""
    query = select(SessionEvaluation).where(SessionEvaluation.appointment_id == appointment.id)
    evaluation = db.scalar(query.with_for_update())
    if evaluation is None:
        evaluation = SessionEvaluation(
            appointment_id=appointment.id,
            patient_id=appointment.patient_id,
            professional_id=appointment.professional_id,
        )
        db.add(evaluation)
    return evaluation


def _sessions_out(db: Session, appointments: list[AppointmentOut]) -> list[SessionOut]:
    ids = [a.id for a in appointments]
    query = select(SessionEvaluation).where(SessionEvaluation.appointment_id.in_(ids))
    by_appointment = {e.appointment_id: e for e in db.scalars(query)} if ids else {}
    sessions = []
    for a in appointments:
        evaluation = by_appointment.get(a.id) or SessionEvaluation()
        sessions.append(
            SessionOut(
                appointment_id=a.id,
                starts_at=a.starts_at,
                professional_id=a.professional_id,
                professional_name=a.professional_name,
                patient_difficulty=evaluation.patient_difficulty,
                patient_satisfaction=evaluation.patient_satisfaction,
                coping=evaluation.coping,
                intensity_mets=evaluation.intensity_mets,
            )
        )
    return sessions


def _own_patient_id(db: Session, user: CurrentUser) -> uuid.UUID:
    if user.role != Role.PATIENT:
        raise ForbiddenError("Only patients answer questionnaires")
    patient_id = patients.get_patient_id_for_user(db, user.id)
    if patient_id is None:
        raise NotFoundError("No patient record is linked to this account")
    return patient_id


def _deny(db: Session, user: CurrentUser, patient_id: uuid.UUID) -> NoReturn:
    audit.record(db, user.id, "questionnaire.read.denied", patient_id)
    db.commit()
    raise ForbiddenError("You are not allowed to see this patient's results")
