"""The ~6-month care pathway: opened by a coordinator, with intake, review and final review.

Access policy:
- coordinator in the patient's care team → open and close the pathway, record milestones,
                                           resolve flagged needs
- professional or coordinator in the team → read the patient's pathways, notes included, and
                                           flag a new need to the referent coordinator
- patient                                → their own pathways, without the coordinator's notes
- secretary, admin                       → no access (clinical data)

Messages: one conversation per patient with their care team. The patient and every member
of the team read and write it; nobody else does. Reading and writing are audited.

Concertation (the weekly coordination meeting and RCT, which discuss patient files):
- coordinator                             → plan meetings, mark them held
- coordinator in the patient's care team  → record the outcome of the patient's item
- professional or coordinator in the team → see the patient's items, propose the patient
                                            with a reason, withdraw their own proposal
- everyone else                           → no access; items about patients outside the
                                            reader's care teams are only counted
"""

import uuid
from collections import defaultdict
from datetime import UTC, date, datetime, timedelta
from typing import NoReturn
from zoneinfo import ZoneInfo

from sqlalchemy import and_, func, select
from sqlalchemy.orm import Session, aliased

from app import audit
from app.config import get_settings
from app.errors import AppError, ConflictError, ForbiddenError, NotFoundError
from app.modules.care_team import service as care_team
from app.modules.identity_access import service as identity
from app.modules.identity_access.service import CurrentUser, Role
from app.modules.notifications import service as notifications
from app.modules.notifications.models import Template
from app.modules.pathways.models import (
    AssessmentScore,
    AssessmentTest,
    CarePathway,
    ConcertationItem,
    ConcertationMeeting,
    MeetingStatus,
    Message,
    MilestoneKind,
    PathwayMilestone,
    PathwayNeed,
    PathwayStatus,
    Task,
    TaskStatus,
)
from app.modules.pathways.schemas import (
    AssessmentOut,
    AssessmentRecord,
    Assignee,
    ConcertationBoard,
    ConcertationItemOut,
    ConcertationOutcome,
    ConcertationProposal,
    MeetingCreate,
    MeetingOut,
    MeetingRef,
    MeetingSuggestion,
    MessageCreate,
    MessageOut,
    Milestone,
    MilestoneCreate,
    NeedCreate,
    NeedOut,
    PathwayOpen,
    PathwayOut,
    PathwayOutline,
    PathwaySummary,
    PatientConcertations,
    PatientMilestone,
    PatientPathway,
    TaskCreate,
    TaskOut,
)
from app.modules.patients import service as patients

CARE_ROLES = {Role.PROFESSIONAL, Role.COORDINATOR}
# Who works with tasks: reception and the care staff. Admins manage the platform, not care.
TASK_ROLES = {Role.SECRETARY, Role.PROFESSIONAL, Role.COORDINATOR}
# Finished tasks stay on the board this long, then only the open ones show.
DONE_TASKS_SHOWN = timedelta(days=14)
# Every practitioner in the patient's care team sees all the scores.
MILESTONE_ORDER = [MilestoneKind.INTAKE, MilestoneKind.REVIEW, MilestoneKind.FINAL]
DIMENSIONS = ("physical", "psychological", "emotional", "sexual", "socio_professional")
# As described by the coordinators: a review around 3 months and a final review around 6.
DUE_AFTER_OPENING = {
    MilestoneKind.INTAKE: timedelta(0),
    MilestoneKind.REVIEW: timedelta(days=91),
    MilestoneKind.FINAL: timedelta(days=182),
}


def open_pathway(db: Session, user: CurrentUser, data: PathwayOpen) -> PathwayOut:
    """The coordinator who opens the pathway becomes the patient's referent."""
    if not _is_team_coordinator(db, user, data.patient_id):
        _deny(db, user, "pathway.open.denied", data.patient_id)
    open_query = select(CarePathway.id).where(
        CarePathway.patient_id == data.patient_id, CarePathway.status == PathwayStatus.OPEN
    )
    if db.scalar(open_query) is not None:
        raise ConflictError("This patient already has an open pathway")

    pathway = CarePathway(
        patient_id=data.patient_id, coordinator_id=user.id, opened_at=datetime.now(UTC)
    )
    db.add(pathway)
    audit.record(db, user.id, "pathway.open", data.patient_id)
    db.commit()
    return _to_out(db, [pathway])[0]


def record_milestone(
    db: Session, user: CurrentUser, pathway_id: uuid.UUID, data: MilestoneCreate
) -> PathwayOut:
    pathway = _get(db, pathway_id)
    if not _is_team_coordinator(db, user, pathway.patient_id):
        _deny(db, user, "pathway.milestone.denied", pathway.patient_id)
    if pathway.status != PathwayStatus.OPEN:
        raise ConflictError("This pathway is closed")
    recorded = {m.kind for m in _milestones_by_pathway(db, [pathway.id])[pathway.id]}
    if data.kind in recorded:
        raise ConflictError("This milestone is already recorded")
    if data.kind != MilestoneKind.INTAKE and MilestoneKind.INTAKE not in recorded:
        raise ConflictError("Record the intake first")

    milestone = PathwayMilestone(
        pathway_id=pathway.id,
        recorded_at=datetime.now(UTC),
        recorded_by=user.id,
        **data.model_dump(),
    )
    db.add(milestone)
    audit.record(db, user.id, f"pathway.{data.kind.value}", pathway.patient_id)
    db.commit()
    return _to_out(db, [pathway])[0]


