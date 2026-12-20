"""Staff meetings: booking a room, inviting colleagues, the Outlook calendar file, and who may
do what. Synthetic data only."""

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.identity_access.service import Role
from app.modules.notifications.models import Notification
from app.modules.rooms.models import RoomBooking, RoomKind
from app.modules.scheduling.models import GroupSession
from tests.rooms.test_rooms import DAY, HOUR, NINE, add_appointment, add_room
from tests.scheduling.test_scheduling import add_account, add_patient, assign

MEETINGS = "/api/v1/meetings"
ROOMS = "/api/v1/rooms"
WHEN = {"starts_at": NINE.isoformat(), "ends_at": (NINE + HOUR).isoformat()}


def notified(db: Session, template: str) -> set:
    query = select(Notification.recipient_id).where(Notification.template == template)
    return set(db.scalars(query))


@pytest.fixture
def team(db: Session):
    organizer = add_account(db, Role.COORDINATOR, "Morgan Coordination")
    colleague = add_account(db, Role.PROFESSIONAL, "Sam Praticien")
    room = add_room(db, "Salle de réunion", RoomKind.GROUP, capacity=8)
    return organizer, colleague, room


def book(client, colleague, room, **extra):
    body = {
        "title": "Point d’équipe",
        **WHEN,
        "people": 2,
        "attendee_ids": [str(colleague.id)],
        "room_id": str(room.id),
        **extra,
    }
    return client.post(MEETINGS, json=body)


# --- finding a room -----------------------------------------------------------------------


@pytest.mark.parametrize("role", [Role.PROFESSIONAL, Role.COORDINATOR, Role.SECRETARY])
def test_staff_get_the_smallest_free_room_that_fits_first(db, client_as, role):
    add_room(db, "Grande salle", RoomKind.GROUP, capacity=20)
    add_room(db, "Petite salle", RoomKind.GROUP, capacity=6)
    add_room(db, "Cabinet 1")
    busy = add_room(db, "Salle occupée", RoomKind.GROUP, capacity=6)
    db.add(RoomBooking(room_id=busy.id, group_session_id=busy.id, **_window(), created_by=busy.id))
    db.commit()

    response = client_as(role).get(f"{ROOMS}/available", params={**WHEN, "people": 5})

    assert response.status_code == 200
    assert [r["name"] for r in response.json()["fits"]] == ["Petite salle", "Grande salle"]
    assert [r["name"] for r in response.json()["smaller"]] == ["Cabinet 1"]
    assert response.json()["other_times"] == []


def test_when_nothing_fits_smaller_rooms_and_other_times_are_offered(db, client_as):
    big = add_room(db, "Salle de sport", RoomKind.MOVEMENT, capacity=12)
    add_room(db, "Bureau 301")
    db.add(RoomBooking(room_id=big.id, group_session_id=big.id, **_window(), created_by=big.id))
    db.commit()

    body = client_as(Role.SECRETARY).get(f"{ROOMS}/available", params={**WHEN, "people": 10})

    result = body.json()
    assert result["fits"] == []
    assert [r["name"] for r in result["smaller"]] == ["Bureau 301"]
    starts = [o["starts_at"] for o in result["other_times"]]
    assert (NINE + HOUR).isoformat().replace("+00:00", "Z") in starts
    assert {o["room"]["name"] for o in result["other_times"]} == {"Salle de sport"}


@pytest.mark.parametrize("role", [Role.PATIENT, Role.ADMIN])
def test_other_roles_cannot_search_rooms(db, client_as, role):
    response = client_as(role).get(f"{ROOMS}/available", params={**WHEN, "people": 2})

    assert response.status_code == 403


# --- booking a meeting --------------------------------------------------------------------


