"""Tables: Meeting and MeetingAttendee. The room a meeting holds is a booking in the rooms
module, found by the meeting's id."""

import uuid
from datetime import UTC, datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    SmallInteger,
    String,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base

TITLE_MAX_LENGTH = 120
TEAMS_URL_MAX_LENGTH = 500
MAX_PEOPLE = 50
MAX_ATTENDEES = 30


class Meeting(Base):
    __tablename__ = "meetings"
    __table_args__ = (
        Index("ix_meetings_starts", "starts_at"),
        CheckConstraint("ends_at > starts_at", name="ck_meetings_ends_after_start"),
        CheckConstraint(f"people BETWEEN 1 AND {MAX_PEOPLE}", name="ck_meetings_people_range"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    title: Mapped[str] = mapped_column(String(TITLE_MAX_LENGTH))
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    # Everyone in the room, the organiser and people without an account included: the room
    # must fit them all.
    people: Mapped[int] = mapped_column(SmallInteger)
    organizer_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    # A Teams meeting link pasted by the organiser, for those who join from elsewhere.
    teams_url: Mapped[str | None] = mapped_column(String(TEAMS_URL_MAX_LENGTH))
    # The calendar file's revision: Outlook replaces its copy when a newer one is opened.
    sequence: Mapped[int] = mapped_column(Integer, default=0)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC)
    )


class MeetingAttendee(Base):
    """A staff member invited to a meeting (the organiser is not listed here)."""

    __tablename__ = "meeting_attendees"

    meeting_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("meetings.id", ondelete="CASCADE"), primary_key=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, index=True)
