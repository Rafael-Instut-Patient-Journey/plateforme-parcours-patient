"""Patient rules and permissions. Public API of the patients module.

Access policy (role + care relationship):
- patient      → own record, administrative + clinical
- professional → only patients in their care team, administrative + clinical
- coordinator  → patients in their care team, administrative + clinical; patients with no
                 coordinator yet ("unassigned"), administrative only, so they can take them on
- secretary,
  admin        → every patient, administrative only

Entry requests (administrative only): reception records them; reception and coordinators
list them and move them on. Charter: reception records it; the patient and their care team
read it.
"""

import unicodedata
import uuid
from datetime import UTC, date, datetime, timedelta

from sqlalchemy import ColumnElement, delete, or_, select
from sqlalchemy.orm import Session

from app import audit
from app.errors import ConflictError, ForbiddenError, NotFoundError
from app.modules.care_team import service as care_team
from app.modules.identity_access import service as identity
from app.modules.identity_access.service import CurrentUser, Role
from app.modules.patients.models import (
    OPEN_ENTRY_STATUSES,
    CharterRecord,
    ClinicalProfile,
    EntryRequest,
    EntryRoute,
    EntryStatus,
    Patient,
    Treatment,
)
from app.modules.patients.schemas import (
    FRANCE_CODE,
    CharterOut,
    CharterRecordCreate,
    CharterRecordOut,
    ClinicalProfileIn,
    ClinicalProfileOut,
    EntryRequestCreate,
    EntryRequestOut,
    EntryStatusChange,
    PatientAdministrative,
    PatientCreate,
    PatientDetail,
    PatientUpdate,
    TreatmentOut,
)

CARE_ROLES = {Role.PROFESSIONAL, Role.COORDINATOR}
OFFICE_ROLES = {Role.SECRETARY, Role.ADMIN}
# Coordinators also see the administrative data of patients who have no coordinator yet,
# so one of them can take the patient on.
LIST_LIMIT = 100
PHONE_SEARCH_DIGITS = 3
# Sent as null, these are cleared: no email, no phone, or the login unlinked.
CLEARABLE_FIELDS = {"email", "phone", "user_id"}

# Who works with entry requests: the coordination secretary (reception) records them, and
# coordinators follow and move them on.
ENTRY_ROLES = {Role.SECRETARY, Role.COORDINATOR}
# Assumption, to confirm with the Institute (V-06): the Institute describes the steps
# (request, commission for website requests, HDJ booked, pathway starts on the HDJ day) but
# no formal statuses. Website requests go through the commission before the HDJ; the other
# routes go straight to booking the HDJ. Re-entering "hdj_planned" changes the HDJ date.
# A pathway can also start without an HDJ: about 5 % of cancer patients have none and the
# chronic-disease pilot starts with a coordination consultation [S10][S11] (V-66).
ENTRY_TRANSITIONS: dict[EntryStatus, set[EntryStatus]] = {
    EntryStatus.RECEIVED: {
        EntryStatus.AWAITING_COMMISSION,
        EntryStatus.HDJ_PLANNED,
        EntryStatus.PATHWAY_STARTED,
        EntryStatus.DECLINED,
        EntryStatus.WITHDRAWN,
    },
    EntryStatus.AWAITING_COMMISSION: {
        EntryStatus.HDJ_PLANNED,
        EntryStatus.PATHWAY_STARTED,
        EntryStatus.DECLINED,
        EntryStatus.WITHDRAWN,
    },
    EntryStatus.HDJ_PLANNED: {
        EntryStatus.HDJ_PLANNED,
        EntryStatus.PATHWAY_STARTED,
        EntryStatus.DECLINED,
        EntryStatus.WITHDRAWN,
    },
    EntryStatus.PATHWAY_STARTED: set(),
    EntryStatus.DECLINED: set(),
    EntryStatus.WITHDRAWN: set(),
}
# Requests that ended stay on the list this long, so a decision just taken stays visible.
CLOSED_ENTRY_SHOWN = timedelta(days=30)


def create_patient(db: Session, user: CurrentUser, data: PatientCreate) -> PatientAdministrative:
    if user.role not in OFFICE_ROLES:
        raise ForbiddenError("Only reception or admins can register patients")
    if data.user_id is not None:
        _check_account_can_be_linked(db, data.user_id)
    if not data.allow_duplicate and _has_namesake(db, data):
        raise ConflictError("A patient with this name and birth date is already registered")
    patient = Patient(**data.model_dump(exclude={"allow_duplicate"}))
    db.add(patient)
    db.flush()
    audit.record(db, user.id, "patient.create", patient.id)
    db.commit()
    return PatientAdministrative.model_validate(patient)


