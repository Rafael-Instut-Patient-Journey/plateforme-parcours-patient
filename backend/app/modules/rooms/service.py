"""Rooms. Public API of the rooms module.

Who can do what:
- secretary, coordinator → the room catalogue, the kind of room each discipline needs, and the
  day's allocation: rooms are proposed automatically, then confirmed or changed by them
- patient                → the confirmed room of their own appointments
- professional           → the confirmed room of their own appointments

Appointments and group sessions are read through scheduling.service; scheduling knows nothing
of rooms. A booking that no longer matches its appointment (cancelled, moved) is ignored, and
dropped the next time the day is allocated, so the appointment can be placed again.
"""

import uuid
from collections import defaultdict
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from typing import NoReturn

from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import audit
from app.errors import ConflictError, ForbiddenError, NotFoundError
from app.modules.identity_access import service as identity
from app.modules.identity_access.service import CurrentUser, Role
from app.modules.notifications import service as notifications
from app.modules.notifications.models import Template
from app.modules.patients import service as patients
from app.modules.rooms.models import BookingStatus, DisciplineNeed, Room, RoomBooking, RoomKind
from app.modules.rooms.schemas import (
    AppointmentRoom,
    DisciplineNeedOut,
    DisciplineNeedSet,
    Placement,
    RoomAssign,
    RoomCreate,
    RoomDay,
    RoomOut,
    RoomSearch,
    RoomUpdate,
    TimeOption,
)
from app.modules.scheduling import service as scheduling
from app.modules.scheduling.service import (
    AppointmentKind,
    AppointmentOut,
    AppointmentStatus,
    GroupSessionStatus,
    day_window,
)

ROOM_STAFF = {Role.SECRETARY, Role.COORDINATOR}
# The rooms themselves and what each discipline needs are the Institute's set-up: admins keep
# them; reception and coordinators read them to place the day.
CATALOGUE_KEEPERS = {Role.ADMIN}
# Any staff member books a room for a meeting, like in a shared calendar.
BOOKERS = {Role.PROFESSIONAL, Role.COORDINATOR, Role.SECRETARY}
# Other times offered when nothing fits: this many, on this grid.
OTHER_TIMES = 4
TIME_STEP = timedelta(minutes=15)
# Appointments that need no room: nobody comes in, or nobody came.
ROOMLESS = {AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW}
# At most this many appointments per request for their rooms: a few weeks of a patient's agenda.
MAX_APPOINTMENT_IDS = 200


@dataclass
class _Item:
    """An appointment or a group session of the day, as rooms sees it."""

    appointment_id: uuid.UUID | None
    group_session_id: uuid.UUID | None
    patient_id: uuid.UUID | None
    title: str
    professional_id: uuid.UUID
    professional_name: str
    starts_at: datetime
    ends_at: datetime
    needs: RoomKind
    people: int

    @property
    def subject(self) -> uuid.UUID:
        return self.appointment_id or self.group_session_id


# --- catalogue --------------------------------------------------------------------


def list_rooms(db: Session, user: CurrentUser) -> list[RoomOut]:
    _require(db, user, ROOM_STAFF | CATALOGUE_KEEPERS)
    rooms = db.scalars(select(Room).order_by(Room.active.desc(), Room.name))
    return [RoomOut.model_validate(r) for r in rooms]


def create_room(db: Session, user: CurrentUser, data: RoomCreate) -> RoomOut:
    _require(db, user, CATALOGUE_KEEPERS)
    return add_room(db, data, user.id)


def add_room(db: Session, data: RoomCreate, created_by: uuid.UUID) -> RoomOut:
    """For other modules (the demo's set-up): a room added on the Institute's behalf.
    Callers check access."""
    room = Room(**data.model_dump(exclude={"equipment"}), equipment=data.equipment or None)
    room.created_by = created_by
    db.add(room)
    _commit_unless_name_taken(db)
    return RoomOut.model_validate(room)


