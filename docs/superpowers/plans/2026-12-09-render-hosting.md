# Phase 5.2: Render hosting Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deploy the public, read-only site to Render (one Web Service serving the built frontend and `/api`, plus Render Postgres holding the snapshot), auto-deploying from GitHub.

**Architecture:** Express gains an opt-in `SERVE_FRONTEND` mode (static `frontend/dist` + SPA fallback), an explicit Content-Security-Policy, and a `DB_SSL=private` connection mode for Render's private network; a root `render.yaml` Blueprint declares the service and database; the snapshot routine in `docs/PUBLISH_SNAPSHOT.md` gets its Render commands. Task 1 is a curator-assisted check of what Render's database permits, run on a free throwaway database before any code is written.

**Cost protection (added 2026-12-23, curator's requirement: a known monthly fee, never a surprise bill):** Render has no spending cap and includes only 5 GB of outbound traffic a month, then bills US$0.15/GB. Three guards bound the bandwidth, each a **switch with a documented rollback**, so the curator can see its effect on visitors and undo it: Task 4a (a tighter per-address limit on the six heavy payloads), Task 4b (a daily bandwidth budget in the app: log-only first, then enforced), Task 4c (cache headers so Cloudflare's free plan serves the heavy files; the Cloudflare and domain steps are Task 8b). Task 4d is the curator's look at what each guard does to a visitor, before anything is deployed. Measured sizes (2026-12-23, compressed, local server): scripts and styles 350 KB once per visitor; Explore map data 161 KB, World 118 KB, Words 106 KB, Data 79 KB, stories 16-30 KB, a search 2-11 KB, a song page about 7 KB; YouTube, Spotify and Bandcamp media come from their own servers and cost nothing here.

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
- **Cost-guard switches live in the Render dashboard, never in `render.yaml`** (a rollback is then a setting change, not a commit): `HEAVY_LIMIT_PER_MIN` (default 20 in code; `0` = off), `BANDWIDTH_BUDGET_MB` (unset or `0` = off), `BANDWIDTH_BUDGET_MODE` (`log` unless exactly `enforce`), `CDN_CACHE` (on only when exactly `true`). A guard must change nothing for a visitor while its switch is off.
- A guard never logs a URL, a visitor's address or request contents, only counts and percentages (project rule: nothing may log what it was not meant to). `/api/test` (Render's health check) is never limited, counted or refused by any guard: a refused health check makes Render restart the site.
- Visitor-facing guard text is exactly two lines of plain copy (below, Task 4b); no scripts, no external hosts, nothing that needs the CSP widened.
- Region (service and database must match): `singapore`, nearest to the curator's snapshot uploads. Ledger it as a ruling in Task 5; the curator may change it before Task 8.

## Review Focus

- A missing asset (`/assets/nope.js`) must be a 404, never `index.html` with 200 (a blank-page bug otherwise).
- Only `GET`/`HEAD` fall back to the page; `POST /song/1` is 404.
- Path traversal (`/..%2f..%2fpackage.json`, `/%2e%2e/backend/.env`) must never return a file outside `frontend/dist`.
- `index.html` must not be cached long (a deploy would show a stale shell pointing at deleted hashed assets); hashed `/assets/*` may be.
- The CSP header must be on the page and on API JSON, and the live page must load with an empty browser console (no blocked art, font or video).
- The frontend build on Render has `NODE_ENV=production`: `npm ci` would skip `vite`; the build command must install dev dependencies for the frontend only.
- With the budget exhausted, `/api/test` still answers 200 and adds nothing to the count (Task 4b test).
- Behind Cloudflare the rate limits must see the **visitor**, not Cloudflare's edge address: with `TRUST_PROXY=1` every visitor sharing an edge would share one limit. Verified from two networks in Task 8b before the guards are relied on.
- An error response (404, 5xx) must never carry cache headers, or Cloudflare could serve a stale failure for five minutes (Task 4c test).
- A curator edit (Site text, About pages) must show on the live site within five minutes of saving once caching is on; nothing cached may include a per-visitor value.
- Many visitors behind one address (a school, an office) share the heavy limit: 20 a minute must not trip during ordinary browsing (Task 4d).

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

