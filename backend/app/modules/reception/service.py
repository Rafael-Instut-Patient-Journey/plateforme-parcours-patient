"""Reception board: a day's appointments, arrivals and the waiting room. Secretaries only,
administrative data only.

Reads and changes appointments through scheduling.service; the status lifecycle lives there.

Patients can say they've arrived by scanning the day's code at the entrance with their phone;
reception still confirms the arrival with one click.

Also the phone follow-up of patients who stop coming, which replaces the Institute's shared
call-back spreadsheet: reception and coordinators log each call, rules flag patients who may be
lost to follow-up, and only a coordinator in the patient's care team decides whether they are.
"""

import hmac
import secrets
import uuid
from collections import defaultdict
from datetime import UTC, date, datetime, timedelta
from typing import NoReturn

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import audit
from app.errors import ConflictError, ForbiddenError, NotFoundError
from app.modules.care_team import service as care_team
from app.modules.identity_access import service as identity
from app.modules.identity_access.service import CurrentUser, Role
from app.modules.pathways import service as pathways
from app.modules.patients import service as patients
from app.modules.reception.models import (
    ArrivalCode,
    CallAttempt,
    CallOutcome,
    FollowUpDecision,
    FollowUpReview,
)
from app.modules.reception.schemas import (
    ArrivalCodeOut,
    ArrivalReport,
    CallAttemptCreate,
    CallAttemptOut,
    CallBack,
    FollowUpFlag,
    FollowUpReason,
    FollowUpReviewCreate,
    FollowUpReviewOut,
    FollowUpStatus,
    LostPatient,
    MyArrival,
)
from app.modules.scheduling import service as scheduling
from app.modules.scheduling.service import AppointmentOut, AppointmentStatus, day_window

RECEPTION_ROLES = {Role.SECRETARY}
# Absences older than this no longer call for a phone call.
CALL_BACK_WINDOW = timedelta(days=30)

# Assumption, to confirm with the Institute (V-34): this many no-shows in a row, with nothing
# booked since, flag a patient as possibly lost to follow-up.
LOST_AFTER_MISSED_IN_A_ROW = 2
# Assumption, to confirm with the Institute (V-34): this many calls in a row that did not reach
# the patient flag them as possibly lost to follow-up.
LOST_AFTER_UNANSWERED_CALLS = 3
# Assumption, to confirm with the Institute (V-34): this long without any appointment, while
# the patient's pathway is open and nothing is booked, flags them as possibly lost. Patients who
# haven't had a first session yet are left out: waits of about two months are normal [S11].
LOST_AFTER_QUIET_PERIOD = timedelta(days=60)
# How far back appointments are read for the rules above: a pathway lasts about six months.
FOLLOW_UP_HISTORY = timedelta(days=183)

# Calls that did not reach the patient. A rebooking or a refusal means they were reached.
UNREACHED_OUTCOMES = {
    CallOutcome.MESSAGE_LEFT,
    CallOutcome.NO_ANSWER,
    CallOutcome.WRONG_NUMBER,
    CallOutcome.EMAIL_SENT,
}
# Appointments that tell whether the patient came: one nobody closed yet says nothing.
CLOSED_STATUSES = {
    AppointmentStatus.DONE,
    AppointmentStatus.NO_SHOW,
    AppointmentStatus.ARRIVED,
    AppointmentStatus.IN_SESSION,
}


def list_today(db: Session, user: CurrentUser) -> list[AppointmentOut]:
    """Today's appointments at the Institute, in order, cancelled ones left out."""
    _require_reception(db, user)
    appointments = scheduling.list_between(
        db, *day_window(_today(), scheduling.institute_time_zone())
    )
    audit.record_many(db, user.id, "reception.read", {a.patient_id for a in appointments})
    db.commit()
    return appointments


def list_day(db: Session, user: CurrentUser, day: date | None) -> list[AppointmentOut]:
    """One day's appointments, cancelled ones included, so reception can tell a patient who
    turns up that their session was called off. Defaults to today."""
    _require_reception(db, user)
    window = day_window(day or _today(), scheduling.institute_time_zone())
    appointments = scheduling.list_between(db, *window, include_cancelled=True)
    audit.record_many(db, user.id, "reception.read", {a.patient_id for a in appointments})
    db.commit()
    return appointments


def change_status(
    db: Session, user: CurrentUser, appointment_id: uuid.UUID, status: AppointmentStatus
) -> AppointmentOut:
    """Check-in, call-in, end of session or no-show, and their undos.

    Which changes a day allows (today, a past day, a later one) is scheduling's rule.
    """
    _require_reception(db, user)
    appointment = scheduling.set_status(db, appointment_id, status)
    audit.record(db, user.id, f"appointment.{status.value}", appointment.patient_id)
    db.commit()
    return appointment


