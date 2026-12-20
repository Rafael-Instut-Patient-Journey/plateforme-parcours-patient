"""Staff meetings. Public API of the meetings module.

Any staff member organises a meeting: a time, the colleagues invited, how many people in all,
and a room the rooms module finds free. The organiser's and attendees' time is blocked in
scheduling, so no patient is booked with them during the meeting. Attendees are told in their
inbox, and anyone invited can add the meeting to Outlook with its calendar file or join it
from its Teams link: the Institute keeps the tools it already has. Meetings carry no patient
data; their titles are the organiser's free text, shown to attendees only.
"""

import uuid
from datetime import UTC, date, datetime, timedelta

from sqlalchemy import delete, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.errors import ConflictError, ForbiddenError, NotFoundError
from app.modules.identity_access import service as identity
from app.modules.identity_access.service import CurrentUser, Role
from app.modules.meetings.models import Meeting, MeetingAttendee
from app.modules.meetings.schemas import (
    Person,
    StaffMeetingCreate,
    StaffMeetingOut,
    StaffMeetingUpdate,
)
from app.modules.notifications import service as notifications
from app.modules.notifications.models import Template
from app.modules.rooms import service as rooms
from app.modules.scheduling import service as scheduling
from app.modules.scheduling.service import AppointmentStatus

ORGANIZERS = {Role.PROFESSIONAL, Role.COORDINATOR, Role.SECRETARY}
# Anyone but a patient can be invited.
INVITABLE = {Role.PROFESSIONAL, Role.COORDINATOR, Role.SECRETARY, Role.ADMIN}
# The longest stretch listed at once: a quarter.
MAX_LIST_DAYS = 92
MAX_LENGTH = timedelta(hours=12)
# Appointments that keep nobody busy.
NOT_BUSY = {AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW}


def create_meeting(db: Session, user: CurrentUser, data: StaffMeetingCreate) -> StaffMeetingOut:
    _require_organizer(user)
    _check_times(data.starts_at, data.ends_at)
    attendee_ids = _invitable(db, data.attendee_ids, user.id)
    _check_people(data.people, attendee_ids)
    meeting = Meeting(
        title=data.title,
        starts_at=data.starts_at,
        ends_at=data.ends_at,
        people=data.people,
        organizer_id=user.id,
        teams_url=data.teams_url or None,
    )
    db.add(meeting)
    db.flush()
    db.add_all(MeetingAttendee(meeting_id=meeting.id, user_id=i) for i in attendee_ids)
    scheduling.block_staff_time(
        db, meeting.id, [user.id, *attendee_ids], data.starts_at, data.ends_at
    )
    if data.room_id is not None:
        rooms.book_meeting_room(db, meeting.id, data.room_id, data.starts_at, data.ends_at, user.id)
    notifications.notify(
        db, attendee_ids, Template.MEETING_INVITED, meeting.id, _params(db, meeting)
    )
    _commit_unless_room_taken(db)
    return _to_out(db, user, [meeting])[0]


def update_meeting(
    db: Session, user: CurrentUser, meeting_id: uuid.UUID, data: StaffMeetingUpdate
) -> StaffMeetingOut:
    """The organiser changes their meeting. Attendees hear what concerns them: newly invited,
    no longer invited, or a new time."""
    _require_organizer(user)
    meeting = _own(db, user, meeting_id)
    sent = data.model_fields_set
    old_times = (meeting.starts_at, meeting.ends_at)
    old_attendees = set(_attendee_ids(db, [meeting.id])[meeting.id])
    for field in ("title", "starts_at", "ends_at", "people"):
        if field in sent and getattr(data, field) is not None:
            setattr(meeting, field, getattr(data, field))
    if "teams_url" in sent:
        meeting.teams_url = data.teams_url or None
    _check_times(meeting.starts_at, meeting.ends_at)
    attendees = old_attendees
    if "attendee_ids" in sent and data.attendee_ids is not None:
        attendees = set(_invitable(db, data.attendee_ids, user.id))
        db.execute(delete(MeetingAttendee).where(MeetingAttendee.meeting_id == meeting.id))
        db.add_all(MeetingAttendee(meeting_id=meeting.id, user_id=i) for i in attendees)
    _check_people(meeting.people, attendees)
    moved = (meeting.starts_at, meeting.ends_at) != old_times
    _move_room(db, user, meeting, data.room_id if "room_id" in sent else ..., moved)
    scheduling.block_staff_time(
        db, meeting.id, [meeting.organizer_id, *attendees], meeting.starts_at, meeting.ends_at
    )
    meeting.sequence += 1
    params = _params(db, meeting)
    notifications.notify(
        db, attendees - old_attendees, Template.MEETING_INVITED, meeting.id, params
    )
    notifications.notify(
        db, old_attendees - attendees, Template.MEETING_CANCELLED, meeting.id, params
    )
    if moved:
        notifications.notify(
            db, attendees & old_attendees, Template.MEETING_MOVED, meeting.id, params
        )
    _commit_unless_room_taken(db)
    return _to_out(db, user, [meeting])[0]