def update_patient(
    db: Session, user: CurrentUser, patient_id: uuid.UUID, data: PatientUpdate
) -> PatientAdministrative:
    """Reception and admins correct the record, update contact details or link the login."""
    patient = db.get(Patient, patient_id)
    if patient is None:
        raise NotFoundError("Patient not found")
    if user.role not in OFFICE_ROLES:
        audit.record(db, user.id, "patient.update.denied", patient.id)
        db.commit()
        raise ForbiddenError("Only reception or admins can update patients")
    # A field sent as null clears it, except names and birth date, which every patient has.
    changes = {
        field: value
        for field, value in data.model_dump(exclude_unset=True).items()
        if value is not None or field in CLEARABLE_FIELDS
    }
    if changes.get("user_id") is not None and changes["user_id"] != patient.user_id:
        _check_account_can_be_linked(db, changes["user_id"])

    for field, value in changes.items():
        setattr(patient, field, value)
    audit.record(db, user.id, "patient.update", patient.id)
    db.commit()
    return PatientAdministrative.model_validate(patient)


def get_patient(
    db: Session, user: CurrentUser, patient_id: uuid.UUID
) -> PatientDetail | PatientAdministrative:
    patient = db.get(Patient, patient_id)
    if patient is None:
        raise NotFoundError("Patient not found")

    if _can_see_clinical(db, user, patient):
        view = PatientDetail.model_validate(patient)
    elif user.role in OFFICE_ROLES or _is_unassigned_for_coordinator(db, user, patient.id):
        view = PatientAdministrative.model_validate(patient)
    else:
        audit.record(db, user.id, "patient.read.denied", patient.id)
        db.commit()
        raise ForbiddenError("You are not allowed to see this patient")

    audit.record(db, user.id, "patient.read", patient.id)
    db.commit()
    return view


def list_patients(
    db: Session, user: CurrentUser, search: str | None = None, unassigned: bool = False
) -> list[PatientAdministrative]:
    """Alphabetical, at most LIST_LIMIT rows.

    Practitioners and coordinators get their own care-team patients; with `unassigned`, a
    coordinator gets the patients nobody coordinates yet. `search` matches the start of a
    first or last name, or, when it is a number, part of the phone number: reception
    finds who is calling.
    """
    query = select(Patient).order_by(Patient.last_name, Patient.first_name).limit(LIST_LIMIT)
    if user.role == Role.COORDINATOR and unassigned:
        query = query.where(Patient.id.not_in(care_team.coordinated_patient_ids(db)))
    elif user.role in CARE_ROLES:
        query = query.where(Patient.id.in_(care_team.patient_ids_for(db, user.id)))
    elif user.role not in OFFICE_ROLES:
        raise ForbiddenError("You are not allowed to list patients")
    if search and search.strip():
        query = query.where(_matches(search.strip()))

    patients = list(db.scalars(query))
    audit.record_many(db, user.id, "patient.list", {p.id for p in patients})
    db.commit()
    return [PatientAdministrative.model_validate(p) for p in patients]


def get_clinical_profile(
    db: Session, user: CurrentUser, patient_id: uuid.UUID
) -> ClinicalProfileOut:
    """The patient themself and their care team. Empty until someone fills it in."""
    patient = _patient_or_404(db, patient_id)
    if not _can_see_clinical(db, user, patient):
        audit.record(db, user.id, "patient.clinical.read.denied", patient.id)
        db.commit()
        raise ForbiddenError("Only the patient and their care team can see this profile")
    view = _profile_out(db, patient.id)
    audit.record(db, user.id, "patient.clinical.read", patient.id)
    db.commit()
    return view


def set_clinical_profile(
    db: Session, user: CurrentUser, patient_id: uuid.UUID, data: ClinicalProfileIn
) -> ClinicalProfileOut:
    """The care team records the whole profile at once; treatments replace the old list."""
    patient = _patient_or_404(db, patient_id)
    if user.role not in CARE_ROLES or not care_team.is_in_care_team(db, user.id, patient.id):
        audit.record(db, user.id, "patient.clinical.update.denied", patient.id)
        db.commit()
        raise ForbiddenError("Only the patient's care team can update this profile")

    profile = db.scalar(
        select(ClinicalProfile).where(ClinicalProfile.patient_id == patient.id).with_for_update()
    )
    if profile is None:
        profile = ClinicalProfile(patient_id=patient.id)
        db.add(profile)
    for field, value in data.model_dump(exclude={"treatments"}).items():
        setattr(profile, field, value)
    profile.updated_at = datetime.now(UTC)
    profile.updated_by = user.id

    db.execute(delete(Treatment).where(Treatment.patient_id == patient.id))
    for treatment in data.treatments:
        db.add(Treatment(patient_id=patient.id, **treatment.model_dump()))
    db.flush()
    audit.record(db, user.id, "patient.clinical.update", patient.id)
    db.commit()
    return _profile_out(db, patient.id)


