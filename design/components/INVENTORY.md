# UI element inventory

Every kind of element the product may use, the variants allowed for each, and the rule that keeps a family consistent across all six workspaces. A new screen picks from this list; a new kind of element is added here first, with its reason. `ANATOMY.md` says how particular compositions are built; this file says what the building blocks are.

Each family lists **Today**, the state measured on the rendered app (2 December 2026, every route of every role at 1440 and 390 px, computed styles), so drift is visible, and **Rule**, the target. Space accents (green, blue, navy, ink) may change colour between workspaces; nothing else in a family may change shape, size or weight between workspaces.

**Code names.** The `.rf-…` class names below are those of the legacy stylesheets, removed on 2 December 2026 when the app moved to Tailwind CSS and shadcn/ui. Each family now maps to a shared component in `frontend/src/components/ui/`: buttons `Button`, segmented control `Segmented`, choice chips `ChoiceChips`, statuses and chips `Badge`, cards `Card`, tables `Table`, fields `Field` + `Input`/`Textarea`, empty `Empty`, errors `Alert`, loading `Skeleton`; titles use `PageHeader` and Tailwind type classes. The rules stay the same.

Two principles sit above every family:

1. **Same kind, same look.** Two elements that do the same job look the same everywhere: one button shape, one card skin, one chip vocabulary, one heading scale.
2. **Different kind, different look.** An element never borrows another kind's appearance. A selected option never looks like a button, an answer never looks like an action, a badge never looks like a button, an empty state never looks like an error.

---

## 1. Page frame

| Element | Variants | Rule |
|---|---|---|
| Page width | **work** (boards, schedules, lists, planning, dashboards): fills the space beside the navigation; **reading** (forms, FAQ, reports, messages thread): 720 px measure | One left edge per workspace, the same on every page. No page adds its own ad-hoc cap. |
| Page header | title, optional one-line intro, optional page actions on the right | The primary page action sits on the header's right edge, aligned with the content's right edge. |
| Sidebar / top band | per workspace | Full viewport height, sticky; never stops part-way down a long page. |
| Breadcrumb | only on second-level routes | Not shown when it repeats the sidebar. |

**Today:** three competing content caps (1240, 1280, 1320 px) plus page caps of 640, 760, 820, 900 and 1080 px; titles start at a different x on almost every route (patient: 261, 379, 429; reception: 43, 103, 166; admin: 260, 268, 288). Sidebars stop at the viewport height on long pages.

## 2. Navigation

| Element | Variants | Rule |
|---|---|---|
| Sidebar link | default, hover, current | Current = tint + ink or accent text. Never the primary button's solid fill. |
| Top band link (CordiDesk) | default, hover, current | Current = lighter band tone. |
| Phone tab bar | up to 4 tabs + "Plus" | Labels on one line, same nouns as page titles; the role's daily job is a tab, not under "Plus". |
| Pagination | page, current, previous/next | Current = tint + accent outline, not a filled button. |

**Today:** coordinator's current link was solid black, identical to its primary buttons (fixed 2 Dec). Phone labels differ from titles ("Agenda" vs "Planning partagé", "Indicateurs" vs "Tableau de bord").

## 3. Type scale

| Role | Size / weight | Used for |
|---|---|---|
| Page title (h1) | 34 / 600 (`.rf-display-lg`); 40 only for a role's home greeting (`.rf-display-xl`) | One per page |
| Section title (h2) | 18 / 600 (`.rf-title`) | Panels, sections, card groups |
| Item title (h3) | 15 / 600 | Card titles, row names, lane names |
| Body | 16 / 400; 14 in dense work tables | |
| Label, caption | 12–13 / 500–600 | Field labels, metadata, chips |

**Today:** h2 renders at six sizes (13, 14, 15, 16, 17, 18 px), h3 at four (14, 16, 16-bold, 29). **Rule:** one h2 size, one h3 size.

## 4. Buttons (actions)

| Variant | Look | Use |
|---|---|---|
| Primary | solid accent, white text | The one main action of a region. At most one per card, panel or header. |
| Secondary | white, hairline-strong border | Other actions |
| Quiet | no border, text + optional icon, tint on hover | Low-priority actions in rows |
| Danger | danger colour | Irreversible actions, always confirmed |
| Icon button | 44 × 44 hit area, visible icon, accessible name | ⋯ menus, close, previous/next |
| Text link-button | accent text | "Tout effacer", "Voir tout" |

Sizes: **regular** 44 px high; **compact** 36 px visible inside a 44 px hit area, for dense rows only. Labels are short verbs; the object goes in `aria-label` ("Voir les inscrits", not "Voir les inscrits de « Activité physique adaptée »"). Disabled = neutral grey with readable text, never a washed-out accent.

**Today:** 20 distinct rendered button styles; "compact" renders at the same 46 px as regular; long labels wrap to 70 px; a two-option view switch was built from primary + secondary buttons (fixed 2 Dec); disabled primary is pale accent with white text (fails contrast).

## 5. Selection controls (choosing, not acting)

