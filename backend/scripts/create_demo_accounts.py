"""Create the demo accounts offered by quick login, and give them synthetic data to look at.

One account per role (reception, practitioner, coordinator, patient, admin), all with the
shared demo password (`QUICK_LOGIN_PASSWORD`). The admin account is a full admin: whoever can
open the login page can use it, so it is for a platform holding synthetic data only. Every
name is invented. Run from backend/:

    uv run python -m scripts.create_demo_accounts          # asks before writing
    uv run python -m scripts.create_demo_accounts --yes

It then reloads the synthetic demo day (`scripts.seed_demo`) with the practitioner and the
coordinator in its care teams, links the patient account to one demo patient, and prints the
`QUICK_LOGIN_EMAILS` value to set on the API. Running it again keeps the accounts and only
refreshes the demo data.

The accounts use their own domains (`cordi-demo`), not the seed's, so `seed_demo`
never deletes them. This is an operations script: like `seed_demo`, it writes several
modules' tables directly.
"""

import argparse
import json
import random

from sqlalchemy import select
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from app import audit, auth
from app.config import get_settings
from app.db import SessionLocal, load_all_models
from app.errors import ConflictError
from app.modules.identity_access.models import Role, User
from app.modules.patients.models import Patient
from scripts import seed_demo

DOMAIN = "cordi-demo.invalid"

# (email, full name, role, discipline)
ACCOUNTS = [
    (f"accueil@{DOMAIN}", "Camille Rousseau", Role.SECRETARY, None),
    (f"praticien@{DOMAIN}", "Hugo Lemaire", Role.PROFESSIONAL, "Activité physique adaptée"),
    (f"coordination@{DOMAIN}", "Nora Bensaïd", Role.COORDINATOR, None),
    (f"patient@{DOMAIN}", "Alex Moreau", Role.PATIENT, None),
    # ".example" is reserved like ".invalid", and the accounts page accepts it: this account
    # can also be created there.
    ("admin@cordi-demo.example", "Dominique Laurent", Role.ADMIN, None),
]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--yes", action="store_true", help="don't ask before writing")
    args = parser.parse_args()

    settings = get_settings()
    if not settings.quick_login_password:
        raise SystemExit("QUICK_LOGIN_PASSWORD is not set: the demo accounts need it.")
    url = make_url(settings.database_url)
    target = url.database if url.drivername.startswith("sqlite") else f"{url.host}/{url.database}"
    if (
        not args.yes
        and input(f"Create the demo accounts on {target}? [y/N] ").strip().lower() != "y"
    ):
        raise SystemExit("Nothing written.")

    load_all_models()
    with SessionLocal() as db:
        for email, full_name, role, discipline in ACCOUNTS:
            print(f"{email}: {_ensure_account(db, email, full_name, role, discipline)}")
        db.commit()

        seed_demo.remove_demo_data(db)
        staff = [
            email for email, _, role, _ in ACCOUNTS if role in {Role.PROFESSIONAL, Role.COORDINATOR}
        ]
        seed_demo.seed(db, attach=staff, rng=random.Random(42))
        _link_patient_account(db)
        db.commit()

    emails = [email for email, *_ in ACCOUNTS]
    print("Demo data reloaded around these accounts.")
    print(f"Set on the API, then redeploy it:\nQUICK_LOGIN_EMAILS={json.dumps(emails)}")


def _ensure_account(
    db: Session, email: str, full_name: str, role: Role, discipline: str | None
) -> str:
    if db.scalar(select(User).where(User.email == email)) is not None:
        return "already there"
    try:
        subject = auth.create_account(email, get_settings().quick_login_password)
    except ConflictError:
        raise SystemExit(
            f"{email} exists in Supabase Auth but not in the users table: delete it in the "
            "Supabase dashboard (Authentication → Users), then run this again."
        ) from None
    user = User(
        auth_subject=subject, email=email, full_name=full_name, role=role, discipline=discipline
    )
    db.add(user)
    db.flush()
    audit.record(db, user.id, "user.create", None)
    return "created"


def _link_patient_account(db: Session) -> None:
    """The patient account becomes one of the demo patients, so its space has a pathway."""
    account = db.scalar(select(User).where(User.email == f"patient@{DOMAIN}"))
    # Only a patient the seed just created (its demo email), never a real record.
    patient = db.scalar(
        select(Patient)
        .where(Patient.user_id.is_(None), Patient.email.endswith(f"@{seed_demo.DEMO_DOMAIN}"))
        .order_by(Patient.last_name, Patient.first_name)
    )
    if account is not None and patient is not None:
        patient.user_id = account.id


if __name__ == "__main__":
    main()
