"""Patients say they've arrived by scanning the day's code at the entrance. Synthetic data."""

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy.orm import Session

from app.modules.identity_access.service import Role
from app.modules.reception.models import ArrivalCode
from app.modules.scheduling.models import Appointment, AppointmentKind, AppointmentStatus
from tests.reception.test_reception import audit_actions
from tests.scheduling.test_scheduling import add_account, add_patient

CODE_URL = "/api/v1/reception/arrival-code"
REPORT_URL = "/api/v1/reception/arrivals/mine"
NOT_RECEPTION = [Role.PATIENT, Role.PROFESSIONAL, Role.COORDINATOR, Role.ADMIN]


def patient_with_appointment(
    db: Session,
    starts_at: datetime | None = None,
    kind: AppointmentKind = AppointmentKind.ON_SITE,
    status: AppointmentStatus = AppointmentStatus.SCHEDULED,
):
    """A patient with a login and an appointment starting now, unless told otherwise."""
    account = add_account(db, Role.PATIENT, "Alex Synthetic")
    patient = add_patient(db, account.id)
    starts_at = starts_at or datetime.now(UTC)
    appointment = Appointment(
        patient_id=patient.id,
        professional_id=add_account(db, Role.PROFESSIONAL).id,
        starts_at=starts_at,
        ends_at=starts_at + timedelta(minutes=45),
        kind=kind,
        status=status,
        created_by=uuid.uuid4(),
    )
    db.add(appointment)
    db.commit()
    return account, appointment


def todays_code(client_as) -> str:
    return client_as(Role.SECRETARY).get(CODE_URL).json()["code"]


# --- the code on the tablet ---------------------------------------------------


def test_reception_gets_the_same_code_all_day(db, client_as):
    first = client_as(Role.SECRETARY).get(CODE_URL).json()
    second = client_as(Role.SECRETARY).get(CODE_URL).json()

    assert first == second
    assert len(first["code"]) >= 8


def test_a_new_day_brings_a_new_code(db, client_as):
    yesterday = datetime.now(UTC).date() - timedelta(days=1)
    db.add(ArrivalCode(day=yesterday, code="old-code"))
    db.commit()

    code = todays_code(client_as)

    assert code != "old-code"


@pytest.mark.parametrize("role", NOT_RECEPTION)
def test_only_reception_gets_the_code_and_a_refusal_is_audited(db, client_as, role):
    response = client_as(role).get(CODE_URL)

    assert response.status_code == 403
    assert "reception.denied" in audit_actions(db)


# --- the patient says they're here ----------------------------------------------


def test_patient_reports_their_arrival_and_the_board_shows_it(db, client_as):
    account, appointment = patient_with_appointment(db)
    code = todays_code(client_as)

    response = client_as(Role.PATIENT, account.id).post(REPORT_URL, json={"code": code})
    board = client_as(Role.SECRETARY).get("/api/v1/reception/today").json()

    assert response.status_code == 200
    assert response.json()["professional_name"] == "Jordan Praticien"
    assert board[0]["patient_reported_at"] is not None
    assert board[0]["status"] == "scheduled"  # reception still confirms
    assert "appointment.arrival_report" in audit_actions(db)


def test_reporting_twice_keeps_the_first_time(db, client_as):
    account, _ = patient_with_appointment(db)
    code = todays_code(client_as)
    client = client_as(Role.PATIENT, account.id)

    first = client.post(REPORT_URL, json={"code": code}).json()
    second = client.post(REPORT_URL, json={"code": code}).json()

    assert first["reported_at"] == second["reported_at"]


def test_a_wrong_or_old_code_is_refused(db, client_as):
    account, _ = patient_with_appointment(db)
    todays_code(client_as)

    response = client_as(Role.PATIENT, account.id).post(REPORT_URL, json={"code": "old-code"})

    assert response.status_code == 409


def test_no_code_made_today_means_no_check_in(db, client_as):
    account, _ = patient_with_appointment(db)

    response = client_as(Role.PATIENT, account.id).post(REPORT_URL, json={"code": "anything"})

    assert response.status_code == 409


@pytest.mark.parametrize(
    "kind, status, days",
    [
        (AppointmentKind.PHONE, AppointmentStatus.SCHEDULED, 0),  # nobody comes in
        (AppointmentKind.ON_SITE, AppointmentStatus.ARRIVED, 0),  # already checked in
        (AppointmentKind.ON_SITE, AppointmentStatus.SCHEDULED, 1),  # tomorrow
    ],
)
def test_only_an_on_site_appointment_still_to_come_today_can_be_reported(
    db, client_as, kind, status, days
):
    starts_at = datetime.now(UTC) + timedelta(days=days)
    account, _ = patient_with_appointment(db, starts_at, kind, status)
    code = todays_code(client_as)

    response = client_as(Role.PATIENT, account.id).post(REPORT_URL, json={"code": code})

    assert response.status_code == 404


@pytest.mark.parametrize("role", [Role.SECRETARY, Role.PROFESSIONAL, Role.COORDINATOR, Role.ADMIN])
def test_staff_cannot_report_an_arrival_and_it_is_audited(db, client_as, role):
    code = todays_code(client_as)

    response = client_as(role).post(REPORT_URL, json={"code": code})

    assert response.status_code == 403
    assert "appointment.arrival_report.denied" in audit_actions(db)


def test_a_patient_account_without_a_file_is_refused(db, client_as):
    code = todays_code(client_as)

    response = client_as(Role.PATIENT).post(REPORT_URL, json={"code": code})

    assert response.status_code == 403


def test_reception_confirms_a_reported_arrival_with_the_usual_status_change(db, client_as):
    account, appointment = patient_with_appointment(db)
    client_as(Role.PATIENT, account.id).post(REPORT_URL, json={"code": todays_code(client_as)})

    response = client_as(Role.SECRETARY).post(
        f"/api/v1/reception/appointments/{appointment.id}/status", json={"status": "arrived"}
    )

    assert response.status_code == 200
    assert response.json()["status"] == "arrived"
