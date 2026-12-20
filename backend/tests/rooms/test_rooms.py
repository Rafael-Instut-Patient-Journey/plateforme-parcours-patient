"""Rooms: the catalogue, discipline needs, the day's allocation, and who sees which room.
Synthetic data only."""

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.identity_access.service import Role
from app.modules.rooms.models import BookingStatus, Room, RoomBooking, RoomKind
from app.modules.scheduling.models import (
    Appointment,
    AppointmentKind,
    AppointmentStatus,
    GroupSession,
)
from tests.reception.test_reception import audit_actions
from tests.scheduling.test_scheduling import add_account, add_patient

ROOMS = "/api/v1/rooms"
STAFF = [Role.SECRETARY, Role.COORDINATOR]
# A Tuesday in the future: no weekend or clock-change surprises.
DAY = "2030-01-15"
NINE = datetime(2030, 1, 15, 8, 0, tzinfo=UTC)  # 9:00 in Paris
HOUR = timedelta(hours=1)


def add_room(
    db: Session, name: str, kind: RoomKind = RoomKind.CONSULTATION, capacity: int = 1
) -> Room:
    room = Room(name=name, kind=kind, capacity=capacity, created_by=uuid.uuid4())
    db.add(room)
    db.commit()
    return room


def add_appointment(
    db: Session,
    professional_id: uuid.UUID,
    starts_at: datetime = NINE,
    patient_id: uuid.UUID | None = None,
    kind: AppointmentKind = AppointmentKind.ON_SITE,
) -> Appointment:
    appointment = Appointment(
        patient_id=patient_id or add_patient(db).id,
        professional_id=professional_id,
        starts_at=starts_at,
        ends_at=starts_at + HOUR,
        kind=kind,
        created_by=uuid.uuid4(),
    )
    db.add(appointment)
    db.commit()
    return appointment


def placements(body: dict) -> dict[str, dict]:
    return {p["appointment_id"] or p["group_session_id"]: p for p in body["placements"]}


@pytest.fixture
def practitioner(db: Session):
    return add_account(db, Role.PROFESSIONAL)


# --- catalogue ----------------------------------------------------------------------


def test_admin_adds_lists_and_retires_rooms(db, client_as):
    client = client_as(Role.ADMIN)

    created = client.post(ROOMS, json={"name": "Cabinet 1", "equipment": "Table de massage"})
    retired = client.patch(f"{ROOMS}/{created.json()['id']}", json={"active": False})
    listed = client.get(ROOMS).json()

    assert created.status_code == 201
    assert retired.json()["active"] is False
    assert [r["name"] for r in listed] == ["Cabinet 1"]


def test_two_rooms_cannot_share_a_name(db, client_as):
    add_room(db, "Cabinet 1")

    response = client_as(Role.ADMIN).post(ROOMS, json={"name": "Cabinet 1"})

    assert response.status_code == 409


@pytest.mark.parametrize("role", STAFF)
def test_staff_read_rooms_but_only_admins_change_them(db, client_as, role):
    room = add_room(db, "Cabinet 1")
    client = client_as(role)

    listed = client.get(ROOMS)
    responses = [
        client.post(ROOMS, json={"name": "Cabinet 2"}),
        client.patch(f"{ROOMS}/{room.id}", json={"active": False}),
        client.post(f"{ROOMS}/discipline-needs", json={"discipline": "APA", "kind": "group"}),
    ]

    assert listed.status_code == 200
    assert {r.status_code for r in responses} == {403}
    assert "room.denied" in audit_actions(db)


def test_admins_cannot_see_the_days_allocation(db, client_as):
    client = client_as(Role.ADMIN)

    responses = [client.get(f"{ROOMS}/days/{DAY}"), client.post(f"{ROOMS}/days/{DAY}/propose")]

    assert {r.status_code for r in responses} == {403}
    assert "room.denied" in audit_actions(db)


@pytest.mark.parametrize("role", [Role.PATIENT, Role.PROFESSIONAL])
def test_other_roles_cannot_manage_rooms_and_it_is_audited(db, client_as, role):
    client = client_as(role)

    responses = [
        client.get(ROOMS),
        client.post(ROOMS, json={"name": "Cabinet 1"}),
        client.get(f"{ROOMS}/days/{DAY}"),
        client.post(f"{ROOMS}/days/{DAY}/propose"),
    ]

    assert {r.status_code for r in responses} == {403}
    assert "room.denied" in audit_actions(db)


def test_a_discipline_need_is_set_then_changed(db, client_as):
    client = client_as(Role.ADMIN)

    client.post(f"{ROOMS}/discipline-needs", json={"discipline": "APA", "kind": "group"})
    client.post(f"{ROOMS}/discipline-needs", json={"discipline": "APA", "kind": "movement"})

    assert client.get(f"{ROOMS}/discipline-needs").json() == [
        {"discipline": "APA", "kind": "movement"}
    ]