def close_pathway(db: Session, user: CurrentUser, pathway_id: uuid.UUID) -> PathwayOut:
    pathway = _get(db, pathway_id)
    if not _is_team_coordinator(db, user, pathway.patient_id):
        _deny(db, user, "pathway.close.denied", pathway.patient_id)
    if pathway.status == PathwayStatus.CLOSED:
        raise ConflictError("This pathway is already closed")

    pathway.status = PathwayStatus.CLOSED
    pathway.closed_at = datetime.now(UTC)
    audit.record(db, user.id, "pathway.close", pathway.patient_id)
    db.commit()
    return _to_out(db, [pathway])[0]


def list_patient_pathways(
    db: Session, user: CurrentUser, patient_id: uuid.UUID
) -> list[PathwayOut]:
    """Newest first. For the patient's care team."""
    if user.role not in CARE_ROLES or not care_team.is_in_care_team(db, user.id, patient_id):
        _deny(db, user, "pathway.read.denied", patient_id)

    pathways = _pathways_of(db, patient_id)
    audit.record(db, user.id, "pathway.read", patient_id)
    db.commit()
    return _to_out(db, pathways)


def list_my_pathways(db: Session, user: CurrentUser) -> list[PatientPathway]:
    """A patient's own pathways, newest first, without the coordinator's notes."""
    if user.role != Role.PATIENT:
        raise ForbiddenError("Only patients have their own pathway")
    patient_id = patients.get_patient_id_for_user(db, user.id)
    if patient_id is None:
        return []

    pathways = _to_out(db, _pathways_of(db, patient_id))
    audit.record(db, user.id, "pathway.read", patient_id)
    db.commit()
    return [
        PatientPathway(
            **p.model_dump(include={"id", "coordinator_name", "status", "opened_at", "closed_at"}),
            milestones=[PatientMilestone.model_validate(m.model_dump()) for m in p.milestones],
        )
        for p in pathways
    ]


def list_led_pathways(db: Session, user: CurrentUser) -> list[PathwaySummary]:
    """The open pathways a coordinator leads, with the next milestone and when it's due."""
    if user.role != Role.COORDINATOR:
        raise ForbiddenError("Only coordinators lead pathways")

    query = select(CarePathway).where(
        CarePathway.coordinator_id == user.id, CarePathway.status == PathwayStatus.OPEN
    )
    pathways = list(db.scalars(query.order_by(CarePathway.opened_at)))
    milestones = _milestones_by_pathway(db, [p.id for p in pathways])
    names = patients.get_names(db, {p.patient_id for p in pathways})
    audit.record_many(db, user.id, "pathway.list", {p.patient_id for p in pathways})
    db.commit()
    return [_summary(p, milestones[p.id], names.get(p.patient_id, "")) for p in pathways]


# The highest value each test can take, and its bands as (lowest score, name), from the
# interpretation printed in the Institute's assessment report.
TEST_MAXIMUM = {
    AssessmentTest.K10: 50,
    AssessmentTest.MNA_SCREENING: 14,
    AssessmentTest.MARSHALL: 8,
    AssessmentTest.SITTING_HOURS: 24,
    AssessmentTest.BALANCE_RIGHT: 30,
    AssessmentTest.BALANCE_LEFT: 30,
    AssessmentTest.SIT_TO_STAND: 60,
    AssessmentTest.HANDGRIP: 100,
}
TEST_MINIMUM = {AssessmentTest.K10: 10}
TEST_BANDS = {
    AssessmentTest.K10: [(10, "well"), (20, "mild"), (25, "moderate"), (30, "severe")],
    AssessmentTest.MNA_SCREENING: [(0, "malnourished"), (8, "at_risk"), (12, "normal")],
    AssessmentTest.MARSHALL: [(0, "insufficiently_active"), (4, "sufficiently_active")],
    AssessmentTest.SITTING_HOURS: [(0, "low"), (3, "moderate"), (7.01, "high")],
}


def record_assessment(
    db: Session, user: CurrentUser, pathway_id: uuid.UUID, data: AssessmentRecord
) -> AssessmentOut:
    """A care-team member records a test of the assessment day; the coach Marshall and the
    physical tests, the dietitian MNA, the psychologist K10. Recording it again replaces it."""
    pathway = _get(db, pathway_id)
    if user.role not in CARE_ROLES or not care_team.is_in_care_team(
        db, user.id, pathway.patient_id
    ):
        _deny(db, user, "assessment.record.denied", pathway.patient_id)
    if pathway.status != PathwayStatus.OPEN:
        raise ConflictError("This pathway is closed")
    low, high = TEST_MINIMUM.get(data.test, 0), TEST_MAXIMUM[data.test]
    if not low <= data.value <= high:
        raise AppError(f"This test's score is between {low} and {high}")
    query = select(AssessmentScore).where(
        AssessmentScore.pathway_id == pathway.id,
        AssessmentScore.kind == data.kind,
        AssessmentScore.test == data.test,
    )
    score = db.scalar(query.with_for_update())
    if score is None:
        score = AssessmentScore(pathway_id=pathway.id, kind=data.kind, test=data.test)
        db.add(score)
    score.value = data.value
    score.recorded_by = user.id
    score.recorded_at = datetime.now(UTC)
    audit.record(db, user.id, "assessment.record", pathway.patient_id)
    db.commit()
    return _assessments_out(db, [score])[0]


