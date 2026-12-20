import uuid
from datetime import date

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.db import get_db
from app.modules.identity_access.service import CurrentUser, get_current_user
from app.modules.reception import service
from app.modules.reception.schemas import (
    ArrivalCodeOut,
    ArrivalReport,
    CallAttemptCreate,
    CallAttemptOut,
    CallBack,
    FollowUpReviewCreate,
    FollowUpReviewOut,
    LostPatient,
    MyArrival,
    StatusChange,
)
from app.modules.scheduling.service import AppointmentOut

router = APIRouter(prefix="/reception", tags=["reception"])


@router.get("/today")
def list_today(
    user: CurrentUser = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[AppointmentOut]:
    return service.list_today(db, user)


@router.get("/day")
def list_day(
    day: date | None = None,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AppointmentOut]:
    """A day's board, cancelled appointments included. Defaults to today at the Institute."""
    return service.list_day(db, user, day)


@router.post("/appointments/{appointment_id}/status")
def change_status(
    appointment_id: uuid.UUID,
    body: StatusChange,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AppointmentOut:
    return service.change_status(db, user, appointment_id, body.status)


@router.get("/arrival-code")
def get_arrival_code(
    user: CurrentUser = Depends(get_current_user), db: Session = Depends(get_db)
) -> ArrivalCodeOut:
    """Today's code for the QR code on the entrance tablet."""
    return service.get_arrival_code(db, user)


@router.post("/arrivals/mine")
def report_my_arrival(
    body: ArrivalReport,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MyArrival:
    """A patient says they've arrived, with the code their phone read at the entrance."""
    return service.report_my_arrival(db, user, body)


@router.get("/call-backs")
def list_call_backs(
    user: CurrentUser = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[CallBack]:
    """Patients to phone because they missed appointments lately."""
    return service.list_call_backs(db, user)


@router.post("/call-attempts", status_code=status.HTTP_201_CREATED)
def create_call_attempt(
    body: CallAttemptCreate,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CallAttemptOut:
    """Log a call just made to a patient and how it went."""
    return service.create_call_attempt(db, user, body)


@router.get("/patients/{patient_id}/call-attempts")
def list_call_attempts(
    patient_id: uuid.UUID,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[CallAttemptOut]:
    return service.list_call_attempts(db, user, patient_id)


@router.get("/lost-to-follow-up")
def list_lost_patients(
    user: CurrentUser = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[LostPatient]:
    """The coordinator's patients who may be lost to follow-up."""
    return service.list_lost_patients(db, user)


@router.post("/follow-up-reviews", status_code=status.HTTP_201_CREATED)
def review_follow_up(
    body: FollowUpReviewCreate,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FollowUpReviewOut:
    """A coordinator confirms a patient is lost to follow-up, or that they are back."""
    return service.review_follow_up(db, user, body)