def test_a_meeting_books_its_room_and_invites_colleagues(db, client_as, team):
    organizer, colleague, room = team

    response = book(client_as(Role.COORDINATOR, organizer.id), colleague, room)

    assert response.status_code == 201
    body = response.json()
    assert body["room_name"] == "Salle de réunion"
    assert [p["full_name"] for p in body["attendees"]] == ["Sam Praticien"]
    assert body["organizer"]["full_name"] == "Morgan Coordination"
    assert body["mine"] is True
    assert notified(db, "meeting_invited") == {colleague.id}


def test_a_room_taken_at_that_time_is_refused(db, client_as, team):
    organizer, colleague, room = team
    client = client_as(Role.COORDINATOR, organizer.id)
    book(client, colleague, room)

    response = book(client, colleague, room, title="Autre réunion")

    assert response.status_code == 409


def test_a_meeting_without_a_room_is_allowed(db, client_as, team):
    organizer, colleague, _ = team

    response = client_as(Role.COORDINATOR, organizer.id).post(
        MEETINGS, json={"title": "Appel", **WHEN, "people": 2, "attendee_ids": [str(colleague.id)]}
    )

    assert response.status_code == 201
    assert response.json()["room_name"] is None


def test_the_room_must_hold_everyone_counted(db, client_as, team):
    organizer, colleague, room = team

    response = book(client_as(Role.COORDINATOR, organizer.id), colleague, room, people=1)

    assert response.status_code == 409


def test_patients_cannot_be_invited(db, client_as, team):
    organizer, _, room = team
    patient = add_account(db, Role.PATIENT, "Alex Synthetic")

    response = book(client_as(Role.COORDINATOR, organizer.id), patient, room)

    assert response.status_code == 404


def test_a_teams_link_must_be_a_web_address(db, client_as, team):
    organizer, colleague, room = team

    response = book(
        client_as(Role.COORDINATOR, organizer.id), colleague, room, teams_url="javascript:x"
    )

    assert response.status_code == 422


@pytest.mark.parametrize("role", [Role.PATIENT, Role.ADMIN])
def test_other_roles_cannot_organise_meetings(db, client_as, team, role):
    _, colleague, room = team

    response = book(client_as(role), colleague, room)

    assert response.status_code == 403


# --- seeing and changing meetings ---------------------------------------------------------


def test_organiser_and_attendees_see_the_meeting_others_do_not(db, client_as, team):
    organizer, colleague, room = team
    book(client_as(Role.COORDINATOR, organizer.id), colleague, room)
    stranger = add_account(db, Role.PROFESSIONAL, "Robin Ailleurs")
    window = {"start": DAY, "end": DAY}

    as_attendee = client_as(Role.PROFESSIONAL, colleague.id).get(MEETINGS, params=window).json()
    as_stranger = client_as(Role.PROFESSIONAL, stranger.id).get(MEETINGS, params=window).json()

    assert [m["title"] for m in as_attendee] == ["Point d’équipe"]
    assert as_attendee[0]["mine"] is False
    assert as_stranger == []


def test_moving_a_meeting_moves_its_room_and_tells_attendees(db, client_as, team):
    organizer, colleague, room = team
    client = client_as(Role.COORDINATOR, organizer.id)
    meeting = book(client, colleague, room).json()
    later = {"starts_at": (NINE + 2 * HOUR).isoformat(), "ends_at": (NINE + 3 * HOUR).isoformat()}

    response = client.patch(f"{MEETINGS}/{meeting['id']}", json=later)

    assert response.status_code == 200
    assert response.json()["room_name"] == "Salle de réunion"
    booking = db.scalar(select(RoomBooking).where(RoomBooking.meeting_id.is_not(None)))
    assert booking.starts_at.replace(tzinfo=None) == (NINE + 2 * HOUR).replace(tzinfo=None)
    assert notified(db, "meeting_moved") == {colleague.id}


def test_giving_the_room_back_frees_it(db, client_as, team):
    organizer, colleague, room = team
    client = client_as(Role.COORDINATOR, organizer.id)
    meeting = book(client, colleague, room).json()

    response = client.patch(f"{MEETINGS}/{meeting['id']}", json={"room_id": None})

    assert response.json()["room_name"] is None
    assert db.scalar(select(RoomBooking)) is None