def list_patient_assessments(
    db: Session, user: CurrentUser, patient_id: uuid.UUID
) -> list[AssessmentOut]:
    """Every test result of the patient's current or latest pathway, for their care team."""
    if user.role not in CARE_ROLES or not care_team.is_in_care_team(db, user.id, patient_id):
        _deny(db, user, "assessment.read.denied", patient_id)
    pathways = _pathways_of(db, patient_id)
    scores = (
        list(
            db.scalars(select(AssessmentScore).where(AssessmentScore.pathway_id == pathways[0].id))
        )
        if pathways
        else []
    )
    audit.record(db, user.id, "assessment.read", patient_id)
    db.commit()
    return _assessments_out(db, scores)


def band_of(test: AssessmentTest, value: float) -> str | None:
    """The band a score falls in, or None for a test without bands."""
    band = None
    for lowest, name in TEST_BANDS.get(test, []):
        if value >= lowest:
            band = name
    return band


def raise_need(db: Session, user: CurrentUser, pathway_id: uuid.UUID, data: NeedCreate) -> NeedOut:
    """A practitioner in the team tells the referent coordinator about a new need."""
    pathway = _get(db, pathway_id)
    if user.role not in CARE_ROLES or not care_team.is_in_care_team(
        db, user.id, pathway.patient_id
    ):
        _deny(db, user, "pathway.need.denied", pathway.patient_id)
    if pathway.status != PathwayStatus.OPEN:
        raise ConflictError("This pathway is closed")

    need = PathwayNeed(
        pathway_id=pathway.id, raised_by=user.id, raised_at=datetime.now(UTC), note=data.note
    )
    db.add(need)
    audit.record(db, user.id, "pathway.need", pathway.patient_id)
    db.commit()
    return _needs_out(db, [(need, pathway)])[0]


def list_open_needs(db: Session, user: CurrentUser) -> list[NeedOut]:
    """A coordinator's inbox: unresolved needs on the pathways they lead, oldest first."""
    if user.role != Role.COORDINATOR:
        raise ForbiddenError("Only coordinators receive flagged needs")

    query = (
        select(PathwayNeed, CarePathway)
        .join(CarePathway, PathwayNeed.pathway_id == CarePathway.id)
        .where(CarePathway.coordinator_id == user.id, PathwayNeed.resolved_at.is_(None))
        .order_by(PathwayNeed.raised_at)
    )
    rows = [(need, pathway) for need, pathway in db.execute(query)]
    audit.record_many(db, user.id, "pathway.need.list", {p.patient_id for _, p in rows})
    db.commit()
    return _needs_out(db, rows)


def resolve_need(db: Session, user: CurrentUser, need_id: uuid.UUID) -> NeedOut:
    need = db.get(PathwayNeed, need_id)
    if need is None:
        raise NotFoundError("Need not found")
    pathway = _get(db, need.pathway_id)
    if not _is_team_coordinator(db, user, pathway.patient_id):
        _deny(db, user, "pathway.need.resolve.denied", pathway.patient_id)
    if need.resolved_at is not None:
        raise ConflictError("This need is already resolved")

    need.resolved_at = datetime.now(UTC)
    need.resolved_by = user.id
    audit.record(db, user.id, "pathway.need.resolve", pathway.patient_id)
    db.commit()
    return _needs_out(db, [(need, pathway)])[0]


def _needs_out(db: Session, rows: list[tuple[PathwayNeed, CarePathway]]) -> list[NeedOut]:
    """Add patient and practitioner names with two queries in total."""
    patient_names = patients.get_names(db, {p.patient_id for _, p in rows})
    staff_ids = list({n.raised_by for n, _ in rows})
    staff_names = {u.id: u.full_name for u in identity.get_users(db, staff_ids)} if rows else {}
    return [
        NeedOut(
            id=need.id,
            pathway_id=pathway.id,
            patient_id=pathway.patient_id,
            patient_name=patient_names.get(pathway.patient_id, ""),
            raised_by_name=staff_names.get(need.raised_by, ""),
            raised_at=need.raised_at,
            note=need.note,
            resolved_at=need.resolved_at,
        )
        for need, pathway in rows
    ]


def list_messages(db: Session, user: CurrentUser, patient_id: uuid.UUID) -> list[MessageOut]:
    """The patient's conversation with their care team, oldest first."""
    if not _in_conversation(db, user, patient_id):
        _deny(db, user, "message.read.denied", patient_id)
    messages = list(
        db.scalars(
            select(Message).where(Message.patient_id == patient_id).order_by(Message.sent_at)
        )
    )
    audit.record(db, user.id, "message.read", patient_id)
    db.commit()
    return _messages_out(db, patient_id, messages)


def send_message(
    db: Session, user: CurrentUser, patient_id: uuid.UUID, data: MessageCreate
) -> MessageOut:
    """The patient's message reaches the whole team; a team member's reaches the patient."""
    if not _in_conversation(db, user, patient_id):
        _deny(db, user, "message.send.denied", patient_id)
    message = Message(patient_id=patient_id, sender_id=user.id, body=data.body)
    db.add(message)
    db.flush()
    audit.record(db, user.id, "message.send", patient_id)
    recipients = (
        care_team.member_ids(db, patient_id)
        if user.role == Role.PATIENT
        else [patients.get_user_id_for_patient(db, patient_id)]
    )
    notifications.notify(db, recipients, Template.MESSAGE_RECEIVED, patient_id)
    db.commit()
    return _messages_out(db, patient_id, [message])[0]


