# Changelog

All notable changes to the Rafaël patient journey platform (Cordi) are recorded here.

The format follows [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html). The project is pre-1.0: a minor version marks a milestone, and anything may still change. Versions 0.1.0 to 0.5.0 were reconstructed from the commit history on 2 December 2026; they are milestones, not git tags.

Each pull request adds its user-visible changes under **Unreleased**, in the right group: Added, Changed, Deprecated, Removed, Fixed or Security. Write for the team, not the code: say what someone can now do or what behaves differently. On release, rename Unreleased to the version and date and start a new empty Unreleased section.

## [Unreleased]

### Added

- Design system documentation:
  - The Cordi design kit: `DESIGN.md`, plus the `design/` knowledge base with UX principles, acceptance gates, test matrix, personas, references, one spec per space and component anatomy.
  - Agents and contributors must read it before any change to the screens.
  - The product owner's direction decisions of 1 December are recorded in `design/REFERENCES.md`.
- UI element inventory (`design/components/INVENTORY.md`):
  - every kind of element, with its allowed variants and its consistency rule;
  - the measured drift of each family today.
- Full audit of the rendered app, covering every route of every role on desktop and phone (`design/reviews/2026-12-02-full-audit.md`).
- UI specimen (`design/specimen/ui-elements.html`):
  - every visually distinct element as the app renders it, harvested with the real stylesheets;
  - each variant has a reference to quote in feedback, and its generator is included.
- Local preview of every role's screens with synthetic data and no Supabase account (README, "C. Screens with demo data").
- Reception: finished, missed and cancelled appointments shown as cards in collapsible sections with a count, each with its undo behind a "⋯" menu.
- Shared planning, rebuilt:
  - a practitioner picker with search, avatars, a count, a limit and "Tout effacer";
  - a week view with the date range, previous / this week / next, today's column highlighted, and an empty state.
- This changelog.

### Changed

- The redesigned workspaces were ported into the app: navigation, app shell, the home page of each role, and the patient directory.
- One card skin for every card. Surface, border, radius, shadow and padding come from the `--card-*` tokens (`theme/cards.css`, loaded last). Status is shown by a chip, a dot or words, never a coloured edge.
- Selected states never use a button's solid fill:
  - view switches ("Mes tâches / Tâches confiées", "Mes patients / Sans coordination", week navigation) use one segmented control;
  - picked answers and slots, and the current page number, are tinted with an outline;
  - the coordinator's current menu item is a quiet tint instead of solid black.
- The shared planning fills the width and height of the screen, and the people list scrolls inside its own panel.
- READMEs brought up to date:
  - the root README has a Design section and the rules settled so far;
  - the frontend README explains the stylesheets and lists every page;
  - the design kit README has a status section.

### Fixed

- The segmented control had two conflicting definitions (32 and 38 px high); there is now one, with larger touch targets.
- Slot times in the week planning no longer wrap onto two lines.

## [0.5.0] - 2026-11-30

Cordi identity and demo tools.

### Added

- The Cordi UI system. Each group has its own space: CordiMoi for patients, CordiThéra for practitioners, CordiDesk for reception, Cordi for coordination and administration. Each has its own accent, chosen from the person's role.
- Quick login: the sign-in page lists demo accounts to enter by choosing one. This is enabled only when the API has a demo password.
- Test scenarios page (`/scenarios-de-test`). Each run creates its own accounts and synthetic patients, so two testers never share data.

## [0.4.0] - 2026-11-26

Second feature wave: communication, planning, structured clinical data and exports.

### Added

- French and English interface, with a language switcher.
- Notifications: an in-app inbox, appointment reminders and a follow-up after a missed appointment.
- Messages between a patient and their care team.
- Patients and practitioners rate each finished session.
- Reception: the list of patients to call back after a missed appointment.
- Admins can read the audit trail.
- Pathways: assessment-day tests and a structured care plan.
- Shared week planning across several practitioners.
- Group sessions, with places and attendance.
- Patients: a structured clinical profile (cancer site, treatments, social life, habits) and a printable pathway report, saved as PDF from the browser.
- A task board for reception and care staff, with priorities and due dates.
- A home page for practitioners and coordinators.
- Excel exports of the day's appointments, the call-back list and the dashboard.
- Care team:
  - a patient file can be shared with a colleague, with a reason and a note;
  - the new member is told;
  - practitioners in the care team can share it too.