def update_room(db: Session, user: CurrentUser, room_id: uuid.UUID, data: RoomUpdate) -> RoomOut:
    """Admins change a room. Made unavailable, it is never booked again until made available,
    and gives up its bookings to come: appointments are placed again with the day's next
    proposal, and meeting organisers are told to choose another room."""
    _require(db, user, CATALOGUE_KEEPERS)
    room = db.scalar(select(Room).where(Room.id == room_id).with_for_update())
    if room is None:
        raise NotFoundError("Room not found")
    withdrawn = room.active and data.active is False
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(room, field, value if value != "" else None)
    if withdrawn:
        _release_future_bookings(db, room)
    _commit_unless_name_taken(db)
    return RoomOut.model_validate(room)


def list_discipline_needs(db: Session, user: CurrentUser) -> list[DisciplineNeedOut]:
    _require(db, user, ROOM_STAFF | CATALOGUE_KEEPERS)
    needs = db.scalars(select(DisciplineNeed).order_by(DisciplineNeed.discipline))
    return [DisciplineNeedOut.model_validate(n) for n in needs]


def set_discipline_need(
    db: Session, user: CurrentUser, data: DisciplineNeedSet
) -> DisciplineNeedOut:
    """The kind of room this discipline's appointments are placed in from now on."""
    _require(db, user, CATALOGUE_KEEPERS)
    need = db.get(DisciplineNeed, data.discipline) or DisciplineNeed(discipline=data.discipline)
    need.kind = data.kind
    db.add(need)
    db.commit()
    return DisciplineNeedOut.model_validate(need)


# --- booking a room for a meeting ---------------------------------------------------------


def find_rooms(
    db: Session,
    user: CurrentUser,
    starts_at: datetime,
    ends_at: datetime,
    people: int,
    meeting_id: uuid.UUID | None = None,
) -> RoomSearch:
    """The free rooms for this time and this many people, best first, and the nearest
    alternatives when none fits. `meeting_id`: a meeting being changed keeps its own room."""
    _require(db, user, BOOKERS)
    starts_at, ends_at = _aware(starts_at), _aware(ends_at)
    if ends_at <= starts_at:
        raise ConflictError("A booking ends after it starts")
    rooms = list(db.scalars(select(Room).where(Room.active).order_by(Room.name)))
    busy = _busy_by_room(db, starts_at, meeting_id)
    free = [r for r in rooms if not _overlaps((starts_at, ends_at), busy[r.id])]
    fits = sorted((r for r in free if r.capacity >= people), key=lambda r: (r.capacity, r.name))
    smaller = sorted((r for r in free if r.capacity < people), key=lambda r: -r.capacity)[:3]
    other_times = [] if fits else _other_times(rooms, busy, starts_at, ends_at, people)
    return RoomSearch(
        fits=[RoomOut.model_validate(r) for r in fits],
        smaller=[RoomOut.model_validate(r) for r in smaller],
        other_times=other_times,
    )


def book_meeting_room(
    db: Session,
    meeting_id: uuid.UUID,
    room_id: uuid.UUID,
    starts_at: datetime,
    ends_at: datetime,
    created_by: uuid.UUID,
) -> RoomOut:
    """For the meetings module: put a meeting in a room, in place of the one it had. Joins
    the caller's transaction; the caller checks access and commits (on Postgres the database
    still refuses two bookings of a room at once)."""
    room = db.get(Room, room_id)
    if room is None or not room.active:
        raise NotFoundError("Room not found")
    taken = select(RoomBooking.id).where(
        RoomBooking.room_id == room_id,
        RoomBooking.starts_at < ends_at,
        RoomBooking.ends_at > starts_at,
        or_(RoomBooking.meeting_id.is_(None), RoomBooking.meeting_id != meeting_id),
    )
    if db.scalar(taken.limit(1)) is not None:
        raise ConflictError("That room is taken at this time")
    release_meeting_room(db, meeting_id)
    db.add(
        RoomBooking(
            room_id=room_id,
            meeting_id=meeting_id,
            starts_at=starts_at,
            ends_at=ends_at,
            status=BookingStatus.CONFIRMED,
            created_by=created_by,
        )
    )
    db.flush()
    return RoomOut.model_validate(room)