def list_my_messages(db: Session, user: CurrentUser) -> list[MessageOut]:
    return list_messages(db, user, _own_patient_id(db, user))


def send_my_message(db: Session, user: CurrentUser, data: MessageCreate) -> MessageOut:
    return send_message(db, user, _own_patient_id(db, user), data)


def get_open_pathway_id(db: Session, patient_id: uuid.UUID) -> uuid.UUID | None:
    """For other modules: the patient's open pathway, if any. No access check."""
    query = select(CarePathway.id).where(
        CarePathway.patient_id == patient_id, CarePathway.status == PathwayStatus.OPEN
    )
    return db.scalar(query)


def get_last_closed_pathway_id(db: Session, patient_id: uuid.UUID) -> uuid.UUID | None:
    """For other modules: the patient's most recently closed pathway. No access check."""
    query = (
        select(CarePathway.id)
        .where(CarePathway.patient_id == patient_id, CarePathway.status == PathwayStatus.CLOSED)
        .order_by(CarePathway.closed_at.desc())
        .limit(1)
    )
    return db.scalar(query)


def count_open(db: Session) -> int:
    """For analytics: how many pathways are open."""
    query = select(func.count()).where(CarePathway.status == PathwayStatus.OPEN)
    return db.scalar(query.select_from(CarePathway)) or 0


def average_self_assessment_change(db: Session) -> tuple[int, dict[str, float | None]]:
    """For analytics: over pathways with both an intake and a final review, the average change
    per dimension (final minus intake), in one query. Totals only."""
    intake, final = aliased(PathwayMilestone), aliased(PathwayMilestone)
    query = (
        select(
            func.count(),
            *(func.avg(getattr(final, d) - getattr(intake, d)) for d in DIMENSIONS),
        )
        .select_from(intake)
        .join(final, and_(final.pathway_id == intake.pathway_id, final.kind == MilestoneKind.FINAL))
        .where(intake.kind == MilestoneKind.INTAKE)
    )
    count, *averages = db.execute(query).one()
    return count, {
        d: round(float(a), 2) if a is not None else None
        for d, a in zip(DIMENSIONS, averages, strict=True)
    }


def list_pathway_outlines(db: Session) -> list[PathwayOutline]:
    """For analytics: every pathway's dates and milestone self-assessments, in two queries.
    No access check and no audit: the caller only shows de-identified totals."""
    pathways = list(db.scalars(select(CarePathway)))
    milestones = _milestones_by_pathway(db, [p.id for p in pathways])
    return [
        PathwayOutline(
            patient_id=p.patient_id,
            status=p.status,
            opened_at=p.opened_at,
            closed_at=p.closed_at,
            milestone_dates={m.kind: m.recorded_at for m in milestones.get(p.id, [])},
            self_assessments={
                m.kind: [getattr(m, d) for d in DIMENSIONS] for m in milestones.get(p.id, [])
            },
        )
        for p in pathways
    ]


def _summary(
    pathway: CarePathway, milestones: list[PathwayMilestone], patient_name: str
) -> PathwaySummary:
    recorded = {m.kind for m in milestones}
    next_kind = next((k for k in MILESTONE_ORDER if k not in recorded), None)
    due = pathway.opened_at + DUE_AFTER_OPENING[next_kind] if next_kind else None
    return PathwaySummary(
        id=pathway.id,
        patient_id=pathway.patient_id,
        patient_name=patient_name,
        opened_at=pathway.opened_at,
        next_milestone=next_kind,
        next_due_on=due.date() if due else None,
    )


def _in_conversation(db: Session, user: CurrentUser, patient_id: uuid.UUID) -> bool:
    if user.role == Role.PATIENT:
        return patients.get_patient_id_for_user(db, user.id) == patient_id
    return user.role in CARE_ROLES and care_team.is_in_care_team(db, user.id, patient_id)


def _own_patient_id(db: Session, user: CurrentUser) -> uuid.UUID:
    patient_id = (
        patients.get_patient_id_for_user(db, user.id) if user.role == Role.PATIENT else None
    )
    if patient_id is None:
        raise NotFoundError("No patient record is linked to this account")
    return patient_id


def _messages_out(db: Session, patient_id: uuid.UUID, messages: list[Message]) -> list[MessageOut]:
    """Only the patient and their care team write here, so a sender who isn't a staff
    account is the patient."""
    sender_ids = list({m.sender_id for m in messages})
    staff = {
        u.id: u.full_name
        for u in (identity.get_users(db, sender_ids) if sender_ids else [])
        if u.role != Role.PATIENT
    }
    patient_name = patients.get_names(db, {patient_id}).get(patient_id, "")
    return [
        MessageOut(
            id=m.id,
            patient_id=m.patient_id,
            sender_id=m.sender_id,
            sender_name=staff.get(m.sender_id, patient_name),
            from_patient=m.sender_id not in staff,
            body=m.body,
            sent_at=m.sent_at if m.sent_at.tzinfo else m.sent_at.replace(tzinfo=UTC),
        )
        for m in messages
    ]


def _assessments_out(db: Session, scores: list[AssessmentScore]) -> list[AssessmentOut]:
    ids = list({s.recorded_by for s in scores})
    names = {u.id: u.full_name for u in identity.get_users(db, ids)} if ids else {}
    order = {kind: i for i, kind in enumerate(MILESTONE_ORDER)}
    tests = list(AssessmentTest)
    return [
        AssessmentOut(
            kind=s.kind,
            test=s.test,
            value=s.value,
            band=band_of(s.test, s.value),
            recorded_by_name=names.get(s.recorded_by, ""),
            recorded_at=s.recorded_at
            if s.recorded_at.tzinfo
            else s.recorded_at.replace(tzinfo=UTC),
        )
        for s in sorted(scores, key=lambda s: (tests.index(s.test), order[s.kind]))
    ]


