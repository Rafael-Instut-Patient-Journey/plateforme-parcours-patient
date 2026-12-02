# Full application audit, 2 December 2026

**Scope:** every route of every role (public, patient, practitioner, coordinator, reception, admin), at 1440 and 390 px. That is 79 full-page captures with synthetic seed data. Every element's computed styles were recorded and grouped by family (see `design/components/INVENTORY.md`). Three independent reviewers then read the captures: patient and public, practitioner and coordinator, reception and admin.

**Not verified:** some captures showed a load error instead of data:

- patient appointments and questionnaires at 1440;
- the practitioner's patient file and report at 1440;
- the reception patient file;
- the reception board and patients at 390;
- the admin dashboard.

So these were judged only on their error state. The intermittent load failures are themselves worth investigating. Findings that only appear at one width are marked *(check)* until re-captured.

## Measured drift (computed styles, 1440)

| Family | Distinct rendered styles | Target (INVENTORY) |
|---|---|---|
| Buttons | 20 | 4 variants × space accent |
| Surfaces | 41 (radii 10, 11, 12, 14, 16, 18) | panel, card, row, lane, callout, hero |
| Chips | 19 | status, count, tag |
| Selected states | 12, four of them in the primary button's fill | tint, outline or lift |
| Section headings | h2 at 6 sizes, h3 at 4 | one each |
| Avatars | 3 sizes | 3 sizes, always with initials |
| Inputs | 1 skin (consistent), but search fields without icon or placeholder | — |
| Content left edge | different on almost every route | one per workspace |

## Systemic findings, ranked

1. **Page width and left edge.**
   - There are three competing content caps (1240, 1280 and 1320 px), and individual pages add caps of 640, 900 or 1080 px.
   - Titles start at a different x as you move through the menu: patient 261/379/429, reception 43/103/166, admin 260/268/288.
   - Lists and work screens leave half of a wide screen empty.
2. **Selected states that look like buttons.**
   - The tasks "Mes tâches / Tâches confiées" switch, questionnaire answers and slot choices, pagination, and the coordinator's current menu item all used the primary button's solid fill.
   - *Fixed 2 Dec:* one segmented control, and a tint with an outline for choices.
3. **Things that look alike but aren't.** These all share one white, outlined look: the "Prévu" and "En séance" status chips, the "Évaluations" and "Réessayer" buttons, and the questionnaire answers. Status chips should be tinted and borderless.
4. **Empty and error states look the same:** a dashed box, sometimes nested inside a card. Error copy always blames the network, even for a 403 or 404.
5. **Headings at six sizes**, and three different KPI patterns: plain numbers with dividers, cards with icon tiles, and cards with an inline icon.
6. **Sidebars stop at the viewport height** on long pages, in the patient, practitioner, coordinator and admin spaces.
7. **Missing data shown as dangling labels:**
   - "Coordination : ·", "Signaler un besoin à", "Donnée par", "Avec / Votre praticien·ne";
   - empty grey avatar circles.
8. **Row actions that jump.**
   - On the reception board and in group sessions, buttons move between lines depending on text length.
   - "Plus d'options" is bare text.
   - Long button labels wrap to 70 px.
9. **Disabled buttons in two styles.** One of them, a pale accent with white text, fails contrast.
10. **Phone.**
    - Tables are crushed, with words breaking mid-word: the access log, Mes parcours and Bilan HDJ.
    - The report overflows to 466 px.
    - Tab labels differ from page titles ("Agenda" vs "Mon planning" or "Planning partagé").
    - Daily jobs are hidden under "Plus": questionnaires for patients, "À rappeler" for reception.
    - CordiDesk loses its navy band.
11. **Equal-height cards** leave dead space on the patient home, the coordinator patient file and Tasks.
12. **French copy.**
    - "inscrit(s)" should read "6 inscrits · 12 places".
    - "1 décembre" should be "1er décembre"; "03 h 34" should be "3 h 34".
    - The answer options "Très mauvais… Très bon" don't agree with feminine nouns.
    - "Début vs Fin" mixes English in.
    - Non-breaking hyphens fall back to another font ("mi - parcours").
    - The internal eyebrow "AI CLINIC × INSTITUT RAFAËL" shows on the report.
    - Patients are addressed in the third person ("l'équipe de soins du patient").

## Worst screens

1. **Admin access log.**
   - It is an unpaginated 7,485 px table of raw keys (`patient.list`) and full UUIDs.
   - Filtering means typing a UUID, and denied attempts are not distinguished.
   - It is broken on phone: 34,000 px long, with words split.
2. **Sign-in** (rejected on 1 Dec, still current). It has an empty green panel and the logo twice, and no show-password or help link.
3. **Coordinator patient file.**
   - Four heavy "Retirer" buttons.
   - Sections are half in cards and half out.
   - Content floats at x≈695.
   - The label column is grey and looks disabled.
   - "Annuler" sits next to "Déplacer" on phone.
4. **Patient home.**
   - The next appointment shows no practitioner name *(check)*, and the contacts list names no one.
   - Cards are forced to equal heights.
   - The monthly questionnaire has no clear call to action.
5. **Dashboard.** "Masqué" is set in KPI display size, the chart is empty, and "Début vs Fin" mixes English in.

## Possible bugs (not design)

- Patient messages at 1440 label both bubbles "Vous", while the phone correctly shows the care team's name *(check)*.
- Planning rows at 1440 show only times and status, with no patient name, while 390 shows the name *(check)*.
- Data loads fail intermittently on several routes during the capture.
- The reception board's date input shows US format (12/02/2026) under a French interface.

## Fixed during the audit (2 Dec)

- The shared planning fills the screen's width and height.
- Selected states: one segmented control (tasks, patients, week navigation); choice chips and pagination are tinted with an outline; the coordinator's current menu item is a tint, not solid black; duplicate `.rf-segmented` rules merged; segmented targets 40 px high, at least 44 px wide.

## Proposed order

1. One page frame (a single left edge, work vs reading width, full-height sidebars). This is corrective.
2. Families to their INVENTORY targets: chips (3 kinds), headings (one h2 and one h3), buttons (real compact size, one disabled style, short labels), surfaces (one radius, no nesting, natural heights), empty and error states. This is corrective.
3. Possible bugs above, then the French copy.
4. Recompose the worst screens (access log, sign-in, coordinator patient file, patient home, dashboard). These need mock-ups and approval first.
