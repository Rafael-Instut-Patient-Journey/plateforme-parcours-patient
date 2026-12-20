import uuid
from datetime import date, datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.modules.rooms.models import (
    EQUIPMENT_MAX_LENGTH,
    MAX_ROOM_CAPACITY,
    NAME_MAX_LENGTH,
    BookingStatus,
    RoomKind,
)

Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=NAME_MAX_LENGTH)
]
Equipment = Annotated[
    str, StringConstraints(strip_whitespace=True, max_length=EQUIPMENT_MAX_LENGTH)
]


class RoomCreate(BaseModel):
    name: Name
    kind: RoomKind = RoomKind.CONSULTATION
    capacity: int = Field(default=1, ge=1, le=MAX_ROOM_CAPACITY)
    equipment: Equipment = ""


class RoomUpdate(BaseModel):
    """Only the fields sent change."""

    name: Name | None = None
    kind: RoomKind | None = None
    capacity: int | None = Field(default=None, ge=1, le=MAX_ROOM_CAPACITY)
    equipment: Equipment | None = None
    active: bool | None = None


class RoomOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    kind: RoomKind
    capacity: int
    equipment: str | None = None
    active: bool


class DisciplineNeedSet(BaseModel):
    discipline: Name
    kind: RoomKind


class DisciplineNeedOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    discipline: str
    kind: RoomKind


class Placement(BaseModel):
    """One appointment, group session or staff meeting of the day and its room, if it has one.
    Administrative only: who, with whom, when, where."""

    booking_id: uuid.UUID | None = None
    appointment_id: uuid.UUID | None = None
    group_session_id: uuid.UUID | None = None
    # A meeting is shown with its organiser only: its title stays with its attendees.
    meeting_id: uuid.UUID | None = None
    # The patient's name for an appointment, the session's title for a group, empty for a meeting.
    title: str
    professional_name: str
    starts_at: datetime
    ends_at: datetime
    needs: RoomKind
    room_id: uuid.UUID | None = None
    room_name: str | None = None
    status: BookingStatus | None = None


class RoomDay(BaseModel):
    day: date
    rooms: list[RoomOut]
    placements: list[Placement]


class RoomAssign(BaseModel):
    """Put one appointment or group session in a room: staff choosing confirms it."""

    appointment_id: uuid.UUID | None = None
    group_session_id: uuid.UUID | None = None
    room_id: uuid.UUID


class AppointmentRoom(BaseModel):
    """Where an appointment takes place, once staff have confirmed it."""

    appointment_id: uuid.UUID
    room_name: str


class TimeOption(BaseModel):
    """Another time the same day when a room that fits is free."""

    starts_at: datetime
    ends_at: datetime
    room: RoomOut


class RoomSearch(BaseModel):
    """Free rooms for a time and a number of people. `fits` is best first (the smallest room
    that fits). When nothing fits, the nearest alternatives: free rooms that are too small,
    and other times of the day when a room that fits is free."""

    fits: list[RoomOut]
    smaller: list[RoomOut]
    other_times: list[TimeOption]