### Task 4a: Heavy-payload rate limit (cost guard 1 of 3)

Why: the general limit counts requests (300 a minute per address), not bytes, so one address could pull the 161 KB map data 300 times a minute (about 70 GB a day). A real visitor requests each heavy payload about once. Rollback: `HEAVY_LIMIT_PER_MIN=0` in the dashboard.

**Files:**
- Modify: `backend/middleware/limits.js`, `backend/app.js`
- Test: `backend/test/heavyLimit.test.js`

**Interfaces:**
- Produces: `DEFAULTS.heavy = { windowMs: 60 * 1000, max: 20 }`; `makeLimiters(overrides)` also returns `heavy`; `heavyMax(env: object): number` (`HEAVY_LIMIT_PER_MIN`: unset, empty, non-integer or negative gives 20; `'0'` gives 0 = off; a positive integer gives itself); `HEAVY_PATHS: string[]` = `/api/analysis/explore/points`, `/api/analytics/world`, `/api/analytics/words`, `/api/analytics/dataset`, `/api/spotify/search/export`, `/api/stories/:slug`. `createApp` mounts `app.get(HEAVY_PATHS, heavy)` before the public routers, using `limits.heavy.max` when a test gives it, else `heavyMax(process.env)`, and mounts nothing when that is 0. The reply when tripped is the existing `{ error: 'Too many requests, please try again later' }` with 429.

- [ ] **Step 1: Write the failing tests** in `heavyLimit.test.js` (pattern of `appHardening.test.js`, `after(() => pool.end())`): `heavyMax` gives 20 for unset, `''`, `'abc'`, `'-3'`, `'2.5'`, gives 0 for `'0'`, gives 7 for `'7'`; with `createApp({ admin: false, limits: { heavy: { max: 2 } } })`, three `GET /api/stories/zzz-no-such-story` return 404, 404, 429 (the limiter runs before the router, so a missing story still counts and no table is touched) and the 429 body is the message above; `GET /api/stories` (the index) and `GET /api/test` are never 429 after five calls each; with `process.env.HEAVY_LIMIT_PER_MIN = '0'` (restored in `finally`) five `GET /api/stories/zzz-no-such-story` are all 404.
- [ ] **Step 2: Run** `node --test --test-concurrency=1 test/heavyLimit.test.js`. Expected: FAIL (`heavyMax` is not exported).
- [ ] **Step 3: Implement** the interfaces above in `limits.js` and `app.js`. Add a comment in `limits.js` naming the measured payload sizes as the reason for the path list.
- [ ] **Step 4: Run** `heavyLimit.test.js`, `appHardening.test.js`, `publicInput.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** `backend/middleware/limits.js backend/app.js backend/test/heavyLimit.test.js`: `feat: tighter per-address limit on the six heavy public payloads`.

---

### Task 4b: Daily bandwidth budget (cost guard 2 of 3)

Why: the only hard stop. The server adds up the bytes it sends each UTC day; at the limit it answers with a short "busy" reply instead of anything large, so the bill cannot grow past the allowance plus the budget (a 2 GB daily budget is at most about 60 GB a month, about US$8 over the 5 GB). **It trades availability for cost: visitors are turned away once it trips.** Modes: `log` (counts and logs, never refuses; the default whenever a budget is set, so the curator can watch real use first) and `enforce`. Rollback: unset `BANDWIDTH_BUDGET_MB`, or set `BANDWIDTH_BUDGET_MODE=log`.

**Files:**
- Create: `backend/middleware/bandwidthBudget.js`
- Modify: `backend/app.js` (`createApp({ budget = null })`), `backend/server.js`
- Test: `backend/test/bandwidthBudget.test.js`

**Interfaces:**
- Produces: `createBandwidthBudget({ limitBytes: number, mode: 'log' | 'enforce', now?: () => number, log?: (line: string) => void }): { middleware, usedToday(): number }`; `budgetFromEnv(env: object): object | null` (`null` when `BANDWIDTH_BUDGET_MB` is unset, empty, `'0'`, negative or not a positive integer; otherwise `{ limitBytes: MB * 1048576, mode }` with `mode` `'enforce'` only for the exact string `enforce` in `BANDWIDTH_BUDGET_MODE`, else `'log'`). `server.js` passes `budgetFromEnv(process.env)` to `createApp`; `createApp` mounts the middleware **after `helmet()` and before `compression()`**, so it counts the compressed bytes actually sent (compression wraps the response methods the budget has already wrapped).
- Behaviour: counts the bytes written per response (chunk lengths; a response cut short counts what it wrote) into a counter for the current UTC day, reset when the injected `now` crosses UTC midnight. `/api/test` is never counted or refused. In `enforce` mode at or over the limit: a `GET`/`HEAD` for a path outside `/api` gets **503** with `Content-Type: text/html; charset=utf-8`, `Cache-Control: no-store`, `Retry-After: <whole seconds to the next UTC midnight>` and the busy page; every other request (API, assets) gets 503 `{ error: 'Busy' }` with the same two headers. The busy page is one self-contained HTML string in the module (inline style only, no script, no external font or image, under 2 KB): `<title>The Vegan Playlist</title>`, heading **The Vegan Playlist is resting**, one line **It is very busy today. Please try again in a few hours.** (the curator may edit this copy). It logs one line each the first time a day reaches 50%, 80% and 100% (`bandwidth budget: 80% of today's allowance used`; in `log` mode the 100% line says `would refuse from now`), never a path, address or header.