def _is_team_coordinator(db: Session, user: CurrentUser, patient_id: uuid.UUID) -> bool:
    return user.role == Role.COORDINATOR and care_team.is_in_care_team(db, user.id, patient_id)


def _pathways_of(db: Session, patient_id: uuid.UUID) -> list[CarePathway]:
    query = select(CarePathway).where(CarePathway.patient_id == patient_id)
    return list(db.scalars(query.order_by(CarePathway.opened_at.desc())))


def _milestones_by_pathway(
    db: Session, pathway_ids: list[uuid.UUID]
) -> dict[uuid.UUID, list[PathwayMilestone]]:
    """All milestones of these pathways in one query, in pathway order."""
    by_pathway: dict[uuid.UUID, list[PathwayMilestone]] = defaultdict(list)
    if pathway_ids:
        query = select(PathwayMilestone).where(PathwayMilestone.pathway_id.in_(pathway_ids))
        for milestone in db.scalars(query):
            by_pathway[milestone.pathway_id].append(milestone)
    for milestones in by_pathway.values():
        milestones.sort(key=lambda m: MILESTONE_ORDER.index(m.kind))
    return by_pathway


def _to_out(db: Session, pathways: list[CarePathway]) -> list[PathwayOut]:
    milestones = _milestones_by_pathway(db, [p.id for p in pathways])
    coordinator_ids = list({p.coordinator_id for p in pathways})
    names = {u.id: u.full_name for u in identity.get_users(db, coordinator_ids)} if pathways else {}
    return [
        PathwayOut(
            id=p.id,
            patient_id=p.patient_id,
            coordinator_id=p.coordinator_id,
            coordinator_name=names.get(p.coordinator_id, ""),
            status=p.status,
            opened_at=p.opened_at,
            closed_at=p.closed_at,
            milestones=[Milestone.model_validate(m) for m in milestones[p.id]],
        )
        for p in pathways
    ]


def _get(db: Session, pathway_id: uuid.UUID) -> CarePathway:
    pathway = db.get(CarePathway, pathway_id)
    if pathway is None:
        raise NotFoundError("Pathway not found")
    return pathway


# --- tasks -----------------------------------------------------------------


def list_assignees(db: Session, user: CurrentUser) -> list[Assignee]:
    """Reception, practitioners and coordinators, to give a task to."""
    _check_task_role(user)
    ids = [uid for role in TASK_ROLES for uid in identity.list_ids_with_role(db, role)]
    people = sorted(identity.get_users(db, ids), key=lambda u: u.full_name)
    return [
        Assignee(id=u.id, full_name=u.full_name, role=u.role.value, discipline=u.discipline)
        for u in people
    ]


def create_task(db: Session, user: CurrentUser, data: TaskCreate) -> TaskOut:
    """Both the creator and the assignee must be allowed to handle the patient, if any."""
    _check_task_role(user)
    task = _add_task(db, user, data)
    db.commit()
    return _tasks_out(db, [task])[0]


def _add_task(db: Session, user: CurrentUser, data: TaskCreate) -> Task:
    """Add a task to the caller's transaction; also used for a concertation's follow-up."""
    assignee_role = identity.get_role(db, data.assigned_to)
    if assignee_role not in TASK_ROLES:
        raise NotFoundError("No staff member with this id")
    if data.patient_id is not None:
        if not patients.patient_exists(db, data.patient_id):
            raise NotFoundError("Patient not found")
        if not _can_handle_patient(db, user.id, user.role, data.patient_id):
            _deny(db, user, "task.create.denied", data.patient_id)
        if not _can_handle_patient(db, data.assigned_to, assignee_role, data.patient_id):
            raise ConflictError("This person is not in the patient's care team")

    task = Task(**data.model_dump(), created_by=user.id, created_at=datetime.now(UTC))
    db.add(task)
    db.flush()
    if data.patient_id is not None:
        audit.record(db, user.id, "task.create", data.patient_id)
    if data.assigned_to != user.id:
        notifications.notify(db, [data.assigned_to], Template.TASK_ASSIGNED, subject_id=task.id)
    return task


def list_tasks(db: Session, user: CurrentUser, given: bool = False) -> list[TaskOut]:
    """My tasks, or with `given`, those I gave to others. Open ones, plus those finished in the
    last DONE_TASKS_SHOWN; most urgent first."""
    _check_task_role(user)
    owner = Task.created_by if given else Task.assigned_to
    query = select(Task).where(
        owner == user.id,
        (Task.status != TaskStatus.DONE) | (Task.done_at >= datetime.now(UTC) - DONE_TASKS_SHOWN),
    )
    if given:
        query = query.where(Task.assigned_to != user.id)
    tasks = list(db.scalars(query.order_by(Task.due_on.asc().nulls_last(), Task.created_at)))
    audit.record_many(db, user.id, "task.list", {t.patient_id for t in tasks if t.patient_id})
    db.commit()
    return _tasks_out(db, tasks)