def get_arrival_code(db: Session, user: CurrentUser) -> ArrivalCodeOut:
    """Today's code for the entrance tablet, made on the first request of the day."""
    _require_reception(db, user)
    today = _today()
    arrival = db.get(ArrivalCode, today)
    if arrival is None:
        db.add(ArrivalCode(day=today, code=secrets.token_urlsafe(6)))
        try:
            db.commit()
        except IntegrityError:  # another tablet made it at the same moment: use theirs
            db.rollback()
        arrival = db.get(ArrivalCode, today)
    return ArrivalCodeOut(day=arrival.day, code=arrival.code)


def report_my_arrival(db: Session, user: CurrentUser, data: ArrivalReport) -> MyArrival:
    """A patient at the entrance says they're here. Their next appointment today is flagged on
    the board; reception confirms it. Only with today's code, so not from home."""
    patient_id = (
        patients.get_patient_id_for_user(db, user.id) if user.role == Role.PATIENT else None
    )
    if patient_id is None:
        _deny(db, user, "appointment.arrival_report.denied", None)
    arrival = db.get(ArrivalCode, _today())
    if arrival is None or not hmac.compare_digest(arrival.code, data.code):
        raise ConflictError("This isn't today's code: scan the code at the entrance again")

    appointment = scheduling.report_patient_arrival(db, patient_id)
    audit.record(db, user.id, "appointment.arrival_report", patient_id)
    db.commit()
    return MyArrival(
        starts_at=appointment.starts_at,
        professional_name=appointment.professional_name,
        professional_discipline=appointment.professional_discipline,
        reported_at=appointment.patient_reported_at,
    )


def list_call_backs(db: Session, user: CurrentUser) -> list[CallBack]:
    """Patients who missed an appointment in the last 30 days, those with nothing booked
    first, then those who missed most. Unreachable patients are how people get lost.
    Each comes with the calls already made and whether they look lost to follow-up."""
    _require_reception(db, user)
    now = datetime.now(UTC)
    missed = scheduling.list_missed_since(db, now - CALL_BACK_WINDOW)
    by_patient: dict[uuid.UUID, list[AppointmentOut]] = {}
    for appointment in missed:
        by_patient.setdefault(appointment.patient_id, []).append(appointment)
    ids = set(by_patient)
    phones = patients.get_phones(db, ids)
    upcoming = scheduling.next_appointments(db, ids)
    attempts = _attempts_by_patient(db, ids)
    flags = _follow_up_flags(db, ids, attempts, upcoming, now)
    call_backs = [
        CallBack(
            patient_id=patient_id,
            patient_name=appointments[0].patient_name,
            phone=phones.get(patient_id),
            missed=len(appointments),
            last_missed_at=appointments[0].starts_at,
            next_appointment_at=upcoming.get(patient_id),
            attempts=attempts.get(patient_id, []),
            follow_up=flags.get(patient_id),
        )
        for patient_id, appointments in by_patient.items()
    ]
    call_backs.sort(key=lambda c: (c.next_appointment_at is not None, -c.missed))
    audit.record_many(db, user.id, "reception.call_backs.read", ids)
    audit.record_many(db, user.id, "call_attempt.read", ids)
    db.commit()
    return call_backs


def create_call_attempt(db: Session, user: CurrentUser, data: CallAttemptCreate) -> CallAttemptOut:
    """Log a call just made to a patient: reception for anyone, a coordinator for the patients
    in their care teams."""
    if not _can_call(db, user, data.patient_id):
        _deny(db, user, "call_attempt.create.denied", data.patient_id)
    if not patients.patient_exists(db, data.patient_id):
        raise NotFoundError("Patient not found")

    attempt = CallAttempt(
        patient_id=data.patient_id, called_by=user.id, outcome=data.outcome, note=data.note
    )
    db.add(attempt)
    audit.record(db, user.id, "call_attempt.create", data.patient_id)
    db.commit()
    return _attempts_out(db, [attempt])[0]


def list_call_attempts(
    db: Session, user: CurrentUser, patient_id: uuid.UUID
) -> list[CallAttemptOut]:
    """A patient's call history, newest first: reception, and the patient's care team."""
    if not _can_read_calls(db, user, patient_id):
        _deny(db, user, "call_attempt.read.denied", patient_id)

    attempts = _attempts_by_patient(db, {patient_id}).get(patient_id, [])
    audit.record(db, user.id, "call_attempt.read", patient_id)
    db.commit()
    return attempts


