# Cordi interface case study

`ui-elements.html` presents the interface the way a studio presents a project on Behance: the context and challenge, the five role spaces, the design principles, the colour system with its contrast checks, typography, the 24 shared components in every space, and real screens of each space on desktop and phone. Open it in a browser; the pictures sit next to it in `shots/`.

Nothing is redrawn. Screens are captured from the running app with synthetic data; component plates come from the shared design system's `/design-system` page; colour values are read from the browser (`palette.json`, pasted into the page's `PALETTE` constant). It shows the current state, not an approved reference: the "What's next" section lists proposals that still need approval. Regenerate it after a visual change.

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
4. **The shared design system's preview** (terminal 4), from a checkout of the shared repository:
   ```bash
   cd design-system && npm install && npx next dev --port 3100
   ```
5. **Capture** (terminal 2):
   ```bash
   node design/specimen/build.mjs     # writes design/specimen/shots/ and palette.json
   ```
   If the colours changed, paste `palette.json` (minified) into the `PALETTE` constant of `ui-elements.html`.

Restarting the API recreates the database, so repeat step 2 after a restart. `npm run e2e` uses the same file: run step 2 again after it. Next.js runs one dev server per folder, so stop the step 3 server before `npm run e2e`.

The same setup lets you look at any screen as any role: open http://localhost:5190, and in the browser console run `sessionStorage.setItem("rafael.token", "preview-coordinator"); location.assign("/")` (or `preview-practitioner`, `preview-patient`, `preview-admin`, `e2e-secretary`).