# --- the day's allocation -------------------------------------------------------------------


def test_proposals_fit_each_appointment_without_double_booking(db, client_as, practitioner):
    add_room(db, "Cabinet 1")
    add_room(db, "Cabinet 2")
    other = add_account(db, Role.PROFESSIONAL, "Robin Kiné")
    first = add_appointment(db, practitioner.id)
    second = add_appointment(db, other.id)  # same time: needs the other room
    third = add_appointment(db, other.id, NINE + 3 * HOUR)

    body = client_as(Role.SECRETARY).post(f"{ROOMS}/days/{DAY}/propose").json()

    placed = placements(body)
    assert placed[str(first.id)]["room_name"] != placed[str(second.id)]["room_name"]
    # Robin stays in the same room for the afternoon.
    assert placed[str(third.id)]["room_name"] == placed[str(second.id)]["room_name"]
    assert {p["status"] for p in placed.values()} == {"proposed"}
    assert "room.propose" in audit_actions(db)


def test_a_discipline_is_placed_in_the_kind_of_room_it_needs(db, client_as):
    add_room(db, "Cabinet 1")
    add_room(db, "Salle de mouvement", RoomKind.MOVEMENT)
    coach = add_account(db, Role.PROFESSIONAL, "Sam Coach")
    coach.discipline = "Activité physique adaptée"
    db.commit()
    appointment = add_appointment(db, coach.id)
    client_as(Role.ADMIN).post(
        f"{ROOMS}/discipline-needs", json={"discipline": coach.discipline, "kind": "movement"}
    )

    body = client_as(Role.SECRETARY).post(f"{ROOMS}/days/{DAY}/propose").json()

    assert placements(body)[str(appointment.id)]["room_name"] == "Salle de mouvement"


def test_what_does_not_fit_stays_to_place(db, client_as, practitioner):
    add_room(db, "Cabinet 1")
    other = add_account(db, Role.PROFESSIONAL, "Robin Kiné")
    add_appointment(db, practitioner.id)
    left = add_appointment(db, other.id)

    body = client_as(Role.SECRETARY).post(f"{ROOMS}/days/{DAY}/propose").json()

    assert placements(body)[str(left.id)]["room_id"] is None


def test_phone_and_cancelled_appointments_need_no_room(db, client_as, practitioner):
    add_room(db, "Cabinet 1")
    add_appointment(db, practitioner.id, kind=AppointmentKind.PHONE)
    cancelled = add_appointment(db, practitioner.id, NINE + 2 * HOUR)
    cancelled.status = AppointmentStatus.CANCELLED
    db.commit()

    body = client_as(Role.SECRETARY).get(f"{ROOMS}/days/{DAY}").json()

    assert body["placements"] == []


def test_a_group_session_gets_a_group_room_big_enough(db, client_as, practitioner):
    add_room(db, "Petite salle", RoomKind.GROUP, capacity=4)
    add_room(db, "Grande salle", RoomKind.GROUP, capacity=12)
    session = GroupSession(
        professional_id=practitioner.id,
        title="Atelier sommeil",
        starts_at=NINE,
        ends_at=NINE + HOUR,
        capacity=10,
        created_by=uuid.uuid4(),
    )
    db.add(session)
    db.commit()

    body = client_as(Role.COORDINATOR).post(f"{ROOMS}/days/{DAY}/propose").json()

    assert placements(body)[str(session.id)]["room_name"] == "Grande salle"


def test_staff_confirm_the_days_proposals(db, client_as, practitioner):
    add_room(db, "Cabinet 1")
    add_appointment(db, practitioner.id)
    client = client_as(Role.SECRETARY)
    client.post(f"{ROOMS}/days/{DAY}/propose")

    body = client.post(f"{ROOMS}/days/{DAY}/confirm").json()

    assert [p["status"] for p in body["placements"]] == ["confirmed"]
    assert "room.confirm" in audit_actions(db)


def test_staff_move_an_appointment_to_a_free_room_only(db, client_as, practitioner):
    first_room, second_room = add_room(db, "Cabinet 1"), add_room(db, "Cabinet 2")
    other = add_account(db, Role.PROFESSIONAL, "Robin Kiné")
    mine, theirs = add_appointment(db, practitioner.id), add_appointment(db, other.id)
    client = client_as(Role.SECRETARY)
    client.post(f"{ROOMS}/days/{DAY}/propose")
    taken_room = placements(client.get(f"{ROOMS}/days/{DAY}").json())[str(theirs.id)]["room_id"]

    refused = client.post(
        f"{ROOMS}/bookings", json={"appointment_id": str(mine.id), "room_id": taken_room}
    )
    free_room = str(first_room.id) if taken_room == str(second_room.id) else str(second_room.id)
    moved = client.post(
        f"{ROOMS}/bookings", json={"appointment_id": str(mine.id), "room_id": free_room}
    )

    assert refused.status_code == 409
    placed = placements(moved.json())[str(mine.id)]
    assert (placed["room_id"], placed["status"]) == (free_room, "confirmed")
    assert "room.assign" in audit_actions(db)