def create_entry_request(
    db: Session, user: CurrentUser, data: EntryRequestCreate
) -> EntryRequestOut:
    """Reception records a request that has just arrived, whatever its route."""
    patient = _patient_or_404(db, data.patient_id)
    if user.role != Role.SECRETARY:
        audit.record(db, user.id, "entry_request.create.denied", patient.id)
        db.commit()
        raise ForbiddenError("Only reception records entry requests")
    if _open_request(db, patient.id) is not None:
        raise ConflictError("This patient already has a request in progress")
    now = datetime.now(UTC)
    request = EntryRequest(
        **data.model_dump(),
        status=EntryStatus.RECEIVED,
        created_at=now,
        created_by=user.id,
        updated_at=now,
        updated_by=user.id,
    )
    db.add(request)
    db.flush()
    audit.record(db, user.id, "entry_request.create", patient.id)
    db.commit()
    return _entry_out(request, _name(patient))


def list_entry_requests(db: Session, user: CurrentUser) -> list[EntryRequestOut]:
    """Requests in progress and those closed within CLOSED_ENTRY_SHOWN, oldest received
    first."""
    if user.role not in ENTRY_ROLES:
        audit.record(db, user.id, "entry_request.list.denied", None)
        db.commit()
        raise ForbiddenError("Only reception and coordinators see entry requests")
    since = datetime.now(UTC) - CLOSED_ENTRY_SHOWN
    query = (
        select(EntryRequest, Patient)
        .join(Patient, Patient.id == EntryRequest.patient_id)
        .where(
            or_(
                EntryRequest.status.in_(OPEN_ENTRY_STATUSES),
                EntryRequest.updated_at >= since,
            )
        )
        .order_by(EntryRequest.received_on, Patient.last_name)
        .limit(LIST_LIMIT)
    )
    rows = db.execute(query).all()
    audit.record_many(db, user.id, "entry_request.list", {r.patient_id for r, _ in rows})
    db.commit()
    return [_entry_out(request, _name(patient)) for request, patient in rows]


def change_entry_status(
    db: Session, user: CurrentUser, request_id: uuid.UUID, data: EntryStatusChange
) -> EntryRequestOut:
    """Move a request one step on. Only the steps in ENTRY_TRANSITIONS are allowed."""
    request = db.scalar(select(EntryRequest).where(EntryRequest.id == request_id).with_for_update())
    if request is None:
        raise NotFoundError("Entry request not found")
    if user.role not in ENTRY_ROLES:
        audit.record(db, user.id, "entry_request.status.denied", request.patient_id)
        db.commit()
        raise ForbiddenError("Only reception and coordinators move entry requests")
    if data.status not in _next_statuses(request):
        raise ConflictError("This request can't move to that status")
    request.hdj_date = _hdj_date_for(request, data)
    request.status = data.status
    request.updated_at = datetime.now(UTC)
    request.updated_by = user.id
    audit.record(db, user.id, "entry_request.status", request.patient_id)
    db.commit()
    return _entry_out(request, get_names(db, {request.patient_id}).get(request.patient_id, ""))


def record_charter(
    db: Session, user: CurrentUser, patient_id: uuid.UUID, data: CharterRecordCreate
) -> CharterOut:
    """Reception records the charter signed at the HDJ, or a change to a consent; a coordinator
    of the patient's care team can too, as they stand in when no secretary is there [S12]. Each
    record is kept: nothing is overwritten."""
    patient = _patient_or_404(db, patient_id)
    allowed = user.role == Role.SECRETARY or (
        user.role == Role.COORDINATOR and care_team.is_in_care_team(db, user.id, patient.id)
    )
    if not allowed:
        audit.record(db, user.id, "charter.record.denied", patient.id)
        db.commit()
        raise ForbiddenError("Only reception or the patient's coordinator records the charter")
    db.add(
        CharterRecord(
            patient_id=patient.id,
            **data.model_dump(),
            recorded_at=datetime.now(UTC),
            recorded_by=user.id,
        )
    )
    db.flush()
    audit.record(db, user.id, "charter.record", patient.id)
    db.commit()
    return _charter_out(db, patient.id)


