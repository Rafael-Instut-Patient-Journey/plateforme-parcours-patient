# AGENTS.md

Rules for everyone working in this repo: people and AI coding agents (Claude Code, Cursor, Codex, Copilot…). Agents: read this whole file before every task and follow it over your own defaults. If a request conflicts with it, stop and say so.

## Project

Patient journey and management platform for Institut Rafaël (integrative post-cancer care). The brief plans shared use with Institut Hartmann; nothing in the code separates the two institutes yet. Users: patients, healthcare professionals, care coordinators, reception, admins. In the code, reception's role is `secretary`; on screen it's "accueil".

- **Backend:** FastAPI, SQLAlchemy 2.0, Alembic, Postgres (Supabase). Python 3.12+, managed with `uv`.
- **Frontend:** Next.js (App Router), React and TypeScript, Tailwind CSS 4 and shadcn/ui, TanStack Query and a client generated from the API; see `frontend/README.md`. The same UI stack and the shared Cordi design system as the other groups.
- **Data:** synthetic only. Never use, paste or ask for real patient data, in code, tests, prompts or screenshots.

## Repo map

```
backend/app/
  main.py          creates the app; every module's router is already registered (don't edit)
  config.py        settings from .env
  db.py            engine, session, Base: the only place with the connection string
  auth.py          the only code that talks to Supabase Auth
  audit.py         record(db, actor_id, action, patient_id)
  errors.py        NotFoundError, ForbiddenError, UnauthorizedError, ConflictError…
  observability.py logging, request ids, the last-resort 500 handler (don't edit)
  modules/<name>/  one business area each (see below)
backend/migrations/  Alembic: the only way to change tables
backend/scripts/   operations scripts run by hand (demo data). They may write to several
                   modules' tables and print to the terminal; app code may not.
backend/tests/<name>/  tests per module
frontend/          pages per role + shared components
DESIGN.md          design foundation: five workspace directions, working tokens, layout and voice rules
design/            design knowledge base: UX, acceptance gates, test matrix, personas, references,
                   one spec per workspace, element inventory, component anatomy, reviews, and
                   specimen/ (every UI element as rendered, with its generator) (see "Design" below)
```

Modules: `identity_access` (Louis), `patients` (Victoria), `care_team` (Hugo), `pathways` (Hugo), `scheduling` (Victoria), `reception` (Victoria), `rooms` (Victoria), `meetings` (Victoria), `questionnaires` (Téo), `analytics` (no owner yet), `faq` (Louis), `notifications` (no owner yet), `scenarios` (no owner yet; test scenarios, on only for demos).

**Database admin: Victoria.** Migrations, the Supabase project, the data rules in the database (constraints, row-level security, audit protection) and the demo data.

Every module already has `router.py`, `schemas.py`, `service.py` and `models.py`. In `notifications`, the one module not started yet, each file's docstring says what belongs there: read it and write the code in that file. Don't create other files or folders for a module's code, and put its tests in `backend/tests/<module>/`.

**Work only in the module or folder your task is about.** Need a change in someone else's module? Say so in the PR or ask; don't edit it in passing.

## Architecture rules (non-negotiable)

1. **Module boundaries.** A module may import another module's `service.py` only, never its `models.py`, `schemas.py` or `router.py`, and never query its tables. Link to other modules' data by id (UUID column), with no cross-module foreign keys.
2. **Logic lives in `service.py`.** Routers parse the request, call one service function and return its result. The frontend only displays and submits.
3. **Permissions = role + care relationship.** Check them in the service, at the top of the function. Professionals and coordinators see clinical data only for patients in their care team (`care_team.service.is_in_care_team`). Reception and admins get administrative data only. Patients see only their own data.
4. **Audit patient data access.** Every read or write of patient data calls `audit.record(...)`, including denied attempts (`"<thing>.<action>.denied"`).
5. **Supabase stays in `db.py` and `auth.py`.** Never import `supabase` anywhere else; never call Supabase from the frontend.
6. **Schema changes only through Alembic migrations.** Never change tables in the Supabase dashboard. Never edit a migration that is already on `main`; add a new one.

## Backend code style

Ruff enforces formatting and lint (`uv run ruff format .` and `uv run ruff check .`). Beyond that:

**Module layout.** Follow `modules/patients/`. Files, in order of who calls whom:

