"""Entry requests and the patient charter: every role, allowed and denied, the status flow
and the consent history. All data here is synthetic."""

import uuid
from datetime import date, timedelta

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.audit import AuditEvent
from app.modules.care_team.models import CareAssignment
from app.modules.identity_access.models import User
from app.modules.identity_access.service import Role
from app.modules.patients.models import CharterRecord, EntryRequest, Patient
from app.modules.patients.schemas import EntryRequestCreate, EntryRequestOut

REQUESTS = "/api/v1/patients/entry-requests"


def add_patient(db: Session, user_id: uuid.UUID | None = None) -> Patient:
    patient = Patient(
        first_name="Alex",
        last_name="Synthetic",
        birth_date=date(1975, 5, 5),
        medical_summary="Synthetic clinical note",
        user_id=user_id,
    )
    db.add(patient)
    db.commit()
    return patient


def add_account(db: Session, role: Role, name: str = "Sam Synthetic") -> User:
    account = User(
        auth_subject=str(uuid.uuid4()),
        email=f"{uuid.uuid4().hex}@example.com",
        full_name=name,
        role=role,
    )
    db.add(account)
    db.commit()
    return account


def new_request(patient: Patient, route: str = "partner_physician") -> dict:
    return {
        "patient_id": str(patient.id),
        "route": route,
        "referring_doctor": "Dr Lou Synthetic",
        "received_on": date.today().isoformat(),
        "note": "Rappeler l'après-midi",
    }


def create(client_as, patient: Patient, route: str = "partner_physician") -> dict:
    response = client_as(Role.SECRETARY).post(REQUESTS, json=new_request(patient, route))
    assert response.status_code == 201
    return response.json()


def move(client_as, request_id: str, status: str, role: Role = Role.SECRETARY, **extra):
    return client_as(role).post(f"{REQUESTS}/{request_id}/status", json={"status": status, **extra})


def actions(db: Session) -> list[str]:
    return list(db.scalars(select(AuditEvent.action)))


# --- create ---------------------------------------------------------------


def test_secretary_records_a_request_and_it_is_audited(db, client_as):
    patient = add_patient(db)

    response = client_as(Role.SECRETARY).post(REQUESTS, json=new_request(patient))

    assert response.status_code == 201
    body = response.json()
    assert body["status"] == "received"
    assert body["patient_name"] == "Alex Synthetic"
    assert body["next_statuses"] == ["hdj_planned", "pathway_started", "declined", "withdrawn"]
    assert actions(db) == ["entry_request.create"]


@pytest.mark.parametrize("role", [Role.COORDINATOR, Role.PROFESSIONAL, Role.ADMIN, Role.PATIENT])
def test_other_roles_cannot_record_a_request_and_the_attempt_is_audited(db, client_as, role):
    patient = add_patient(db)

    response = client_as(role).post(REQUESTS, json=new_request(patient))

    assert response.status_code == 403
    assert actions(db) == ["entry_request.create.denied"]
    assert db.scalar(select(EntryRequest)) is None


def test_request_for_unknown_patient_is_not_found(db, client_as):
    response = client_as(Role.SECRETARY).post(
        REQUESTS, json={**new_request(add_patient(db)), "patient_id": str(uuid.uuid4())}
    )

    assert response.status_code == 404


def test_second_open_request_for_the_same_patient_is_refused(db, client_as):
    patient = add_patient(db)
    create(client_as, patient)

    response = client_as(Role.SECRETARY).post(REQUESTS, json=new_request(patient))

    assert response.status_code == 409


def test_a_new_request_is_allowed_once_the_previous_one_ended(db, client_as):
    patient = add_patient(db)
    first = create(client_as, patient)
    move(client_as, first["id"], "withdrawn")

    response = client_as(Role.SECRETARY).post(REQUESTS, json=new_request(patient))

    assert response.status_code == 201


def test_received_date_in_the_future_is_refused(db, client_as):
    tomorrow = (date.today() + timedelta(days=1)).isoformat()

    response = client_as(Role.SECRETARY).post(
        REQUESTS, json={**new_request(add_patient(db)), "received_on": tomorrow}
    )

    assert response.status_code == 422


def test_unknown_route_is_refused(db, client_as):
    response = client_as(Role.SECRETARY).post(
        REQUESTS, json={**new_request(add_patient(db)), "route": "phone"}
    )

    assert response.status_code == 422


@pytest.mark.parametrize("field", ["medical_summary", "diagnosis", "cancer_site"])
def test_clinical_fields_are_refused(db, client_as, field):
    response = client_as(Role.SECRETARY).post(
        REQUESTS, json={**new_request(add_patient(db)), field: "Synthetic"}
    )

    assert response.status_code == 422


