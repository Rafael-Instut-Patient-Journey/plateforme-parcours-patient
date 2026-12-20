import uuid
from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints

from app.modules.meetings.models import (
    MAX_ATTENDEES,
    MAX_PEOPLE,
    TEAMS_URL_MAX_LENGTH,
    TITLE_MAX_LENGTH,
)

Title = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=TITLE_MAX_LENGTH)
]
# Empty, or a web address: the link Teams gives for a meeting.
TeamsUrl = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, max_length=TEAMS_URL_MAX_LENGTH, pattern=r"^(https://\S+)?$"
    ),
]


class StaffMeetingCreate(BaseModel):
    title: Title
    starts_at: datetime
    ends_at: datetime
    people: int = Field(ge=1, le=MAX_PEOPLE)
    attendee_ids: list[uuid.UUID] = Field(default_factory=list, max_length=MAX_ATTENDEES)
    room_id: uuid.UUID | None = None
    teams_url: TeamsUrl = ""


class StaffMeetingUpdate(BaseModel):
    """Only the fields sent change. `room_id: null` gives the room back."""

    title: Title | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    people: int | None = Field(default=None, ge=1, le=MAX_PEOPLE)
    attendee_ids: list[uuid.UUID] | None = Field(default=None, max_length=MAX_ATTENDEES)
    room_id: uuid.UUID | None = None
    teams_url: TeamsUrl | None = None


class Person(BaseModel):
    id: uuid.UUID
    full_name: str


class StaffMeetingOut(BaseModel):
    id: uuid.UUID
    title: str
    starts_at: datetime
    ends_at: datetime
    people: int
    organizer: Person
    attendees: list[Person]
    room_id: uuid.UUID | None = None
    room_name: str | None = None
    teams_url: str | None = None
    # Whether the person asking organised it, and so may change or cancel it.
    mine: bool