- Demo data now includes pathways, messages and session ratings.

### Fixed

- The FAQ link appears in the patient menu only.
- Each page opens at the top instead of scrolled down.

## [0.3.0] - 2026-11-15

First visual pass.

### Added

- The base brand palette, fonts and shadows.
- A redesigned questionnaire experience: cards, answer pills and a progress bar.
- The FAQ shown as an accordion.
- Dashboard charts.

### Changed

- The analytics dashboard was rebuilt with stat cards, progress bars and colour-coded change.
- Accounts, the FAQ admin and patient lists are shown as card grids. The reception board is organised in lanes with a summary.
- The sign-in page is centred.
- The decorative background was removed in favour of a professional blue and grey palette.

### Fixed

- The reception patient page is restored, lanes have accessible names, and the questionnaire count is correct again.
- The bars of the quality-of-life chart display correctly.

## [0.2.0] - 2026-11-08

Reception in depth, data rules and production hardening.

### Added

- Reception:
  - a day board for any day, with the waiting room, session start and end times, no-shows and undo;
  - booking from free slots;
  - a patient directory.
- Scheduling:
  - rescheduling;
  - practitioners' availability, and practitioners manage their own sessions;
  - free slots on weekdays only;
  - double booking blocked in the database.
- A script that creates synthetic demo data.
- The audit trail is protected in the database.
- A health check that also tests the database connection.
- A browser test of the whole reception journey.

### Changed

- Frontend structure:
  - `api/` mirrors the backend modules one file per module;
  - non-UI helpers moved into `lib/`;
  - the source moved into `src/`.
- Questions for the Institute are kept out of the code, in the team's knowledge base.
- Commits are credited to people only, never to AI tools.

### Fixed

- Translation crashes are gone, and unexpected errors show a friendly error page.
- Identity-provider errors are clear, and logs carry request ids.
- Database connections are safe on serverless hosting.
- CI runs the browser tests on Ubuntu 24.04, and the config tests ignore the machine's own settings.

## [0.1.0] - 2026-10-21

The integrated MVP: one backend, five portals.

### Added

- Backend modules:
  - identity and access: admins create and list accounts;
  - care team: add, remove and list members;
  - public FAQ, with admin editing;
  - scheduling: book, cancel and list appointments;
  - reception: today's board and arrivals;
  - care pathways, with intake, review and final review;
  - practitioners flag new needs to the coordinator;
  - monthly quality-of-life and end-of-pathway satisfaction questionnaires;
  - a de-identified patient-experience dashboard;
  - coordinators take on new patients;
  - disciplines are shown.
- Portals for patients, practitioners, coordinators, reception and admins. Admins can link a patient's login to their file.
- Institut Rafaël design tokens and theme.
- CI checks (format, lint, types, tests, migrations) and CORS settings.
- Deployment on Vercel: the API in Frankfurt next to the database, and the app.

### Fixed

- The findings of the backend and frontend audits before the MVP.
- The pending-button translation is stable.

[Unreleased]: https://github.com/alajemba-vik/rafael-patient-journey/compare/f7b9dc3...HEAD
[0.5.0]: https://github.com/alajemba-vik/rafael-patient-journey/compare/47078a1...f7b9dc3
[0.4.0]: https://github.com/alajemba-vik/rafael-patient-journey/compare/5680c0f...47078a1
[0.3.0]: https://github.com/alajemba-vik/rafael-patient-journey/compare/726a5ca...5680c0f
[0.2.0]: https://github.com/alajemba-vik/rafael-patient-journey/compare/426e858...726a5ca
[0.1.0]: https://github.com/alajemba-vik/rafael-patient-journey/commits/426e858
