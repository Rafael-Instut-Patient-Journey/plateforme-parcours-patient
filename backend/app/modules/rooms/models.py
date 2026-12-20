"""Tables: Room (the catalogue), DisciplineNeed (the kind of room a discipline needs) and
RoomBooking (one appointment, group session or staff meeting in one room).

Appointments and group sessions belong to scheduling, meetings to meetings: a booking points at
them by id only.
"""

import uuid
from datetime import UTC, datetime
from enum import StrEnum

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    SmallInteger,
    String,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base

NAME_MAX_LENGTH = 80
EQUIPMENT_MAX_LENGTH = 280
MAX_ROOM_CAPACITY = 50


class RoomKind(StrEnum):
    """What a room is for, so an activity is placed in a room that suits it."""

    CONSULTATION = "consultation"  # an office for one patient and one practitioner
    MOVEMENT = "movement"  # space and equipment for physical activity
    GROUP = "group"  # group sessions and workshops
    OTHER = "other"


class BookingStatus(StrEnum):
    PROPOSED = "proposed"  # chosen automatically, not yet checked by staff
    CONFIRMED = "confirmed"  # checked or chosen by reception or a coordinator


def _values(enum: type[StrEnum]) -> list[str]:
    return [member.value for member in enum]


class Room(Base):
    __tablename__ = "rooms"
    __table_args__ = (
        CheckConstraint(f"kind IN {tuple(_values(RoomKind))}", name="ck_rooms_kind_valid"),
        CheckConstraint(
            f"capacity BETWEEN 1 AND {MAX_ROOM_CAPACITY}", name="ck_rooms_capacity_range"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(NAME_MAX_LENGTH), unique=True)
    kind: Mapped[RoomKind] = mapped_column(
        Enum(RoomKind, native_enum=False, length=16, values_callable=_values)
    )
    capacity: Mapped[int] = mapped_column(SmallInteger, default=1)
    # What's in it ("table de massage, lavabo"), for whoever plans the day.
    equipment: Mapped[str | None] = mapped_column(String(EQUIPMENT_MAX_LENGTH))
    # A room out of use (works, closed) keeps its history but gets no new bookings.
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_by: Mapped[uuid.UUID] = mapped_column(Uuid)


class DisciplineNeed(Base):
    """The kind of room a discipline's appointments need. A discipline not listed gets an
    office (consultation)."""

    __tablename__ = "discipline_needs"
    __table_args__ = (
        CheckConstraint(
            f"kind IN {tuple(_values(RoomKind))}", name="ck_discipline_needs_kind_valid"
        ),
    )

    discipline: Mapped[str] = mapped_column(String(NAME_MAX_LENGTH), primary_key=True)
    kind: Mapped[RoomKind] = mapped_column(
        Enum(RoomKind, native_enum=False, length=16, values_callable=_values)
    )


class RoomBooking(Base):
    """One appointment, group session or staff meeting in one room, for its time. On Postgres an
    exclusion constraint refuses two bookings of the same room at the same time (migration);
    SQLite has no equivalent, so the service checks too."""

    __tablename__ = "room_bookings"
    __table_args__ = (
        Index("ix_room_bookings_room_starts", "room_id", "starts_at"),
        Index("ix_room_bookings_starts", "starts_at"),
        CheckConstraint("ends_at > starts_at", name="ck_room_bookings_ends_after_start"),
        CheckConstraint(
            f"status IN {tuple(_values(BookingStatus))}", name="ck_room_bookings_status_valid"
        ),
        CheckConstraint(
            "(CASE WHEN appointment_id IS NULL THEN 0 ELSE 1 END)"
            " + (CASE WHEN group_session_id IS NULL THEN 0 ELSE 1 END)"
            " + (CASE WHEN meeting_id IS NULL THEN 0 ELSE 1 END) = 1",
            name="ck_room_bookings_one_subject",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    room_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("rooms.id"))
    # Ids only: appointments and group sessions live in scheduling, meetings in meetings.
    appointment_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, unique=True)
    group_session_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, unique=True)
    meeting_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, unique=True)
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    status: Mapped[BookingStatus] = mapped_column(
        Enum(BookingStatus, native_enum=False, length=16, values_callable=_values),
        default=BookingStatus.PROPOSED,
    )
    created_by: Mapped[uuid.UUID] = mapped_column(Uuid)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC)
    )
