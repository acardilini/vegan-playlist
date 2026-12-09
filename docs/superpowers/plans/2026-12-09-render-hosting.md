# Phase 5.2: Render hosting Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deploy the public, read-only site to Render (one Web Service serving the built frontend and `/api`, plus Render Postgres holding the snapshot), auto-deploying from GitHub.

**Architecture:** Express gains an opt-in `SERVE_FRONTEND` mode (static `frontend/dist` + SPA fallback), an explicit Content-Security-Policy, and a `DB_SSL=private` connection mode for Render's private network; a root `render.yaml` Blueprint declares the service and database; the snapshot routine in `docs/PUBLISH_SNAPSHOT.md` gets its Render commands. Task 1 is a curator-assisted check of what Render's database permits, run on a free throwaway database before any code is written.

**Tech Stack:** Node 22 / Express 5 / `helmet` / `pg`, React + Vite build, `node:test`, Render Blueprint YAML.

**Spec:** `docs/superpowers/specs/2026-12-09-render-hosting-design.md`

## Global Constraints

- Run backend tests from `backend/` with `node --test --test-concurrency=1 <file>`; the full suite is `npm test` there. Frontend: `cd frontend && npm run lint && npm run build`. Give each new backend test file its own fixture prefix if it writes rows (these new tests write none).
- `SERVE_FRONTEND` is on only when exactly `'true'` (same convention as `ENABLE_ADMIN`, `SUBMISSIONS_ENABLED`). Off = today's behaviour, unchanged.
- `ENABLE_ADMIN`, `SUBMISSIONS_ENABLED`, `CORS_ALLOWED_ORIGINS` and every secret (Spotify, YouTube, admin) must never appear in `render.yaml`. The DB password is `sync: false`.
- Nothing may log or rethrow a connection string, password or URL (project rule).
- CSP allow-list is exactly the spec's table. Four lock-down directives are added with no new hosts (`base-uri 'self'`, `object-src 'none'`, `frame-ancestors 'self'`, `form-action 'self'`); `upgrade-insecure-requests` is NOT set (it would break `http://localhost`).
- The curator creates the Render account, connects GitHub, enters billing and sets the restricted role's password; the executor never does, and never asks for a connection string or password in chat (the curator keeps them in their own terminal and pastes only non-secret output).
- Stage with explicit paths (`git add <file>`); commits end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`; write messages to a scratchpad file and use `git commit -F`.
- Work on branch `session-render-hosting`; do not merge to `main` without the curator's "Merge".
- Region (service and database must match): `singapore`, nearest to the curator's snapshot uploads. Ledger it as a ruling in Task 5; the curator may change it before Task 8.

## Review Focus

- A missing asset (`/assets/nope.js`) must be a 404, never `index.html` with 200 (a blank-page bug otherwise).
- Only `GET`/`HEAD` fall back to the page; `POST /song/1` is 404.
- Path traversal (`/..%2f..%2fpackage.json`, `/%2e%2e/backend/.env`) must never return a file outside `frontend/dist`.
- `index.html` must not be cached long (a deploy would show a stale shell pointing at deleted hashed assets); hashed `/assets/*` may be.
- The CSP header must be on the page and on API JSON, and the live page must load with an empty browser console (no blocked art, font or video).
- The frontend build on Render has `NODE_ENV=production`: `npm ci` would skip `vite`; the build command must install dev dependencies for the frontend only.

---

### Task 1: What Render's database permits (curator-assisted check, no code)

**Files:**
- Create: `.superpowers/sdd/2026-12-09-render-hosting/spike.sql` (scratch; not committed)

**Interfaces:**
- Produces: ledger lines `Spike: CREATEROLE=<yes|no>`, `Spike: column grant=<works|fails>`, `Spike: external verified TLS=<works|fails>`, `Spike: included storage=<value or unknown>`. Task 6 runs only if the first or second is `no`/`fails`; Task 2 is needed regardless.

- [ ] **Step 1: Ask the curator** to create a Render account, connect GitHub, and create a **Free** PostgreSQL database named `vp-spike` (Dashboard > New > PostgreSQL, plan Free), then run the commands below in their own terminal using the database's **External URL** from the dashboard (keep the URL out of chat). Write `spike.sql`:

```sql
SELECT current_user, rolsuper, rolcreaterole, rolcreatedb FROM pg_roles WHERE rolname = current_user;
CREATE TABLE spike_t (id int, public_col text, secret_col text);
INSERT INTO spike_t VALUES (1, 'ok', 'hidden');
CREATE ROLE spike_web LOGIN PASSWORD 'spike-temp-password-1';
GRANT USAGE ON SCHEMA public TO spike_web;
GRANT SELECT (id, public_col) ON spike_t TO spike_web;
SELECT pg_size_pretty(pg_database_size(current_database()));
```

- [ ] **Step 2: Curator runs** `psql "<external URL>" -f spike.sql`, then `psql "<external URL with spike_web in place of the user and its password>" -c "SELECT id, public_col FROM spike_t"` (expected: one row) and `-c "SELECT secret_col FROM spike_t"` (expected: `permission denied`). Also run the first statement with `?sslmode=verify-full` appended to the external URL to test verified TLS. They paste back only the outputs (no URL or password).
- [ ] **Step 3: Record** the four `Spike:` ledger lines from the outputs; read the storage figure from the dashboard's database page. Ask the curator to delete `vp-spike` in the dashboard.
- Expected: `CREATEROLE=yes` (row shows `rolcreaterole = t`), the column grant works, the hidden column is denied. Any other result: Task 6 runs and the ledger says why.

---

### Task 2: `DB_SSL=private` connection mode

**Files:**
- Modify: `backend/database/poolConfig.js`
- Test: `backend/test/poolConfig.test.js`

**Interfaces:**
- Produces: `poolConfig(env)` returns `ssl: { rejectUnauthorized: false }` when `env.DB_SSL === 'private'`; `'true'` stays `{ rejectUnauthorized: true }`; anything else no `ssl` key. Consumed by `database/db.js` (unchanged) and Task 5's env vars.

- [ ] **Step 1: Write the failing tests** in `poolConfig.test.js`: `DB_SSL: 'private'` gives exactly `{ rejectUnauthorized: false }`; `'true'` still gives `{ rejectUnauthorized: true }`; `'false'`, unset and `'PRIVATE '` (wrong case/space) give no `ssl` key.
- [ ] **Step 2: Run** `node --test --test-concurrency=1 test/poolConfig.test.js`. Expected: the new `private` test FAILS (no `ssl` key).
- [ ] **Step 3: Implement** the `'private'` branch in `poolConfig` with a comment: encrypted, certificate not checked, only for a hosted private network where the provider's certificate is self-signed.
- [ ] **Step 4: Run** the same file. Expected: all PASS. Also `grep -rn "DB_SSL" backend --include=*.js` and confirm `verifySnapshot.js` / any script using its own pool is not broken (they take a URL, not `DB_SSL`); note any that need `private` in the ledger.
- [ ] **Step 5: Commit** `backend/database/poolConfig.js backend/test/poolConfig.test.js`: `feat: DB_SSL=private for a hosted private-network database`.

---

### Task 3: Content-Security-Policy

**Files:**
- Create: `backend/middleware/csp.js`
- Modify: `backend/app.js` (the `helmet()` line)
- Test: `backend/test/csp.test.js`

**Interfaces:**
- Produces: `module.exports = { directives }` where `directives` is a plain object (helmet directive-name keys) and `app.js` calls `helmet({ contentSecurityPolicy: { useDefaults: false, directives } })`.

- [ ] **Step 1: Write the failing test.** `csp.test.js` imports `{ directives }` and asserts it deep-equals: `default-src ['self']`, `script-src ['self']`, `style-src ['self','https://fonts.googleapis.com',"'unsafe-inline'"]`, `font-src ['https://fonts.gstatic.com']`, `img-src ['self','data:','https://i.scdn.co','https://img.youtube.com']`, `frame-src ['https://www.youtube.com']`, `connect-src ['self']`, `base-uri ['self']`, `object-src ['none']`, `frame-ancestors ['self']`, `form-action ['self']` (helmet quoting: write `"'self'"`, `"'none'"` literally). A second test starts `createApp()` (pattern of `appHardening.test.js`, `after(() => pool.end())`), requests `/api/test`, and asserts the `content-security-policy` header contains `img-src 'self' data: https://i.scdn.co https://img.youtube.com`, contains `frame-src https://www.youtube.com`, and does not contain `upgrade-insecure-requests`.
- [ ] **Step 2: Run** `node --test --test-concurrency=1 test/csp.test.js`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `middleware/csp.js` and wire it in `app.js`.
- [ ] **Step 4: Run** `csp.test.js` plus `appHardening.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** `backend/middleware/csp.js backend/app.js backend/test/csp.test.js`: `feat: explicit Content-Security-Policy for the public site`.

---

### Task 4: Serve the built frontend (`SERVE_FRONTEND`)

**Files:**
- Create: `backend/middleware/serveFrontend.js`
- Modify: `backend/app.js` (`createApp({ staticDir })`), `backend/server.js`
- Test: `backend/test/serveFrontend.test.js`

**Interfaces:**
- Produces: `serveFrontend(staticDir: string): express.Router` (static files + page fallback + JSON 404 for unknown `/api`); `resolveStaticDir(env: object, backendDir: string): string | null` (null unless `env.SERVE_FRONTEND === 'true'`; otherwise the absolute `../frontend/dist` path, throwing `Error('SERVE_FRONTEND is true but frontend/dist/index.html is missing. Run the frontend build first. Not starting.')` when `index.html` is absent). `createApp({ staticDir = null })` mounts `serveFrontend(staticDir)` after every API router and before `errorHandler`, only when `staticDir` is set.

- [ ] **Step 1: Write the failing tests** using a fixture directory made under `os.tmpdir()` containing `index.html` (`<!doctype html><title>t</title>`) and `assets/app-abc123.js`, with a file `secret.txt` one level above it. Cases: with `staticDir`, `GET /` and `GET /song/12` and `GET /explore/map?space=x` return 200 `text/html` with the index body; `GET /assets/app-abc123.js` returns the file with `Cache-Control` containing `max-age=31536000` and `immutable`; the HTML responses are `no-cache`; `GET /assets/nope.js` is 404 (not the page); `HEAD /song/12` is 200; `POST /song/12` is 404; `GET /api/nope` is 404 JSON `{error:'Not found'}`; `GET /api/admin/anything` is 404 JSON when `createApp({ admin:false, staticDir })`; traversal requests `/..%2fsecret.txt`, `/%2e%2e/secret.txt` and `/assets/..%2f..%2fsecret.txt` never return the secret text; **without `staticDir`**, `GET /` is 404 and `GET /api/test` still answers. `resolveStaticDir` tests: unset or `'false'` or `'TRUE'` gives `null`; `'true'` with the real `frontend/dist` absent (use a fixture `backendDir` with no sibling `frontend/dist`) throws the message above; `'true'` with a fixture `frontend/dist/index.html` returns that path.
- [ ] **Step 2: Run** `node --test --test-concurrency=1 test/serveFrontend.test.js`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `serveFrontend.js` (Express 5: use `express.static` with `index: false` and `setHeaders` for caching, then one pathless middleware that serves `index.html` only for `GET`/`HEAD` whose path is not under `/api` and has no file extension; the `/api` JSON 404 handler goes first), wire `staticDir` into `createApp`, and in `server.js` call `resolveStaticDir(process.env, __dirname)` at startup (print the clear message and `process.exit(1)` on the throw, matching the existing admin-password check style).
- [ ] **Step 4: Run** `serveFrontend.test.js`, then the whole suite `npm test` in `backend/`. Expected: all PASS (existing suite unaffected).
- [ ] **Step 5: Real build check.** `cd frontend && npm run build`, then `SERVE_FRONTEND=true HOST=127.0.0.1 PORT=5055 node backend/server.js` from the repo root with the local `.env`; `curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:5055/explore/map` (expected `200`), `/api/test` (expected 200 JSON), and `/api/admin/session` with `ENABLE_ADMIN` unset (expected 404). Stop the server by its PID only (never `taskkill /IM node.exe`).
- [ ] **Step 6: Commit** `backend/middleware/serveFrontend.js backend/app.js backend/server.js backend/test/serveFrontend.test.js`: `feat: SERVE_FRONTEND serves the built site and page routes`.

---

### Task 5: `render.yaml` Blueprint

**Files:**
- Create: `render.yaml`
- Test: `backend/test/renderYaml.test.js`

**Interfaces:**
- Consumes: env var names from Tasks 2 and 4 (`DB_SSL=private`, `SERVE_FRONTEND=true`).

- [ ] **Step 1: Write the failing test** (plain text assertions on `render.yaml`, no YAML library): it contains `runtime: node`, `healthCheckPath: /api/test`, `autoDeployTrigger: commit`, `SERVE_FRONTEND`, `HOST`, `TRUST_PROXY`, `DB_SSL`, `DB_STATEMENT_TIMEOUT_MS`, `NODE_VERSION`, `region: singapore` twice (service and database); the build command line contains `--prefix frontend ci --include=dev` and `--prefix frontend run build`; the start command is `node backend/server.js`; the DB password entry has `sync: false`; and it contains none of `ENABLE_ADMIN`, `SUBMISSIONS_ENABLED`, `CORS_ALLOWED_ORIGINS`, `ADMIN_PASSWORD`, `SPOTIFY`, `YOUTUBE`.
- [ ] **Step 2: Run** `node --test --test-concurrency=1 test/renderYaml.test.js`. Expected: FAIL (file not found).
- [ ] **Step 3: Write `render.yaml`:** one `type: web` service `vegan-playlist` (plan `0.5c-512mb`, branch `main`, build `npm --prefix backend ci --omit=dev && npm --prefix frontend ci --include=dev && npm --prefix frontend run build`, start `node backend/server.js`), env vars `HOST=0.0.0.0`, `SERVE_FRONTEND=true`, `TRUST_PROXY=1`, `DB_SSL=private`, `DB_STATEMENT_TIMEOUT_MS=15000`, `NODE_VERSION=22`, `DB_USER=vegan_playlist_web`, `DB_PASSWORD` (`sync: false`), and `DB_HOST` / `DB_PORT` / `DB_NAME` taken `fromDatabase` (`host`, `port`, `database`); and one `databases` entry `vegan-playlist-db` (plan `0.1c-256mb`, `databaseName: vegan_playlist`). Verify the exact `fromDatabase` property names against Render's Blueprint docs and ledger any correction as a ruling.
- [ ] **Step 4: Run** `renderYaml.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** `render.yaml backend/test/renderYaml.test.js`: `feat: Render Blueprint for the public site and its database`.

---

### Task 6 (conditional): private-column fallback

Run **only** if Task 1 recorded `CREATEROLE=no` or `column grant=fails`; otherwise write `Task 6: not needed (Spike: ...)` in the ledger and skip it.

**Files:**
- Create: `backend/scripts/blankPrivateColumns.js` (prints SQL setting every `HIDDEN_COLUMNS` column to NULL, generated from `database/dataBoundary.js`)
- Modify: `backend/scripts/verifySnapshot.js` (an extra check: those columns are all NULL in the target)
- Test: `backend/test/blankPrivateColumns.test.js`

**Interfaces:**
- Produces: `buildBlankSql(): string` printing one `UPDATE <table> SET <col> = NULL, ...` per table in `HIDDEN_COLUMNS`.

- [ ] **Step 1: Failing test:** `buildBlankSql()` names every table and column in `HIDDEN_COLUMNS` and nothing else; a `verifySnapshot` unit test (follow `snapshotTools.test.js` style) reports a problem for a non-NULL hidden column.
- [ ] **Step 2: Run** both; expected FAIL. **Step 3: Implement.** **Step 4: Run**; expected PASS. **Step 5: Commit** `feat: blank the curator's private columns when the host cannot restrict them`.

---

### Task 7: Documentation

**Files:**
- Modify: `docs/PUBLISH_SNAPSHOT.md`, `docs/PROJECT_STATE.md`, `docs/PROJECT_PLAN.md`, `CLAUDE.md`

- [ ] **Step 1: `PUBLISH_SNAPSHOT.md`:** replace "chosen in Phase 5.2" with the Render routine: restore with `pg_restore --no-owner --no-privileges` to the database's external URL into an empty database, then the role SQL, then `verifySnapshot.js` (`clean`); the "Settings for the hosted server" section becomes the actual `render.yaml` values and the dashboard-only items (role password); add "Moving to a custom domain" (Settings > Custom Domains, DNS record at the registrar, no code change, CSP uses `'self'`).
- [ ] **Step 2: `PROJECT_PLAN.md`** Session 5.2 marked ◐ (code merged, deploy status), approach and cost line; **`PROJECT_STATE.md`** Decision Log (Render chosen 2026-12-09, about US$13/month; `DB_SSL=private`; the Spike results and whether Task 6 ran; region) and Changelog; **`CLAUDE.md`** one bullet each for `SERVE_FRONTEND`, `middleware/csp.js`, `DB_SSL=private`, `render.yaml`.
- [ ] **Step 3:** `grep -nP '[^\x00-\x7F]'` on the edited docs only for unintended mojibake (edit per hunk with the Edit tool, never whole-file PowerShell rewrites). **Step 4: Commit** the four files.

---

### Task 8: First deploy, data and smoke (curator-assisted)

**Files:** none (dashboard and terminal steps); results recorded in `docs/PROJECT_STATE.md`.

- [ ] **Step 1: Push** `session-render-hosting`. Ask the curator to create the Blueprint in Render (New > Blueprint, pick the repo and this branch for the first smoke) and enter `DB_PASSWORD` (a strong password of their choice, for the role created in Step 3). Expected: database and service created; the first deploy builds but the site shows errors until data is loaded.
- [ ] **Step 2: Snapshot:** curator runs the `PUBLISH_SNAPSHOT.md` steps 2 to 3 with the new Render commands (restore to the external URL; role SQL with their chosen password; then `SNAPSHOT_DB_URL=<external URL> node scripts/verifySnapshot.js`). Expected: song counts match local, ends `clean`. Then Render > the service > Manual Deploy (or restart) so the server reconnects as the restricted role.
- [ ] **Step 3: Smoke on the `onrender.com` address** with the browser open and its console visible: home, search, a song page with album art and a YouTube video, an artist page, `/explore` and each card (Map, Stories, Data, Words), About, a refresh on `/song/<id>` (must load, not 404), `/submit` ("not open yet"), `/admin` and `/api/admin/session` (admin routes 404; the app shows no admin). The console must show no blocked requests (CSP) and no failed fonts. Open the response headers of the page and confirm the `content-security-policy` header.
- [ ] **Step 4: Compare** the Explore > Data song count and a Words list with local, then (after the curator says "Merge") merge `session-render-hosting` to `main`, switch the service's branch to `main` (Settings > Build & Deploy > Branch), push a trivial doc commit to confirm auto-deploy runs, and record the result and the first invoice's GST status when known in `PROJECT_STATE.md`.
- Expected: every smoke item passes; any failure is fixed on the branch, not worked around on the host.
