"""Request/response shapes for appointments."""

import uuid
from datetime import date, datetime
from typing import Annotated, Self

from pydantic import AwareDatetime, BaseModel, Field, StringConstraints, model_validator

from app.modules.scheduling.models import (
    GROUP_TITLE_MAX_LENGTH,
    MAX_GROUP_CAPACITY,
    MAX_WAITLIST_MINUTES,
    NOTE_MAX_LENGTH,
    AppointmentKind,
    AppointmentStatus,
    CancelReason,
    EnrollmentStatus,
    GroupSessionStatus,
    OfferStatus,
    WaitlistStatus,
)


class _TimeRange(BaseModel):
    starts_at: AwareDatetime
    ends_at: AwareDatetime

    @model_validator(mode="after")
    def check_order(self) -> Self:
        if self.ends_at <= self.starts_at:
            raise ValueError("The appointment must end after it starts")
        return self


class AppointmentCreate(_TimeRange):
    patient_id: uuid.UUID
    # A practitioner or coordinator in the patient's care team.
    professional_id: uuid.UUID
    kind: AppointmentKind = AppointmentKind.ON_SITE
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=NOTE_MAX_LENGTH)] = ""


class AppointmentReschedule(_TimeRange):
    """A new time with the same practitioner, e.g. when the patient phones to move it."""


class MyAppointmentMove(BaseModel):
    """A patient moving their own appointment: one of the free times offered, same length."""

    starts_at: AwareDatetime


class AppointmentCancel(BaseModel):
    reason: CancelReason = CancelReason.OTHER


class AppointmentUpdate(BaseModel):
    """The staff note on an appointment. An empty string clears it."""

    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=NOTE_MAX_LENGTH)]


class AppointmentOut(BaseModel):
    """Administrative view: who, with whom, when, and where it stands. Nothing clinical."""

    id: uuid.UUID
    patient_id: uuid.UUID
    patient_name: str
    professional_id: uuid.UUID
    professional_name: str
    # The practitioner's discipline ("Sophrologie"): what the patient calls the session.
    professional_discipline: str | None = None
    starts_at: datetime
    ends_at: datetime
    kind: AppointmentKind = AppointmentKind.ON_SITE
    status: AppointmentStatus
    arrived_at: datetime | None = None
    called_in_at: datetime | None = None
    # The patient said they had arrived; reception hasn't confirmed it while still scheduled.
    patient_reported_at: datetime | None = None
    cancel_reason: CancelReason | None = None
    # Staff only: left empty in the patient's own views.
    note: str | None = None
    # Whether the patient may still move or cancel it from their space (a day's notice).
    patient_can_change: bool = False


class TimeSlot(BaseModel):
    starts_at: datetime
    ends_at: datetime


class Availability(BaseModel):
    """One practitioner's day: when they are taken, and where a session of the asked length fits.

    Busy slots carry no patient names, so anyone booking sees only what booking needs.
    """

    day: date
    minutes: int = Field(description="Length of the session the free slots were computed for")
    busy: list[TimeSlot]
    free: list[TimeSlot]


class PlanningSlot(BaseModel):
    """One appointment in the shared week planning. The patient is left out (None) for a
    coordinator who isn't in that patient's care team: they see the time is taken, not by whom."""

    id: uuid.UUID
    professional_id: uuid.UUID
    professional_name: str
    starts_at: datetime
    ends_at: datetime
    kind: AppointmentKind = AppointmentKind.ON_SITE
    status: AppointmentStatus
    patient_id: uuid.UUID | None
    patient_name: str | None


class GroupSessionCreate(_TimeRange):
    professional_id: uuid.UUID
    title: Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=GROUP_TITLE_MAX_LENGTH),
    ]
    capacity: int = Field(default=12, ge=1, le=MAX_GROUP_CAPACITY)


class EnrollmentCreate(BaseModel):
    patient_id: uuid.UUID


class AttendanceChange(BaseModel):
    """attended or no_show once the session has begun; enrolled to undo a mistake."""

    status: EnrollmentStatus


class GroupSessionOut(BaseModel):
    id: uuid.UUID
    professional_id: uuid.UUID
    professional_name: str
    title: str
    starts_at: datetime
    ends_at: datetime
    capacity: int
    enrolled: int
    status: GroupSessionStatus


class Participant(BaseModel):
    patient_id: uuid.UUID
    patient_name: str
    status: EnrollmentStatus


class GroupSessionDetail(GroupSessionOut):
    participants: list[Participant]


class WaitlistEntryCreate(BaseModel):
    """Put a patient on a practitioner's waiting list, for a session of this length."""

    patient_id: uuid.UUID
    professional_id: uuid.UUID
    minutes: int = Field(default=45, ge=15, le=MAX_WAITLIST_MINUTES)
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=NOTE_MAX_LENGTH)] = ""


class WaitlistEntryOut(BaseModel):
    """Who waits for whom, since when. Administrative only."""

    id: uuid.UUID
    patient_id: uuid.UUID
    patient_name: str
    professional_id: uuid.UUID
    professional_name: str
    professional_discipline: str | None = None
    minutes: int
    note: str | None = None
    status: WaitlistStatus
    created_at: datetime
    # Freed times offered to this patient that they haven't answered yet.
    open_offers: int = 0


class SlotOfferOut(BaseModel):
    """A freed time offered to the patient: when, and with whom."""

    id: uuid.UUID
    starts_at: datetime
    ends_at: datetime
    professional_name: str
    professional_discipline: str | None = None
    status: OfferStatus
