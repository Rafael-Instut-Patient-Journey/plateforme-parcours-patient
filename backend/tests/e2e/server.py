"""API server for the browser end-to-end tests (`frontend/e2e/`), never for real use.

It runs the real app on a throwaway SQLite file with synthetic data. The only thing faked
is the identity provider: the bearer token is taken as the login's identity, so the browser
signs in as `e2e-secretary` without Supabase. Everything else (permissions, audit, rules)
is the production code.

Run: `uv run python -m tests.e2e.server` (Playwright starts it by itself).

With `E2E_DEMO=1` it also turns on the demo shortcuts of the login page (quick login and test
scenarios) for local previews: the identity provider is faked there too, so a demo account's
"password" sign-in returns its subject, which this server accepts as a token.
"""

import os
import tempfile
import uuid
from datetime import date
from pathlib import Path

import uvicorn

PORT = int(os.environ.get("E2E_API_PORT", "8100"))
DATABASE_FILE = Path(tempfile.gettempdir()) / "rafael-e2e.db"

WEB_ORIGIN = os.environ.get("E2E_WEB_ORIGIN", "http://localhost:5180")

# Always a fresh local SQLite file, never a real database: this server trusts any token.
DATABASE_FILE.unlink(missing_ok=True)
# Wait for a busy database instead of failing: the browser sends many requests at once.
os.environ["DATABASE_URL"] = f"sqlite:///{DATABASE_FILE}?timeout=30"
os.environ["APP_ENV"] = "local"
os.environ["CORS_ORIGINS"] = f'["{WEB_ORIGIN}"]'
os.environ.pop("VERCEL", None)
DEMO = os.environ.get("E2E_DEMO") == "1"
if DEMO:
    os.environ["QUICK_LOGIN_PASSWORD"] = "local-demo"

from sqlalchemy import select  # noqa: E402

from app import auth  # noqa: E402  (settings above must be in place before the app loads)
from app.db import Base, SessionLocal, engine, load_all_models  # noqa: E402
from app.errors import UnauthorizedError  # noqa: E402
from app.main import app  # noqa: E402
from app.modules.care_team.models import CareAssignment  # noqa: E402
from app.modules.identity_access import service as identity_service  # noqa: E402
from app.modules.identity_access.models import Role, User  # noqa: E402
from app.modules.patients.models import Patient  # noqa: E402

# The browser's token is the account's identity-provider subject.
auth.verify_token = lambda token: token

# Accounts offered for quick login in demo mode: the preview accounts of
# design/specimen/preview-accounts.sql, and reception.
DEMO_SUBJECTS = ("e2e-secretary", "preview-")


def _demo_sign_in(email: str, password: str) -> str:
    with SessionLocal() as db:
        subject = db.scalar(select(User.auth_subject).where(User.email == email))
    if subject is None:
        raise UnauthorizedError("Unknown demo account")
    return subject


def _demo_quick_login_emails() -> set[str]:
    with SessionLocal() as db:
        users = db.scalars(select(User)).all()
    return {u.email.lower() for u in users if u.auth_subject.startswith(DEMO_SUBJECTS)}


if DEMO:
    auth.sign_in = _demo_sign_in
    auth.create_account = lambda email, password: f"demo-run:{email}"
    identity_service._quick_login_emails = _demo_quick_login_emails


def seed() -> None:
    """Reception, one practitioner, and one patient already in that practitioner's care."""
    load_all_models()
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        db.add(
            User(
                auth_subject="e2e-secretary",
                email="accueil@e2e.invalid",
                full_name="Camille Accueil",
                role=Role.SECRETARY,
            )
        )
        practitioner = User(
            id=uuid.uuid4(),
            auth_subject="e2e-professional",
            email="praticien@e2e.invalid",
            full_name="Jordan Praticien",
            role=Role.PROFESSIONAL,
            discipline="Yoga",
        )
        patient = Patient(
            id=uuid.uuid4(), first_name="Alex", last_name="Synthetic", birth_date=date(1975, 5, 5)
        )
        db.add_all([practitioner, patient])
        db.add(CareAssignment(professional_id=practitioner.id, patient_id=patient.id))
        db.commit()


if __name__ == "__main__":
    seed()
    uvicorn.run(app, host="127.0.0.1", port=PORT)