def change_task_status(
    db: Session, user: CurrentUser, task_id: uuid.UUID, status: TaskStatus
) -> TaskOut:
    """The assignee moves the task along; its creator can too."""
    task = db.scalar(select(Task).where(Task.id == task_id).with_for_update())
    if task is None:
        raise NotFoundError("Task not found")
    if user.id not in {task.assigned_to, task.created_by}:
        if task.patient_id is not None:
            _deny(db, user, "task.update.denied", task.patient_id)
        raise ForbiddenError("Only the person in charge or who created it can change this task")
    task.status = status
    task.done_at = datetime.now(UTC) if status == TaskStatus.DONE else None
    if task.patient_id is not None:
        audit.record(db, user.id, "task.update", task.patient_id)
    db.commit()
    return _tasks_out(db, [task])[0]


def delete_task(db: Session, user: CurrentUser, task_id: uuid.UUID) -> None:
    """Only its creator removes a task (made by mistake, no longer needed)."""
    task = db.scalar(select(Task).where(Task.id == task_id).with_for_update())
    if task is None:
        raise NotFoundError("Task not found")
    if task.created_by != user.id:
        if task.patient_id is not None:
            _deny(db, user, "task.delete.denied", task.patient_id)
        raise ForbiddenError("Only the person who created this task can delete it")
    if task.patient_id is not None:
        audit.record(db, user.id, "task.delete", task.patient_id)
    db.delete(task)
    db.commit()


def _check_task_role(user: CurrentUser) -> None:
    if user.role not in TASK_ROLES:
        raise ForbiddenError("Only reception and care staff use tasks")


def _can_handle_patient(
    db: Session, user_id: uuid.UUID, role: Role | None, patient_id: uuid.UUID
) -> bool:
    """Reception handles every patient's admin; care staff only their care-team patients."""
    if role == Role.SECRETARY:
        return True
    return role in CARE_ROLES and care_team.is_in_care_team(db, user_id, patient_id)


def _tasks_out(db: Session, tasks: list[Task]) -> list[TaskOut]:
    """Add patient and staff names with two queries in total."""
    if not tasks:
        return []
    patient_names = patients.get_names(db, {t.patient_id for t in tasks if t.patient_id})
    staff_ids = list({t.assigned_to for t in tasks} | {t.created_by for t in tasks})
    staff_names = {u.id: u.full_name for u in identity.get_users(db, staff_ids)}
    return [
        TaskOut(
            id=t.id,
            title=t.title,
            note=t.note,
            patient_id=t.patient_id,
            patient_name=patient_names.get(t.patient_id) if t.patient_id else None,
            assigned_to=t.assigned_to,
            assigned_to_name=staff_names.get(t.assigned_to, ""),
            created_by=t.created_by,
            created_by_name=staff_names.get(t.created_by, ""),
            priority=t.priority,
            status=t.status,
            due_on=t.due_on,
            created_at=t.created_at,
            done_at=t.done_at,
        )
        for t in tasks
    ]


def _deny(db: Session, user: CurrentUser, action: str, patient_id: uuid.UUID) -> NoReturn:
    audit.record(db, user.id, action, patient_id)
    db.commit()
    raise ForbiddenError("You are not allowed to do this for this patient")


# --- concertation: the weekly coordination meeting and RCT --------------------

# Held meetings shown on the concertation board, newest first.
PAST_MEETINGS_SHOWN = 12
# Both meetings are weekly [S22]. Assumption, to confirm with the Institute (V-53, V-59): the
# next one falls on the same weekday as the last one. Used only to pre-fill the date a
# coordinator then confirms or changes; nothing is planned automatically.
MEETING_INTERVAL = timedelta(days=7)


def list_concertations(db: Session, user: CurrentUser) -> ConcertationBoard:
    """Upcoming meetings with their agendas and the latest held ones. Each reader sees the
    items about patients in their care teams; the others are only counted."""
    _check_concertation_role(db, user, "concertation.read.denied")

    upcoming = list(
        db.scalars(
            select(ConcertationMeeting)
            .where(ConcertationMeeting.status == MeetingStatus.PLANNED)
            .order_by(ConcertationMeeting.meeting_on, ConcertationMeeting.kind)
        )
    )
    past = list(
        db.scalars(
            select(ConcertationMeeting)
            .where(ConcertationMeeting.status == MeetingStatus.HELD)
            .order_by(ConcertationMeeting.meeting_on.desc())
            .limit(PAST_MEETINGS_SHOWN)
        )
    )
    visible = set(care_team.patient_ids_for(db, user.id))
    upcoming_out, past_out = _meetings_out(db, user, [upcoming, past], visible)
    shown = {i.patient_id for m in upcoming_out + past_out for i in m.items}
    audit.record_many(db, user.id, "concertation.read", shown)
    db.commit()
    is_coordinator = user.role == Role.COORDINATOR
    return ConcertationBoard(
        upcoming=upcoming_out,
        past=past_out,
        suggestions=_suggest_meeting_days(db) if is_coordinator else [],
        can_plan=is_coordinator,
    )


def plan_meeting(db: Session, user: CurrentUser, data: MeetingCreate) -> MeetingOut:
    """A coordinator sets the kind and the date of an upcoming meeting."""
    if user.role != Role.COORDINATOR:
        _deny_concertation(db, user, "concertation.plan.denied", None)
    if data.meeting_on < _institute_today():
        raise AppError("A meeting is planned for today or later")
    taken = select(ConcertationMeeting.id).where(
        ConcertationMeeting.kind == data.kind, ConcertationMeeting.meeting_on == data.meeting_on
    )
    if db.scalar(taken) is not None:
        raise ConflictError("This meeting is already planned on that day")

    meeting = ConcertationMeeting(
        kind=data.kind, meeting_on=data.meeting_on, created_by=user.id, created_at=datetime.now(UTC)
    )
    db.add(meeting)
    audit.record(db, user.id, "concertation.plan", None)
    db.commit()
    return _meetings_out(db, user, [[meeting]], set())[0][0]


