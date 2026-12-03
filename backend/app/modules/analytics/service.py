"""De-identified indicators for the patient-experience dashboard.

Built only from other modules' totals (through their service.py); nothing here can point to
one patient. Any count or average over fewer than MIN_GROUP_SIZE patients is hidden: in a small
team, "one absence" or "one respondent" can be enough to tell who.
"""

from collections import defaultdict
from datetime import UTC, datetime, timedelta, tzinfo
from statistics import mean, median

from sqlalchemy.orm import Session

from app.errors import ForbiddenError
from app.modules.analytics.schemas import (
    Attendance,
    Dashboard,
    DimensionChange,
    DisciplineAttendance,
    MilestoneDelay,
    MonthlyAttendance,
    MonthlyScore,
    PathwayCounts,
    PathwayIndicators,
    PathwayQualityOfLife,
    QuestionAverage,
    Satisfaction,
    SelfAssessment,
    SessionSatisfaction,
)
from app.modules.identity_access import service as identity
from app.modules.identity_access.service import CurrentUser, Role
from app.modules.pathways import service as pathways
from app.modules.pathways.service import MilestoneKind, PathwayStatus
from app.modules.questionnaires import service as questionnaires
from app.modules.scheduling import service as scheduling
from app.modules.scheduling.service import AppointmentStatus

# The brief asks for dashboards for professionals; admins see the same de-identified view.
DASHBOARD_ROLES = {Role.PROFESSIONAL, Role.COORDINATOR, Role.ADMIN}
# The smallest group an average is shown for (see the module docstring).
MIN_GROUP_SIZE = 5
ATTENDANCE_WINDOW = timedelta(days=90)
QUALITY_OF_LIFE_MONTHS = 12
# Months of no-show rates in the pathway indicators, this one included.
ATTENDANCE_MONTHS = 6
# Assumption, to confirm with the Institute (V-56): the pathway's quality of life is the
# milestone self-assessment averaged over its five dimensions, compared between intake and the
# latest milestone after it, taken in this order of preference.
LATEST_MILESTONES = (MilestoneKind.FINAL, MilestoneKind.REVIEW)
SEEN = {AppointmentStatus.DONE, AppointmentStatus.NO_SHOW}


def get_dashboard(db: Session, user: CurrentUser) -> Dashboard:
    if user.role not in DASHBOARD_ROLES:
        raise ForbiddenError("Only care staff and admins see the dashboard")
    now = datetime.now(UTC)
    return Dashboard(
        generated_at=now,
        min_group_size=MIN_GROUP_SIZE,
        active_pathways=pathways.count_open(db),
        attendance=_attendance(db, now),
        quality_of_life=_quality_of_life(db, now),
        satisfaction=_satisfaction(db),
        self_assessment=_self_assessment(db),
        session_satisfaction=_session_satisfaction(db),
        pathway_indicators=_pathway_indicators(db, now),
    )


def _attendance(db: Session, now: datetime) -> Attendance:
    since = now - ATTENDANCE_WINDOW
    counts = scheduling.count_by_status(db, since, now)
    done = counts.get(AppointmentStatus.DONE, 0)
    no_show = counts.get(AppointmentStatus.NO_SHOW, 0)
    seen = done + no_show
    # The group is the patients, not the appointments: five no-shows by one patient are
    # still one patient.
    patients = scheduling.count_patients_with_status(
        db, since, now, {AppointmentStatus.DONE, AppointmentStatus.NO_SHOW}
    )
    return Attendance(
        since=since.date(),
        done=_count(patients, done),
        no_show=_count(patients, no_show),
        no_show_rate=_shown(patients, no_show / seen * 100 if seen else None),
    )


def _quality_of_life(db: Session, now: datetime) -> list[MonthlyScore]:
    """The last QUALITY_OF_LIFE_MONTHS months, this one included."""
    months_back = now.year * 12 + now.month - QUALITY_OF_LIFE_MONTHS
    first_month = f"{months_back // 12:04d}-{months_back % 12 + 1:02d}"
    return [
        MonthlyScore(
            period=period, respondents=_count(count, count), average=_shown(count, average)
        )
        for period, count, average in questionnaires.monthly_quality_of_life(db, first_month)
    ]


