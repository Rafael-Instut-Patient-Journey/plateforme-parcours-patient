"""Request shapes for the reception board. Appointments come back as scheduling's AppointmentOut."""

import uuid
from datetime import date, datetime
from enum import StrEnum
from typing import Annotated

from pydantic import BaseModel, BeforeValidator, Field

from app.modules.reception.models import CALL_NOTE_MAX_LENGTH, CallOutcome, FollowUpDecision
from app.modules.scheduling.service import AppointmentStatus


class StatusChange(BaseModel):
    """arrived, in_session, done, no_show, or one step back to undo a mistake."""

    status: AppointmentStatus


def _blank_to_none(value: object) -> object:
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


class CallAttemptCreate(BaseModel):
    """A call just made: when is now, so it is not asked."""

    patient_id: uuid.UUID
    outcome: CallOutcome
    note: Annotated[
        str | None, BeforeValidator(_blank_to_none), Field(max_length=CALL_NOTE_MAX_LENGTH)
    ] = None


class CallAttemptOut(BaseModel):
    id: uuid.UUID
    patient_id: uuid.UUID
    called_at: datetime
    called_by_name: str
    outcome: CallOutcome
    note: str | None


class FollowUpReason(StrEnum):
    """Why a patient looks lost to follow-up. Each is a rule in service.py."""

    MISSED_IN_A_ROW = "missed_in_a_row"
    UNANSWERED_CALLS = "unanswered_calls"
    NO_RECENT_APPOINTMENT = "no_recent_appointment"
    DECLINED = "declined"


class FollowUpStatus(StrEnum):
    POSSIBLY_LOST = "possibly_lost"  # computed, waiting for a coordinator
    CONFIRMED_LOST = "confirmed_lost"  # a coordinator decided


class FollowUpFlag(BaseModel):
    """Administrative: which rules matched and what a coordinator decided. Nothing clinical."""

    status: FollowUpStatus
    reasons: list[FollowUpReason]
    decided_at: datetime | None = None
    decided_by_name: str | None = None


class CallBack(BaseModel):
    """A patient to phone: they missed appointments lately."""

    patient_id: uuid.UUID
    patient_name: str
    phone: str | None
    missed: int
    last_missed_at: datetime
    # None: nothing booked, the most urgent case.
    next_appointment_at: datetime | None
    # Newest first.
    attempts: list[CallAttemptOut] = []
    follow_up: FollowUpFlag | None = None


class LostPatient(BaseModel):
    """A patient in the coordinator's care teams who may be lost to follow-up."""

    patient_id: uuid.UUID
    patient_name: str
    phone: str | None
    follow_up: FollowUpFlag
    last_appointment_at: datetime | None
    next_appointment_at: datetime | None
    # Newest first.
    attempts: list[CallAttemptOut]


class FollowUpReviewCreate(BaseModel):
    patient_id: uuid.UUID
    decision: FollowUpDecision


class FollowUpReviewOut(BaseModel):
    id: uuid.UUID
    patient_id: uuid.UUID
    decision: FollowUpDecision
    decided_at: datetime


class ArrivalCodeOut(BaseModel):
    """What the entrance tablet shows as a QR code today."""

    day: date
    code: str


class ArrivalReport(BaseModel):
    """The code the patient's phone read from the tablet."""

    code: str = Field(min_length=4, max_length=16)


class MyArrival(BaseModel):
    """What the patient sees once they've said they're here: which appointment, with whom."""

    starts_at: datetime
    professional_name: str
    professional_discipline: str | None = None
    reported_at: datetime