def propose_patient(
    db: Session, user: CurrentUser, meeting_id: uuid.UUID, data: ConcertationProposal
) -> ConcertationItemOut:
    """A member of the patient's care team puts their file on an upcoming meeting's agenda."""
    if user.role not in CARE_ROLES or not care_team.is_in_care_team(db, user.id, data.patient_id):
        _deny_concertation(db, user, "concertation.propose.denied", data.patient_id)
    meeting = _get_planned_meeting(db, meeting_id)
    if not patients.patient_exists(db, data.patient_id):
        raise NotFoundError("Patient not found")
    already = select(ConcertationItem.id).where(
        ConcertationItem.meeting_id == meeting.id, ConcertationItem.patient_id == data.patient_id
    )
    if db.scalar(already) is not None:
        raise ConflictError("This patient is already on this meeting's agenda")

    item = ConcertationItem(
        meeting_id=meeting.id,
        patient_id=data.patient_id,
        reason=data.reason,
        proposed_by=user.id,
        proposed_at=datetime.now(UTC),
    )
    db.add(item)
    audit.record(db, user.id, "concertation.propose", data.patient_id)
    db.commit()
    return _items_out(db, user, [(item, meeting)])[0]


def withdraw_item(db: Session, user: CurrentUser, item_id: uuid.UUID) -> None:
    """The person who proposed a file takes it off the agenda, until the meeting is held."""
    item = _get_item(db, item_id)
    if user.role not in CARE_ROLES or item.proposed_by != user.id:
        _deny_concertation(db, user, "concertation.withdraw.denied", item.patient_id)
    _get_planned_meeting(db, item.meeting_id)

    audit.record(db, user.id, "concertation.withdraw", item.patient_id)
    db.delete(item)
    db.commit()


def record_outcome(
    db: Session, user: CurrentUser, item_id: uuid.UUID, data: ConcertationOutcome
) -> ConcertationItemOut:
    """A coordinator in the patient's care team writes down what was decided, and may give a
    follow-up task to a colleague of the team. Correctable until the meeting is held."""
    item = _get_item(db, item_id)
    if not _is_team_coordinator(db, user, item.patient_id):
        _deny_concertation(db, user, "concertation.outcome.denied", item.patient_id)
    meeting = _get_planned_meeting(db, item.meeting_id)
    if data.task is not None and item.task_id is not None:
        raise ConflictError("A follow-up task was already created for this file")

    if data.task is not None:
        task = _add_task(db, user, TaskCreate(patient_id=item.patient_id, **data.task.model_dump()))
        item.task_id = task.id
    item.outcome = data.decision
    item.outcome_by = user.id
    item.outcome_at = datetime.now(UTC)
    audit.record(db, user.id, "concertation.outcome", item.patient_id)
    db.commit()
    return _items_out(db, user, [(item, meeting)])[0]


def hold_meeting(db: Session, user: CurrentUser, meeting_id: uuid.UUID) -> MeetingOut:
    """Mark the meeting held: its agenda and outcomes become read-only history."""
    if user.role != Role.COORDINATOR:
        _deny_concertation(db, user, "concertation.hold.denied", None)
    meeting = _get_planned_meeting(db, meeting_id)

    meeting.status = MeetingStatus.HELD
    meeting.held_at = datetime.now(UTC)
    meeting.held_by = user.id
    patient_ids = set(
        db.scalars(
            select(ConcertationItem.patient_id).where(ConcertationItem.meeting_id == meeting.id)
        )
    )
    if patient_ids:
        audit.record_many(db, user.id, "concertation.hold", patient_ids)
    else:
        audit.record(db, user.id, "concertation.hold", None)
    db.commit()
    visible = set(care_team.patient_ids_for(db, user.id))
    return _meetings_out(db, user, [[meeting]], visible)[0][0]


def list_patient_concertations(
    db: Session, user: CurrentUser, patient_id: uuid.UUID
) -> PatientConcertations:
    """For the patient file: every time the file was put on an agenda, newest first, and the
    upcoming meetings it can be proposed for."""
    if user.role not in CARE_ROLES or not care_team.is_in_care_team(db, user.id, patient_id):
        _deny_concertation(db, user, "concertation.read.denied", patient_id)

    query = (
        select(ConcertationItem, ConcertationMeeting)
        .join(ConcertationMeeting, ConcertationItem.meeting_id == ConcertationMeeting.id)
        .where(ConcertationItem.patient_id == patient_id)
        .order_by(ConcertationMeeting.meeting_on.desc())
    )
    rows = [(item, meeting) for item, meeting in db.execute(query)]
    upcoming = db.scalars(
        select(ConcertationMeeting)
        .where(ConcertationMeeting.status == MeetingStatus.PLANNED)
        .order_by(ConcertationMeeting.meeting_on, ConcertationMeeting.kind)
    )
    audit.record(db, user.id, "concertation.read", patient_id)
    db.commit()
    return PatientConcertations(
        items=_items_out(db, user, rows),
        upcoming=[MeetingRef(id=m.id, kind=m.kind, meeting_on=m.meeting_on) for m in upcoming],
    )


