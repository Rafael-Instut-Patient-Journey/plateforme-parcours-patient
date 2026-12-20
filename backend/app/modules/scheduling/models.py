import uuid
from datetime import datetime
from enum import StrEnum

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    SmallInteger,
    String,
    UniqueConstraint,
    Uuid,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class AppointmentStatus(StrEnum):
    """The one lifecycle every module reads: reception moves it, analytics counts it."""

    SCHEDULED = "scheduled"
    ARRIVED = "arrived"  # checked in at reception, in the waiting room
    IN_SESSION = "in_session"  # called in by the practitioner
    DONE = "done"
    NO_SHOW = "no_show"
    CANCELLED = "cancelled"


class CancelReason(StrEnum):
    """Why an appointment was cancelled: tells patient no-notice absences from schedule changes."""

    PATIENT_REQUEST = "patient_request"
    PRACTITIONER_UNAVAILABLE = "practitioner_unavailable"
    OTHER = "other"


# Assumption, to confirm with the Institute (V-33): only these two kinds exist (no video
# consultation, no home visit) until the Institute says otherwise.
class AppointmentKind(StrEnum):
    """Where the session happens: some follow-ups are done by phone, others on site. Reception
    only checks in patients who come to the Institute."""

    ON_SITE = "on_site"
    PHONE = "phone"


def _values(enum: type[StrEnum]) -> list[str]:
    return [member.value for member in enum]


NOTE_MAX_LENGTH = 280


