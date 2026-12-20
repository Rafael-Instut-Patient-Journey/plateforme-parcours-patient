"""Waiting lists, and freed times offered to the patients who wait. Synthetic data."""

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.identity_access.service import Role
from app.modules.notifications.models import Notification, Template
from app.modules.scheduling.models import (
    Appointment,
    AppointmentStatus,
    OfferStatus,
    SlotOffer,
    WaitlistEntry,
    WaitlistStatus,
)
from tests.scheduling.test_scheduling import (
    HOUR,
    NINE,
    add_account,
    add_appointment,
    add_patient,
    assign,
    audit_actions,
)

WAITLIST = "/api/v1/scheduling/waitlist"
OFFERS = "/api/v1/scheduling/slot-offers"


@pytest.fixture
def practitioner(db: Session):
    return add_account(db, Role.PROFESSIONAL)


def waiting_patient(db: Session, professional_id: uuid.UUID, minutes: int = 45):
    """A patient with an account, in the practitioner's care team, on their waiting list."""
    account = add_account(db, Role.PATIENT, "Alex Synthetic")
    patient = add_patient(db, account.id)
    assign(db, professional_id, patient.id)
    entry = WaitlistEntry(
        patient_id=patient.id,
        professional_id=professional_id,
        minutes=minutes,
        created_by=uuid.uuid4(),
        created_at=datetime.now(UTC) - timedelta(days=1),
    )
    db.add(entry)
    db.commit()
    return account, patient, entry


def booked(db: Session, professional_id: uuid.UUID, starts_at: datetime = NINE) -> Appointment:
    """Someone else's appointment with the practitioner, which will be called off."""
    other = add_patient(db)
    assign(db, professional_id, other.id)
    return add_appointment(db, other.id, professional_id, starts_at)


def offers(db: Session) -> list[SlotOffer]:
    return list(db.scalars(select(SlotOffer)))


# --- the list -------------------------------------------------------------------


@pytest.mark.parametrize("role", [Role.SECRETARY, Role.COORDINATOR])
def test_reception_or_coordinator_adds_a_patient_and_it_is_audited(
    db, client_as, practitioner, role
):
    patient = add_patient(db)
    assign(db, practitioner.id, patient.id)

    response = client_as(role).post(
        WAITLIST,
        json={
            "patient_id": str(patient.id),
            "professional_id": str(practitioner.id),
            "minutes": 30,
        },
    )

    assert response.status_code == 201
    assert response.json()["patient_name"] == "Alex Synthetic"
    assert "waitlist.add" in audit_actions(db)


@pytest.mark.parametrize("role", [Role.PROFESSIONAL, Role.PATIENT, Role.ADMIN])
def test_other_roles_cannot_add_and_it_is_audited(db, client_as, practitioner, role):
    patient = add_patient(db)
    assign(db, practitioner.id, patient.id)

    response = client_as(role).post(
        WAITLIST, json={"patient_id": str(patient.id), "professional_id": str(practitioner.id)}
    )

    assert response.status_code == 403
    assert "waitlist.add.denied" in audit_actions(db)


def test_a_patient_waits_once_per_practitioner(db, client_as, practitioner):
    _, patient, _ = waiting_patient(db, practitioner.id)

    response = client_as(Role.SECRETARY).post(
        WAITLIST, json={"patient_id": str(patient.id), "professional_id": str(practitioner.id)}
    )

    assert response.status_code == 409


def test_only_a_practitioner_of_the_care_team_can_be_waited_for(db, client_as, practitioner):
    patient = add_patient(db)

    response = client_as(Role.SECRETARY).post(
        WAITLIST, json={"patient_id": str(patient.id), "professional_id": str(practitioner.id)}
    )

    assert response.status_code == 409


def test_reception_lists_and_removes_waiting_patients(db, client_as, practitioner):
    _, _, entry = waiting_patient(db, practitioner.id)
    client = client_as(Role.SECRETARY)

    listed = client.get(WAITLIST).json()
    removed = client.delete(f"{WAITLIST}/{entry.id}")

    assert [e["id"] for e in listed] == [str(entry.id)]
    assert removed.status_code == 204
    db.refresh(entry)
    assert entry.status == WaitlistStatus.REMOVED
    assert client.get(WAITLIST).json() == []
    assert {"waitlist.list", "waitlist.remove"} <= set(audit_actions(db))


@pytest.mark.parametrize("role", [Role.PROFESSIONAL, Role.PATIENT, Role.ADMIN])
def test_other_roles_cannot_see_or_change_the_list(db, client_as, practitioner, role):
    _, _, entry = waiting_patient(db, practitioner.id)

    listed = client_as(role).get(WAITLIST)
    removed = client_as(role).delete(f"{WAITLIST}/{entry.id}")

    assert (listed.status_code, removed.status_code) == (403, 403)
    assert {"waitlist.list.denied", "waitlist.remove.denied"} <= set(audit_actions(db))


# --- freed times are offered ----------------------------------------------------


def test_a_cancelled_appointment_is_offered_to_the_waiting_patient(db, client_as, practitioner):
    account, _, entry = waiting_patient(db, practitioner.id)
    appointment = booked(db, practitioner.id)

    client_as(Role.SECRETARY).post(f"/api/v1/scheduling/appointments/{appointment.id}/cancel")

    [offer] = offers(db)
    assert offer.entry_id == entry.id
    assert offer.starts_at.replace(tzinfo=UTC) == NINE
    notified = db.scalars(select(Notification).where(Notification.recipient_id == account.id))
    assert [n.template for n in notified] == [Template.SLOT_OFFERED]
    assert "slot_offer.create" in audit_actions(db)


