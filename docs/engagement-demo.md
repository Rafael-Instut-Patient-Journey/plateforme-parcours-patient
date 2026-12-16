# Engagement: quick demo guide

All the people and data in the demo are fictitious. The app runs locally on a real Postgres database (PGlite) using the same SQL files intended for Supabase.

## Run it

```
cd plateforme-parcours-patient
npm install
npm run db:reset
npm run dev
```

Run `npm run db:reset` with the app stopped. It rebuilds the demo data with dates counted from today, so do it just before presenting.

Then open http://localhost:3000/connexion. The sign-in page lists the demo accounts, and the "Utiliser" button fills in the form.

| Role | E-mail | Password |
|---|---|---|
| Patient (Claire Fontaine) | claire.fontaine@exemple.test | Demo-Patient-2026 |
| Coordinator (Claire Dubois) | coordinatrice@exemple.test | Demo-Coord-2026 |
| Practitioner (Sophie Laurent) | praticien@exemple.test | Demo-Praticien-2026 |
| Reception (Marie Leroy) | accueil@exemple.test | Demo-Accueil-2026 |
| Admin (Morgan Petit) | admin@exemple.test | Demo-Admin-2026 |

`npm run test:db` runs 111 permission and data checks against a throwaway database.

## 5-minute demo sequence

1. **Patient (Claire).**
   - The home page shows her next appointment, the charter to sign and the questionnaires due.
   - Sign the charter: three separate consents, none pre-selected.
   - Appointments: the one less than 24 hours away is locked. Move another one, then cancel one.
   - Messages: read the coordinator's message and reply. Enter starts a new line; only the button sends.
   - Fill in a questionnaire: one question per screen, a draft saved automatically, then a review step before sending. Point out that she never sees her scores.
2. **Coordinator.**
   - "Aujourd'hui" lists alerts, patients to call, overdue questionnaires and upcoming reviews.
   - Open a patient and show the Évolution tab: the score chart (hover over a point, or choose "Voir les valeurs"), then the start-versus-latest table.
   - Mark an alert as read, adding a note.
   - On the Questionnaires tab, send the questionnaires for a stage and then send a reminder.
   - On the Présence tab, click "Toujours dans le parcours" (one click). Use "Autre décision" to record hospitalisation with a date.
3. **Relances.**
   - Show the detection rule and run "Lancer la détection".
   - Calls are sorted by priority.
4. **Practitioner (Sophie).**
   - She only sees her own patients.
   - Opening Claire's record shows "Accès refusé", and the attempt is written to the audit log.
5. **A patient creates his own account (admin, then Thomas).**
   - In "Comptes", Thomas Girard already has a link: it was sent when his HDJ was booked.
   - Click "Ouvrir le lien du patient". Birth date: 04/04/1977. Choose a password of at least 12 characters.
   - Thomas lands in his own space. Back in "Comptes", his status is "Compte créé".
6. **Indicators (coordinator or admin).**
   - Anonymised figures with a 3 / 6 / 12 / 24-month period switch.
   - Any group under 5 shows "moins de 5".

## Requirements covered

| Requirement | Where |
|---|---|
| D1 QLQ-C30 at initial / follow-up / final | Questionnaires sent per stage, patient questionnaire screens, scores calculated in the database |
| D2 Care team sees score evolution, own patients only | Patient record, Évolution tab; access enforced by database row-level security, tested |
| D3 Lost-to-follow-up alert (provisional threshold) | Relances page and detection function |
| D4 Charter online or recorded on site | Patient "Ma charte" page; patient record, Charte tab (reception / coordinator) |
| D5 Anonymised indicators | Indicateurs page (coordination) and /admin |
| D7 One click "still in pathway", or a reason | Relances page and patient record, Présence tab |
| D9 K10 at the same stages | Sent with QLQ-C30; shown in the chart and the indicators |
| D10 Care descriptions | Patient "Mes soins" page |
| A3 Public FAQ without an account, managed by the admin | /faq, /admin/faq |
| A4 FR / EN | Language switch on every screen |
| B3 Move or cancel an appointment | Patient "Mes rendez-vous" page, locked under 24 hours by the database |
| N2 Messages | "Messages" in the patient, coordinator and practitioner spaces |
| Account created by the patient | Link sent when the HDJ is booked, "Comptes" page, /activation |
| N1 Reminders | "Envoyer un rappel" (at most one per 24 h) |

## Honest status: say this if asked

- **Checked (16 Dec 2026):**
  - The database rules (55 automated checks at the time, 111 now) and a clean production build of every route.
  - Clicked through in the browser as the patient: sign the charter, including one refusal; fill in and send the Institute follow-up questionnaire.
  - As the coordinator: mark an alert as read, send a stage, send a reminder, fill in the K10 with the patient, run the detection, "Toujours dans le parcours", and the indicators.
  - Access limits: the practitioner is refused Claire's record; reception gets no scores; admin sees the indicators and the FAQ editor, never a patient.
  - As the admin: add, reorder, unpublish, republish and delete a FAQ question, checking the public FAQ each time.
  - Coordinator pages at phone width, and in English.
- **Not clicked through in a browser:**
  - The full 30-question QLQ-C30 (it uses the same screens as the two questionnaires tested, and its 15 scores are checked against the published formulas).
  - Saving an "Autre décision" or a "Pas de réponse", and recording a charter signed on site.
- **Added later on 16 Dec 2026 (appointments, messages, patient accounts):**
  - Tested against PostgreSQL 16 and clicked through in a browser test bench, on desktop and phone width.
  - Run `npm run test:db` and `npm run build` once on your machine: npm packages could not be installed where this was written.
- **Not real yet:** no email or SMS is sent, and the free slots are computed by a stub until Agenda provides the real calendars.
- **Database ready, no screen yet:**
  - D6 CSV export (`research_export` function).
  - D8 satisfaction at closure (questionnaire sent with the "Bilan final" stage).
  - Admin screens for the care catalogue, rules and journal. Their edits are already audited by database triggers.
- **Supabase:**
  - The same migrations and seeds can run on Supabase once someone sets `DATABASE_URL` and a `SESSION_SECRET` of at least 32 characters (see `.env.example`).
  - Nothing has been pushed to a remote database.
- **Thresholds:** the alert and lost-to-follow-up thresholds are provisional and need validating by the medical team.
- **Functions owned by other teams:** the `shared.*` functions (patient info, appointments) are stubs owned by other teams.