def get_charter(db: Session, user: CurrentUser, patient_id: uuid.UUID) -> CharterOut:
    """Reception, the patient themself and their care team see the consents."""
    patient = _patient_or_404(db, patient_id)
    allowed = user.role == Role.SECRETARY or _can_see_clinical(db, user, patient)
    if not allowed:
        audit.record(db, user.id, "charter.read.denied", patient.id)
        db.commit()
        raise ForbiddenError("You are not allowed to see this patient's charter")
    view = _charter_out(db, patient.id)
    audit.record(db, user.id, "charter.read", patient.id)
    db.commit()
    return view


def get_my_charter(db: Session, user: CurrentUser) -> CharterOut:
    """The patient's own consents, read-only."""
    if user.role != Role.PATIENT:
        raise ForbiddenError("Only patients have their own charter")
    patient_id = get_patient_id_for_user(db, user.id)
    if patient_id is None:
        raise NotFoundError("No patient record is linked to this account")
    return get_charter(db, user, patient_id)


def get_names(db: Session, patient_ids: set[uuid.UUID]) -> dict[uuid.UUID, str]:
    """Display names for other modules' lists. The calling module checks access and audits."""
    if not patient_ids:
        return {}
    rows = db.execute(
        select(Patient.id, Patient.first_name, Patient.last_name).where(Patient.id.in_(patient_ids))
    )
    return {row.id: f"{row.first_name} {row.last_name}" for row in rows}


def get_phones(db: Session, patient_ids: set[uuid.UUID]) -> dict[uuid.UUID, str | None]:
    """Phone numbers for reception's call-back list. The calling module checks access and audits."""
    if not patient_ids:
        return {}
    rows = db.execute(select(Patient.id, Patient.phone).where(Patient.id.in_(patient_ids)))
    return {row.id: row.phone for row in rows}


def patient_exists(db: Session, patient_id: uuid.UUID) -> bool:
    """For other modules that take a patient id: make sure it points to a real record."""
    return db.scalar(select(Patient.id).where(Patient.id == patient_id)) is not None


def get_patient_id_for_user(db: Session, user_id: uuid.UUID) -> uuid.UUID | None:
    """The patient record behind a patient's login, if any."""
    return db.scalar(select(Patient.id).where(Patient.user_id == user_id))


def get_user_id_for_patient(db: Session, patient_id: uuid.UUID) -> uuid.UUID | None:
    """The patient's own login, if they have one: where their notifications go."""
    return db.scalar(select(Patient.user_id).where(Patient.id == patient_id))


def _matches(search: str) -> ColumnElement[bool]:
    """A name prefix, or a run of at least PHONE_SEARCH_DIGITS digits anywhere in the phone."""
    digits = "".join(ch for ch in search if ch.isdigit())
    if len(digits) >= PHONE_SEARCH_DIGITS and not any(ch.isalpha() for ch in search):
        return Patient.phone.contains(_stored_phone_digits(search, digits), autoescape=True)
    pattern = _escape_like(search) + "%"
    return or_(
        Patient.last_name.ilike(pattern, escape="\\"),
        Patient.first_name.ilike(pattern, escape="\\"),
    )


def _stored_phone_digits(search: str, digits: str) -> str:
    """The digits as they are stored: "+33 6 12" is searched as "0612", like the number."""
    international = search.strip().startswith("+") or digits.startswith("00")
    national = digits.removeprefix("00") if international else digits
    if international and national.startswith(FRANCE_CODE) and len(national) > len(FRANCE_CODE):
        return "0" + national[len(FRANCE_CODE) :]
    return national


def _escape_like(text: str) -> str:
    return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _has_namesake(db: Session, data: PatientCreate) -> bool:
    """Same first name, last name and birth date: most likely the same person registered twice.

    Compared without case or accents ("Elodie" is "Élodie"), in Python: the few people born
    that day are fetched, so no database-specific accent function is needed.
    """
    wanted = (_fold(data.first_name), _fold(data.last_name))
    rows = db.execute(
        select(Patient.first_name, Patient.last_name).where(Patient.birth_date == data.birth_date)
    )
    return any((_fold(first), _fold(last)) == wanted for first, last in rows)


def _fold(name: str) -> str:
    decomposed = unicodedata.normalize("NFKD", name.strip())
    return "".join(ch for ch in decomposed if not unicodedata.combining(ch)).casefold()