def test_a_moved_appointment_offers_its_old_time(db, client_as, practitioner):
    waiting_patient(db, practitioner.id)
    appointment = booked(db, practitioner.id)
    later = NINE + 4 * HOUR

    client_as(Role.SECRETARY).post(
        f"/api/v1/scheduling/appointments/{appointment.id}/reschedule",
        json={"starts_at": later.isoformat(), "ends_at": (later + HOUR).isoformat()},
    )

    assert [o.starts_at.replace(tzinfo=UTC) for o in offers(db)] == [NINE]


def test_a_time_too_short_or_too_close_is_not_offered(db, client_as, practitioner):
    waiting_patient(db, practitioner.id, minutes=90)  # wants longer than the hour freed
    soon = booked(db, practitioner.id, datetime.now(UTC) + timedelta(minutes=30))
    far = booked(db, practitioner.id)

    client = client_as(Role.SECRETARY)
    client.post(f"/api/v1/scheduling/appointments/{soon.id}/cancel")
    client.post(f"/api/v1/scheduling/appointments/{far.id}/cancel")

    assert offers(db) == []


def test_the_longest_waiting_patients_are_offered_first(db, client_as, practitioner):
    entries = [waiting_patient(db, practitioner.id)[2] for _ in range(4)]
    for days, entry in enumerate(entries):
        entry.created_at = datetime.now(UTC) - timedelta(days=10 - days)
    db.commit()
    appointment = booked(db, practitioner.id)

    client_as(Role.SECRETARY).post(f"/api/v1/scheduling/appointments/{appointment.id}/cancel")

    assert {o.entry_id for o in offers(db)} == {e.id for e in entries[:3]}


# --- the patient answers --------------------------------------------------------


def offered(db: Session, client_as, practitioner):
    """Two waiting patients, one freed time offered to both."""
    first = waiting_patient(db, practitioner.id)
    second = waiting_patient(db, practitioner.id)
    appointment = booked(db, practitioner.id)
    client_as(Role.SECRETARY).post(f"/api/v1/scheduling/appointments/{appointment.id}/cancel")
    by_entry = {o.entry_id: o for o in offers(db)}
    return first, second, by_entry[first[2].id], by_entry[second[2].id]


def test_patient_sees_their_offer_and_accepts_it(db, client_as, practitioner):
    (account, patient, entry), _, mine, theirs = offered(db, client_as, practitioner)
    client = client_as(Role.PATIENT, account.id)

    listed = client.get(f"{OFFERS}/mine").json()
    response = client.post(f"{OFFERS}/{mine.id}/accept")

    assert [o["id"] for o in listed] == [str(mine.id)]
    assert response.status_code == 200
    appointment = db.scalar(select(Appointment).where(Appointment.patient_id == patient.id))
    assert appointment.status == AppointmentStatus.SCHEDULED
    assert appointment.ends_at - appointment.starts_at == timedelta(minutes=45)
    db.refresh(entry)
    db.refresh(theirs)
    assert entry.status == WaitlistStatus.BOOKED
    assert theirs.status == OfferStatus.TAKEN
    assert {"slot_offer.list", "slot_offer.accept"} <= set(audit_actions(db))


def test_the_second_patient_finds_the_time_taken(db, client_as, practitioner):
    (first, *_), (second, *_), mine, theirs = offered(db, client_as, practitioner)

    client_as(Role.PATIENT, first.id).post(f"{OFFERS}/{mine.id}/accept")
    response = client_as(Role.PATIENT, second.id).post(f"{OFFERS}/{theirs.id}/accept")

    assert response.status_code == 409
    assert client_as(Role.PATIENT, second.id).get(f"{OFFERS}/mine").json() == []


def test_patient_declines_and_keeps_waiting(db, client_as, practitioner):
    (account, _, entry), _, mine, _ = offered(db, client_as, practitioner)

    response = client_as(Role.PATIENT, account.id).post(f"{OFFERS}/{mine.id}/decline")

    assert response.status_code == 204
    db.refresh(mine)
    db.refresh(entry)
    assert (mine.status, entry.status) == (OfferStatus.DECLINED, WaitlistStatus.WAITING)
    assert "slot_offer.decline" in audit_actions(db)


def test_patient_cannot_answer_someone_elses_offer(db, client_as, practitioner):
    (first, *_), _, _, theirs = offered(db, client_as, practitioner)
    client = client_as(Role.PATIENT, first.id)

    accepted = client.post(f"{OFFERS}/{theirs.id}/accept")
    declined = client.post(f"{OFFERS}/{theirs.id}/decline")

    assert (accepted.status_code, declined.status_code) == (403, 403)
    assert {"slot_offer.accept.denied", "slot_offer.decline.denied"} <= set(audit_actions(db))


@pytest.mark.parametrize("role", [Role.SECRETARY, Role.PROFESSIONAL, Role.ADMIN])
def test_staff_cannot_answer_or_list_offers_for_a_patient(db, client_as, practitioner, role):
    *_, mine, _ = offered(db, client_as, practitioner)

    listed = client_as(role).get(f"{OFFERS}/mine")
    accepted = client_as(role).post(f"{OFFERS}/{mine.id}/accept")

    assert (listed.status_code, accepted.status_code) == (403, 403)
    assert "slot_offer.list.denied" in audit_actions(db)


def test_a_removed_patient_no_longer_sees_their_offer(db, client_as, practitioner):
    (account, _, entry), *_ = offered(db, client_as, practitioner)

    client_as(Role.SECRETARY).delete(f"{WAITLIST}/{entry.id}")

    assert client_as(Role.PATIENT, account.id).get(f"{OFFERS}/mine").json() == []