def test_request_output_carries_no_clinical_field():
    clinical = {"medical_summary", "cancer_site", "diagnosed_on", "treatments", "notes"}

    fields = set(EntryRequestCreate.model_fields) | set(EntryRequestOut.model_fields)

    assert not fields & clinical


# --- list -----------------------------------------------------------------


@pytest.mark.parametrize("role", [Role.SECRETARY, Role.COORDINATOR])
def test_reception_and_coordinators_list_requests_and_it_is_audited(db, client_as, role):
    patient = add_patient(db)
    create(client_as, patient)

    response = client_as(role).get(REQUESTS)

    assert response.status_code == 200
    assert [r["patient_name"] for r in response.json()] == ["Alex Synthetic"]
    assert "medical_summary" not in response.json()[0]
    assert actions(db)[-1] == "entry_request.list"


@pytest.mark.parametrize("role", [Role.PROFESSIONAL, Role.ADMIN, Role.PATIENT])
def test_other_roles_cannot_list_requests_and_the_attempt_is_audited(db, client_as, role):
    response = client_as(role).get(REQUESTS)

    assert response.status_code == 403
    assert actions(db) == ["entry_request.list.denied"]


# --- status flow ----------------------------------------------------------


def test_partner_request_goes_to_hdj_then_pathway_started(db, client_as):
    request = create(client_as, add_patient(db))
    hdj = date.today().isoformat()

    planned = move(client_as, request["id"], "hdj_planned", hdj_date=hdj)
    started = move(client_as, request["id"], "pathway_started", role=Role.COORDINATOR)

    assert planned.status_code == 200
    assert planned.json()["hdj_date"] == hdj
    assert started.status_code == 200
    assert started.json()["status"] == "pathway_started"
    assert started.json()["next_statuses"] == []
    assert actions(db)[-2:] == ["entry_request.status", "entry_request.status"]


def test_website_request_goes_through_the_commission(db, client_as):
    request = create(client_as, add_patient(db), route="website")

    skipped = move(client_as, request["id"], "hdj_planned", hdj_date=date.today().isoformat())
    waiting = move(client_as, request["id"], "awaiting_commission")
    planned = move(client_as, request["id"], "hdj_planned", hdj_date=date.today().isoformat())

    assert request["next_statuses"] == ["awaiting_commission", "declined", "withdrawn"]
    assert skipped.status_code == 409
    assert waiting.status_code == 200
    assert planned.status_code == 200


def test_commission_step_is_refused_for_other_routes(db, client_as):
    request = create(client_as, add_patient(db))

    response = move(client_as, request["id"], "awaiting_commission")

    assert response.status_code == 409


def test_pathway_can_start_without_an_hdj(db, client_as):
    # About 5 % of cancer patients have no HDJ, and chronic pathways start otherwise [S10][S11].
    request = create(client_as, add_patient(db))

    response = move(client_as, request["id"], "pathway_started")

    assert response.status_code == 200
    assert response.json()["hdj_date"] is None


def test_planning_the_hdj_needs_its_date(db, client_as):
    request = create(client_as, add_patient(db))

    response = move(client_as, request["id"], "hdj_planned")

    assert response.status_code == 409


def test_hdj_before_the_request_arrived_is_refused(db, client_as):
    request = create(client_as, add_patient(db))
    before = (date.today() - timedelta(days=1)).isoformat()

    response = move(client_as, request["id"], "hdj_planned", hdj_date=before)

    assert response.status_code == 409


def test_hdj_date_can_be_changed_while_planned(db, client_as):
    request = create(client_as, add_patient(db))
    move(client_as, request["id"], "hdj_planned", hdj_date=date.today().isoformat())
    later = (date.today() + timedelta(days=7)).isoformat()

    response = move(client_as, request["id"], "hdj_planned", hdj_date=later)

    assert response.status_code == 200
    assert response.json()["hdj_date"] == later


@pytest.mark.parametrize("final", ["pathway_started", "declined", "withdrawn"])
def test_a_closed_request_cannot_move_again(db, client_as, final):
    request = create(client_as, add_patient(db))
    move(client_as, request["id"], "hdj_planned", hdj_date=date.today().isoformat())
    move(client_as, request["id"], final)

    response = move(client_as, request["id"], "received")

    assert response.status_code == 409


@pytest.mark.parametrize("role", [Role.PROFESSIONAL, Role.ADMIN, Role.PATIENT])
def test_other_roles_cannot_move_a_request_and_the_attempt_is_audited(db, client_as, role):
    request = create(client_as, add_patient(db))

    response = move(client_as, request["id"], "declined", role=role)

    assert response.status_code == 403
    assert actions(db)[-1] == "entry_request.status.denied"


def test_moving_an_unknown_request_is_not_found(db, client_as):
    response = move(client_as, str(uuid.uuid4()), "declined")

    assert response.status_code == 404


# --- charter --------------------------------------------------------------