def cancel_meeting(db: Session, user: CurrentUser, meeting_id: uuid.UUID) -> None:
    """The organiser calls the meeting off: its room is free again, attendees are told."""
    _require_organizer(user)
    meeting = _own(db, user, meeting_id)
    meeting.cancelled_at = datetime.now(UTC)
    meeting.sequence += 1
    rooms.release_meeting_room(db, meeting.id)
    scheduling.unblock_staff_time(db, meeting.id)
    notifications.notify(
        db,
        _attendee_ids(db, [meeting.id])[meeting.id],
        Template.MEETING_CANCELLED,
        meeting.id,
        _params(db, meeting),
    )
    db.commit()


def list_my_meetings(
    db: Session, user: CurrentUser, start: date, end: date
) -> list[StaffMeetingOut]:
    """Meetings this person organises or is invited to, from `start` to `end` included."""
    _require_organizer(user)
    if end < start or (end - start).days > MAX_LIST_DAYS:
        raise ConflictError(f"List at most {MAX_LIST_DAYS} days at once")
    time_zone = scheduling.institute_time_zone()
    window_start = scheduling.day_window(start, time_zone)[0]
    window_end = scheduling.day_window(end, time_zone)[1]
    invited = select(MeetingAttendee.meeting_id).where(MeetingAttendee.user_id == user.id)
    query = select(Meeting).where(
        Meeting.cancelled_at.is_(None),
        Meeting.starts_at < window_end,
        Meeting.ends_at > window_start,
        or_(Meeting.organizer_id == user.id, Meeting.id.in_(invited)),
    )
    return _to_out(db, user, list(db.scalars(query.order_by(Meeting.starts_at))))


def get_meeting_calendar(db: Session, user: CurrentUser, meeting_id: uuid.UUID) -> str:
    """The meeting as an iCalendar file, for the organiser and attendees to open in Outlook.
    Opened again after a change, it updates the same event (same UID, higher SEQUENCE)."""
    meeting = db.get(Meeting, meeting_id)
    if meeting is None or not _is_invited(db, user, meeting):
        raise NotFoundError("Meeting not found")
    room = rooms.get_meeting_rooms(db, [meeting.id]).get(meeting.id)
    return _calendar(meeting, room.name if room else None)


def list_busy_attendees(
    db: Session,
    user: CurrentUser,
    starts_at: datetime,
    ends_at: datetime,
    attendee_ids: list[uuid.UUID],
    meeting_id: uuid.UUID | None = None,
) -> list[Person]:
    """Who among these colleagues already has an appointment or another meeting at that time.
    Names only: never with whom or why."""
    _require_organizer(user)
    _check_times(starts_at, ends_at)
    wanted = set(attendee_ids) | {user.id}
    busy = {
        a.professional_id
        for a in scheduling.list_between(db, starts_at - MAX_LENGTH, ends_at)
        if a.professional_id in wanted
        and a.status not in NOT_BUSY
        and _aware(a.starts_at) < _aware(ends_at)
        and _aware(a.ends_at) > _aware(starts_at)
    }
    others = select(Meeting).where(
        Meeting.cancelled_at.is_(None),
        Meeting.starts_at < ends_at,
        Meeting.ends_at > starts_at,
    )
    if meeting_id is not None:
        others = others.where(Meeting.id != meeting_id)
    meetings = list(db.scalars(others))
    invited = _attendee_ids(db, [m.id for m in meetings])
    for other in meetings:
        busy |= wanted & ({other.organizer_id} | set(invited[other.id]))
    return [Person(id=u.id, full_name=u.full_name) for u in identity.get_users(db, list(busy))]


# --- private helpers ------------------------------------------------------------------------


def _require_organizer(user: CurrentUser) -> None:
    if user.role not in ORGANIZERS:
        raise ForbiddenError("Meetings are for staff")


def _own(db: Session, user: CurrentUser, meeting_id: uuid.UUID) -> Meeting:
    """The meeting, locked, if this person organised it and it still takes place."""
    meeting = db.scalar(select(Meeting).where(Meeting.id == meeting_id).with_for_update())
    if meeting is None or meeting.cancelled_at is not None:
        raise NotFoundError("Meeting not found")
    if meeting.organizer_id != user.id:
        raise ForbiddenError("Only the organiser changes a meeting")
    return meeting


def _is_invited(db: Session, user: CurrentUser, meeting: Meeting) -> bool:
    return meeting.organizer_id == user.id or user.id in _attendee_ids(db, [meeting.id])[meeting.id]


def _check_times(starts_at: datetime, ends_at: datetime) -> None:
    if _aware(ends_at) <= _aware(starts_at):
        raise ConflictError("A meeting ends after it starts")
    if _aware(ends_at) - _aware(starts_at) > MAX_LENGTH:
        raise ConflictError("A meeting lasts at most 12 hours")


def _check_people(people: int, attendee_ids: list[uuid.UUID] | set[uuid.UUID]) -> None:
    if people < len(attendee_ids) + 1:
        raise ConflictError("Count everyone: the organiser and each person invited")


