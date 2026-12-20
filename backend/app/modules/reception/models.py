"""
Phone follow-up of patients who stop coming: each call reception or a coordinator makes, and
the coordinator's decision on whether a patient is lost to follow-up.

Also the day's arrival code, shown as a QR code on the tablet at the entrance: a patient who
scans it says from their own phone that they have arrived.

An appointment's status (scheduled, arrived, done, no-show) belongs to scheduling, so
reception, practitioners and analytics all read the same value.
"""

import uuid
from datetime import UTC, date, datetime
from enum import StrEnum

from sqlalchemy import CheckConstraint, Date, DateTime, Enum, Index, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


def _enum(cls: type[StrEnum], length: int) -> Enum:
    return Enum(
        cls, native_enum=False, length=length, values_callable=lambda e: [m.value for m in e]
    )


class CallOutcome(StrEnum):
    """How a call went, from a fixed list so the follow-up rules can count them."""

    REBOOKED = "rebooked"  # reached, appointment taken again
    MESSAGE_LEFT = "message_left"
    NO_ANSWER = "no_answer"
    WRONG_NUMBER = "wrong_number"
    EMAIL_SENT = "email_sent"  # no answer by phone, an e-mail sent instead [S11]
    DECLINED = "declined"  # reached, does not wish to continue


class FollowUpDecision(StrEnum):
    """A coordinator's call on a patient flagged as possibly lost. Never set automatically."""

    CONFIRMED_LOST = "confirmed_lost"
    RESUMED = "resumed"


# Short and administrative: "rappeler après 17h", not anything about the patient's health.
CALL_NOTE_MAX_LENGTH = 200


class CallAttempt(Base):
    """One phone call to a patient, replacing the shared call-back spreadsheet."""

    __tablename__ = "call_attempts"
    __table_args__ = (
        Index("ix_call_attempts_patient_called_at", "patient_id", "called_at"),
        CheckConstraint(
            "outcome IN ('rebooked', 'message_left', 'no_answer', 'wrong_number', 'email_sent', "
            "'declined')",
            name="ck_call_attempts_outcome_valid",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(Uuid)  # no cross-module FK
    called_by: Mapped[uuid.UUID] = mapped_column(Uuid)
    called_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC)
    )
    outcome: Mapped[CallOutcome] = mapped_column(_enum(CallOutcome, 16))
    note: Mapped[str | None] = mapped_column(String(CALL_NOTE_MAX_LENGTH))


class FollowUpReview(Base):
    """A coordinator's decision about a patient: confirmed lost, or back in their pathway.
    Rows are only added, so the latest one is the patient's current state and the history stays."""

    __tablename__ = "follow_up_reviews"
    __table_args__ = (
        Index("ix_follow_up_reviews_patient_decided_at", "patient_id", "decided_at"),
        CheckConstraint(
            "decision IN ('confirmed_lost', 'resumed')", name="ck_follow_up_reviews_decision_valid"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(Uuid)  # no cross-module FK
    decision: Mapped[FollowUpDecision] = mapped_column(_enum(FollowUpDecision, 16))
    decided_by: Mapped[uuid.UUID] = mapped_column(Uuid)
    decided_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC)
    )


class ArrivalCode(Base):
    """The code of the day on the entrance tablet. A new one each day, so a photo of yesterday's
    QR code taken home can't be used to check in from there."""

    __tablename__ = "arrival_codes"

    day: Mapped[date] = mapped_column(Date, primary_key=True)
    code: Mapped[str] = mapped_column(String(16))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC)
    )