CHARTER = {
    "signed_on": date.today().isoformat(),
    "consents_to_research": True,
    "consents_to_report_sharing": True,
    "consents_to_software": True,
}


def charter_url(patient: Patient) -> str:
    return f"/api/v1/patients/{patient.id}/charter"


def test_secretary_records_the_charter_and_it_is_audited(db, client_as):
    patient = add_patient(db)
    secretary = add_account(db, Role.SECRETARY, "Sam Accueil")

    response = client_as(Role.SECRETARY, secretary.id).post(charter_url(patient), json=CHARTER)

    assert response.status_code == 201
    current = response.json()["current"]
    assert current["consents_to_research"] is True
    assert current["recorded_by_name"] == "Sam Accueil"
    assert actions(db) == ["charter.record"]


def test_a_changed_consent_keeps_the_history(db, client_as):
    patient = add_patient(db)
    client_as(Role.SECRETARY).post(charter_url(patient), json=CHARTER)

    response = client_as(Role.SECRETARY).post(
        charter_url(patient), json={**CHARTER, "consents_to_research": False}
    )

    body = response.json()
    assert body["current"]["consents_to_research"] is False
    assert [h["consents_to_research"] for h in body["history"]] == [False, True]
    assert len(list(db.scalars(select(CharterRecord)))) == 2


def test_the_patients_coordinator_records_the_charter_when_no_secretary_is_there(db, client_as):
    # Coordinators stand in for the secretary [S12]; only for patients in their care team.
    coordinator = add_account(db, Role.COORDINATOR)
    patient = add_patient(db)
    db.add(CareAssignment(professional_id=coordinator.id, patient_id=patient.id))
    db.commit()

    response = client_as(Role.COORDINATOR, coordinator.id).post(charter_url(patient), json=CHARTER)

    assert response.status_code == 201
    assert "charter.record" in actions(db)


@pytest.mark.parametrize("role", [Role.COORDINATOR, Role.PROFESSIONAL, Role.ADMIN, Role.PATIENT])
def test_other_roles_cannot_record_the_charter_and_the_attempt_is_audited(db, client_as, role):
    patient = add_patient(db)

    response = client_as(role).post(charter_url(patient), json=CHARTER)

    assert response.status_code == 403
    assert actions(db) == ["charter.record.denied"]


def test_charter_signed_in_the_future_is_refused(db, client_as):
    tomorrow = (date.today() + timedelta(days=1)).isoformat()

    response = client_as(Role.SECRETARY).post(
        charter_url(add_patient(db)), json={**CHARTER, "signed_on": tomorrow}
    )

    assert response.status_code == 422


def test_charter_needs_every_consent_answered(db, client_as):
    partial = {k: v for k, v in CHARTER.items() if k != "consents_to_software"}

    response = client_as(Role.SECRETARY).post(charter_url(add_patient(db)), json=partial)

    assert response.status_code == 422


def test_secretary_reads_the_charter_and_it_is_audited(db, client_as):
    patient = add_patient(db)

    response = client_as(Role.SECRETARY).get(charter_url(patient))

    assert response.status_code == 200
    assert response.json() == {"current": None, "history": []}
    assert actions(db) == ["charter.read"]


def test_care_team_member_reads_the_charter(db, client_as):
    patient = add_patient(db)
    professional = add_account(db, Role.PROFESSIONAL)
    db.add(CareAssignment(professional_id=professional.id, patient_id=patient.id))
    db.commit()

    response = client_as(Role.PROFESSIONAL, professional.id).get(charter_url(patient))

    assert response.status_code == 200


@pytest.mark.parametrize("role", [Role.PROFESSIONAL, Role.COORDINATOR, Role.ADMIN, Role.PATIENT])
def test_others_cannot_read_the_charter_and_the_attempt_is_audited(db, client_as, role):
    patient = add_patient(db)

    response = client_as(role).get(charter_url(patient))

    assert response.status_code == 403
    assert actions(db) == ["charter.read.denied"]


def test_patient_reads_their_own_charter(db, client_as):
    account = add_account(db, Role.PATIENT)
    patient = add_patient(db, user_id=account.id)
    client_as(Role.SECRETARY).post(charter_url(patient), json=CHARTER)

    response = client_as(Role.PATIENT, account.id).get("/api/v1/patients/me/charter")

    assert response.status_code == 200
    assert response.json()["current"]["consents_to_software"] is True
    assert actions(db)[-1] == "charter.read"


def test_patient_without_record_has_no_charter(db, client_as):
    response = client_as(Role.PATIENT).get("/api/v1/patients/me/charter")

    assert response.status_code == 404


@pytest.mark.parametrize("role", [Role.SECRETARY, Role.PROFESSIONAL, Role.ADMIN])
def test_staff_have_no_own_charter(db, client_as, role):
    response = client_as(role).get("/api/v1/patients/me/charter")

    assert response.status_code == 403