def release_meeting_room(db: Session, meeting_id: uuid.UUID) -> None:
    """For the meetings module: the meeting no longer holds a room. Caller commits."""
    booking = db.scalar(
        select(RoomBooking).where(RoomBooking.meeting_id == meeting_id).with_for_update()
    )
    if booking is not None:
        db.delete(booking)
        db.flush()


def get_meeting_rooms(db: Session, meeting_ids: list[uuid.UUID]) -> dict[uuid.UUID, RoomOut]:
    """For the meetings module: the room each of these meetings holds. Callers check access."""
    query = (
        select(RoomBooking.meeting_id, Room)
        .join(Room, RoomBooking.room_id == Room.id)
        .where(RoomBooking.meeting_id.in_(meeting_ids))
    )
    return {meeting_id: RoomOut.model_validate(room) for meeting_id, room in db.execute(query)}


# --- the day's allocation --------------------------------------------------------------


def get_day(db: Session, user: CurrentUser, day: date) -> RoomDay:
    """Every on-site appointment and group session of the day, and its room if it has one."""
    _require_staff(db, user)
    items = _day_items(db, user, day)
    audit.record_many(db, user.id, "room.list", _patient_ids(items))
    db.commit()
    return _room_day(db, day, items)


def propose_rooms(db: Session, user: CurrentUser, day: date) -> RoomDay:
    """Place everything of the day that has no room yet in a free room of the kind it needs,
    keeping a practitioner in the same room where possible. Proposals wait for staff."""
    _require_staff(db, user)
    items = _day_items(db, user, day)
    bookings = _sync(db, items, day)
    rooms = [r for r in db.scalars(select(Room).where(Room.active).order_by(Room.name))]
    placed = _allocate(db, user, items, bookings, rooms, _meeting_bookings(db, day))
    audit.record_many(db, user.id, "room.propose", _patient_ids(placed))
    _commit_unless_room_taken(db)
    return _room_day(db, day, items)


def confirm_rooms(db: Session, user: CurrentUser, day: date) -> RoomDay:
    """Staff have checked the day's proposals: every proposed room is confirmed."""
    _require_staff(db, user)
    items = _day_items(db, user, day)
    bookings = _sync(db, items, day)
    for booking in bookings.values():
        booking.status = BookingStatus.CONFIRMED
    audit.record_many(db, user.id, "room.confirm", _patient_ids(items))
    db.commit()
    return _room_day(db, day, items)


def assign_room(db: Session, user: CurrentUser, data: RoomAssign) -> RoomDay:
    """Staff choose a room for one appointment or group session: their choice is confirmed."""
    _require_staff(db, user)
    if (data.appointment_id is None) == (data.group_session_id is None):
        raise ConflictError("Choose one appointment or one group session")
    room = db.get(Room, data.room_id)
    if room is None or not room.active:
        raise NotFoundError("Room not found")
    starts_at = _subject_start(db, user, data)
    day = starts_at.astimezone(scheduling.institute_time_zone()).date()
    items = _day_items(db, user, day)
    item = next(
        (i for i in items if i.subject in {data.appointment_id, data.group_session_id}), None
    )
    if item is None:
        raise ConflictError("This appointment doesn't need a room")
    bookings = _sync(db, items, day)
    if _room_is_taken(db, room.id, item):
        raise ConflictError("That room is taken at this time")

    booking = bookings.get(item.subject) or RoomBooking(
        appointment_id=item.appointment_id,
        group_session_id=item.group_session_id,
        starts_at=item.starts_at,
        ends_at=item.ends_at,
        created_by=user.id,
    )
    booking.room_id, booking.status = room.id, BookingStatus.CONFIRMED
    db.add(booking)
    audit.record(db, user.id, "room.assign", item.patient_id)
    _commit_unless_room_taken(db)
    return _room_day(db, day, items)


