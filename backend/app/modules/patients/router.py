import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.db import get_db
from app.modules.identity_access.service import CurrentUser, get_current_user
from app.modules.patients import service
from app.modules.patients.schemas import (
    CharterOut,
    CharterRecordCreate,
    ClinicalProfileIn,
    ClinicalProfileOut,
    EntryRequestCreate,
    EntryRequestOut,
    EntryStatusChange,
    PatientAdministrative,
    PatientCreate,
    PatientDetail,
    PatientUpdate,
)

router = APIRouter(prefix="/patients", tags=["patients"])


@router.post("", status_code=status.HTTP_201_CREATED)
def create_patient(
    body: PatientCreate,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PatientAdministrative:
    return service.create_patient(db, user, body)


@router.get("")
def list_patients(
    search: str | None = None,
    unassigned: bool = False,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[PatientAdministrative]:
    return service.list_patients(db, user, search, unassigned)


@router.get("/entry-requests")
def list_entry_requests(
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[EntryRequestOut]:
    return service.list_entry_requests(db, user)


@router.post("/entry-requests", status_code=status.HTTP_201_CREATED)
def create_entry_request(
    body: EntryRequestCreate,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> EntryRequestOut:
    return service.create_entry_request(db, user, body)


@router.post("/entry-requests/{request_id}/status")
def change_entry_status(
    request_id: uuid.UUID,
    body: EntryStatusChange,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> EntryRequestOut:
    return service.change_entry_status(db, user, request_id, body)


@router.get("/me/charter")
def get_my_charter(
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CharterOut:
    return service.get_my_charter(db, user)


@router.get("/{patient_id}")
def get_patient(
    patient_id: uuid.UUID,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PatientDetail | PatientAdministrative:
    return service.get_patient(db, user, patient_id)


@router.patch("/{patient_id}")
def update_patient(
    patient_id: uuid.UUID,
    body: PatientUpdate,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PatientAdministrative:
    return service.update_patient(db, user, patient_id, body)


@router.get("/{patient_id}/clinical-profile")
def get_clinical_profile(
    patient_id: uuid.UUID,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ClinicalProfileOut:
    return service.get_clinical_profile(db, user, patient_id)


@router.put("/{patient_id}/clinical-profile")
def set_clinical_profile(
    patient_id: uuid.UUID,
    body: ClinicalProfileIn,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ClinicalProfileOut:
    return service.set_clinical_profile(db, user, patient_id, body)


@router.get("/{patient_id}/charter")
def get_charter(
    patient_id: uuid.UUID,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CharterOut:
    return service.get_charter(db, user, patient_id)


@router.post("/{patient_id}/charter", status_code=status.HTTP_201_CREATED)
def record_charter(
    patient_id: uuid.UUID,
    body: CharterRecordCreate,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CharterOut:
    return service.record_charter(db, user, patient_id, body)
