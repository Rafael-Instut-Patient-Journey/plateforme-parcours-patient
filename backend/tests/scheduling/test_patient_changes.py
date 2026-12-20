"""Patients moving or cancelling their own appointments online, up to a day ahead."""

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.identity_access.service import Role
from app.modules.notifications.models import Notification
from app.modules.scheduling.models import AppointmentStatus, CancelReason
from tests.scheduling.test_scheduling import (
    HOUR,
    NINE,
    add_account,
    add_appointment,
    add_patient,
    assign,
    audit_actions,
)

BASE = "/api/v1/scheduling/appointments/mine"
DAY = NINE.date().isoformat()  # a Thursday, years ahead


@pytest.fixture
def mine(db: Session):
    """A patient with an account, their practitioner, and one appointment at 9:00."""
    account = add_account(db, Role.PATIENT, "Alex Synthetic")
    patient = add_patient(db, account.id)
    professional = add_account(db, Role.PROFESSIONAL)
    assign(db, professional.id, patient.id)
    appointment = add_appointment(db, patient.id, professional.id, NINE)
    return account, patient, professional, appointment


def notified_users(db: Session) -> set:
    return set(db.scalars(select(Notification.recipient_id)))


# --- free slots ---------------------------------------------------------------


def test_patient_sees_free_times_without_other_bookings(db, client_as, mine):
    account, patient, professional, appointment = mine
    other = add_patient(db)
    add_appointment(db, other.id, professional.id, NINE + 2 * HOUR)

    response = client_as(Role.PATIENT, account.id).get(
        f"{BASE}/{appointment.id}/free-slots", params={"day": DAY}
    )

    assert response.status_code == 200
    body = response.json()
    starts = [slot["starts_at"] for slot in body["free"]]
    assert body["busy"] == []
    assert body["minutes"] == 60
    # The 11:00 practitioner booking is taken; the patient's own 9:00 slot is free to keep.
    assert (NINE + 2 * HOUR).isoformat().replace("+00:00", "Z") not in starts
    assert any(s.startswith(DAY) for s in starts)
    assert "appointment.availability" in audit_actions(db)


@pytest.mark.parametrize("role", [Role.SECRETARY, Role.PROFESSIONAL, Role.COORDINATOR, Role.ADMIN])
def test_staff_use_the_staff_booking_tools_instead(db, client_as, mine, role):
    appointment = mine[3]

    response = client_as(role).get(f"{BASE}/{appointment.id}/free-slots", params={"day": DAY})

    assert response.status_code == 403
    assert "appointment.availability.denied" in audit_actions(db)


def test_patient_cannot_see_slots_for_someone_elses_appointment(db, client_as, mine):
    stranger = add_account(db, Role.PATIENT, "Sam Synthetic")
    add_patient(db, stranger.id)

    response = client_as(Role.PATIENT, stranger.id).get(
        f"{BASE}/{mine[3].id}/free-slots", params={"day": DAY}
    )

    assert response.status_code == 403
    assert "appointment.availability.denied" in audit_actions(db)


# --- move ---------------------------------------------------------------------


def test_patient_moves_their_appointment_and_the_practitioner_is_told(db, client_as, mine):
    account, patient, professional, appointment = mine
    new_start = NINE + 3 * HOUR

    response = client_as(Role.PATIENT, account.id).post(
        f"{BASE}/{appointment.id}/reschedule", json={"starts_at": new_start.isoformat()}
    )

    assert response.status_code == 200
    db.refresh(appointment)
    assert appointment.starts_at.replace(tzinfo=UTC) == new_start
    assert appointment.ends_at.replace(tzinfo=UTC) == new_start + HOUR
    assert "appointment.reschedule" in audit_actions(db)
    assert notified_users(db) == {professional.id}


def test_patient_cannot_move_onto_a_taken_time(db, client_as, mine):
    account, patient, professional, appointment = mine
    other = add_patient(db)
    add_appointment(db, other.id, professional.id, NINE + 3 * HOUR)

    response = client_as(Role.PATIENT, account.id).post(
        f"{BASE}/{appointment.id}/reschedule", json={"starts_at": (NINE + 3 * HOUR).isoformat()}
    )

    assert response.status_code == 409


def test_patient_cannot_move_to_a_time_outside_the_offered_slots(db, client_as, mine):
    account, _, _, appointment = mine
    at_night = NINE.replace(hour=22)

    response = client_as(Role.PATIENT, account.id).post(
        f"{BASE}/{appointment.id}/reschedule", json={"starts_at": at_night.isoformat()}
    )

    assert response.status_code == 409