def test_only_the_organiser_changes_or_cancels(db, client_as, team):
    organizer, colleague, room = team
    meeting = book(client_as(Role.COORDINATOR, organizer.id), colleague, room).json()
    attendee = client_as(Role.PROFESSIONAL, colleague.id)

    changed = attendee.patch(f"{MEETINGS}/{meeting['id']}", json={"title": "Autre"})
    cancelled = attendee.post(f"{MEETINGS}/{meeting['id']}/cancel")

    assert changed.status_code == 403
    assert cancelled.status_code == 403


def test_cancelling_frees_the_room_and_tells_attendees(db, client_as, team):
    organizer, colleague, room = team
    client = client_as(Role.COORDINATOR, organizer.id)
    meeting = book(client, colleague, room).json()

    response = client.post(f"{MEETINGS}/{meeting['id']}/cancel")

    assert response.status_code == 204
    assert db.scalar(select(RoomBooking)) is None
    assert notified(db, "meeting_cancelled") == {colleague.id}
    listed = client.get(MEETINGS, params={"start": DAY, "end": DAY}).json()
    assert listed == []


# --- working with Outlook and Teams ---------------------------------------------------------


def test_attendees_get_a_calendar_file_for_outlook(db, client_as, team):
    organizer, colleague, room = team
    meeting = book(
        client_as(Role.COORDINATOR, organizer.id),
        colleague,
        room,
        teams_url="https://teams.microsoft.com/l/meetup-join/synthetic",
    ).json()

    response = client_as(Role.PROFESSIONAL, colleague.id).get(
        f"{MEETINGS}/{meeting['id']}/calendar"
    )

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/calendar")
    text = response.text
    assert f"UID:{meeting['id']}@cordi\r\n" in text
    assert "DTSTART:20300115T080000Z\r\n" in text
    assert "LOCATION:Salle de réunion\r\n" in text
    assert "URL:https://teams.microsoft.com/l/meetup-join/synthetic\r\n" in text
    assert all(len(line.encode()) <= 75 for line in text.split("\r\n"))


def test_someone_not_invited_gets_no_calendar_file(db, client_as, team):
    organizer, colleague, room = team
    meeting = book(client_as(Role.COORDINATOR, organizer.id), colleague, room).json()
    stranger = add_account(db, Role.PROFESSIONAL, "Robin Ailleurs")

    response = client_as(Role.PROFESSIONAL, stranger.id).get(f"{MEETINGS}/{meeting['id']}/calendar")

    assert response.status_code == 404


def test_colleagues_already_busy_are_named(db, client_as, team):
    organizer, colleague, _ = team
    add_appointment(db, colleague.id, NINE)
    free = add_account(db, Role.PROFESSIONAL, "Robin Libre")

    response = client_as(Role.COORDINATOR, organizer.id).get(
        f"{MEETINGS}/busy", params={**WHEN, "ids": [str(colleague.id), str(free.id)]}
    )

    assert response.status_code == 200
    assert [p["full_name"] for p in response.json()] == ["Sam Praticien"]


# --- the day's room plan ------------------------------------------------------------------


def test_the_days_plan_works_around_meetings_and_shows_them_without_title(db, client_as, team):
    organizer, colleague, room = team
    book(client_as(Role.COORDINATOR, organizer.id), colleague, room)
    add_room(db, "Salle collective", RoomKind.GROUP, capacity=8)
    session = GroupSession(
        professional_id=colleague.id,
        title="Atelier sommeil",
        starts_at=NINE,
        ends_at=NINE + HOUR,
        capacity=8,
        created_by=colleague.id,
    )
    db.add(session)
    db.commit()
    client = client_as(Role.SECRETARY)

    body = client.post(f"{ROOMS}/days/{DAY}/propose").json()

    by_subject = {p["meeting_id"] or p["group_session_id"]: p for p in body["placements"]}
    assert by_subject[str(session.id)]["room_name"] == "Salle collective"
    meeting = next(p for p in body["placements"] if p["meeting_id"])
    assert meeting["title"] == ""
    assert meeting["professional_name"] == "Morgan Coordination"
    released = client.delete(f"{ROOMS}/bookings/{meeting['booking_id']}")
    assert released.status_code == 409