def _invitable(db: Session, ids: list[uuid.UUID], organizer_id: uuid.UUID) -> list[uuid.UUID]:
    """The colleagues invited, each once, without the organiser; patients can't be invited."""
    wanted = set(ids) - {organizer_id}
    found = {u.id for u in identity.get_users(db, list(wanted)) if u.role in INVITABLE}
    if found != wanted:
        raise NotFoundError("Only staff accounts can be invited")
    return sorted(found)


def _move_room(
    db: Session, user: CurrentUser, meeting: Meeting, room_id: object, moved: bool
) -> None:
    """`room_id` is the room asked for, None to give it back, or `...` to keep the current
    one (booked again at the new time if the meeting moved)."""
    current = rooms.get_meeting_rooms(db, [meeting.id]).get(meeting.id)
    target = (current.id if current else None) if room_id is ... else room_id
    if target is None:
        rooms.release_meeting_room(db, meeting.id)
    elif moved or current is None or target != current.id:
        rooms.book_meeting_room(
            db, meeting.id, target, meeting.starts_at, meeting.ends_at, meeting.organizer_id
        )


def _attendee_ids(db: Session, meeting_ids: list[uuid.UUID]) -> dict[uuid.UUID, list[uuid.UUID]]:
    found: dict[uuid.UUID, list[uuid.UUID]] = {i: [] for i in meeting_ids}
    query = select(MeetingAttendee).where(MeetingAttendee.meeting_id.in_(meeting_ids))
    for row in db.scalars(query):
        found[row.meeting_id].append(row.user_id)
    return found


def _to_out(db: Session, user: CurrentUser, meetings: list[Meeting]) -> list[StaffMeetingOut]:
    ids = [m.id for m in meetings]
    attendees = _attendee_ids(db, ids)
    people = {i for m in meetings for i in [m.organizer_id, *attendees[m.id]]}
    names = {u.id: u.full_name for u in identity.get_users(db, list(people))}
    held = rooms.get_meeting_rooms(db, ids)
    return [
        StaffMeetingOut(
            id=m.id,
            title=m.title,
            starts_at=_aware(m.starts_at),
            ends_at=_aware(m.ends_at),
            people=m.people,
            organizer=Person(id=m.organizer_id, full_name=names.get(m.organizer_id, "")),
            attendees=sorted(
                (Person(id=i, full_name=names.get(i, "")) for i in attendees[m.id]),
                key=lambda p: p.full_name,
            ),
            room_id=held[m.id].id if m.id in held else None,
            room_name=held[m.id].name if m.id in held else None,
            teams_url=m.teams_url,
            mine=m.organizer_id == user.id,
        )
        for m in meetings
    ]


def _params(db: Session, meeting: Meeting) -> dict[str, str]:
    """When and who organises: never the title, which is free text."""
    organizer = identity.get_users(db, [meeting.organizer_id])
    return {
        "starts_at": _aware(meeting.starts_at).isoformat(),
        "professional_name": organizer[0].full_name if organizer else "",
    }


def _commit_unless_room_taken(db: Session) -> None:
    """On Postgres the database refuses two bookings of a room at once: someone else took it
    a moment ago."""
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise ConflictError("Someone has just booked this room: choose another") from error


def _calendar(meeting: Meeting, room_name: str | None) -> str:
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Institut Rafael//Cordi//FR",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "BEGIN:VEVENT",
        f"UID:{meeting.id}@cordi",
        f"SEQUENCE:{meeting.sequence}",
        f"DTSTAMP:{_ics_time(datetime.now(UTC))}",
        f"DTSTART:{_ics_time(meeting.starts_at)}",
        f"DTEND:{_ics_time(meeting.ends_at)}",
        f"SUMMARY:{_ics_text(meeting.title)}",
    ]
    if room_name:
        lines.append(f"LOCATION:{_ics_text(room_name)}")
    if meeting.teams_url:
        lines += [f"URL:{meeting.teams_url}", f"DESCRIPTION:{_ics_text(meeting.teams_url)}"]
    if meeting.cancelled_at is not None:
        lines.append("STATUS:CANCELLED")
    lines += ["END:VEVENT", "END:VCALENDAR"]
    return "".join(f"{_fold(line)}\r\n" for line in lines)


def _ics_time(value: datetime) -> str:
    return _aware(value).astimezone(UTC).strftime("%Y%m%dT%H%M%SZ")


def _ics_text(value: str) -> str:
    """RFC 5545 text: backslashes, separators and line breaks escaped."""
    escaped = value.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,")
    return escaped.replace("\r\n", "\\n").replace("\n", "\\n")


def _fold(line: str) -> str:
    """Lines of at most 75 bytes, continued on the next with a leading space, never cutting a
    character in two."""
    parts, current, size = [], "", 0
    for char in line:
        width = len(char.encode())
        if size + width > 75:
            parts.append(current)
            current, size = " ", 1
        current += char
        size += width
    return "\r\n".join([*parts, current])


def _aware(value: datetime) -> datetime:
    """SQLite gives back naive datetimes; Postgres keeps the zone. Both are UTC."""
    return value if value.tzinfo else value.replace(tzinfo=UTC)