def release_room(db: Session, user: CurrentUser, booking_id: uuid.UUID) -> None:
    """Take an appointment out of its room; it can be placed again."""
    _require_staff(db, user)
    booking = db.get(RoomBooking, booking_id)
    if booking is None:
        raise NotFoundError("Room booking not found")
    if booking.meeting_id is not None:
        raise ConflictError("A meeting's room is changed by its organiser")
    patient_id = None
    if booking.appointment_id is not None:
        patient_id = scheduling.get_appointment(db, booking.appointment_id).patient_id
    db.delete(booking)
    audit.record(db, user.id, "room.release", patient_id)
    db.commit()


def list_appointment_rooms(
    db: Session, user: CurrentUser, appointment_ids: list[uuid.UUID]
) -> list[AppointmentRoom]:
    """Confirmed rooms of these appointments, for the people who may see them: staff who
    allocate, the practitioner of the appointment, the patient themselves."""
    if len(appointment_ids) > MAX_APPOINTMENT_IDS:
        raise ConflictError(f"Ask for at most {MAX_APPOINTMENT_IDS} appointments at once")
    appointments = [_visible_appointment(db, user, i) for i in set(appointment_ids)]
    query = (
        select(RoomBooking, Room)
        .join(Room, RoomBooking.room_id == Room.id)
        .where(RoomBooking.appointment_id.in_([a.id for a in appointments]))
        .where(RoomBooking.status == BookingStatus.CONFIRMED)
    )
    current = {a.id: a for a in appointments}
    rooms = [
        AppointmentRoom(appointment_id=booking.appointment_id, room_name=room.name)
        for booking, room in db.execute(query)
        if _matches(booking, current[booking.appointment_id])
    ]
    audit.record_many(db, user.id, "room.read", {a.patient_id for a in appointments})
    db.commit()
    return rooms


# --- private helpers ------------------------------------------------------------------------


def _day_items(db: Session, user: CurrentUser, day: date) -> list[_Item]:
    """The day's on-site appointments and group sessions, earliest first."""
    start, end = day_window(day, scheduling.institute_time_zone())
    needs = {n.discipline: n.kind for n in db.scalars(select(DisciplineNeed))}
    items = [
        _Item(
            appointment_id=a.id,
            group_session_id=None,
            patient_id=a.patient_id,
            title=a.patient_name,
            professional_id=a.professional_id,
            professional_name=a.professional_name,
            starts_at=a.starts_at,
            ends_at=a.ends_at,
            needs=needs.get(a.professional_discipline or "", RoomKind.CONSULTATION),
            people=1,
        )
        for a in scheduling.list_between(db, start, end)
        if a.kind == AppointmentKind.ON_SITE and a.status not in ROOMLESS
    ]
    items += [
        _Item(
            appointment_id=None,
            group_session_id=s.id,
            patient_id=None,
            title=s.title,
            professional_id=s.professional_id,
            professional_name=s.professional_name,
            starts_at=s.starts_at,
            ends_at=s.ends_at,
            needs=RoomKind.GROUP,
            people=s.capacity,
        )
        for s in scheduling.list_group_sessions(db, user, start, end)
        if s.status != GroupSessionStatus.CANCELLED
    ]
    return sorted(items, key=lambda i: (_aware(i.starts_at), i.title))


def _bookings_for(
    db: Session, items: list[_Item], day: date, lock: bool = False
) -> list[RoomBooking]:
    """Bookings in the day's window, and those of the day's items wherever they now sit."""
    start, end = day_window(day, scheduling.institute_time_zone())
    appointment_ids = [i.appointment_id for i in items if i.appointment_id]
    group_ids = [i.group_session_id for i in items if i.group_session_id]
    query = select(RoomBooking).where(
        RoomBooking.meeting_id.is_(None),
        or_(
            (RoomBooking.starts_at >= start) & (RoomBooking.starts_at < end),
            RoomBooking.appointment_id.in_(appointment_ids),
            RoomBooking.group_session_id.in_(group_ids),
        ),
    )
    return list(db.scalars(query.with_for_update() if lock else query))


