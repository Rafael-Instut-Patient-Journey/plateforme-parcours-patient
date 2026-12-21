# Frontend

Next.js (App Router), React and TypeScript, with Tailwind CSS 4 and shadcn/ui: the same stack and design system as the other groups. Data goes through TanStack Query (caching, loading and error states) and a typed client generated from the backend's OpenAPI schema.

## Run

Needs Node 24. The root README's "Run it locally" has both setups: your screens on the live API, or everything on your machine.

```bash
npm install
npm run dev          # http://localhost:5173
```

The API it calls comes from `.env.development` (a local backend at `http://localhost:8000`), unless `.env.development.local` sets another `NEXT_PUBLIC_API_URL`, e.g. `https://rafael-api.vercel.app`. That file stays on your machine. The value is read when the app is built; a deployed build without it calls the API on its own domain.

The app renders in the browser only (`src/app/ClientApp.tsx`): the session token and the language live there, so a server render would first show the wrong page.

| Command                                                                                      | Does                                                                                                                                                               |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run api:generate`                                                                       | Regenerate `src/api/core/schema.d.ts` from the backend. Run it after any backend endpoint or schema change; CI fails if it's out of date.                          |
| `npm run format:check` · `npm run lint` · `npm run typecheck` · `npm test` · `npm run build` | The checks CI runs (plus `api:generate` being up to date).                                                                                                         |
| `npm run e2e`                                                                                | Browser tests of whole journeys (`e2e/`), against the real API on a throwaway database. Starts both servers itself. First time: `npx playwright install chromium`. |

## Rules

- The frontend gets **all** data from the backend HTTP API (`/api/v1/...`). It never talks to the database or to Supabase directly.
- The API types in `src/api/core/schema.d.ts` are **generated** from the backend's OpenAPI spec (`GET /openapi.json`). Never edit them by hand; regenerate them when the backend changes.
- `src/api/` has one file per backend module, with the module's name: `backend/app/modules/care_team/` is `src/api/care_team.ts`. A new backend module gets its file here under the same name.
- No business rules or permission checks here. The backend decides who sees what; pages only display and submit.
- Every page starts with `PageHeader` (title and browser tab) and shows its data through `QueryState`, which gives it the loading, empty, error and "not allowed" states for free.
- Page addresses live in `src/lib/paths.ts` only: menus and links all use it, and the folders under `src/app/` follow it. Never type a path in a page. Links are `next/link`; moving in code is `useRouter()` from `next/navigation`.
- Who may open a group of pages is set by the `layout.tsx` next to them (`RequireAuth` with the roles). It only decides what to show: the API still checks every permission.
- Which buttons a role sees is decided in `usePermissions` (`src/api/identity_access.ts`) only. The API still decides and enforces every permission.
- Dates and times entered or compared go through `src/lib/time.ts`, which uses the Institute's clock (Paris), whatever the browser's time zone.
- UI text is never written in a page: it lives in `src/i18n/locales/` (French `fr.json`, English `en.json`) and pages show it with `t("…")` from `useTranslation()` (react-i18next). Keys are typed from `fr.json`, so a missing key fails the typecheck, and a test checks every language has the same keys. Repeated vocabulary (statuses, roles, milestones) sits under `labels.*`. French is the default and the fallback. Code and comments are in English.
- Dates and numbers go through `src/lib/format.ts`, which follows the interface's language (still on Paris time).
- Adding a language: add `src/i18n/locales/<code>.json` with every key, and an entry in `LANGUAGES` (`src/i18n/index.ts`). The switcher in the header lists it by itself.
- Synthetic data only.
- Before changing how anything looks, read the design documents listed in the root README's "Design" section, at least `design/components/INVENTORY.md` (every kind of element and its rule).

## Styles

Tailwind CSS 4 and shadcn/ui, on the Cordi design system shared with the other groups. `src/app/globals.css` is the one entry; it loads, in order:

| File                        | Holds                                                                                                                                                                                                    |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `styles/design-tokens.css`  | **The** source of colours, radii, shadows and font, with shadcn's variable names; one block per space and dark mode. Shared with the other groups: change it only through the shared design-system repo. |
| `styles/tailwind-theme.css` | Maps those tokens to Tailwind classes (`bg-primary`, `text-muted-foreground`, `rounded-card`, `shadow-card`…)                                                                                            |

Screens use the shared components in `src/components/ui/` (generated with the shadcn CLI, identical in every group's app: never edit them here) and our thin wrappers in `components/forms` and `components/feedback` (`Button`, `TextField`, `SelectField`, `StatusBadge`, `QueryState`…). Layout and spacing are Tailwind classes on the elements themselves; there is no other stylesheet.

- Only theme classes: `bg-card`, `text-muted-foreground`, `border-border`, `rounded-card`, `shadow-card`, the spacing scale. No raw colours or arbitrary values (`bg-[#123]`, `p-[13px]`) in a page.
- Wrap `buttonVariants(...)` in `cn(...)` (from `cn`) when you put a button look on a link, or the outline border disappears.
- A working surface that needs the whole width (the plannings) puts `data-layout="full"` on its root; the app shell then drops its maximum width.

Colours, fonts and spacing come from tokens, never raw values in a page. The shared repository's `design-system` app (`/design-system` page) shows every shared component in each space.

## Layout

All the source lives in `src/`. (Vercel would treat a top-level `api/` folder as serverless functions.)

```
e2e/                       Playwright browser tests of whole journeys (reception so far)
src/
  app/                     Next.js routes: one folder per address, each page.tsx pointing at a screen; layout.tsx files guard roles
  screens/                 the pages themselves (see below)
  styles/                  the shared Cordi design tokens and their Tailwind mapping
  fonts/                   Inter, self-hosted
  test/                    a stand-in for Next.js navigation in unit tests
  api/                     data hooks, one file per backend module (same names)
    core/                  generated API types (schema.d.ts), HTTP client, session, query cache
  i18n/                    translations setup and locale files (fr, en)
  lib/                     non-UI helpers: page addresses (paths.ts), menus per role (navigation.ts), formatting, Paris time, label keys
    hooks/                 shared React hooks (clock, debounce, page title)
  components/
    layout/                app shell (one per space), header, Cordi mark, language switcher, login guard, section whose form opens on demand
    home/                  pieces shared by the role home pages (today header, action rows)
    forms/                 inputs, buttons, level choice, booking form
    appointments/          move, cancel and annotate an appointment; free-slot picker; week planning
    messaging/             patient ↔ care team message thread
    tables/                shared tables (milestones)
    feedback/              loading, empty, error and "not allowed" states, status badge
    patient/               patient-file sections shared by portals (care team, appointments, care plan, directory)
  screens/
    public/                login (with the demo shortcuts) · faq · not_found
    patient/               home · appointments · arrival (after the entrance QR code) · pathway · questionnaires · messages
    professional/          home · schedule · patients (file, clinical profile, report) · pathways · needs · planning · groups · dashboard
    shared/                notifications · tasks
    reception/             board (arrivals, waiting room) · kiosk (arrival QR code) · planning · rooms · patients · call_backs · waitlist
    admin/                 users · faq · rooms · audit
```

One folder per page. A component used by one page lives in that page's folder; move it to `components/` once a second page needs it.

## Backend module → frontend

Where to look on this side for each backend module. Pages are grouped by who uses them (the
URLs are per role), and most pages draw on several modules, so this table is the map.

| Backend module (`backend/app/modules/`) | Data hooks (`src/api/`) | Used by                                                                                                                                                                                                                                                                                    |
| --------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `identity_access`                       | `identity_access.ts`    | `screens/public/login`, `screens/admin/users`, `audit`, app shell and menus, `usePermissions` everywhere                                                                                                                                                                                   |
| `patients`                              | `patients.ts`           | `screens/reception/patients`, `screens/professional/patients` (file, clinical profile, printable report), `screens/admin/users`                                                                                                                                                            |
| `care_team`                             | `care_team.ts`          | `components/patient` (care team section), `screens/professional/patients`                                                                                                                                                                                                                  |
| `pathways`                              | `pathways.ts`           | `screens/professional/patients`, `pathways`, `needs` · `screens/patient/home`, `pathway`, `messages` · `screens/shared/tasks` · `components/messaging`                                                                                                                                     |
| `scheduling`                            | `scheduling.ts`         | `components/appointments` (incl. week planning), `components/forms` (booking), `screens/reception/board`, `planning`, `screens/professional/schedule`, `planning`, `groups` (also at `/accueil/seances-collectives`), `screens/reception/waitlist`, `screens/patient/appointments`, `home` |
| `reception`                             | `reception.ts`          | `screens/reception/board`, `kiosk`, `call_backs`, `screens/patient/arrival`                                                                                                                                                                                                                |
| `rooms`                                 | `rooms.ts`              | `screens/reception/rooms` (also at `/pro/salles`), `screens/admin/rooms`, room names on `screens/reception/board`, `screens/patient/appointments`, `screens/professional/schedule`                                                                                                         |
| `meetings`                              | `meetings.ts`           | `screens/professional/meetings` (at `/pro/reunions`, and `/accueil/salles/reunions` for reception)                                                                                                                                                                                         |
| `questionnaires`                        | `questionnaires.ts`     | `screens/patient/questionnaires`, `home`, `appointments` (sessions to rate) · `screens/professional/patients` (scores, session ratings)                                                                                                                                                    |
| `analytics`                             | `analytics.ts`          | `screens/professional/dashboard` (also shown to admins at `/admin/tableau-de-bord`)                                                                                                                                                                                                        |
| `faq`                                   | `faq.ts`                | `screens/public/faq`, `screens/admin/faq`                                                                                                                                                                                                                                                  |
| `notifications`                         | `notifications.ts`      | `screens/shared/notifications`, app shell (unread count)                                                                                                                                                                                                                                   |
| `scenarios`                             | `scenarios.ts`          | `components/demo` (on `screens/public/login`)                                                                                                                                                                                                                                              |

## Ownership

| Folder                                                  | Owner                                                |
| ------------------------------------------------------- | ---------------------------------------------------- |
| `src/screens/patient/`                                  | Téo                                                  |
| `src/screens/professional/`                             | Hugo                                                 |
| `src/screens/reception/`                                | Victoria                                             |
| `src/screens/admin/`, `src/screens/public/`             | Louis                                                |
| `src/screens/shared/` (pages every signed-in role uses) | shared: changes need one reviewer from another owner |
| `src/components/`, `src/lib/`, `src/api/`, `src/app/`   | shared: changes need one reviewer from another owner |