def list_lost_patients(db: Session, user: CurrentUser) -> list[LostPatient]:
    """The coordinator's patients who may be lost to follow-up, or were confirmed so, with the
    reasons and the calls made. Those still waiting for a decision come first."""
    if user.role != Role.COORDINATOR:
        _deny(db, user, "follow_up.read.denied", None)

    now = datetime.now(UTC)
    ids = set(care_team.patient_ids_for(db, user.id))
    upcoming = scheduling.next_appointments(db, ids)
    attempts = _attempts_by_patient(db, ids)
    history = _closed_appointments_by_patient(db, ids, now)
    flags = _follow_up_flags(db, ids, attempts, upcoming, now, history)
    flagged = set(flags)
    names = patients.get_names(db, flagged)
    phones = patients.get_phones(db, flagged)
    lost = [
        LostPatient(
            patient_id=patient_id,
            patient_name=names.get(patient_id, ""),
            phone=phones.get(patient_id),
            follow_up=flag,
            last_appointment_at=history[patient_id][0].starts_at if history[patient_id] else None,
            next_appointment_at=upcoming.get(patient_id),
            attempts=attempts.get(patient_id, []),
        )
        for patient_id, flag in flags.items()
    ]
    lost.sort(key=lambda p: (p.follow_up.status != FollowUpStatus.POSSIBLY_LOST, p.patient_name))
    audit.record_many(db, user.id, "follow_up.read", flagged)
    audit.record_many(db, user.id, "call_attempt.read", flagged)
    db.commit()
    return lost


def review_follow_up(
    db: Session, user: CurrentUser, data: FollowUpReviewCreate
) -> FollowUpReviewOut:
    """A coordinator in the patient's care team confirms they are lost to follow-up, or that
    they are back. "Back" clears the flag until a rule matches again on later events."""
    if user.role != Role.COORDINATOR or not care_team.is_in_care_team(db, user.id, data.patient_id):
        _deny(db, user, "follow_up.review.denied", data.patient_id)

    review = FollowUpReview(patient_id=data.patient_id, decision=data.decision, decided_by=user.id)
    db.add(review)
    audit.record(db, user.id, "follow_up.review", data.patient_id)
    db.commit()
    return FollowUpReviewOut(
        id=review.id,
        patient_id=review.patient_id,
        decision=review.decision,
        decided_at=_aware(review.decided_at),
    )


def _follow_up_flags(
    db: Session,
    patient_ids: set[uuid.UUID],
    attempts: dict[uuid.UUID, list[CallAttemptOut]],
    upcoming: dict[uuid.UUID, datetime],
    now: datetime,
    history: dict[uuid.UUID, list[AppointmentOut]] | None = None,
) -> dict[uuid.UUID, FollowUpFlag]:
    """Patients who look lost to follow-up, or whom a coordinator confirmed so.

    A coordinator's "back" decision only lets later events count, so the same old absences
    don't flag the patient again the next day.
    """
    if history is None:
        history = _closed_appointments_by_patient(db, patient_ids, now)
    reviews = _latest_reviews(db, patient_ids)
    flags: dict[uuid.UUID, FollowUpFlag] = {}
    for patient_id in patient_ids:
        review = reviews.get(patient_id)
        resumed_at = (
            _aware(review.decided_at)
            if review and review.decision == FollowUpDecision.RESUMED
            else None
        )
        reasons = _reasons(
            db,
            patient_id,
            history.get(patient_id, []),
            attempts.get(patient_id, []),
            upcoming.get(patient_id),
            resumed_at,
            now,
        )
        if review and review.decision == FollowUpDecision.CONFIRMED_LOST:
            flags[patient_id] = FollowUpFlag(
                status=FollowUpStatus.CONFIRMED_LOST,
                reasons=reasons,
                decided_at=_aware(review.decided_at),
                decided_by_name=_names(db, {review.decided_by}).get(review.decided_by),
            )
        elif reasons:
            flags[patient_id] = FollowUpFlag(status=FollowUpStatus.POSSIBLY_LOST, reasons=reasons)
    return flags