def _release_future_bookings(db: Session, room: Room) -> None:
    query = select(RoomBooking).where(
        RoomBooking.room_id == room.id, RoomBooking.ends_at > datetime.now(UTC)
    )
    for booking in db.scalars(query.with_for_update()):
        if booking.meeting_id is not None:
            notifications.notify(
                db,
                [booking.created_by],
                Template.MEETING_ROOM_WITHDRAWN,
                booking.meeting_id,
                {"starts_at": _aware(booking.starts_at).isoformat(), "room_name": room.name},
            )
        db.delete(booking)


def _meeting_bookings(db: Session, day: date) -> list[RoomBooking]:
    """The day's meetings in rooms: the allocation works around them, never moves them."""
    start, end = day_window(day, scheduling.institute_time_zone())
    query = select(RoomBooking).where(
        RoomBooking.meeting_id.is_not(None),
        RoomBooking.starts_at < end,
        RoomBooking.ends_at > start,
    )
    return list(db.scalars(query.order_by(RoomBooking.starts_at)))


def _busy_by_room(
    db: Session, moment: datetime, meeting_id: uuid.UUID | None
) -> dict[uuid.UUID, list[tuple[datetime, datetime]]]:
    """Every booking of the Institute's day around `moment`, by room."""
    day = moment.astimezone(scheduling.institute_time_zone()).date()
    start, end = day_window(day, scheduling.institute_time_zone())
    query = select(RoomBooking).where(RoomBooking.starts_at < end, RoomBooking.ends_at > start)
    if meeting_id is not None:
        query = query.where(
            or_(RoomBooking.meeting_id.is_(None), RoomBooking.meeting_id != meeting_id)
        )
    busy: dict[uuid.UUID, list[tuple[datetime, datetime]]] = defaultdict(list)
    for booking in db.scalars(query):
        busy[booking.room_id].append((_aware(booking.starts_at), _aware(booking.ends_at)))
    return busy


def _other_times(
    rooms: list[Room],
    busy: dict[uuid.UUID, list[tuple[datetime, datetime]]],
    starts_at: datetime,
    ends_at: datetime,
    people: int,
) -> list[TimeOption]:
    """The nearest times of the same day, within opening hours and not yet past, when a room
    that fits is free for the same length of time."""
    time_zone = scheduling.institute_time_zone()
    local = starts_at.astimezone(time_zone)
    opening = datetime.combine(local.date(), scheduling.OPENING_TIME, tzinfo=time_zone)
    closing = datetime.combine(local.date(), scheduling.CLOSING_TIME, tzinfo=time_zone)
    length = ends_at - starts_at
    candidates = []
    start = opening
    while start + length <= closing:
        if start != local and start > datetime.now(UTC):
            candidates.append(start)
        start += TIME_STEP
    candidates.sort(key=lambda c: abs(c - local))
    fitting = sorted((r for r in rooms if r.capacity >= people), key=lambda r: r.capacity)
    options = []
    for candidate in candidates:
        window = (candidate.astimezone(UTC), (candidate + length).astimezone(UTC))
        room = next((r for r in fitting if not _overlaps(window, busy[r.id])), None)
        if room is not None:
            options.append(
                TimeOption(
                    starts_at=window[0], ends_at=window[1], room=RoomOut.model_validate(room)
                )
            )
        if len(options) == OTHER_TIMES:
            break
    return sorted(options, key=lambda o: o.starts_at)