| File | Contains | Must not |
|---|---|---|
| `router.py` | `APIRouter(prefix="/<module>", tags=["<module>"])`, endpoints | contain logic, queries or permission checks |
| `schemas.py` | Pydantic request/response models | import SQLAlchemy |
| `service.py` | business rules, permission checks, queries, audit, commit | import FastAPI (except `identity_access`) |
| `models.py` | SQLAlchemy tables | contain logic |

**Naming.**
- Files, functions, variables: `snake_case`. Classes: `PascalCase`. Constants: `UPPER_SNAKE_CASE`.
- Functions start with a verb: `create_patient`, `list_patients`, `is_in_care_team`.
- Tables: plural snake_case (`patients`, `care_assignments`). Primary key `id: uuid.UUID`.
- Schemas: `<Thing>Create`, `<Thing>Update`, and an output schema per audience (`PatientAdministrative`, `PatientDetail`).
- Audit actions: `"<thing>.<verb>"`, e.g. `"patient.read"`, `"appointment.cancel"`.

**Endpoints.**
- Base `/api/v1/<module>`, plural nouns: `GET /patients`, `GET /patients/{id}`, `POST /patients`, `PATCH /patients/{id}`. The prefix is the module's name, except `identity_access` (`/auth`) and `care_team` (`/care-team`, URLs use hyphens).
- Actions that aren't plain CRUD use a sub-path: `POST /reception/appointments/{id}/status`, `POST /pathways/{id}/close`.
- Return types are declared on the function (`-> PatientDetail`); no `response_model=` duplication.
- Status codes: `201` create, `200` read/update, `204` delete, and errors from `app.errors`.

**Typing and functions.**
- Type every parameter and return value. Use `X | None`, not `Optional[X]`.
- Service function signature: `def verb_thing(db: Session, user: CurrentUser, ...) -> Schema`.
- Keep functions short; extract a private `_helper` when a function passes ~30 lines.

**Errors.**
- Services raise the errors in `app/errors.py` (`NotFoundError`, `ForbiddenError`, `ConflictError`, …), never `HTTPException`.
- Don't catch exceptions you can't handle: an unexpected error becomes a logged 500 with a request id.
- Log with `logging.getLogger(__name__)`, never `print`. Never log patient data (names, emails, phone numbers, free text).

**Database.**
- SQLAlchemy 2.0 style only: `Mapped[...]`, `mapped_column`, `select(...)`. No legacy `session.query`.
- No raw SQL strings.
- The service commits once at the end of a write.
- A write that checks the current state first (a status change, a move) reads the row with `.with_for_update()`, so two people clicking at once can't both apply a change.

**Comments.**
- A docstring on each module and on any non-obvious function, saying *why*, not *what*.
- Comments describe what the code does now. No open questions, `TODO`s or question numbers in code (see rule 5 in "How agents must work").
- No commented-out code, and no `print`.

**Dependencies.** Don't add a package without saying why in the PR. Prefer the standard library and what's already installed.

## Tests

- Every service function gets tests for the allowed case **and** each denied role.
- Backend tests live in `backend/tests/<module>/test_<module>.py`. Name them as sentences: `test_professional_outside_care_team_is_denied`.
- Use the `db` and `client_as(Role.X, user_id)` fixtures from `tests/conftest.py`. They need no Supabase.
- Arrange / act / assert, separated by blank lines. Synthetic names only (e.g. "Alex Synthetic").
- Frontend tests sit next to the file they test (`board.ts` → `board.test.ts`). A new or changed page gets a test.
- Whole journeys across screens (book, check in…) are Playwright tests in `frontend/e2e/`, run against the real API on a throwaway database (`backend/tests/e2e/server.py`).

## Migrations

```bash
cd backend
uv run alembic revision --autogenerate -m "add appointments"   # after changing models.py
# read the generated file, fix anything wrong, commit it with your feature
uv run alembic upgrade head
```

New modules need no registration: any `app/modules/<name>/models.py` is picked up automatically. The database admin (Victoria) reviews every migration; a teammate reviews hers.