def _window() -> dict:
    return {"starts_at": NINE, "ends_at": NINE + HOUR}


# --- a meeting takes its attendees' time ---------------------------------------------------


def test_no_patient_is_booked_with_a_practitioner_during_their_meeting(db, client_as, team):
    organizer, colleague, room = team
    patient = add_patient(db)
    assign(db, colleague.id, patient.id)
    book(client_as(Role.COORDINATOR, organizer.id), colleague, room)
    reception = client_as(Role.SECRETARY)

    booked = reception.post(
        "/api/v1/scheduling/appointments",
        json={"patient_id": str(patient.id), "professional_id": str(colleague.id), **WHEN},
    )
    free = reception.get(
        f"/api/v1/scheduling/professionals/{colleague.id}/availability",
        params={"day": DAY, "minutes": 60},
    ).json()

    assert booked.status_code == 409
    assert NINE.isoformat().replace("+00:00", "Z") not in [s["starts_at"] for s in free["free"]]
    assert [s["starts_at"] for s in free["busy"]] == [NINE.isoformat().replace("+00:00", "Z")]


def test_a_cancelled_or_moved_meeting_gives_the_time_back(db, client_as, team):
    organizer, colleague, room = team
    patient = add_patient(db)
    assign(db, colleague.id, patient.id)
    client = client_as(Role.COORDINATOR, organizer.id)
    meeting = book(client, colleague, room).json()
    later = {"starts_at": (NINE + 2 * HOUR).isoformat(), "ends_at": (NINE + 3 * HOUR).isoformat()}
    client.patch(f"{MEETINGS}/{meeting['id']}", json=later)
    body = {"patient_id": str(patient.id), "professional_id": str(colleague.id)}

    at_old_time = client_as(Role.SECRETARY).post(
        "/api/v1/scheduling/appointments", json={**body, **WHEN}
    )
    cancelled = client_as(Role.COORDINATOR, organizer.id).post(f"{MEETINGS}/{meeting['id']}/cancel")
    at_new_time = client_as(Role.SECRETARY).post(
        "/api/v1/scheduling/appointments", json={**body, **later}
    )

    assert at_old_time.status_code == 201
    assert cancelled.status_code == 204
    assert at_new_time.status_code == 201


# --- a room made unavailable ---------------------------------------------------------------


def test_an_unavailable_room_is_never_offered_and_gives_up_its_meetings(db, client_as, team):
    organizer, colleague, room = team
    meeting = book(client_as(Role.COORDINATOR, organizer.id), colleague, room).json()

    client_as(Role.ADMIN).patch(f"{ROOMS}/{room.id}", json={"active": False})

    search = client_as(Role.SECRETARY).get(f"{ROOMS}/available", params={**WHEN, "people": 2})
    assert search.json()["fits"] == []
    assert db.scalar(select(RoomBooking)) is None
    assert notified(db, "meeting_room_withdrawn") == {organizer.id}
    listed = (
        client_as(Role.COORDINATOR, organizer.id)
        .get(MEETINGS, params={"start": DAY, "end": DAY})
        .json()
    )
    assert listed[0]["id"] == meeting["id"]
    assert listed[0]["room_name"] is None
    rebooked = client_as(Role.COORDINATOR, organizer.id).patch(
        f"{MEETINGS}/{meeting['id']}", json={"room_id": str(room.id)}
    )
    assert rebooked.status_code == 404
