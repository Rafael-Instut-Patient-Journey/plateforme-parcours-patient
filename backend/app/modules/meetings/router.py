import uuid
from datetime import date, datetime

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.db import get_db
from app.modules.identity_access.service import CurrentUser, get_current_user
from app.modules.meetings import service
from app.modules.meetings.models import MAX_ATTENDEES
from app.modules.meetings.schemas import (
    Person,
    StaffMeetingCreate,
    StaffMeetingOut,
    StaffMeetingUpdate,
)

router = APIRouter(prefix="/meetings", tags=["meetings"])


@router.get("")
def list_my_meetings(
    start: date,
    end: date,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[StaffMeetingOut]:
    return service.list_my_meetings(db, user, start, end)


@router.post("", status_code=status.HTTP_201_CREATED)
def create_meeting(
    data: StaffMeetingCreate,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StaffMeetingOut:
    return service.create_meeting(db, user, data)


@router.get("/busy")
def list_busy_attendees(
    starts_at: datetime,
    ends_at: datetime,
    ids: list[uuid.UUID] = Query(default=[], max_length=MAX_ATTENDEES),
    meeting_id: uuid.UUID | None = None,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Person]:
    return service.list_busy_attendees(db, user, starts_at, ends_at, ids, meeting_id)


@router.patch("/{meeting_id}")
def update_meeting(
    meeting_id: uuid.UUID,
    data: StaffMeetingUpdate,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StaffMeetingOut:
    return service.update_meeting(db, user, meeting_id, data)


@router.post("/{meeting_id}/cancel", status_code=status.HTTP_204_NO_CONTENT)
def cancel_meeting(
    meeting_id: uuid.UUID,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    service.cancel_meeting(db, user, meeting_id)


@router.get(
    "/{meeting_id}/calendar",
    response_class=Response,
    responses={200: {"content": {"text/calendar": {"schema": {"type": "string"}}}}},
)
def get_meeting_calendar(
    meeting_id: uuid.UUID,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    return Response(
        service.get_meeting_calendar(db, user, meeting_id),
        media_type="text/calendar; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="reunion.ics"'},
    )