- **A migration that creates a table also enables row-level security on it** (`op.execute("ALTER TABLE <name> ENABLE ROW LEVEL SECURITY")`, inside `if op.get_bind().dialect.name == "postgresql":` so tests on SQLite still run). Migration `9c41d2e7f0ab` turned it on for every table that existed then. Supabase exposes every `public` table through its own REST API; with RLS on and no policies, that door is closed and only our backend (the table owner) can read the table.
- Rules the data must always follow (no overlapping appointments, valid statuses) go in the database as constraints too, not only in `service.py`: two requests at the same moment can both pass a check in Python.

## Frontend style (framework-neutral)

- One folder per page under `screens/<role>/`, and a one-line route file in `app/` (Next.js) that points at it. Shared pieces go in `components/` once two pages use them.
- `components/` holds UI only. Helpers that aren't components (formatting, dates, labels) go in `lib/`, shared hooks in `lib/hooks/`.
- Dates and times go through `lib/time.ts`: the Institute's clock (Paris), whatever the browser's time zone.
- Data comes only from the generated client in `api/`. Never hard-code URLs or call `fetch` ad hoc.
- `api/` mirrors the backend: one file per module, named like it (`modules/care_team/` → `api/care_team.ts`). Shared plumbing lives in `api/core/`. `frontend/README.md` maps each module to the pages that use it; update it when you add a page or module.
- No permission logic. If the API returns 403, show a "not allowed" state.
- Every page handles loading, empty and error states.
- UI text is in French and English, from the locale files in `frontend/src/i18n/locales/` (never written in a page); code and comments are in English.
- The look is our own design: don't copy the Institute's website (its fonts, colours or layouts). Colours, fonts and spacing come from the shared tokens (`styles/design-tokens.css`, used through Tailwind classes such as `bg-primary`), never raw values in a page.
- Accessible by default: every input has a label, buttons say what they do (to whom, when there are several), touch targets are at least 44px.

## Design (all frontend work)

The design knowledge base governs every UI and UX change, including fixes and secondary routes. It adds to the rules above; where it and an engineering, security, privacy or architecture rule in this file seem to disagree, this file wins and you say so. `README-DESIGN-KIT.md` explains where the kit came from and its status.

**Required reading before frontend work.** `DESIGN.md`, `design/UX.md`, `design/DESIGN-ACCEPTANCE.md`, `design/PERSONAS.md`, `design/REFERENCES.md` and the workspace file for the role you're changing:

| Workspace | Role(s) | Spec |
|---|---|---|
| Sign-in | everyone | `design/workspaces/authentication.md` |
| CordiMoi | patient | `design/workspaces/cordimoi.md` |
| CordiThéra | professional | `design/workspaces/cordithera.md` |
| CordiDesk | secretary (reception) | `design/workspaces/cordidesk.md` |
| Cordi, coordination | coordinator | `design/workspaces/coordination.md` |
| Cordi, administration | admin | `design/workspaces/administration.md` |

Also read `design/components/INVENTORY.md` (every kind of UI element and its consistency rule) and `design/components/ANATOMY.md` when creating or changing a component, and `design/reviews/2026-12-01.md` before revising sign-in or CordiDesk. Use `design/TEST-MATRIX.md` to pick the routes and states to check.

**Source of truth.** `DESIGN.md` states the intent. Code takes its colours, radii, shadows and font from `frontend/src/styles/design-tokens.css`, the design system shared with the other groups; Screens use the shared shadcn/ui components in `frontend/src/components/ui/` and Tailwind theme classes, never raw values. `design/tokens/working-tokens.json` mirrors the `DESIGN.md` front matter; it isn't wired to code. When you change one, update the other to match. Only artifacts listed as `approvedBaselines` in `design/references/manifest.json` are golden references. A rejected or unapproved screenshot, or the current UI, is never a target.

**Creative responsibility.**
- The existing frontend is a functional reference, not a creative boundary. Use the five role-specific art directions, not one dashboard with five accents.
- A theme change, card restyle or library default is not an overhaul.
- Don't mechanically minimise information, equalise heights, add cards or hide controls. Keep the product useful with realistic data.
- For substantial changes, make desktop and mobile studies, compare alternatives where it matters, and get human approval before treating a new visual as normative. Without approval, mark the work exploratory. Minor corrective work doesn't need new approval.