def _check_account_can_be_linked(db: Session, user_id: uuid.UUID) -> None:
    if identity.get_role(db, user_id) != Role.PATIENT:
        raise NotFoundError("No patient account with this id")
    if db.scalar(select(Patient.id).where(Patient.user_id == user_id)) is not None:
        raise ConflictError("This account is already linked to a patient")


def _is_unassigned_for_coordinator(db: Session, user: CurrentUser, patient_id: uuid.UUID) -> bool:
    return user.role == Role.COORDINATOR and patient_id not in care_team.coordinated_patient_ids(db)


def _can_see_clinical(db: Session, user: CurrentUser, patient: Patient) -> bool:
    if user.role == Role.PATIENT:
        return patient.user_id == user.id
    if user.role in CARE_ROLES:
        return care_team.is_in_care_team(db, user.id, patient.id)
    return False


def _name(patient: Patient) -> str:
    return f"{patient.first_name} {patient.last_name}"


def _open_request(db: Session, patient_id: uuid.UUID) -> EntryRequest | None:
    return db.scalar(
        select(EntryRequest).where(
            EntryRequest.patient_id == patient_id,
            EntryRequest.status.in_(OPEN_ENTRY_STATUSES),
        )
    )


def _next_statuses(request: EntryRequest) -> list[EntryStatus]:
    """The allowed next steps; the commission step exists only for website requests, which
    must pass it before an HDJ is planned."""
    allowed = set(ENTRY_TRANSITIONS[request.status])
    if request.route != EntryRoute.WEBSITE:
        allowed.discard(EntryStatus.AWAITING_COMMISSION)
    elif request.status == EntryStatus.RECEIVED:
        allowed.discard(EntryStatus.HDJ_PLANNED)
        allowed.discard(EntryStatus.PATHWAY_STARTED)
    return [status for status in EntryStatus if status in allowed]


def _hdj_date_for(request: EntryRequest, data: EntryStatusChange) -> date | None:
    """Planning the HDJ needs its date, entered by hand, not before the request arrived."""
    if data.status != EntryStatus.HDJ_PLANNED:
        return request.hdj_date
    if data.hdj_date is None:
        raise ConflictError("Give the HDJ date to plan it")
    if data.hdj_date < request.received_on:
        raise ConflictError("The HDJ can't be before the request was received")
    return data.hdj_date


def _entry_out(request: EntryRequest, patient_name: str) -> EntryRequestOut:
    return EntryRequestOut(
        id=request.id,
        patient_id=request.patient_id,
        patient_name=patient_name,
        route=request.route,
        referring_doctor=request.referring_doctor,
        received_on=request.received_on,
        note=request.note,
        status=request.status,
        hdj_date=request.hdj_date,
        next_statuses=_next_statuses(request),
        updated_at=request.updated_at,
    )


def _charter_out(db: Session, patient_id: uuid.UUID) -> CharterOut:
    records = list(
        db.scalars(
            select(CharterRecord)
            .where(CharterRecord.patient_id == patient_id)
            .order_by(CharterRecord.recorded_at.desc())
        )
    )
    names = {u.id: u.full_name for u in identity.get_users(db, [r.recorded_by for r in records])}
    history = [
        CharterRecordOut(
            id=r.id,
            signed_on=r.signed_on,
            consents_to_research=r.consents_to_research,
            consents_to_report_sharing=r.consents_to_report_sharing,
            consents_to_software=r.consents_to_software,
            recorded_at=r.recorded_at,
            recorded_by=r.recorded_by,
            recorded_by_name=names.get(r.recorded_by),
        )
        for r in records
    ]
    return CharterOut(current=history[0] if history else None, history=history)


def _patient_or_404(db: Session, patient_id: uuid.UUID) -> Patient:
    patient = db.get(Patient, patient_id)
    if patient is None:
        raise NotFoundError("Patient not found")
    return patient


def _profile_out(db: Session, patient_id: uuid.UUID) -> ClinicalProfileOut:
    profile = db.get(ClinicalProfile, patient_id)
    treatments = db.scalars(
        select(Treatment)
        .where(Treatment.patient_id == patient_id)
        .order_by(Treatment.started_on.desc().nulls_last(), Treatment.kind)
    )
    fields = (
        {
            name: getattr(profile, name)
            for name in ClinicalProfileOut.model_fields
            if name != "treatments"
        }
        if profile
        else {}
    )
    return ClinicalProfileOut(
        **fields, treatments=[TreatmentOut.model_validate(t) for t in treatments]
    )