def test_patient_cannot_move_an_appointment_less_than_a_day_away(db, client_as, mine):
    account, patient, professional, _ = mine
    soon = add_appointment(db, patient.id, professional.id, datetime.now(UTC) + timedelta(hours=5))

    response = client_as(Role.PATIENT, account.id).post(
        f"{BASE}/{soon.id}/reschedule", json={"starts_at": (NINE + 3 * HOUR).isoformat()}
    )

    assert response.status_code == 409


def test_patient_cannot_move_someone_elses_appointment(db, client_as, mine):
    stranger = add_account(db, Role.PATIENT, "Sam Synthetic")
    add_patient(db, stranger.id)

    response = client_as(Role.PATIENT, stranger.id).post(
        f"{BASE}/{mine[3].id}/reschedule", json={"starts_at": (NINE + 3 * HOUR).isoformat()}
    )

    assert response.status_code == 403
    assert "appointment.reschedule.denied" in audit_actions(db)


@pytest.mark.parametrize("role", [Role.SECRETARY, Role.PROFESSIONAL, Role.ADMIN])
def test_staff_cannot_use_the_patient_move(db, client_as, mine, role):
    response = client_as(role).post(
        f"{BASE}/{mine[3].id}/reschedule", json={"starts_at": (NINE + 3 * HOUR).isoformat()}
    )

    assert response.status_code == 403


# --- cancel -------------------------------------------------------------------


def test_patient_cancels_and_it_counts_as_their_request(db, client_as, mine):
    account, patient, professional, appointment = mine

    response = client_as(Role.PATIENT, account.id).post(f"{BASE}/{appointment.id}/cancel")

    assert response.status_code == 200
    db.refresh(appointment)
    assert appointment.status == AppointmentStatus.CANCELLED
    assert appointment.cancel_reason == CancelReason.PATIENT_REQUEST
    assert "appointment.cancel" in audit_actions(db)
    assert notified_users(db) == {professional.id}


def test_patient_cannot_cancel_less_than_a_day_before(db, client_as, mine):
    account, patient, professional, _ = mine
    soon = add_appointment(db, patient.id, professional.id, datetime.now(UTC) + timedelta(hours=5))

    response = client_as(Role.PATIENT, account.id).post(f"{BASE}/{soon.id}/cancel")

    assert response.status_code == 409
    db.refresh(soon)
    assert soon.status == AppointmentStatus.SCHEDULED


def test_patient_cannot_cancel_someone_elses_appointment(db, client_as, mine):
    stranger = add_account(db, Role.PATIENT, "Sam Synthetic")
    add_patient(db, stranger.id)

    response = client_as(Role.PATIENT, stranger.id).post(f"{BASE}/{mine[3].id}/cancel")

    assert response.status_code == 403
    assert "appointment.cancel.denied" in audit_actions(db)


@pytest.mark.parametrize("role", [Role.SECRETARY, Role.COORDINATOR, Role.ADMIN])
def test_staff_cannot_use_the_patient_cancel(db, client_as, mine, role):
    response = client_as(role).post(f"{BASE}/{mine[3].id}/cancel")

    assert response.status_code == 403


# --- what the patient's list says ---------------------------------------------


def test_the_patients_list_says_which_appointments_can_still_change(db, client_as, mine):
    account, patient, professional, appointment = mine
    soon = add_appointment(db, patient.id, professional.id, datetime.now(UTC) + timedelta(hours=5))
    window = {"start": datetime.now(UTC).isoformat(), "end": (NINE + HOUR * 24).isoformat()}

    body = client_as(Role.PATIENT, account.id).get(BASE, params=window).json()

    changeable = {a["id"]: a["patient_can_change"] for a in body}
    assert changeable == {str(soon.id): False, str(appointment.id): True}


def test_unknown_appointment_is_refused_like_someone_elses(db, client_as, mine):
    response = client_as(Role.PATIENT, mine[0].id).post(f"{BASE}/{uuid.uuid4()}/cancel")

    assert response.status_code == 403


def test_the_care_team_coordinator_hears_when_a_patient_cancels(db, client_as, mine):
    account, patient, professional, appointment = mine
    coordinator = add_account(db, Role.COORDINATOR)
    assign(db, coordinator.id, patient.id)

    client_as(Role.PATIENT, account.id).post(f"{BASE}/{appointment.id}/cancel")

    assert notified_users(db) == {professional.id, coordinator.id}
