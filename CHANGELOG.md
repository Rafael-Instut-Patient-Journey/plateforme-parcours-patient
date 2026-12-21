# Changelog

This file records every notable change to the Rafaël patient journey platform (Cordi): the features we've built, what changed in how things work or look, and the problems we fixed. It is written for the whole team, including people who don't read code, so each entry explains what someone can now do and why it matters.

The format follows [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html). The newest changes are at the top. The project is still before its 1.0 release: each minor version (0.1, 0.2…) marks a milestone, and anything may still change. Versions 0.1.0 to 0.5.0 were reconstructed from the commit history on 2 December 2026. They describe real milestones, but they are not git tags.

**How to add an entry.** Every pull request with a change people will notice adds its entry under **Unreleased**, in the right group:

- **Added** for new features;
- **Changed** for changes to existing behaviour or look;
- **Deprecated** for features that will soon be removed;
- **Removed** for features that are gone;
- **Fixed** for bug fixes;
- **Security** for vulnerabilities.

Start with a short bold title, then explain in one to three plain sentences what someone can now do or what behaves differently, and for whom. Leave code details to the commit. On release, the Unreleased section is renamed to the version number and date, and a new empty Unreleased section starts above it.

## [Unreleased]

### Added

- **An admin button among the demo accounts on the login page.** Testers can open the administration space in one click, like the other spaces: accounts, FAQ, rooms, activity log and dashboard. It is a full admin account, for the demo with synthetic data only.
- **A meeting takes its attendees' time, and admins decide which rooms can be booked.** While a practitioner is in a meeting, no patient can be booked with them: the time no longer shows as free, for reception or for patients moving their own appointment. Admins can make a room unavailable: nobody can book it until it is made available again, its bookings to come are released, and meeting organisers are told to choose another room.
- **Book a room for a meeting.** Practitioners, coordinators and reception book a room for a team meeting from the new Réunions page (or "Réserver une salle" on the Salles page). They say when, whom they invite and how many people in all; the smallest free room that fits is already chosen. When none fits, other times of the day and the free smaller rooms are offered. Colleagues already busy are named, invitees are notified, every meeting can be added to Outlook in one click, and a Teams link can be pasted for those joining remotely. Meetings show in the day's room plan, and rooms are proposed for appointments around them.
- **Rooms for every appointment.** Admins keep the list of the Institute's rooms (type, capacity, equipment) and say which kind of room each discipline needs. On the new Salles page for reception and coordinators, rooms are proposed for the day automatically, never booking one room twice and keeping a practitioner in the same room; staff confirm or change them. Once confirmed, the room shows on the reception board, in the practitioner's schedule and in the patient's appointments.
- **Patients say they've arrived from their own phone.** Reception opens the Borne d'arrivée page on the tablet at the entrance; it shows a QR code that changes every day. A patient scans it, taps Je suis arrivé, and their card on the board reads "à confirmer" until reception confirms the arrival with the usual Arrivé button.
- **A waiting list for earlier appointments.** Reception can put a patient on a practitioner's waiting list from the patient's file, and sees everyone waiting on the new Liste d'attente page. When an appointment with that practitioner is cancelled or moved, the freed time is offered to the patients who have waited longest; each one sees it in Mes rendez-vous and can take it or decline it, and the first to take it gets the appointment.
- **Patients move or cancel their own appointments, up to a day before.** In "Mes rendez-vous", each appointment more than 24 hours away has "Déplacer" and "Annuler": the patient picks another free time with the same practitioner, or confirms the cancellation, and the practitioner and the coordinator of the patient's care team get a notification. Closer to the day, the appointment says to call the secretariat, who can still change it. This follows the Institute's feedback of 9 December.
- **Weekly concertation.** Practitioners and coordinators put a patient's file on the agenda of the next coordination meeting or RCT with a reason; a coordinator records the decision (and, if needed, a follow-up task) and marks the meeting held. The decisions also show in the patient's file. People only see the files of patients in their own care teams.
- **Entry requests and the charter.** Reception records each request to join the Institute (Institute oncologist, partner physician, partner institute or website, which goes to the commission first) and moves it on until the HDJ and the start of the pathway; coordinators follow the same list. On each patient's page, reception records the charter signed at the HDJ and the patient's three consents (research, sharing reports between practitioners, use of the software), with their history.
- **Call log and lost to follow-up.** Reception and coordinators note each call to a patient who missed a visit and how it went. Patients who may be slipping away (repeated absences, unanswered calls, no visit for a long time, or who said they don't wish to continue) are flagged for their coordinator, who confirms or marks them as back; nothing is decided automatically.
- **Pathway indicators.** The de-identified dashboard now shows open and closed pathways, the time between assessments, quality of life at intake against the latest assessment, and absences by month and by discipline, with small groups masked as before.
- **Phone or on-site appointments.** Staff choose the type when booking; phone appointments are marked everywhere and skip the desk's arrival step. Patients now see their practitioner's discipline ("Sophrologie") on their appointments.
- **A calendar in every agenda.** Practitioners' "Mon planning" uses the same day, week, month and year calendar as the shared planning, and patients can switch their appointments between a list and a month.
- **Questionnaires at each assessment, not every month.** The quality-of-life questionnaire now comes at the three milestones of the pathway (intake, mid-pathway review, final review), as the Institute works today; patients see when the next one is due and practitioners compare the three.
- **The shared planning is a real calendar.** Reception and coordinators can look at the chosen practitioners by day (one column each), week, month or year, as a calendar or as a list, jump to today, step from period to period, and pick any day from a small month in the side panel. A day or a month opens straight from the month and year views.
- **Side panels you can widen or narrow.** On the shared planning, the patient file, the coordinator's home and the accounts page, drag the handle between the side panel and the main content (or use the arrow keys on it) to give either more room; each page remembers its width in this browser.
- **Demo accounts and test scenarios right on the login page.** When the demo shortcuts are on, the login page shows each demo account as a button that signs in with one click, and every test scenario as a card with its steps and a start button, so testers no longer go to a separate page; the `/scenarios-de-test` page is gone. The local preview server can now switch both on (`E2E_DEMO=1`) to try them without Supabase.
- **A design system the whole team works from.**
  - The Cordi design kit is now in the repository:
    - `DESIGN.md` sets out the five art directions, one per group of users, with their colours, typography, layout and tone of voice;
    - the `design/` folder holds the UX principles, acceptance criteria, a test matrix, review personas, one specification per space and how components are put together.
  - Anyone changing the screens, including AI coding agents, must read it first.
  - The product owner's decisions of 1 December are recorded in `design/REFERENCES.md`:
    - reception becomes navy and blue;
    - coordination becomes almost monochrome;
    - the sign-in page will be reimagined;
    - every current screen is exploratory.
- **An inventory of every kind of UI element.**
  - `design/components/INVENTORY.md` lists all the building blocks the app may use: navigation, headings, buttons, selection controls, inputs, cards and panels, chips and badges, avatars, lists and tables, charts, and empty, loading and error states.
  - For each, it states the allowed variants and the rule that keeps it consistent across all five spaces.
  - It also records how much each family has drifted today, so the team can see where the inconsistencies are.
- **A full audit of the app as people actually see it.**
  - Every page of every role was captured on desktop and phone (79 screens), the styles of every element were measured, and three independent reviewers went through the screens.
  - The findings are ranked, with the worst screens named and a proposed order of fixes, in `design/reviews/2026-12-02-full-audit.md`.
- **A page showing every UI element as it looks today.**
  - `design/specimen/ui-elements.html` gathers every visually distinct button, chip, card, panel, field, menu and heading from the running app, with the app's real styles, so hover effects work too.
  - Each variant has a reference such as `BTN-4` or `CARD-19` to quote in feedback.
  - The script that regenerates the page is in the same folder.
- **Previewing every role's screens without an account.**
  - Designers and developers can run the app locally with realistic synthetic data and switch between patient, practitioner, coordinator, reception and admin from the browser console.
  - No Supabase access is needed. The steps are in the README, under "C. Screens with demo data".
- **Clearer finished appointments at reception.**
  - On the reception board, finished, missed and cancelled appointments now sit in collapsible sections with a count. Each appointment is a small card showing its status, length, patient, practitioner, times and arrival.
  - Undoing a mistake stays possible, through a "⋯" menu on each card, without cluttering the day's view.
- **A rebuilt shared planning.**
  - Reception and coordinators pick the practitioners whose weeks they want to compare from a searchable list. Each person is shown with initials, name and discipline, and a counter shows how many are chosen out of the twelve allowed.
  - The week view shows the date range, buttons for the previous week, this week and the next week, and today's column highlighted. When nobody is chosen yet, a clear message explains what to do.
- **This changelog**, so the team can follow what has been built and what changed.

### Changed

- **A patient's file opens on a summary, with tabs.** For practitioners and coordinators, the long page is now four tabs: Synthèse, Parcours, Rendez-vous et séances, and Messages. The patient's name, coordinator and next appointment stay in view above them. A notification about a message or a missed appointment opens the right tab.
- **Reception's patient page shows where things stand at a glance.** Upcoming appointments, the waiting list and calls come first, with contact details, the charter and the care team beside them. Each form opens from its button instead of always being on the page, and "Prendre un rendez-vous" is at the top.
- **On a phone, questionnaires ask one question at a time.** Patients see one question with large answers and how far they are, and can go back without losing an answer. On a computer nothing changes.
- **No more scrollbars across tabs and tables.** When a row of tabs or a table is wider than the screen, the side with more to see fades out, and the chosen tab slides into view.
- **Patient phone numbers stay off reception's lists.** The patient list and the patient picker in the booking window show name and birth date only; the number is on the patient's own page. Reception can still find a patient by typing their number.
- **Five spaces with their own character, following the Cordi creative direction.** Each role now has a home shaped for its work rather than one dashboard in five colours. Patients open on their next appointment, shown as a meeting with their practitioner, then their care path drawn as a trail, a two-week calendar, a "Comment allez-vous ?" check-in and their contacts. Practitioners open on "Ma journée": the next consultation with a link to prepare it, today as a timeline, and only what needs doing. Coordinators open on a few real figures and one work list mixing tasks, flagged needs and reviews coming up. Reception works from a live board that says when it was last updated, tells ordinary waits from long waits and late patients, and puts arrivals and search first on phones. Administration is a directory with its settings beside it, and the access log now speaks plain French and English.
- **A new sign-in page.** An original drawing of two paths meeting and continuing together replaces the rejected circles; it draws itself once and stays still for people who prefer reduced motion. On phones the form comes first.
- **Clearer secondary pages.** The patient's agenda groups appointments and group sessions by day; the questionnaire ticks questions off as they are answered; messages read as a conversation; the shared planning no longer cuts names and offers whole disciplines when nobody is chosen; call-backs and flagged needs are working lists; suppressed figures on the dashboard show as a deliberate "Masqué" with the reason; tasks keep a single solid action.
- **The app now runs on Next.js, with Tailwind CSS and shadcn/ui, like the other groups.** Addresses and behaviour stay the same for every role, and every screen is now built from the shared Cordi components (buttons, fields, badges, cards, tables, choice chips, segmented controls), so it looks and behaves the same as the other groups' screens. Teammates who run the app locally now set `NEXT_PUBLIC_API_URL` instead of `VITE_API_URL`.
- **Clearer screens after the move to the shared components.** On reception's board, appointments are rows within each lane, and a note or the options panel sits under its row instead of breaking the buttons. Waiting times and high-priority tasks are warning badges rather than solid fills that looked like buttons. On phones the audit log is a list of events instead of a squeezed table, and the practitioner home shows the day's agenda first. The questionnaire is a single card with a full-width progress bar, and printed reports no longer include the app's header.
- **The redesigned workspaces are in the app.**
  - The responsive redesign is now the live interface: the navigation for each role, the home page of each role, the patient directory, and the styles behind them.
- **Every card has the same shape.**
  - Before, cards differed from page to page: different corner rounding, borders, shadows and coloured stripes on the edge.
  - Now every card shares one look, defined once in the design tokens, and only what is inside the card differs.
  - Status (waiting, done, cancelled…) is shown with a chip, a dot or words, never with a coloured edge.
- **A selected option no longer looks like a button.**
  - Several places showed the chosen option with the same solid colour as a button, so it looked like an action to press:
    - the "Mes tâches / Tâches confiées" switch;
    - questionnaire answers;
    - appointment slots;
    - page numbers;
    - the coordinator's current menu item.
  - Switching between views now uses a segmented control, where the chosen side lifts.
  - Picked answers and slots are tinted with an outline, and the current menu item is a soft grey.
  - Only real actions are solid.
- **The shared planning uses the whole screen.**
  - It no longer stops at a fixed width with empty space beside it. Both panels run to the bottom of the screen, and the list of people scrolls inside its own panel.
- **Documentation brought up to date.**
  - The root README has a Design section with the documents to read and the rules settled so far.
  - The frontend README explains the stylesheets and lists every page and component.
  - The design kit README says what has been decided and done since it was installed.

### Fixed

- **Jumping to a part of a page no longer hides it under the top bar.** In CordiMoi, the list of questions beside a questionnaire used to land with the start of the question under the top bar; it now shows just below it.
- **The side menu's background runs down the whole page.** On long pages it used to stop part-way.
- **Wording from the Institute's feedback on the mockup.** The sign-in page now welcomes patients and their teams without saying "après le cancer", since the platform is also for chronic diseases. Attendance buttons and statuses say "Absent", "Venu" and "Arrivé" instead of "Absent·e", "Venu·e" and "Arrivé·e". Patients are now greeted with "Bonjour …, comment allez-vous ?" at the top of their space; the questionnaire card below no longer repeats the question.
- **A server hiccup no longer looks like being signed out.** If the app can't load your account for a moment, it keeps you signed in and offers to try again, with honest wording instead of blaming your connection.
- **Clearer, more consistent screens after a design review.** Answer choices now carry a radio mark so they never look like buttons; the practitioner's day shows the consultation in progress; administration has its own sober table of indicators; figures appear once each; self-assessment scores are no longer coloured by value; reception books from the day's board in a dialog and chooses "À l'Institut" or "Par téléphone"; calendars put the agenda first on phones, can be driven with the keyboard, show the whole week and mark a slot taken by another patient as unavailable.
- **One switch control instead of two.**
  - The segmented control was defined twice, with different heights (32 and 38 px), so it looked different from page to page.
  - There is now one definition, with larger touch targets.
- **Times in the week planning stay on one line.**
  - Session times such as "09 h 00 – 09 h 45" no longer break across two lines.

## [0.5.0] - 2026-11-30

The Cordi identity and tools for demos and testing.

### Added

- **A space of its own for each group of users.**
  - Patients use CordiMoi, practitioners CordiThéra, reception CordiDesk, and coordinators and admins Cordi.
  - The spaces share one warm base, the Cordi mark and self-hosted fonts, and each has its own accent colour, chosen automatically from the person's role.
  - Home pages now start with what matters to that person today.
- **Quick login for demos.**
  - The sign-in page can list a few demo accounts and sign in as the chosen one, with nothing to type.
  - It is switched off unless the API is configured with a demo password and a list of accounts, so it can't be used by accident on real data.
- **Test scenarios.**
  - On `/scenarios-de-test`, a tester picks a scenario (a day at reception, booking an appointment, coordinating a pathway, a practitioner's day, or the patient's space) and is signed in on data made for that run only.
  - Each run creates its own accounts and synthetic patients, so two testers never see or change each other's data.

## [0.4.0] - 2026-11-26

The second wave of features: communication, planning, structured clinical data and exports.

### Added

- **The interface in French and English.**
  - Every word on screen now comes from translation files, and a switcher in the header changes the language. French stays the default.
- **Notifications.**
  - Every signed-in person has an inbox, with an unread count in the header.
  - Patients and practitioners are told when someone else books, moves or cancels their appointment. Patients get a reminder the day before.
  - When reception records a missed appointment, the practitioner is asked to check that the patient is still following their pathway.
  - Notifications contain dates and staff names only, never health details or the patient's name.
- **Messages between a patient and their care team.**
  - Each patient has one conversation with their whole care team, and any member can answer. The conversation also appears in the patient's file.
  - Reception, admins and practitioners outside the team can't read it.
  - Every read and every message is recorded in the audit trail.
- **Rating each session.**
  - After a session, the patient rates from their phone, within two weeks, how hard it felt and how satisfied they were.
  - The practitioner records how the patient coped and, for physical activity, its intensity.
  - The care team sees both sides in the patient file. This replaces copying figures by hand into Easystat.
- **A call-back list for reception.**
  - Reception sees every patient who missed an appointment in the last 30 days, with their phone number, how many they missed and whether anything is booked. Patients with nothing booked come first.
  - It replaces the call-back sheet kept by hand.
- **The audit trail for admins.**
  - Admins can see every time someone read or changed patient data, newest first, with who did it and their role. Refused attempts are flagged.
  - They can narrow the list to one patient. Reading the trail is itself recorded.
- **Assessment-day tests and a structured care plan.**
  - Each practitioner records their test on the assessment day:
    - K10 for distress;
    - MNA screening for nutrition;
    - Marshall and sitting time for activity;
    - balance, sit-to-stand and grip strength.
  - Scores are shown with the bands used in the Institute's reports, and compared from the start of the pathway to its review and final review.
  - Each stage of the pathway can now hold up to three goals from the Institute's list and up to five disciplines from its catalogue.
- **A shared week planning.**
  - Reception and coordinators can see up to twelve practitioners' weeks side by side, one row per person and one column per weekday.
  - Coordinators see patient names only for their own care teams. Other sessions show as "taken".
- **Group sessions.**
  - Reception, coordinators and practitioners plan classes and workshops with a number of places (12 by default), enrol patients until the session is full, record who came and cancel if needed. Enrolled patients are told.
  - A practitioner can't be booked for an appointment and a group session at the same time.
- **A structured clinical profile.**
  - Each patient file holds the cancer site, treatments, social situation and habits in proper fields instead of free text.
- **A printable pathway report.**
  - The care team can print a patient's pathway report or save it as a PDF from the browser.
- **A task board.**
  - Reception and care staff can create tasks for themselves or colleagues, with a priority and a due date, and move them from to-do to in progress to done.
- **A home page for practitioners and coordinators**, showing their day, their tasks and what needs their attention.
- **Excel exports** of the day's appointments, the call-back list and the dashboard.
- **Sharing a patient file with a colleague.**
  - A coordinator, or a practitioner in the patient's care team, can add a colleague to the team with a reason and a note. The new member is told.
- **Richer demo data:** pathways with their first stages, short conversations, session ratings, care plans and test scores.

### Fixed

- **The FAQ link appears in the patient menu only**, where it was meant to be.
- **Pages open at the top.** Moving to a new page no longer keeps the previous page's scroll position.

## [0.3.0] - 2026-11-15

The first visual pass on the interface.

### Added

- **A brand palette, fonts and shadows** applied across the app.
- **A redesigned questionnaire.** Questions sit on cards, answers are pills, and a progress bar shows how far the patient has got.
- **The FAQ as an accordion.** Click a question to open its answer.
- **Charts on the dashboard**, including bars and a donut chart.

### Changed

- **A rebuilt analytics dashboard**, with stat cards, progress bars and colours showing whether things improved.
- **Lists shown as cards.** Accounts, the FAQ admin and the patient lists became grids of cards. The reception board was organised into lanes, with a summary at the top.
- **A centred sign-in page.**
- **A calmer background.** The decorative animated background and emojis were removed in favour of a professional blue and grey palette.

### Fixed

- **The reception patient page works again.** The board's lanes have names that screen readers can announce, and the count of questionnaires waiting is correct.
- **The quality-of-life chart shows its bars correctly.**

## [0.2.0] - 2026-11-08

Reception in depth, data rules in the database, and getting ready for production.

### Added

- **A full reception day board.**
  - Reception can open any day and run it without paper or phone notes:
    - the waiting room shows live waiting times;
    - it shows who is in session and who is still to come;
    - finished, missed and cancelled appointments are folded away.
  - Each card shows one next step, with undo and other changes under "Plus d'options". Past days only allow closing what was left open.
- **Booking from free slots.** Reception picks a time from the practitioner's free slots, and can move an appointment, cancel it with a reason, or add a note for the team (never shown to the patient).
- **A patient directory.**
  - Reception searches patients by name or phone and edits contact details in place.
  - It is warned when a new patient looks like a duplicate of an existing one, with a link to that record.
- **Practitioners manage their own sessions.** Patients book follow-ups directly with their practitioner, so a practitioner can book, move, cancel and annotate their own sessions with their own patients. Free-slot suggestions skip weekends.
- **Data rules enforced by the database itself.**
  - Two appointments can't overlap.
  - Statuses and dates must be valid.
  - Every table is closed to Supabase's public interface.
  - When two people change the same appointment at once, only one change is applied.
- **A protected audit trail.** Nobody, not even the database owner, can change or delete audit records less than a year old.
- **Synthetic demo data.** A script fills the database with fictional staff, patients, care teams and a week of appointments spread around the moment it runs. It can remove its own data again without touching anything else.
- **A health check that tests the database.** The API reports when the database doesn't answer, instead of saying all is well.
- **An automated browser test of the reception journey.** It registers a patient, books an appointment, records the arrival, calls the patient in and finishes the session.

### Changed

- **A clearer frontend structure.**
  - Data access mirrors the backend, with one file per module.
  - Helpers that aren't screens live in `lib/`.
  - The source moved into `src/`, which also fixed a deployment problem.
- **Questions for the Institute live outside the code.** Comments now describe what the code does today. Open questions go to the team's knowledge base.
- **Commits are credited to people only.** No commit or pull request may credit an AI tool, and CI checks this.

### Fixed

- **No more crashes from automatic browser translation.** Browser translation rewrote the page and crashed it on first login. It is now turned off, and any unexpected error shows a friendly page with buttons to reload or go home.
- **Clear sign-in errors.** A wrong password, too many attempts, an outage of the login service and a duplicate email each get their own message instead of a generic error.
- **Traceable errors.** Every log line and response carries a request id, so a problem a user reports can be found in the logs. Logs never contain patient data.
- **Reliable database connections on Vercel.** The serverless API now uses one connection per request through Supabase's pooler, instead of running out of connections.
- **Stable continuous integration.** Browser tests run on Ubuntu 24.04, where Chromium installs correctly, and configuration tests no longer pick up settings from the machine they run on.

## [0.1.0] - 2026-10-21

The first working version: one shared backend and a portal for each kind of user.

### Added

- **Accounts and roles.** Admins create and list accounts for patients, practitioners, coordinators, reception and other admins. A patient's account can be linked to their patient record so they reach their own portal.
- **Care teams.** Coordinators and admins add and remove the practitioners and coordinators caring for each patient. Care staff only see clinical data for the patients in their care team.
- **A public FAQ.** Anyone can read published questions and answers grouped by category. Admins create, edit, publish, order and delete them.
- **Appointments.**
  - Coordinators and reception book appointments with a member of the patient's care team, with no double booking. Each appointment moves through one set of statuses: scheduled, arrived, done, missed or cancelled.
  - Patients see their own appointments, and practitioners see their schedule.
- **A reception board for the day.** Reception marks patients as arrived, done or absent, with an undo for mistakes. Practitioners see arrivals in their own schedule.
- **Care pathways.**
  - A coordinator opens the patient's pathway and becomes the referent.
  - Each stage (intake, review, final review) records:
    - the patient's self-assessment on five dimensions;
    - symptoms and their intensity;
    - goals;
    - the agreed plan;
    - a coordinator note.
  - Patients see their own pathway without the notes.
- **Flagging new needs.** A practitioner in the care team can flag a new need on the patient's pathway. It lands in the coordinator's inbox until they resolve it.
- **Questionnaires.** Patients answer a monthly quality-of-life questionnaire and an end-of-pathway satisfaction questionnaire. Quality-of-life scores (0 to 100) are shown over time to the patient and their care team. Satisfaction answers are never shown individually.
- **A de-identified dashboard.**
  - It shows:
    - active pathways;
    - attendance and missed appointments;
    - quality of life;
    - satisfaction;
    - the average change from intake to final review.
  - Figures about fewer than five patients are hidden so no one can be identified.
- **Coordinators take on new patients.** Coordinators see their own patients and those nobody coordinates yet. Accounts carry a discipline, so care teams show who does what.
- **A portal for each role.**
  - Patients see their questionnaire, next appointments, coordinator, pathway and results.
  - Practitioners and coordinators see their schedule, their patients and each patient's file.
  - Coordinators also build care teams, open and record pathways, and resolve flagged needs.
  - Reception works from the day board and the patient list.
  - Admins manage accounts and the FAQ.
- **Institut Rafaël design tokens**: colours, fonts, spacing and corner rounding for the first theme.
- **Automatic checks on every change.**
  - CI checks formatting, code quality and types, runs the tests, and verifies that the database migrations apply cleanly.
  - The API accepts calls only from the app's own addresses.
- **Deployment on Vercel**: the API runs in Frankfurt, next to the database, alongside the app.

### Fixed

- **Issues found by the backend and frontend audits before the first version.**
  - Reception's day follows Paris time, including on clock-change days.
  - The database refuses a second open pathway for the same patient.
  - Small counts on the dashboard are hidden like small averages.
  - Dates use the Institute's clock whatever the browser's time zone.
- **Buttons waiting for an answer** keep their translated label.

[Unreleased]: https://github.com/alajemba-vik/rafael-patient-journey/compare/f7b9dc3...HEAD
[0.5.0]: https://github.com/alajemba-vik/rafael-patient-journey/compare/47078a1...f7b9dc3
[0.4.0]: https://github.com/alajemba-vik/rafael-patient-journey/compare/5680c0f...47078a1
[0.3.0]: https://github.com/alajemba-vik/rafael-patient-journey/compare/726a5ca...5680c0f
[0.2.0]: https://github.com/alajemba-vik/rafael-patient-journey/compare/426e858...726a5ca
[0.1.0]: https://github.com/alajemba-vik/rafael-patient-journey/commits/426e858