def _sync(db: Session, items: list[_Item], day: date) -> dict[uuid.UUID, RoomBooking]:
    """Drop bookings that no longer match their appointment or session (cancelled, moved), and
    return the others by subject. Flushed, so the freed rooms can be booked straight away."""
    by_subject = {i.subject: i for i in items}
    kept: dict[uuid.UUID, RoomBooking] = {}
    for booking in _bookings_for(db, items, day, lock=True):
        item = by_subject.get(booking.appointment_id or booking.group_session_id)
        if item is not None and _matches(booking, item):
            kept[item.subject] = booking
        else:
            db.delete(booking)
    db.flush()
    return kept


def _allocate(
    db: Session,
    user: CurrentUser,
    items: list[_Item],
    bookings: dict[uuid.UUID, RoomBooking],
    rooms: list[Room],
    meetings: list[RoomBooking],
) -> list[_Item]:
    taken: dict[uuid.UUID, list[tuple[datetime, datetime]]] = defaultdict(list)
    usual: dict[uuid.UUID, set[uuid.UUID]] = defaultdict(set)
    by_subject = {i.subject: i for i in items}
    for meeting in meetings:
        taken[meeting.room_id].append((_aware(meeting.starts_at), _aware(meeting.ends_at)))
    for subject, booking in bookings.items():
        taken[booking.room_id].append((_aware(booking.starts_at), _aware(booking.ends_at)))
        usual[by_subject[subject].professional_id].add(booking.room_id)

    placed = []
    for item in (i for i in items if i.subject not in bookings):
        window = (_aware(item.starts_at), _aware(item.ends_at))
        fitting = [r for r in rooms if r.kind == item.needs and r.capacity >= item.people]
        # The practitioner's room of the day first, so they don't change rooms between patients.
        fitting.sort(key=lambda r: r.id not in usual[item.professional_id])
        room = next((r for r in fitting if not _overlaps(window, taken[r.id])), None)
        if room is None:
            continue
        db.add(
            RoomBooking(
                room_id=room.id,
                appointment_id=item.appointment_id,
                group_session_id=item.group_session_id,
                starts_at=item.starts_at,
                ends_at=item.ends_at,
                created_by=user.id,
            )
        )
        taken[room.id].append(window)
        usual[item.professional_id].add(room.id)
        placed.append(item)
    return placed


def _room_day(db: Session, day: date, items: list[_Item]) -> RoomDay:
    rooms = list(db.scalars(select(Room).order_by(Room.active.desc(), Room.name)))
    names = {r.id: r.name for r in rooms}
    bookings = {(b.appointment_id or b.group_session_id): b for b in _bookings_for(db, items, day)}
    placements = []
    for item in items:
        booking = bookings.get(item.subject)
        fresh = booking is not None and _matches(booking, item)
        placements.append(
            Placement(
                booking_id=booking.id if fresh else None,
                appointment_id=item.appointment_id,
                group_session_id=item.group_session_id,
                title=item.title,
                professional_name=item.professional_name,
                starts_at=_aware(item.starts_at),
                ends_at=_aware(item.ends_at),
                needs=item.needs,
                room_id=booking.room_id if fresh else None,
                room_name=names.get(booking.room_id) if fresh else None,
                status=booking.status if fresh else None,
            )
        )
    placements += _meeting_placements(db, day, {r.id: r for r in rooms})
    placements.sort(key=lambda p: (p.starts_at, p.title))
    return RoomDay(day=day, rooms=[RoomOut.model_validate(r) for r in rooms], placements=placements)


def _meeting_placements(db: Session, day: date, rooms: dict[uuid.UUID, Room]) -> list[Placement]:
    bookings = _meeting_bookings(db, day)
    organisers = {
        u.id: u.full_name for u in identity.get_users(db, list({b.created_by for b in bookings}))
    }
    return [
        Placement(
            booking_id=b.id,
            meeting_id=b.meeting_id,
            title="",
            professional_name=organisers.get(b.created_by, ""),
            starts_at=_aware(b.starts_at),
            ends_at=_aware(b.ends_at),
            needs=rooms[b.room_id].kind,
            room_id=b.room_id,
            room_name=rooms[b.room_id].name,
            status=b.status,
        )
        for b in bookings
    ]