def _reasons(
    db: Session,
    patient_id: uuid.UUID,
    history: list[AppointmentOut],
    attempts: list[CallAttemptOut],
    next_at: datetime | None,
    resumed_at: datetime | None,
    now: datetime,
) -> list[FollowUpReason]:
    """Which of the lost-to-follow-up rules match. History and attempts are newest first."""
    after = resumed_at or datetime.min.replace(tzinfo=UTC)
    reasons: list[FollowUpReason] = []

    closed = [a for a in history if a.starts_at > after and a.status in CLOSED_STATUSES]
    latest = closed[:LOST_AFTER_MISSED_IN_A_ROW]
    if (
        next_at is None
        and len(latest) == LOST_AFTER_MISSED_IN_A_ROW
        and all(a.status == AppointmentStatus.NO_SHOW for a in latest)
    ):
        reasons.append(FollowUpReason.MISSED_IN_A_ROW)

    recent_calls = [a for a in attempts if a.called_at > after]
    unreached = 0
    for attempt in recent_calls:
        if attempt.outcome not in UNREACHED_OUTCOMES:
            if attempt.outcome == CallOutcome.DECLINED:
                reasons.append(FollowUpReason.DECLINED)
            break
        unreached += 1
    if unreached >= LOST_AFTER_UNANSWERED_CALLS:
        reasons.append(FollowUpReason.UNANSWERED_CALLS)

    quiet_since = now - LOST_AFTER_QUIET_PERIOD
    if (
        next_at is None
        and after <= quiet_since
        and not any(a.starts_at >= quiet_since for a in history)
        and any(a.status == AppointmentStatus.DONE for a in history)
        and pathways.get_open_pathway_id(db, patient_id) is not None
    ):
        reasons.append(FollowUpReason.NO_RECENT_APPOINTMENT)
    return reasons


def _closed_appointments_by_patient(
    db: Session, patient_ids: set[uuid.UUID], now: datetime
) -> dict[uuid.UUID, list[AppointmentOut]]:
    """Each patient's past appointments, cancelled ones left out, newest first."""
    by_patient: dict[uuid.UUID, list[AppointmentOut]] = {p: [] for p in patient_ids}
    if not patient_ids:
        return by_patient
    for appointment in scheduling.list_between(db, now - FOLLOW_UP_HISTORY, now):
        if appointment.patient_id in patient_ids:
            by_patient[appointment.patient_id].append(appointment)
    for appointments in by_patient.values():
        appointments.reverse()
    return by_patient


def _latest_reviews(db: Session, patient_ids: set[uuid.UUID]) -> dict[uuid.UUID, FollowUpReview]:
    if not patient_ids:
        return {}
    query = (
        select(FollowUpReview)
        .where(FollowUpReview.patient_id.in_(patient_ids))
        .order_by(FollowUpReview.decided_at)
    )
    # Ordered oldest first, so the newest decision per patient is the one kept.
    return {review.patient_id: review for review in db.scalars(query)}


def _attempts_by_patient(
    db: Session, patient_ids: set[uuid.UUID]
) -> dict[uuid.UUID, list[CallAttemptOut]]:
    if not patient_ids:
        return {}
    query = (
        select(CallAttempt)
        .where(CallAttempt.patient_id.in_(patient_ids))
        .order_by(CallAttempt.called_at.desc())
    )
    by_patient: dict[uuid.UUID, list[CallAttemptOut]] = defaultdict(list)
    for attempt in _attempts_out(db, list(db.scalars(query))):
        by_patient[attempt.patient_id].append(attempt)
    return by_patient


def _attempts_out(db: Session, attempts: list[CallAttempt]) -> list[CallAttemptOut]:
    names = _names(db, {a.called_by for a in attempts})
    return [
        CallAttemptOut(
            id=a.id,
            patient_id=a.patient_id,
            called_at=_aware(a.called_at),
            called_by_name=names.get(a.called_by, ""),
            outcome=a.outcome,
            note=a.note,
        )
        for a in attempts
    ]


def _names(db: Session, user_ids: set[uuid.UUID]) -> dict[uuid.UUID, str]:
    if not user_ids:
        return {}
    return {u.id: u.full_name for u in identity.get_users(db, list(user_ids))}


def _can_call(db: Session, user: CurrentUser, patient_id: uuid.UUID) -> bool:
    if user.role == Role.SECRETARY:
        return True
    if user.role == Role.COORDINATOR:
        return care_team.is_in_care_team(db, user.id, patient_id)
    return False


def _can_read_calls(db: Session, user: CurrentUser, patient_id: uuid.UUID) -> bool:
    if user.role == Role.SECRETARY:
        return True
    if user.role in care_team.CARE_ROLES:
        return care_team.is_in_care_team(db, user.id, patient_id)
    return False


def _aware(value: datetime) -> datetime:
    """SQLite hands back naive datetimes; they are stored in UTC."""
    return value if value.tzinfo else value.replace(tzinfo=UTC)


def _today() -> date:
    return datetime.now(scheduling.institute_time_zone()).date()


def _require_reception(db: Session, user: CurrentUser) -> None:
    if user.role not in RECEPTION_ROLES:
        audit.record(db, user.id, "reception.denied", None)
        db.commit()
        raise ForbiddenError("Only reception can use the reception board")


def _deny(db: Session, user: CurrentUser, action: str, patient_id: uuid.UUID | None) -> NoReturn:
    audit.record(db, user.id, action, patient_id)
    db.commit()
    raise ForbiddenError("You are not allowed to do this for this patient")
