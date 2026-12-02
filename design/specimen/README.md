# UI specimen

`ui-elements.html` shows every visually distinct UI element the app renders today: buttons, chips, cards, panels, inputs, selection controls, navigation, headings, states and more, for every role, on desktop (1440 px) and phone (390 px). Open it in a browser; it is one self-contained file.

The elements are harvested from the running app, not redrawn. It was built from the legacy stylesheets (`frontend/src/theme/`, removed when the app moved to Tailwind and shadcn/ui on 2 December 2026), so it records the look before that move; the shared components are now shown by the design-system app in the shared repository. It used the real markup, so it looks exactly like the product, hover states included. Each variant has a reference (`BTN-4`, `CHIP-12`, `CARD-19`…) to quote in feedback, the space it comes from, its classes and the pages where it appears. The counts in the top bar show how many visual variants each element kind has today; compare them with the targets in `design/components/INVENTORY.md`.

It is a picture of the current state, not an approved reference. Regenerate it after a visual change.

## Regenerate

You need the backend set up for its tests (`uv sync`) and the frontend installed (`npm install`, `npx playwright install chromium`). Nothing touches Supabase: everything runs on a throwaway SQLite database with synthetic data.

1. **API** (terminal 1). The e2e test server, which accepts a user's `auth_subject` as their token:
   ```bash
   cd backend
   E2E_DEMO=1 E2E_API_PORT=8110 E2E_WEB_ORIGIN=http://localhost:5190 uv run python -m tests.e2e.server
   ```
2. **Demo data and one account per role** (terminal 2, once the API is up):
   ```bash
   cd backend
   DB=$(python3 -c "import tempfile; print(tempfile.gettempdir())")/rafael-e2e.db
   DATABASE_URL=sqlite:///$DB APP_ENV=local uv run python -m scripts.seed_demo --yes
   sqlite3 $DB < ../design/specimen/preview-accounts.sql
   ```
3. **Screens** (terminal 3):
   ```bash
   cd frontend
   NEXT_PUBLIC_API_URL=http://127.0.0.1:8110 npx next dev --port 5190
   ```
4. **Build the page** (terminal 2):
   ```bash
   node design/specimen/build.mjs     # writes design/specimen/ui-elements.html
   ```

Restarting the API recreates the database, so repeat step 2 after a restart. `npm run e2e` uses the same file: run step 2 again after it. Next.js runs one dev server per folder, so stop the step 3 server before `npm run e2e`.

The same setup lets you look at any screen as any role: open http://localhost:5190, and in the browser console run `sessionStorage.setItem("rafael.token", "preview-coordinator"); location.assign("/")` (or `preview-practitioner`, `preview-patient`, `preview-admin`, `e2e-secretary`).