class Appointment(Base):
    """A patient meeting one care-team member: a practitioner session or a coordinator review."""

    __tablename__ = "appointments"
    __table_args__ = (
        Index("ix_appointments_professional_start", "professional_id", "starts_at"),
        Index("ix_appointments_patient_start", "patient_id", "starts_at"),
        CheckConstraint("ends_at > starts_at", name="ck_appointments_ends_after_start"),
        # The database refuses impossible rows, whichever client writes them.
        CheckConstraint(
            f"status IN {tuple(_values(AppointmentStatus))}", name="ck_appointments_status_valid"
        ),
        CheckConstraint(
            f"cancel_reason IS NULL OR cancel_reason IN {tuple(_values(CancelReason))}",
            name="ck_appointments_cancel_reason_valid",
        ),
        CheckConstraint(
            "cancel_reason IS NULL OR status = 'cancelled'",
            name="ck_appointments_cancel_reason_only_if_cancelled",
        ),
        CheckConstraint(
            f"kind IN {tuple(_values(AppointmentKind))}", name="ck_appointments_kind_valid"
        ),
        # A phone session is started without a check-in at the desk.
        CheckConstraint(
            "called_in_at IS NULL OR arrived_at IS NOT NULL OR kind = 'phone'",
            name="ck_appointments_called_in_after_arrival",
        ),
        # On Postgres, exclusion constraints also refuse overlapping appointments for the same
        # practitioner or patient (migration 9c41d2e7f0ab); SQLite has no equivalent.
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(Uuid)  # id only: no cross-module FK
    professional_id: Mapped[uuid.UUID] = mapped_column(Uuid)
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    status: Mapped[AppointmentStatus] = mapped_column(
        Enum(AppointmentStatus, native_enum=False, length=16, values_callable=_values),
        default=AppointmentStatus.SCHEDULED,
    )
    kind: Mapped[AppointmentKind] = mapped_column(
        Enum(AppointmentKind, native_enum=False, length=16, values_callable=_values),
        default=AppointmentKind.ON_SITE,
        server_default=AppointmentKind.ON_SITE.value,
    )
    created_by: Mapped[uuid.UUID] = mapped_column(Uuid)

    # Waiting room: when the patient checked in, and when they were called in.
    arrived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    called_in_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # When the patient said, from their phone at the entrance, that they had arrived. Reception
    # still confirms the arrival itself: this only flags the card [S26].
    patient_reported_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    cancel_reason: Mapped[CancelReason | None] = mapped_column(
        Enum(CancelReason, native_enum=False, length=32, values_callable=_values)
    )
    # A short administrative note for staff, replacing sticky notes and phone messages
    # ("will be 10 minutes late"). Never clinical information.
    note: Mapped[str | None] = mapped_column(String(NOTE_MAX_LENGTH))


class GroupSessionStatus(StrEnum):
    SCHEDULED = "scheduled"
    CANCELLED = "cancelled"


class EnrollmentStatus(StrEnum):
    ENROLLED = "enrolled"
    ATTENDED = "attended"
    NO_SHOW = "no_show"


GROUP_TITLE_MAX_LENGTH = 120
# The upper bound the database accepts; a coach's class is usually 12 at most.
MAX_GROUP_CAPACITY = 30


class GroupSession(Base):
    """A session one practitioner leads for several patients at once: an adapted physical
    activity class, a workshop. Kept apart from appointments, which are one patient each."""

    __tablename__ = "group_sessions"
    __table_args__ = (
        Index("ix_group_sessions_professional_start", "professional_id", "starts_at"),
        CheckConstraint("ends_at > starts_at", name="ck_group_sessions_ends_after_start"),
        CheckConstraint(
            f"capacity BETWEEN 1 AND {MAX_GROUP_CAPACITY}", name="ck_group_sessions_capacity_range"
        ),
        CheckConstraint(
            f"status IN {tuple(_values(GroupSessionStatus))}", name="ck_group_sessions_status_valid"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    professional_id: Mapped[uuid.UUID] = mapped_column(Uuid)  # id only: no cross-module FK
    title: Mapped[str] = mapped_column(String(GROUP_TITLE_MAX_LENGTH))
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    capacity: Mapped[int] = mapped_column(SmallInteger)
    status: Mapped[GroupSessionStatus] = mapped_column(
        Enum(GroupSessionStatus, native_enum=False, length=16, values_callable=_values),
        default=GroupSessionStatus.SCHEDULED,
    )
    created_by: Mapped[uuid.UUID] = mapped_column(Uuid)


class GroupEnrollment(Base):
    """A patient's place in a group session, and whether they came."""

    __tablename__ = "group_enrollments"
    __table_args__ = (
        UniqueConstraint("session_id", "patient_id"),
        CheckConstraint(
            f"status IN {tuple(_values(EnrollmentStatus))}",
            name="ck_group_enrollments_status_valid",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    session_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("group_sessions.id"))
    patient_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)  # id only
    status: Mapped[EnrollmentStatus] = mapped_column(
        Enum(EnrollmentStatus, native_enum=False, length=16, values_callable=_values),
        default=EnrollmentStatus.ENROLLED,
    )
    enrolled_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class WaitlistStatus(StrEnum):
    WAITING = "waiting"
    BOOKED = "booked"  # took a freed slot
    REMOVED = "removed"  # taken off by staff


class OfferStatus(StrEnum):
    OPEN = "open"
    ACCEPTED = "accepted"
    DECLINED = "declined"
    TAKEN = "taken"  # someone else accepted the same slot first


# The longest session a waiting patient can ask for, as for availability.
MAX_WAITLIST_MINUTES = 240


class WaitlistEntry(Base):
    """A patient waiting for an earlier time with one practitioner: when another patient's
    appointment with them is called off, the freed time is offered to whoever waits [S26]."""

    __tablename__ = "waitlist_entries"
    __table_args__ = (
        Index("ix_waitlist_entries_professional_created", "professional_id", "created_at"),
        CheckConstraint(
            f"status IN {tuple(_values(WaitlistStatus))}", name="ck_waitlist_entries_status_valid"
        ),
        CheckConstraint(
            f"minutes BETWEEN 15 AND {MAX_WAITLIST_MINUTES}",
            name="ck_waitlist_entries_minutes_range",
        ),
        # One place in the queue per patient and practitioner.
        Index(
            "uq_waitlist_entries_waiting",
            "patient_id",
            "professional_id",
            unique=True,
            sqlite_where=text("status = 'waiting'"),
            postgresql_where=text("status = 'waiting'"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)  # id only: no cross-module FK
    professional_id: Mapped[uuid.UUID] = mapped_column(Uuid)
    minutes: Mapped[int] = mapped_column(SmallInteger)
    # Administrative only ("mornings only"), never clinical information.
    note: Mapped[str | None] = mapped_column(String(NOTE_MAX_LENGTH))
    status: Mapped[WaitlistStatus] = mapped_column(
        Enum(WaitlistStatus, native_enum=False, length=16, values_callable=_values),
        default=WaitlistStatus.WAITING,
    )
    created_by: Mapped[uuid.UUID] = mapped_column(Uuid)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class SlotOffer(Base):
    """A freed time offered to one waiting patient. Several patients may be offered the same
    time: the first to accept books it, and the others' offers become "taken"."""

    __tablename__ = "slot_offers"
    __table_args__ = (
        UniqueConstraint("entry_id", "starts_at"),
        CheckConstraint("ends_at > starts_at", name="ck_slot_offers_ends_after_start"),
        CheckConstraint(
            f"status IN {tuple(_values(OfferStatus))}", name="ck_slot_offers_status_valid"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    entry_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("waitlist_entries.id"), index=True)
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    status: Mapped[OfferStatus] = mapped_column(
        Enum(OfferStatus, native_enum=False, length=16, values_callable=_values),
        default=OfferStatus.OPEN,
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    answered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class StaffBlock(Base):
    """Time a staff member is taken by something kept in another module (a meeting): no
    appointment or group session is booked over it, and it is never offered as free.
    `source_id` is the id of that thing, so it can be moved or lifted as a whole."""

    __tablename__ = "staff_blocks"
    __table_args__ = (
        Index("ix_staff_blocks_user_starts", "user_id", "starts_at"),
        CheckConstraint("ends_at > starts_at", name="ck_staff_blocks_ends_after_start"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(Uuid)  # a staff account, no cross-module FK
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    source_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