- [ ] **Step 1: Write the failing tests** in `bandwidthBudget.test.js` using a small test app (`express()`, the middleware, then `compression()`, then fixture routes returning a known body) and an injectable clock and `log`, so no database is touched: (a) under the limit a 2 KB-body route passes and `usedToday()` grows by exactly the compressed length received; (b) `enforce` at the limit: `GET /song/1` is 503 with a body containing `very busy`, `Retry-After` equal to the seconds to the next UTC midnight of the injected time, and `Cache-Control: no-store`; `HEAD /song/1` is 503; `GET /api/anything` is 503 `{ error: 'Busy' }`; `GET /assets/a.js` is 503; (c) `log` mode at the limit: the same requests are 200 and the 100% line was logged once; (d) `/api/test` is 200 and not counted in `enforce` at the limit; (e) moving the injected clock past UTC midnight resets `usedToday()` to 0 and requests are served again; (f) the 50%, 80% and 100% lines are each logged once per day and no logged line contains a path or `127.0.0.1`; (g) `budgetFromEnv` returns `null` for unset, `''`, `'0'`, `'-5'`, `'abc'`, `'2.5'`; returns `{ limitBytes: 2048 * 1048576, mode: 'log' }` for `'2048'`; mode `'enforce'` only for exactly `enforce` (`'ENFORCE'` and `'enforce '` give `'log'`); (h) one `createApp({ admin: false, budget: { limitBytes: 1, mode: 'enforce' } })` wiring test: `GET /api/test` still 200, `GET /` 503, and with `budget: null` nothing is refused.
- [ ] **Step 2: Run** `node --test --test-concurrency=1 test/bandwidthBudget.test.js`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `bandwidthBudget.js` (wrap `res.write` and `res.end` to add chunk byte lengths; keep the counter and day key in the closure) and wire `app.js` and `server.js`. In `server.js` print one startup line naming the mode and the limit in MB when a budget is set, nothing otherwise.
- [ ] **Step 4: Run** `bandwidthBudget.test.js`, `compression.test.js`, `appHardening.test.js`, then the full `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `backend/middleware/bandwidthBudget.js backend/app.js backend/server.js backend/test/bandwidthBudget.test.js`: `feat: daily bandwidth budget (log or enforce) so hosting cost has a ceiling`.

---

### Task 4c: Cache headers for Cloudflare (cost guard 3 of 3, code half)

Why: Cloudflare's free plan serves cached copies without bandwidth charges, so Render sends each heavy payload about once every five minutes instead of once per visitor. Static files (`/assets/*`) already carry `max-age=31536000, immutable` from Task 4 and Cloudflare caches those by file type; the JSON payloads are not cached unless the origin allows it and a Cache Rule (Task 8b) makes them eligible. Rollback: unset `CDN_CACHE` (no header is sent).

**Files:**
- Create: `backend/middleware/cdnCache.js`
- Modify: `backend/app.js` (`createApp({ cdnCache = false })`), `backend/server.js`
- Test: `backend/test/cdnCache.test.js`

**Interfaces:**
- Produces: `CDN_PATHS: string[]` (exact paths and one `:slug`): `/api/analysis/explore/points`, `/api/analysis/codebook`, `/api/analytics/world`, `/api/analytics/words`, `/api/analytics/dataset`, `/api/stories`, `/api/stories/:slug`, `/api/content/text`, `/api/content/:slug`; `cdnCacheFromEnv(env: object): boolean` (true only for the exact string `true` in `CDN_CACHE`); `cdnCache(): express.RequestHandler`, which for a `GET` to one of those paths sets `Cache-Control: public, max-age=60` and `Cloudflare-CDN-Cache-Control: max-age=300` **only when the response status is 200 at the moment headers are written** (hook `res.writeHead`, or the `on-headers` package that `compression` already installs), so an error is never cached. `createApp` mounts it before the public routers only when `cdnCache` is true; `server.js` passes `cdnCacheFromEnv(process.env)`. The implementer checks the two header names against Cloudflare's current "CDN-Cache-Control" docs and ledgers any correction as a ruling.

- [ ] **Step 1: Write the failing tests** in `cdnCache.test.js` (small test app with fixture handlers on those paths): a 200 `GET /api/analytics/dataset` carries both headers with the exact values above; the same path answering 500, and a 404 `/api/stories/zzz`, carry neither; `GET /api/spotify/search` and `GET /api/spotify/songs/1` carry neither; a `POST` to a listed path carries neither; `cdnCacheFromEnv` is false for unset, `'false'`, `'TRUE'`, `'1'` and true only for `'true'`; with `createApp({ admin: false })` (cdnCache off) `GET /api/test` and `/api/stories` carry no `Cloudflare-CDN-Cache-Control`.
- [ ] **Step 2: Run** `node --test --test-concurrency=1 test/cdnCache.test.js`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** the module and wire it. No route may set these headers except through this module.
- [ ] **Step 4: Run** `cdnCache.test.js`, `serveFrontend.test.js`, `appHardening.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** `backend/middleware/cdnCache.js backend/app.js backend/server.js backend/test/cdnCache.test.js`: `feat: CDN cache headers for the public read-only payloads (CDN_CACHE)`.

---

### Task 4d: See each guard as a visitor would (curator-assisted, nothing deployed)

Why: the curator wants to judge what these guards do to the visitor experience, and keep, loosen or drop each, before they reach the live site.

**Files:** none unless Step 3 finds a blank or raw error; results go in the ledger.

- [ ] **Step 1: Start a local preview** (executor): `cd frontend && npm run build`, then from the repo root `SERVE_FRONTEND=true HOST=127.0.0.1 PORT=5055 HEAVY_LIMIT_PER_MIN=3 BANDWIDTH_BUDGET_MB=1 BANDWIDTH_BUDGET_MODE=log CDN_CACHE=true node backend/server.js` (PowerShell: set each as `$env:NAME='value'` first). Note the PID; stop it by PID only. Write the curator's numbered steps in the chat (project rule): program, address `http://127.0.0.1:5055`, exact clicks, what to write down.
- [ ] **Step 2: Heavy-payload limit.** Curator opens, quickly one after another: Explore > Map, Data (two lenses), Words, World, one story, then Browse > a filtered result > Open all in YouTube. With the limit at 3 a minute the later pages trip it. They note what each page shows when it trips (blank, a message, an error) and whether the wording makes sense to a visitor.
- [ ] **Step 3: Fix only what is broken.** If any page is blank or shows raw text such as `Too many requests, please try again later` with no explanation, make the smallest change in that page's existing error state to show one friendly line (**The site is busy. Please try again in a minute.**) and unit-test any pure helper added. Do not add new UI chrome (curator prefers less).
- [ ] **Step 4: Daily budget.** Restart with `BANDWIDTH_BUDGET_MODE=enforce` (same limit, 1 MB). Curator reloads the home page until it trips (about three loads), then looks at the busy page at full width and at phone width (browser dev tools at 390 px), reads the copy, and clicks a search from a page that was already open to see what a visitor mid-visit sees when the API answers 503. The executor confirms `/api/test` still answers 200 with `curl`.
- [ ] **Step 5: Cache headers.** `curl -sI http://127.0.0.1:5055/api/analytics/dataset` shows both headers; `curl -sI http://127.0.0.1:5055/api/spotify/search` shows neither. (The visitor-visible effect of caching needs Cloudflare and is checked in Task 8b.)
- [ ] **Step 6: Record in the ledger,** one line per guard: `UX heavy limit: keep 20 | change to N | drop`, `UX budget: copy ok | copy changed | mid-visit behaviour acceptable yes/no`, `UX caching: proceed | defer`. These decide the dashboard values entered in Task 8. Any guard the curator drops stays in the code, off by default through its switch.

---

### Task 5: `render.yaml` Blueprint

**Files:**
- Create: `render.yaml`
- Test: `backend/test/renderYaml.test.js`

**Interfaces:**
- Consumes: env var names from Tasks 2 and 4 (`DB_SSL=private`, `SERVE_FRONTEND=true`).

- [ ] **Step 1: Write the failing test** (plain text assertions on `render.yaml`, no YAML library): it contains `runtime: node`, `healthCheckPath: /api/test`, `autoDeployTrigger: commit`, `SERVE_FRONTEND`, `HOST`, `TRUST_PROXY`, `DB_SSL`, `DB_STATEMENT_TIMEOUT_MS`, `NODE_VERSION`, `region: singapore` twice (service and database); the build command line contains `--prefix frontend ci --include=dev` and `--prefix frontend run build`; the start command is `node backend/server.js`; the DB password entry has `sync: false`; and it contains none of `ENABLE_ADMIN`, `SUBMISSIONS_ENABLED`, `CORS_ALLOWED_ORIGINS`, `ADMIN_PASSWORD`, `SPOTIFY`, `YOUTUBE`, nor any cost-guard switch (`HEAVY_LIMIT_PER_MIN`, `BANDWIDTH_BUDGET_MB`, `BANDWIDTH_BUDGET_MODE`, `CDN_CACHE`): those are set in the dashboard so a rollback is a setting change, and a Blueprint sync must not overwrite them.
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

- [ ] **Step 1: `PUBLISH_SNAPSHOT.md`:** replace "chosen in Phase 5.2" with the Render routine: restore with `pg_restore --no-owner --no-privileges` to the database's external URL into an empty database, then the role SQL, then `verifySnapshot.js` (`clean`); the "Settings for the hosted server" section becomes the actual `render.yaml` values and the dashboard-only items (role password); add "Moving to a custom domain" (Settings > Custom Domains, DNS record at the registrar, no code change, CSP uses `'self'`); add **"Cost guards: switches and rollback"**, a table with one row per guard (heavy limit, daily budget, CDN caching, plus Cloudflare's proxy toggle and its rate rule): the dashboard switch, the default, what a visitor sees when it acts, how to see it working (Render logs `bandwidth budget:` lines, the Render bandwidth chart, Cloudflare's cached-bandwidth figure) and the exact rollback. Include the monthly routine: read the Render bandwidth figure and the Cloudflare cache-hit figure on the first of the month.
- [ ] **Step 2: `PROJECT_PLAN.md`** Session 5.2 marked ◐ (code merged, deploy status), approach and cost line; **`PROJECT_STATE.md`** Decision Log (Render chosen 2026-12-09, about US$13/month; `DB_SSL=private`; the Spike results and whether Task 6 ran; region) and Changelog; **`CLAUDE.md`** one bullet each for `SERVE_FRONTEND`, `middleware/csp.js`, `DB_SSL=private`, `render.yaml`, and one for the cost guards (`heavy` limiter, `bandwidthBudget.js`, `cdnCache.js`, their four switches, the `/api/test` exemption and the `TRUST_PROXY` note).
- [ ] **Step 3:** `grep -nP '[^\x00-\x7F]'` on the edited docs only for unintended mojibake (edit per hunk with the Edit tool, never whole-file PowerShell rewrites). **Step 4: Commit** the four files.

---

### Task 8: First deploy, data and smoke (curator-assisted)

**Files:** none (dashboard and terminal steps); results recorded in `docs/PROJECT_STATE.md`.

- [ ] **Step 1: Push** `session-render-hosting`. Ask the curator to create the Blueprint in Render (New > Blueprint, pick the repo and this branch for the first smoke) and enter `DB_PASSWORD` (a strong password of their choice, for the role created in Step 3). Expected: database and service created; the first deploy builds but the site shows errors until data is loaded.
- [ ] **Step 2: Snapshot:** curator runs the `PUBLISH_SNAPSHOT.md` steps 2 to 3 with the new Render commands (restore to the external URL; role SQL with their chosen password; then `SNAPSHOT_DB_URL=<external URL> node scripts/verifySnapshot.js`). Expected: song counts match local, ends `clean`. Then Render > the service > Manual Deploy (or restart) so the server reconnects as the restricted role.
- [ ] **Step 3: Smoke on the `onrender.com` address** with the browser open and its console visible: home, search, a song page with album art and a YouTube video, an artist page, `/explore` and each card (Map, Stories, Data, Words), About, a refresh on `/song/<id>` (must load, not 404), `/submit` ("not open yet"), `/admin` and `/api/admin/session` (admin routes 404; the app shows no admin). The console must show no blocked requests (CSP) and no failed fonts. Open the response headers of the page and confirm the `content-security-policy` header. **First-deploy guard values (from Task 4d's ledger):** the heavy limit is on at the code default; set `BANDWIDTH_BUDGET_MB` with `BANDWIDTH_BUDGET_MODE` unset (log only), so the Render logs show real use; `CDN_CACHE` stays unset until Task 8b. Click through the whole smoke list and confirm no visitor-facing change from the guards.
- [ ] **Step 4: Compare** the Explore > Data song count and a Words list with local, then (after the curator says "Merge") merge `session-render-hosting` to `main`, switch the service's branch to `main` (Settings > Build & Deploy > Branch), push a trivial doc commit to confirm auto-deploy runs, and record the result and the first invoice's GST status when known in `PROJECT_STATE.md`.
- Expected: every smoke item passes; any failure is fixed on the branch, not worked around on the host.

---

### Task 8b: Domain, Cloudflare and turning the guards up (curator-assisted, after Task 8 passes)

Why: Cloudflare's free plan cannot sit in front of an `onrender.com` address, so the custom domain moves from "later" to "before launch". Every step below is reversible from a dashboard; the rollback for each is written beside it. Follow Render's "Configuring Cloudflare DNS" page and Cloudflare's Render provider guide where they differ from this list, and ledger the difference.

**Files:** none; results recorded in `docs/PROJECT_STATE.md` and the "Cost guards" table in `docs/PUBLISH_SNAPSHOT.md`.

- [ ] **Step 1: Domain.** Curator registers `theveganplaylist.org` at a registrar that is not Render (Cloudflare Registrar if it sells `.org`; about US$10 a year; a known yearly cost, noted in the cost line). Create a free Cloudflare account, add the domain on the Free plan, and change the nameservers at the registrar to the two Cloudflare gives. Wait until Cloudflare shows the domain Active.
- [ ] **Step 2: Connect to Render with the proxy off.** In Render, Settings > Custom Domains, add `theveganplaylist.org` and `www.theveganplaylist.org`. In Cloudflare DNS add the records Render shows, with Proxy status **DNS only (grey cloud)**; delete any `AAAA` records (Render has no IPv6). Wait for Render to verify and issue the certificate. Check `https://theveganplaylist.org` loads straight from Render. Rollback: remove the custom domains; the `onrender.com` address keeps working.
- [ ] **Step 3: Turn the proxy on.** Set the records to **Proxied (orange cloud)** and Cloudflare SSL/TLS mode to **Full (strict)**. Check the site loads over HTTPS with an empty console. Rollback: set the records back to DNS only (a minute or two).
- [ ] **Step 4: Rate limits see the visitor (Review Focus).** With the proxy on, the server may see Cloudflare's address instead of the visitor's. Test without logging any address: set `HEAVY_LIMIT_PER_MIN=3` in the dashboard (restart), then from the curator's PC reload `https://theveganplaylist.org/api/analytics/words` four times (the fourth should be 429), and **immediately from a phone on mobile data** load the same URL once: it must be 200. If the phone is also 429, `TRUST_PROXY` is wrong for the chain: set `TRUST_PROXY=2` (dashboard), restart, repeat. **`TRUST_PROXY=2` is only safe once the `onrender.com` address is closed (Step 7):** a request sent straight to that address with a forged `X-Forwarded-For` header would otherwise be counted under the forged address, so a script rotating it would never be limited. If it was set to 2, check it: with `HEAVY_LIMIT_PER_MIN=3`, send four requests straight to `https://<service>.onrender.com/api/analytics/words`, each with a different `X-Forwarded-For` value (for example `curl -H "X-Forwarded-For: 203.0.113.1"`, then `.2`, `.3`, `.4`); the fourth must still be 429. If it is 200, the side door is open: put `TRUST_PROXY` back to 1 and rely on Step 6's Cloudflare rate rule for traffic through Cloudflare. Ledger the working value; then restore `HEAVY_LIMIT_PER_MIN` to the Task 4d decision.
- [ ] **Step 5: Cache Rule and the switch.** In Cloudflare (Caching > Cache Rules) add one rule: when the URI path equals `/api/analysis/explore/points`, `/api/analysis/codebook`, `/api/analytics/world`, `/api/analytics/words`, `/api/analytics/dataset`, `/api/content/text` or starts with `/api/stories` or `/api/content/`: cache eligibility **Eligible for cache**, edge TTL **Use cache-control header if present, bypass cache if not**. Then set `CDN_CACHE=true` in the Render dashboard. Check: request `https://theveganplaylist.org/api/analytics/dataset` twice and read the `cf-cache-status` response header (second request `HIT`); `/api/spotify/search?page=1` must show no `HIT`. Rollback: unset `CDN_CACHE` and pause the rule.
- [ ] **Step 6: Cloudflare rate rule.** Add the free plan's one rate-limiting rule for paths starting with `/api/`, generous (for example 100 requests per 10 seconds per address, or the nearest values the free plan offers; a normal visitor makes under 20 in that time) with the shortest block. Visitors who trip it see Cloudflare's own plain page, not the site's, so the rule is for abusers only. Rollback: delete the rule.
- [ ] **Step 7: Close the side door if Render allows it.** Check Render's service settings for a switch that disables the `onrender.com` address; if it exists, turn it off once the domain works (the health check is internal and is unaffected). If it does not exist, ledger that the origin address stays reachable, keep `TRUST_PROXY=1` (see Step 4's warning), and note that the daily budget (Task 4b) is then the only protection for traffic that bypasses Cloudflare, because the per-address limits can be dodged with a forged header only when `TRUST_PROXY` is 2 or more, but are shared by everyone behind Cloudflare's edge when it is 1.
- [ ] **Step 8: Visitor-experience check.** Curator, with the proxy on and then briefly off (grey cloud), compares: home and a song page load time on a phone, the Explore pages, and fonts. Then edit one line in Admin > Site text on the PC, publish the data as usual, and confirm the live site shows it within five minutes. Ledger `UX Cloudflare: keep | roll back` with one line why.
- [ ] **Step 9: Budget from log to enforce.** After a week of `bandwidth budget:` log lines and the Render bandwidth chart, the curator and assistant choose the daily number (default proposal: 2 GB, at most about US$8 a month over the 5 GB) and set `BANDWIDTH_BUDGET_MB` and `BANDWIDTH_BUDGET_MODE=enforce`. If the budget trips on an ordinary day, raise it rather than disabling it. Record the final values in `PROJECT_STATE.md`.
- [ ] **Step 10: First month.** On the first of the month read Render's bandwidth figure and Cloudflare's cached-bandwidth percentage; record both, and the first invoice (including whether GST was added). If cached bandwidth is under about 70% of traffic, look at which paths are missing from the Cache Rule.