def _room_is_taken(db: Session, room_id: uuid.UUID, item: _Item) -> bool:
    query = select(RoomBooking.id).where(
        RoomBooking.room_id == room_id,
        RoomBooking.starts_at < item.ends_at,
        RoomBooking.ends_at > item.starts_at,
    )
    if item.appointment_id:
        query = query.where(
            or_(
                RoomBooking.appointment_id.is_(None),
                RoomBooking.appointment_id != item.appointment_id,
            )
        )
    else:
        query = query.where(
            or_(
                RoomBooking.group_session_id.is_(None),
                RoomBooking.group_session_id != item.group_session_id,
            )
        )
    return db.scalar(query.limit(1)) is not None


def _subject_start(db: Session, user: CurrentUser, data: RoomAssign) -> datetime:
    if data.appointment_id is not None:
        return _aware(scheduling.get_appointment(db, data.appointment_id).starts_at)
    return _aware(scheduling.get_group_session(db, user, data.group_session_id).starts_at)


def _visible_appointment(
    db: Session, user: CurrentUser, appointment_id: uuid.UUID
) -> AppointmentOut:
    """The appointment if this person may see where it takes place; refused (and audited)
    otherwise, without saying whether it exists."""
    try:
        appointment = scheduling.get_appointment(db, appointment_id)
    except NotFoundError:
        _deny(db, user, "room.read.denied", None)
    if user.role in ROOM_STAFF:
        return appointment
    if user.role == Role.PROFESSIONAL and appointment.professional_id == user.id:
        return appointment
    if (
        user.role == Role.PATIENT
        and patients.get_patient_id_for_user(db, user.id) == appointment.patient_id
    ):
        return appointment
    _deny(db, user, "room.read.denied", appointment.patient_id)


def _matches(booking: RoomBooking, item: _Item | AppointmentOut) -> bool:
    """Still the same time, and still taking place: a moved or cancelled appointment leaves
    its old booking behind."""
    if isinstance(item, AppointmentOut) and item.status in ROOMLESS:
        return False
    same_start = _aware(booking.starts_at) == _aware(item.starts_at)
    return same_start and _aware(booking.ends_at) == _aware(item.ends_at)


def _overlaps(window: tuple[datetime, datetime], taken: list[tuple[datetime, datetime]]) -> bool:
    return any(start < window[1] and end > window[0] for start, end in taken)


def _patient_ids(items: list[_Item]) -> set[uuid.UUID]:
    return {i.patient_id for i in items if i.patient_id is not None}


def _commit_unless_name_taken(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise ConflictError("A room already has this name") from error


def _commit_unless_room_taken(db: Session) -> None:
    """On Postgres the database refuses two bookings of a room at once, and an appointment in
    two rooms: someone else placed it at the same moment."""
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise ConflictError("Someone else just changed this day's rooms: look again") from error


def _require_staff(db: Session, user: CurrentUser) -> None:
    """Refusals are audited: the day's allocation lists patients."""
    _require(db, user, ROOM_STAFF)


def _require(db: Session, user: CurrentUser, roles: set[Role]) -> None:
    if user.role not in roles:
        audit.record(db, user.id, "room.denied", None)
        db.commit()
        raise ForbiddenError("Your role cannot do this with rooms")


def _deny(db: Session, user: CurrentUser, action: str, patient_id: uuid.UUID | None) -> NoReturn:
    audit.record(db, user.id, action, patient_id)
    db.commit()
    raise ForbiddenError("You are not allowed to see this appointment's room")


def _aware(value: datetime) -> datetime:
    """SQLite gives back naive datetimes; they are UTC."""
    return value if value.tzinfo else value.replace(tzinfo=UTC)