| Element | Use | Selected look |
|---|---|---|
| Segmented control (`.rf-segmented`) | Switching between views of the same content (Mes tâches / Tâches confiées, Mes patients / Sans coordination, week navigation) | Chosen segment lifts: white surface + shadow on a tinted track |
| Tabs (`Tabs`, line variant, in a `ScrollRow`) | The parts of one record too long for one page (a patient's file); the open tab is in the address | Ink text + 3 px accent underline |
| Choice chips (`.rf-choice`) | Picking one answer or slot from a short set | Accent tint + 2 px accent outline + ink text |
| Checkbox row | Picking several people or items | Native checkbox in accent + row tint |
| Radio list | Picking one of many with longer labels | Native radio |

**Rule:** a selected state is a tint, an outline, a lift or a check, never the solid fill of a primary button. Only buttons are solid.

**Today:** 12 different selected looks; choice chips, pagination and coordinator nav used the button fill (fixed 2 Dec); two separate `.rf-segmented` definitions with 32 and 38 px heights (merged 2 Dec).

## 6. Inputs

| Element | Rule |
|---|---|
| Text field, select, date, textarea | 44 px, radius 10, hairline-strong border, 16 px text (no zoom on iOS), visible label |
| Search field (`.rf-search-field`) | Magnifier icon, placeholder saying what is searched, clear button when filled |
| Native select | Same skin as text fields |
| Date input | Displays in the interface language (never 12/02/2026 under French) |
| Field help / error | Below the field; errors in danger colour with an icon and text |

**Today:** inputs are mostly consistent (one skin); search fields without icon or placeholder on reception and admin; a US-format date on the reception board.

## 7. Surfaces

| Element | Look | Use |
|---|---|---|
| Panel | surface-raised, 1 px hairline, `--card-radius`, padding 24 | A page section that groups content |
| Card | the `--card-*` skin (see ANATOMY "Card family") | One item that stands alone (an appointment, a slot, a task) |
| Row | no own border; separators inside a panel | An item in a list or directory |
| Lane | surface-tint, no border | A column grouping cards (board, tasks) |
| Callout / banner | tint of its meaning (info, warning) + icon | A message about the page |
| Hero | the one emphasised surface on a home page | At most one per page |

**Rule:** one radius for panels and cards (`--card-radius`), one for inner elements (`--radius-md`); no card inside a card; heights follow content, never forced equal.

**Today:** 41 distinct surface styles, radii 10, 11, 12, 14, 16, 18 px; panels without the card shadow next to cards with it; cards nested in cards (questionnaire); equal-height rows leaving dead space (patient home).

## 8. Chips and badges

| Kind | Look | Use |
|---|---|---|
| Status | tint of its meaning, no border, 6 px radius, optional dot or icon | Appointment, task, account status |
| Count | small neutral pill with tabular numbers | Totals next to a heading or tab |
| Tag | neutral pill, no colour meaning | Discipline, category, role |

**Rule:** three kinds, no more. A chip never has the secondary button's white-with-border look. Role tags are all neutral (no colour per role unless it carries a meaning that is explained).

**Today:** 19 distinct chip styles across `.rf-badge`, `.rf-tag`, `.rf-flag`, `.rf-meta-chip`, `.rf-count`, `.rf-picker__count` and `.rf-closed__count`; white bordered badges ("Prévu") that look like buttons; role chips coloured inconsistently in admin.

## 9. People and icons

| Element | Rule |
|---|---|
| Avatar / initials | Sizes 32 (rows), 44 (cards, headers), 56 (profile); neutral tint; never an empty circle: show initials or omit |
| Icons | Lucide, 16 in text and buttons, 20 in navigation, 1.75–2 stroke; decorative icons `aria-hidden` |

**Today:** 34, 44 and 52 px avatars; empty grey avatar circles where a name is missing (patient home).

## 10. Lists, tables and timelines

| Element | Rule |
|---|---|
| Directory list | Rows with avatar, name, secondary line, right-aligned action column at a fixed position |
| Data table | Header row, tabular numbers, sticky header when long, paginated or "load more" past ~50 rows; on phone becomes stacked rows |
| Timeline / pathway | Labelled completed, current, upcoming states, not colour alone |
| Message thread | Author named on every bubble; own messages right, others left |

**Today:** access log is an unpaginated 7,485 px table with raw keys and UUIDs, unreadable on phone; row actions jump between lines on the reception board and group sessions.

## 11. Data display

| Element | Rule |
|---|---|
| Stat | Number (`.rf-stat-number`), label, optional context; consistent colour (accent only for the one that needs attention) |
| Bar, trend, chart | Follow the dataviz skill; never red/amber scoring without a clinical source |
| Progress bar | Accent fill on hairline track, labelled with words ("1 réponse sur 6") |

## 12. Feedback and states

| State | Look | Rule |
|---|---|---|
| Empty | Plain text with an icon, one line of why, the next step if there is one | No dashed box |
| Loading | Skeleton shaped like the content | |
| Error | Danger tint surface + icon + what failed + "Réessayer" | Distinct from empty |
| Field error | Under the field | |
| Confirmation | Inline confirm or dialog for irreversible actions | |

**Today:** empty and error share the same dashed box; dashed boxes nested inside cards.

## 13. Disclosure and menus

| Element | Rule |
|---|---|
| Disclosure (`details`) | Title + count + chevron that rotates; the whole summary is the target |
| Overflow menu | Icon button "⋯" with accessible name; menu items are quiet buttons |
| Creation form | Opened by a primary button in the page header, not an accordion row |
| Form within a section (`ActionSection`) | The section shows where things stand; its secondary button opens the form in place and puts it away, returning focus to the button |
| Sideways scrolling (`ScrollRow`) | Never a visible scrollbar: the side with more to see fades out, and the chosen item slides into view |

**Today:** "Plus d'options" rendered as bare text on the reception board; "Enregistrer un nouveau patient" as an accordion row.

---

## Maintaining this file

- Re-run the measurement after a visual change (`scratchpad` crawl script, or an equivalent Playwright pass that records computed styles per family) and update the **Today** lines.
- A family with more distinct rendered styles than variants listed here has drift; fix the code, not the list.