def _satisfaction(db: Session) -> Satisfaction:
    answers = questionnaires.satisfaction_answers(db)
    count = len(answers)
    questions = questionnaires.QUESTIONNAIRES[questionnaires.Instrument.SATISFACTION].questions
    by_question = [
        QuestionAverage(
            question=question.text,
            average=_shown(count, _out_of_100([a[question.id] for a in answers])),
        )
        for question in questions
    ]
    overall = _out_of_100([value for a in answers for value in a.values()])
    return Satisfaction(
        respondents=_count(count, count), average=_shown(count, overall), by_question=by_question
    )


def _self_assessment(db: Session) -> SelfAssessment:
    count, changes = pathways.average_self_assessment_change(db)
    return SelfAssessment(
        pathways=_count(count, count),
        by_dimension=[
            DimensionChange(dimension=dimension, average_change=_shown(count, change))
            for dimension, change in changes.items()
        ],
    )


def _session_satisfaction(db: Session) -> SessionSatisfaction:
    patient_count, values = questionnaires.session_satisfaction(db)
    return SessionSatisfaction(
        patients=_count(patient_count, patient_count),
        ratings=_count(patient_count, len(values)),
        average=_shown(patient_count, _out_of_100(values)),
    )


def _pathway_indicators(db: Session, now: datetime) -> PathwayIndicators:
    """How pathways progress and how often sessions are missed, for the monthly review of
    the Institute's method. Built from pathway dates and appointment statuses only."""
    outlines = pathways.list_pathway_outlines(db)
    first_opened = min((_aware(o.opened_at) for o in outlines), default=None)
    zone = scheduling.institute_time_zone()
    attendance_since, periods = _attendance_months(now.astimezone(zone))
    seen = [a for a in scheduling.list_between(db, attendance_since, now) if a.status in SEEN]
    by_month = _attendance_by_month(seen, periods, zone)
    by_discipline, hidden = _attendance_by_discipline(db, seen)
    return PathwayIndicators(
        since=first_opened.date() if first_opened else None,
        pathways=_pathway_counts(outlines),
        intake_to_review=_milestone_delay(outlines, MilestoneKind.INTAKE, MilestoneKind.REVIEW),
        review_to_final=_milestone_delay(outlines, MilestoneKind.REVIEW, MilestoneKind.FINAL),
        quality_of_life=_pathway_quality_of_life(outlines),
        attendance_since=attendance_since.date(),
        attendance_by_month=by_month,
        attendance_by_discipline=by_discipline,
        hidden_disciplines=hidden,
    )


def _pathway_counts(outlines: list[pathways.PathwayOutline]) -> PathwayCounts:
    closed = [o for o in outlines if o.status == PathwayStatus.CLOSED]
    patients = len({o.patient_id for o in closed})
    with_final = sum(MilestoneKind.FINAL in o.milestone_dates for o in closed)
    return PathwayCounts(
        open=len(outlines) - len(closed),
        closed=len(closed),
        closed_patients=_count(patients, patients),
        closed_with_final_rate=_shown(patients, with_final / len(closed) * 100 if closed else None),
    )


def _milestone_delay(
    outlines: list[pathways.PathwayOutline], start: MilestoneKind, end: MilestoneKind
) -> MilestoneDelay:
    both = [o for o in outlines if start in o.milestone_dates and end in o.milestone_dates]
    days = [
        (_aware(o.milestone_dates[end]) - _aware(o.milestone_dates[start])).total_seconds() / 86400
        for o in both
    ]
    patients = len({o.patient_id for o in both})
    return MilestoneDelay(
        patients=_count(patients, patients),
        median_days=_shown(patients, median(days) if days else None),
    )


