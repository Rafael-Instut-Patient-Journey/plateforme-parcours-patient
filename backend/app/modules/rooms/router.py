import uuid
from datetime import date, datetime

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.db import get_db
from app.modules.identity_access.service import CurrentUser, get_current_user
from app.modules.rooms import service
from app.modules.rooms.models import MAX_ROOM_CAPACITY
from app.modules.rooms.schemas import (
    AppointmentRoom,
    DisciplineNeedOut,
    DisciplineNeedSet,
    RoomAssign,
    RoomCreate,
    RoomDay,
    RoomOut,
    RoomSearch,
    RoomUpdate,
)

router = APIRouter(prefix="/rooms", tags=["rooms"])


@router.get("/available")
def find_rooms(
    starts_at: datetime,
    ends_at: datetime,
    people: int = Query(ge=1, le=MAX_ROOM_CAPACITY),
    meeting_id: uuid.UUID | None = None,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RoomSearch:
    return service.find_rooms(db, user, starts_at, ends_at, people, meeting_id)


@router.get("")
def list_rooms(
    user: CurrentUser = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[RoomOut]:
    return service.list_rooms(db, user)


@router.post("", status_code=status.HTTP_201_CREATED)
def create_room(
    body: RoomCreate,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RoomOut:
    return service.create_room(db, user, body)


@router.patch("/{room_id}")
def update_room(
    room_id: uuid.UUID,
    body: RoomUpdate,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RoomOut:
    return service.update_room(db, user, room_id, body)


@router.get("/discipline-needs")
def list_discipline_needs(
    user: CurrentUser = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[DisciplineNeedOut]:
    return service.list_discipline_needs(db, user)


@router.post("/discipline-needs")
def set_discipline_need(
    body: DisciplineNeedSet,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DisciplineNeedOut:
    """Set (or change) the kind of room a discipline needs."""
    return service.set_discipline_need(db, user, body)


@router.get("/days/{day}")
def get_day(
    day: date, user: CurrentUser = Depends(get_current_user), db: Session = Depends(get_db)
) -> RoomDay:
    return service.get_day(db, user, day)


@router.post("/days/{day}/propose")
def propose_rooms(
    day: date, user: CurrentUser = Depends(get_current_user), db: Session = Depends(get_db)
) -> RoomDay:
    return service.propose_rooms(db, user, day)


@router.post("/days/{day}/confirm")
def confirm_rooms(
    day: date, user: CurrentUser = Depends(get_current_user), db: Session = Depends(get_db)
) -> RoomDay:
    return service.confirm_rooms(db, user, day)


@router.post("/bookings")
def assign_room(
    body: RoomAssign,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RoomDay:
    return service.assign_room(db, user, body)


@router.delete("/bookings/{booking_id}", status_code=status.HTTP_204_NO_CONTENT)
def release_room(
    booking_id: uuid.UUID,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    service.release_room(db, user, booking_id)


@router.get("/appointments")
def list_appointment_rooms(
    ids: list[uuid.UUID] = Query(default=[]),
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AppointmentRoom]:
    """Where these appointments take place, once confirmed."""
    return service.list_appointment_rooms(db, user, ids)