def _check_concertation_role(db: Session, user: CurrentUser, action: str) -> None:
    """Concertation is care work: reception, admins and patients have no access."""
    if user.role not in CARE_ROLES:
        _deny_concertation(db, user, action, None)


def _deny_concertation(
    db: Session, user: CurrentUser, action: str, patient_id: uuid.UUID | None
) -> NoReturn:
    audit.record(db, user.id, action, patient_id)
    db.commit()
    raise ForbiddenError("You are not allowed to do this in concertation meetings")


def _institute_today() -> date:
    return datetime.now(ZoneInfo(get_settings().institute_time_zone)).date()


def _suggest_meeting_days(db: Session) -> list[MeetingSuggestion]:
    """For each kind already met, the first date on or after today that is a whole number of
    MEETING_INTERVAL after the latest meeting of that kind."""
    today = _institute_today()
    query = select(ConcertationMeeting.kind, func.max(ConcertationMeeting.meeting_on)).group_by(
        ConcertationMeeting.kind
    )
    suggestions = []
    for kind, last in db.execute(query):
        day = last + MEETING_INTERVAL
        while day < today:
            day += MEETING_INTERVAL
        suggestions.append(MeetingSuggestion(kind=kind, meeting_on=day))
    return sorted(suggestions, key=lambda s: s.kind.value)


def _get_item(db: Session, item_id: uuid.UUID) -> ConcertationItem:
    item = db.get(ConcertationItem, item_id)
    if item is None:
        raise NotFoundError("Agenda item not found")
    return item


def _get_planned_meeting(db: Session, meeting_id: uuid.UUID) -> ConcertationMeeting:
    """Locked, so an agenda change and marking the meeting held can't cross."""
    meeting = db.scalar(
        select(ConcertationMeeting).where(ConcertationMeeting.id == meeting_id).with_for_update()
    )
    if meeting is None:
        raise NotFoundError("Meeting not found")
    if meeting.status == MeetingStatus.HELD:
        raise ConflictError("This meeting was held: its agenda is read-only")
    return meeting


def _meetings_out(
    db: Session,
    user: CurrentUser,
    groups: list[list[ConcertationMeeting]],
    visible: set[uuid.UUID],
) -> list[list[MeetingOut]]:
    """All the groups' items in one query; items outside `visible` are only counted."""
    meetings = {m.id: m for group in groups for m in group}
    rows: dict[uuid.UUID, list[ConcertationItem]] = defaultdict(list)
    if meetings:
        query = (
            select(ConcertationItem)
            .where(ConcertationItem.meeting_id.in_(list(meetings)))
            .order_by(ConcertationItem.proposed_at)
        )
        for item in db.scalars(query):
            rows[item.meeting_id].append(item)
    shown = _items_out(
        db,
        user,
        [
            (i, meetings[mid])
            for mid, items in rows.items()
            for i in items
            if i.patient_id in visible
        ],
    )
    by_meeting: dict[uuid.UUID, list[ConcertationItemOut]] = defaultdict(list)
    for item_out in shown:
        by_meeting[item_out.meeting_id].append(item_out)
    can_plan = user.role == Role.COORDINATOR
    return [
        [
            MeetingOut(
                id=m.id,
                kind=m.kind,
                meeting_on=m.meeting_on,
                status=m.status,
                held_at=_aware(m.held_at),
                items=by_meeting[m.id],
                other_items=len(rows[m.id]) - len(by_meeting[m.id]),
                can_hold=can_plan and m.status == MeetingStatus.PLANNED,
            )
            for m in group
        ]
        for group in groups
    ]


def _items_out(
    db: Session, user: CurrentUser, rows: list[tuple[ConcertationItem, ConcertationMeeting]]
) -> list[ConcertationItemOut]:
    """Add patient and staff names with two queries in total."""
    if not rows:
        return []
    patient_names = patients.get_names(db, {i.patient_id for i, _ in rows})
    staff_ids = list(
        {i.proposed_by for i, _ in rows} | {i.outcome_by for i, _ in rows if i.outcome_by}
    )
    staff_names = {u.id: u.full_name for u in identity.get_users(db, staff_ids)}
    is_coordinator = user.role == Role.COORDINATOR
    return [
        ConcertationItemOut(
            id=item.id,
            meeting_id=meeting.id,
            meeting_kind=meeting.kind,
            meeting_on=meeting.meeting_on,
            meeting_status=meeting.status,
            patient_id=item.patient_id,
            patient_name=patient_names.get(item.patient_id, ""),
            reason=item.reason,
            proposed_by_name=staff_names.get(item.proposed_by, ""),
            proposed_at=_aware(item.proposed_at),
            outcome=item.outcome,
            outcome_by_name=staff_names.get(item.outcome_by) if item.outcome_by else None,
            outcome_at=_aware(item.outcome_at),
            task_id=item.task_id,
            can_withdraw=meeting.status == MeetingStatus.PLANNED and item.proposed_by == user.id,
            # Items reach here only for patients in the reader's care team.
            can_record_outcome=is_coordinator and meeting.status == MeetingStatus.PLANNED,
        )
        for item, meeting in rows
    ]


def _aware(moment: datetime | None) -> datetime | None:
    """SQLite drops the time zone; every moment here is stored in UTC."""
    if moment is None or moment.tzinfo:
        return moment
    return moment.replace(tzinfo=UTC)