def _pathway_quality_of_life(outlines: list[pathways.PathwayOutline]) -> PathwayQualityOfLife:
    pairs: list[tuple[float, float]] = []
    patient_ids = set()
    for outline in outlines:
        intake = outline.self_assessments.get(MilestoneKind.INTAKE)
        latest = next(
            (
                outline.self_assessments[k]
                for k in LATEST_MILESTONES
                if k in outline.self_assessments
            ),
            None,
        )
        if intake and latest:
            pairs.append((mean(intake), mean(latest)))
            patient_ids.add(outline.patient_id)
    patients = len(patient_ids)
    improved = sum(latest > intake for intake, latest in pairs)
    return PathwayQualityOfLife(
        patients=_count(patients, patients),
        intake_average=_shown(patients, mean(p[0] for p in pairs) if pairs else None),
        latest_average=_shown(patients, mean(p[1] for p in pairs) if pairs else None),
        improved_rate=_shown(patients, improved / len(pairs) * 100 if pairs else None),
    )


def _attendance_months(local_now: datetime) -> tuple[datetime, list[str]]:
    """The last ATTENDANCE_MONTHS calendar months on the Institute's clock, this one included:
    when the first one starts (in UTC) and their "2026-07" names."""
    first = local_now.year * 12 + local_now.month - ATTENDANCE_MONTHS
    periods = [f"{m // 12:04d}-{m % 12 + 1:02d}" for m in range(first, first + ATTENDANCE_MONTHS)]
    start = datetime(first // 12, first % 12 + 1, 1, tzinfo=local_now.tzinfo)
    return start.astimezone(UTC), periods


def _attendance_by_month(
    seen: list[scheduling.AppointmentOut], periods: list[str], zone: tzinfo
) -> list[MonthlyAttendance]:
    by_period = defaultdict(list)
    for appointment in seen:
        by_period[appointment.starts_at.astimezone(zone).strftime("%Y-%m")].append(appointment)
    months = []
    for period in periods:
        patients, total, missed = _tally(by_period[period])
        months.append(
            MonthlyAttendance(
                period=period,
                patients=_count(patients, patients),
                appointments=_count(patients, total),
                no_show_rate=_shown(patients, missed / total * 100 if total else None),
            )
        )
    return months


def _attendance_by_discipline(
    db: Session, appointments: list[scheduling.AppointmentOut]
) -> tuple[list[DisciplineAttendance], int]:
    """No-show rates per practitioner discipline; disciplines with too few patients are left
    out and only counted, so a small discipline can't be told apart."""
    staff_ids = list({a.professional_id for a in appointments})
    disciplines = (
        {u.id: u.discipline for u in identity.get_users(db, staff_ids)} if staff_ids else {}
    )
    by_discipline = defaultdict(list)
    for appointment in appointments:
        by_discipline[disciplines.get(appointment.professional_id)].append(appointment)
    shown, hidden = [], 0
    for discipline, group in by_discipline.items():
        patients, total, missed = _tally(group)
        if patients < MIN_GROUP_SIZE:
            hidden += 1
            continue
        shown.append(
            DisciplineAttendance(
                discipline=discipline,
                patients=patients,
                appointments=total,
                no_show_rate=round(missed / total * 100, 1),
            )
        )
    shown.sort(key=lambda d: (-d.appointments, d.discipline or ""))
    return shown, hidden


def _tally(appointments: list[scheduling.AppointmentOut]) -> tuple[int, int, int]:
    """Different patients, done-or-missed appointments, and missed ones."""
    patients = len({a.patient_id for a in appointments})
    missed = sum(a.status == AppointmentStatus.NO_SHOW for a in appointments)
    return patients, len(appointments), missed


def _aware(value: datetime) -> datetime:
    """SQLite (tests, local runs) returns naive datetimes; they are stored in UTC."""
    return value if value.tzinfo else value.replace(tzinfo=UTC)


def _out_of_100(values: list[int]) -> float | None:
    """0–4 answers as a 0–100 score, like the questionnaires' own scores."""
    return mean(values) / 4 * 100 if values else None


def _count(group_size: int, value: int) -> int | None:
    """The count, or None when the group is too small to stay anonymous."""
    return value if group_size >= MIN_GROUP_SIZE else None


def _shown(group_size: int, value: float | None) -> float | None:
    """The value, rounded, or None when the group is too small to stay anonymous."""
    if value is None or group_size < MIN_GROUP_SIZE:
        return None
    return round(value, 1)