**How to do design work.**
1. Inventory the affected routes and states, user tasks, API data and permission boundaries. Look at the existing screens with synthetic data.
2. Settle composition and component anatomy (navigation, both languages, real content, each device) before styling.
3. Build on the existing secure API and shared accessible components. Never change backend rules or permissions as a visual shortcut. If the API lacks a capability, design the accurate narrower experience and report the gap; don't invent fields, actions or data.
4. Run the app and look at real rendered screens and interactions: deeper routes too, French and English, several widths, keyboard focus, large text and realistic states.
5. Do the review passes in `design/PERSONAS.md`. Simulated personas generate hypotheses; they are not user research.
6. Run the Definition of done checks, add regression tests for changed behaviour, and follow `design/DESIGN-ACCEPTANCE.md`.
7. Report per route: what you checked, screenshots, differences from approved references, open limitations and the approval status. Compiling, or having no horizontal overflow, doesn't make a design good.

**Design non-negotiables** (on top of "Never" below).
- Target WCAG 2.2 AA.
- No real patient data in previews, screenshots, logs, fixtures or external tools.
- Keep care-team restrictions, the no-clinical-data rule for reception and admins, aggregate suppression and audit exactly as they are.
- Never infer clinical urgency from UI logic or fabricate clinical data.
- No new hosting, remote fonts or external telemetry without authorisation.
- Never auto-update approved visual baselines to make a test pass.
- Never claim a test ran or a user was interviewed when they weren't. If the normal build is blocked, name the alternative rendering method and its limits.
- A material visual defect is a regression even when the tests pass.

## Git workflow

- **Branches:** `feat/<module>-<short-name>`, `fix/<module>-<short-name>`, `chore/<short-name>`.
- **Commits** (Conventional Commits): `feat(patients): add patient search`, `fix(auth): handle expired token`, `test(...)`, `docs(...)`, `refactor(...)`, `chore(...)`.
- **Merging:** always **Squash and merge** on GitHub. `main` only accepts signed commits, and GitHub signs the squashed commit, so nobody needs to sign locally. The squashed commit's message is the PR title and description.
- **Authorship:** commits are authored by the person who opens the PR. AI tools are never credited: no `Co-Authored-By:` an AI, no "Generated with…" line, in commit messages, PR titles or PR descriptions. CI rejects them. If your tool adds such lines by itself, turn that off in its own settings.
- **Changelog:** every PR with a user-visible change adds a line under `## [Unreleased]` in `CHANGELOG.md` ([Keep a Changelog](https://keepachangelog.com/en/1.1.0/) groups: Added, Changed, Deprecated, Removed, Fixed, Security). Start with a short bold title, then one to three plain sentences on what someone can now do or what behaves differently, and for whom; readable by teammates who don't read code. Leave code details to the commit.
- **PRs:**
  - One feature per PR, ideally under ~400 changed lines.
  - The description says what changed, why, and how it was tested.
  - At least one teammate reviews. Nobody pushes to `main` directly.

## How agents must work

1. **Read first.** This file, then the module you're changing, then `modules/patients/` as the reference. For any frontend work, also read the design documents listed under "Design".
2. **Plan briefly.** Say which files you'll touch before editing. Stay inside the task's module/folder.
3. **Match the existing code.** Same layout, naming and patterns as `patients`. Don't introduce new patterns, layers, abstractions or libraries unless the task asks for them.
4. **Small diffs.**
   - Don't reformat or "improve" unrelated code.
   - Don't rename things you didn't need to.
   - Don't delete code you don't understand.
5. **Don't invent Institute workflows.** If behaviour depends on how Institut Rafaël works and you don't know, implement the simplest version and write the question and your assumption in your summary and in a PR comment (not the description: it becomes the commit message on `main`). The team records them in its knowledge base (`open-questions.md` in the Claude Project). Don't put questions or `TODO`s about them in the code.
6. **Never:**
   - touch `.env` or secrets;
   - weaken or skip a permission check, an audit call or a test to make something pass;
   - edit a merged migration;
   - add real data.
7. **Finish with the checks below passing**, then summarise what changed, what you assumed, and any questions for the Institute.

## Definition of done

```bash
cd backend
uv run ruff format .
uv run ruff check .
uv run pytest

cd ../frontend            # when the frontend changed
npm run format:check && npm run lint && npm run typecheck && npm test && npm run build
npm run e2e               # when a journey (booking, reception…) changed
```

All pass, new behaviour has allowed and denied tests, and patient data access is audited.