def test_a_moved_appointment_leaves_its_room_and_is_placed_again(db, client_as, practitioner):
    add_room(db, "Cabinet 1")
    appointment = add_appointment(db, practitioner.id)
    client = client_as(Role.SECRETARY)
    client.post(f"{ROOMS}/days/{DAY}/propose")
    appointment.starts_at, appointment.ends_at = NINE + 2 * HOUR, NINE + 3 * HOUR
    db.commit()

    stale = client.get(f"{ROOMS}/days/{DAY}").json()
    again = client.post(f"{ROOMS}/days/{DAY}/propose").json()

    assert placements(stale)[str(appointment.id)]["room_id"] is None
    assert placements(again)[str(appointment.id)]["room_name"] == "Cabinet 1"
    assert len(db.scalars(select(RoomBooking)).all()) == 1


def test_staff_release_a_room(db, client_as, practitioner):
    add_room(db, "Cabinet 1")
    appointment = add_appointment(db, practitioner.id)
    client = client_as(Role.SECRETARY)
    booking_id = placements(client.post(f"{ROOMS}/days/{DAY}/propose").json())[str(appointment.id)][
        "booking_id"
    ]

    response = client.delete(f"{ROOMS}/bookings/{booking_id}")

    assert response.status_code == 204
    assert db.scalar(select(RoomBooking.id)) is None
    assert "room.release" in audit_actions(db)


def test_a_retired_room_gets_no_new_booking(db, client_as, practitioner):
    room = add_room(db, "Cabinet 1")
    room.active = False
    db.commit()
    appointment = add_appointment(db, practitioner.id)

    proposed = client_as(Role.SECRETARY).post(f"{ROOMS}/days/{DAY}/propose").json()
    chosen = client_as(Role.SECRETARY).post(
        f"{ROOMS}/bookings", json={"appointment_id": str(appointment.id), "room_id": str(room.id)}
    )

    assert placements(proposed)[str(appointment.id)]["room_id"] is None
    assert chosen.status_code == 404


# --- who sees the room -----------------------------------------------------------------------


def confirmed_room(db: Session, appointment: Appointment, name: str = "Cabinet 1") -> None:
    room = add_room(db, name)
    db.add(
        RoomBooking(
            room_id=room.id,
            appointment_id=appointment.id,
            starts_at=appointment.starts_at,
            ends_at=appointment.ends_at,
            status=BookingStatus.CONFIRMED,
            created_by=uuid.uuid4(),
        )
    )
    db.commit()


def test_patient_and_practitioner_see_the_confirmed_room(db, client_as, practitioner):
    account = add_account(db, Role.PATIENT, "Alex Synthetic")
    patient = add_patient(db, account.id)
    appointment = add_appointment(db, practitioner.id, patient_id=patient.id)
    confirmed_room(db, appointment)
    url = f"{ROOMS}/appointments?ids={appointment.id}"

    as_patient = client_as(Role.PATIENT, account.id).get(url).json()
    as_practitioner = client_as(Role.PROFESSIONAL, practitioner.id).get(url).json()

    expected = [{"appointment_id": str(appointment.id), "room_name": "Cabinet 1"}]
    assert as_patient == as_practitioner == expected
    assert "room.read" in audit_actions(db)


def test_a_proposed_room_is_not_shown_yet(db, client_as, practitioner):
    add_room(db, "Cabinet 1")
    appointment = add_appointment(db, practitioner.id)
    client_as(Role.SECRETARY).post(f"{ROOMS}/days/{DAY}/propose")

    rooms = client_as(Role.PROFESSIONAL, practitioner.id).get(
        f"{ROOMS}/appointments?ids={appointment.id}"
    )

    assert rooms.json() == []


def test_a_cancelled_appointment_shows_no_room(db, client_as, practitioner):
    appointment = add_appointment(db, practitioner.id)
    confirmed_room(db, appointment)
    appointment.status = AppointmentStatus.CANCELLED
    db.commit()

    rooms = client_as(Role.SECRETARY).get(f"{ROOMS}/appointments?ids={appointment.id}")

    assert rooms.json() == []


@pytest.mark.parametrize("role", [Role.PATIENT, Role.PROFESSIONAL, Role.ADMIN])
def test_someone_elses_appointment_room_is_refused_and_audited(db, client_as, practitioner, role):
    appointment = add_appointment(db, practitioner.id)
    confirmed_room(db, appointment)

    response = client_as(role).get(f"{ROOMS}/appointments?ids={appointment.id}")

    assert response.status_code == 403
    assert "room.read.denied" in audit_actions(db)


def test_an_unknown_appointment_is_refused_like_someone_elses(db, client_as):
    response = client_as(Role.PATIENT).get(f"{ROOMS}/appointments?ids={uuid.uuid4()}")

    assert response.status_code == 403
