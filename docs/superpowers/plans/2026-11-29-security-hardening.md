# Security Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the project safe to host publicly: no secret in any bundle, no lyric reachable by a visitor, no public write route, with the admin kept on the curator's PC behind a server-side login.

**Architecture:** Three parts on three branches (A public holes, B admin auth and on/off switch, C data boundary), each merged only after the curator's smoke and "Merge". An app factory (`createApp`) makes the hardening testable; a stateless signed-cookie admin session replaces the shipped password; a table classification list drives a least-privilege database role and the snapshot tooling.

**Tech Stack:** Node/Express 5, `node:test`, PostgreSQL (`pg`), React 19 + Vite. New backend deps: `helmet`, `express-rate-limit`. Removed: `multer`, `csv-parser`. `cors` stays (it implements the allow-list).

**Spec:** `docs/superpowers/specs/2026-11-29-security-hardening-design.md` (the spec wins any conflict with this plan).

## Global Constraints

- Branches: `session-security-a-public`, `session-security-b-admin-auth`, `session-security-c-data-boundary`, each from `main`. Merge only on the curator's "Merge" after their smoke (CLAUDE.md gate). `--no-ff` merge, then commit and push.
- Windows/CRLF: patch by Edit tool or node scripts that keep CRLF; commit with `git commit -F <scratchpad file>`; stage explicit paths only. `backend/docs/`, `docs/examples/`, `docs/MAIN_PROJECT_SECURITY_REVIEW.md` and `docs/MAIN_PROJECT_ARTIST_ENRICHMENT_HANDOFF.md` are not ours: never stage them.
- Commit trailer: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Backend tests: `cd backend && node --test --test-concurrency=1 <file>`; one unique fixture sentinel per test file (named per task, cleanup by LIKE prefix, `after(() => pool.end())`). Scratch scripts load dotenv by absolute path and run node with `< /dev/null` and `timeout`.
- Never type, print, log or commit `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, any DB password or the web role's password. Tests set their own throwaway values.
- Never run `taskkill /IM node.exe`; never push a smoke script into `backend/` (nodemon restarts the dev server).
- Public routes must keep filtering `status = 'included' AND published = true`; no change may touch curated rows except the admin playlist delete in A3.
- Keep: parameterized SQL, `Map` slug lookups, Bandcamp SSRF guard, Spotify OAuth state handling, no `dangerouslySetInnerHTML`, `lyrics_privacy.test.js`.
- Error JSON from public routes never carries `details` or a stack.
- Limits: list `limit` at most 100, JSON body 100 KB (5 MB only on `/api/admin`), submission caps title/artist/album 200, reason 2000, name 100, email 254, URL 300, lyrics excerpt 500; login 5 failures per 15 minutes per IP; submissions 5 per hour per IP; public APIs 300 per minute per IP.
- Admin session cookie: `vp_admin`, HttpOnly, SameSite=Strict, Path=/api, 12 hours; `ADMIN_PASSWORD` at least 12 characters when `ENABLE_ADMIN=true`.

## Review Focus

Failure modes the spec implies that no single task's happy path covers (each has a test in the named task):

1. An expired or missing admin cookie in the middle of admin use must return the UI to the login form, not a screen of failed requests (B4).
2. A nodemon restart must not log the curator out (B1 stateless token, tested by minting with one auth instance and verifying with another built from the same secret).
3. The dev proxy must reach a backend bound to `127.0.0.1` on Windows (B5, curator smoke).
4. `GET /api/admin/...?admin_password=<correct>` and a body `admin_password` must be refused (B1).
5. An admin-gated route used by the existing UI must not lose its auth during the refactor: the four existing route tests that send the header keep passing (B2).
6. The public smoke must catch a route that needs a table or column the restricted role lacks (C3).
7. The submit route's narrowed response must still satisfy `SongSubmissionForm` (A6, A7).
8. Rate limits must not trip normal use: admin routes are exempt from the public limiter; a page of Explore loads far fewer than 300 requests a minute (A2).

---

## PART A - close the public holes (branch `session-security-a-public`)

### Task A1: Shared validation helpers

**Files:**
- Create: `backend/utils/params.js`, `backend/utils/safeUrl.js`, `backend/utils/submissionInput.js`
- Test: `backend/test/securityHelpers.test.js` (pure, no database)

**Interfaces:**
- Produces: `parseId(v) -> positive safe integer | null`; `clampPaging(query, {maxLimit = 100, defaultLimit = 20}) -> {page, limit, offset}` (bad or missing numbers fall back to defaults, page at least 1, limit between 1 and maxLimit); `isSafeHttpUrl(s) -> boolean` (string, parses as a URL, protocol exactly http: or https:); `validateSubmission(body) -> {ok: true, value} | {ok: false, error}` where `value` has trimmed strings or null for the nine submission fields.

- [ ] **Step 1: Write the failing tests.** `parseId`: `'12'` -> 12; `'0'`, `'-3'`, `'1e3'`, `'abc'`, `''`, `undefined`, `'12abc'`, `'99999999999999999999'` -> null. `clampPaging({page:'-5', limit:'100000'})` -> `{page:1, limit:100, offset:0}`; `({limit:'abc'})` -> limit 20; `({page:'3', limit:'10'})` -> offset 20. `isSafeHttpUrl`: `https://a.com/x`, `http://a.com` true; `javascript:alert(1)`, `data:text/html,x`, `file:///c`, `//a.com`, `''`, `42`, `null` false. `validateSubmission`: missing title -> not ok; title of 201 chars -> not ok; `lyrics_excerpt` of 501 chars -> not ok; 500 -> ok; `youtube_url: 'javascript:x'` -> not ok; `album_name: 5` -> not ok (not a 500); `release_year: '1999'` -> value 1999; `'abc'` -> not ok; blank optional strings become null.
- [ ] **Step 2: Run** `cd backend && node --test test/securityHelpers.test.js`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement** the three modules with the signatures above (plain functions, no dependencies).
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(security): shared id, paging, url and submission validators`.

### Task A2: App factory, error handler, headers, CORS, limits

**Files:**
- Create: `backend/app.js`, `backend/middleware/limits.js`
- Modify: `backend/server.js` (reduce to env read + listen), `backend/package.json` (add `helmet`, `express-rate-limit`)
- Test: `backend/test/appHardening.test.js` (no sentinel needed; it creates no rows)

**Interfaces:**
- Produces: `createApp({ admin = true, limits = {} } = {}) -> express app`; `limits` overrides `{ general: {max}, submit: {max}, login: {max} }` for tests. `middleware/limits.js` exports `makeLimiters(overrides) -> {general, submit, login}`. `app.js` mounts all current routers exactly as `server.js` does today (including `/api/test`), `trust proxy` from env `TRUST_PROXY` (number or `true`), CORS only from `CORS_ALLOWED_ORIGINS` (comma list; default no CORS headers).
- Part B changes how `admin` is chosen; here `server.js` calls `createApp({ admin: true })`.

- [ ] **Step 1: Install** `cd backend && npm install helmet express-rate-limit` (record the versions in the commit message).
- [ ] **Step 2: Write the failing tests** (start `createApp().listen(0)`, use `fetch`): a malformed JSON POST to `/api/submissions/submit` -> 400, body is JSON `{error}`, contains no `node_modules`, `at ` or `C:\`; the response has no `x-powered-by`; no `access-control-allow-origin` by default; with `CORS_ALLOWED_ORIGINS=http://a.test` set before creating the app, a request with `Origin: http://a.test` gets the header and `Origin: http://b.test` does not; a 150 KB JSON body to `/api/submissions/submit` -> 413; with `createApp({limits:{submit:{max:2}}})` the third POST to `/api/submissions/submit` -> 429 and `/api/test` still 200; with `createApp({limits:{general:{max:3}}})` the fourth `GET /api/analysis/facets` is 429 while `GET /api/test` stays 200 (only the public data routers are limited, and `/api/admin` is never counted).
- [ ] **Step 3: Run** the file. Expected: FAIL.
- [ ] **Step 4: Implement** `app.js` and `middleware/limits.js`: JSON parser order = `/api/admin` with 5 MB first, then global 100 KB (body-parser skips an already-parsed body); `app.disable('x-powered-by')`; `helmet()` defaults; the general limiter on the public routers only, the submit limiter on `/api/submissions/submit`; a final `(err, req, res, next)` handler mapping `err.type === 'entity.parse.failed'` to 400 `{error:'Bad request'}`, `entity.too.large` to 413, anything else to 500 `{error:'Server error'}` with the real error logged via `console.error(err.type || err.code || 'error')` only (never the body). `server.js` keeps `dotenv`, `PORT`, `app.listen`.
- [ ] **Step 5: Run** the file, then the full backend suite (`cd backend && npm test`). Expected: all PASS.
- [ ] **Step 6: Commit** `feat(security): app factory, central error handler, helmet, CORS allow-list, rate limits`.

### Task A3: Remove public write routes and the unused Spotify proxy

**Files:**
- Modify: `backend/routes/playlists.js` (keep the two GETs), `backend/routes/youtube.js` (keep the two GETs; delete `POST /songs/:songId/videos`, `GET /songs/missing-videos`, `extractYouTubeId`, `isValidYouTubeId`), `backend/routes/spotify.js` (delete `GET /playlist/:playlistId`, `getAccessToken`, the `spotifyApi` client if unused afterwards), `backend/routes/admin.js` (add `DELETE /playlists/:id`), `frontend/src/components/ManagePlaylistsTab.jsx` (delete via `/api/admin/playlists/:id`)
- Test: `backend/test/publicWriteRoutes.test.js` (sentinel `ZZZSEC`)

**Interfaces:**
- Produces: `DELETE /api/admin/playlists/:id` -> 200 `{message}` | 404 `{error}`; behind the existing admin guard.

- [ ] **Step 1: Check usage** with Grep that nothing else calls the deleted routes (`/api/youtube/songs/` POST, `missing-videos`, `/spotify/playlist/`, and `spotifyApi` in `spotify.js`); the design already found none; if something turns up, stop and report.
- [ ] **Step 2: Write the failing tests** against `createApp()`: `POST /api/playlists`, `POST /api/playlists/1/songs`, `PUT /api/playlists/1`, `DELETE /api/playlists/1`, `DELETE /api/playlists/1/songs/1`, `POST /api/youtube/songs/1/videos`, `GET /api/youtube/songs/missing-videos`, `GET /api/spotify/playlist/37i9dQZF1DXcBWIGoYBM5M` -> each 404 (and for `missing-videos` assert the body is not the old queue shape). Create a `ZZZSEC` playlist row directly in SQL: `DELETE /api/admin/playlists/<id>` without the header -> 401 and the row still exists; with the header (set `process.env.ADMIN_PASSWORD` to a throwaway before creating the app) -> 200 and the row is gone; unknown id -> 404. Existing `GET /api/playlists` and `GET /api/playlists/:id` still 200.
- [ ] **Step 3: Run.** Expected: FAIL.
- [ ] **Step 4: Implement** the deletions and the admin route; update `ManagePlaylistsTab` to call it with `adminFetch`.
- [ ] **Step 5: Run** the file, then `npm test` (backend) and `cd frontend && npm run lint`. Expected: PASS.
- [ ] **Step 6: Commit** `fix(security): remove unauthenticated playlist/youtube writes and the Spotify proxy; admin playlist delete`.

### Task A4: Unpublished songs are not served by the analysis routes

**Files:**
- Create: `backend/services/liveSongs.js`
- Modify: `backend/routes/analysis.js` (`/song/:id` and `/songs/:id/similar`)
- Test: `backend/test/liveGate.test.js` (sentinel `ZZZLIV`)

**Interfaces:**
- Produces: `isLive(db, songId) -> Promise<boolean>` (true only for an existing song with `status = 'included' AND published = true`; false for null or invalid ids).
- Consumes: `parseId` from A1. `analysis.getSongAnalysis` is **not** changed (the admin workbench uses it).

- [ ] **Step 1: Write the failing tests.** Fixtures: one `included`+`published` song and one `included`+unpublished, one `pending`, each with a `song_lyric_analysis` row (copy the minimal insert used by `analysis` tests) and, for the live one, a real artist link. Service: `isLive` true for the first only, false for `null`, `0`, `'x'`. Routes via `createApp()`: `GET /api/analysis/song/<unpublished>` -> 404; `/songs/<unpublished>/similar` -> 404; `/songs/<pending>/similar` -> 404; `/song/<live>` -> 200 with a `summary` key; `/songs/<live>/similar` -> 200 with `tabs` array; `/song/abc` and `/songs/abc/similar` -> 400. Also assert the admin workbench still reads unpublished analysis: `curation.getWorkbench(pool, <unpublished id>)` returns an `analysis` object (call the service directly).
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** `liveSongs.isLive` and the route checks (one query each, before any analysis query); ids parsed with `parseId`.
- [ ] **Step 4: Run** the file and `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `fix(security): analysis and similar-songs routes serve live songs only`.

### Task A5: Paging, ids and error details on the public routes

**Files:**
- Modify: `backend/routes/spotify.js` (`/search`, `/artists/search`, `/songs/:id`, `/artists/:id`, the six `details:` sites), `backend/routes/playlists.js` (`GET /`, `GET /:id`), `backend/routes/youtube.js` (the two GETs)
- Test: `backend/test/publicInput.test.js` (no fixtures needed beyond live data; read-only)

**Interfaces:** Consumes `parseId`, `clampPaging` (A1). Paging response shape (`pagination: {page, limit, total, pages}`) is unchanged.

- [ ] **Step 1: Write the failing tests** via `createApp()`: `GET /api/spotify/search?limit=100000` -> 200 and `pagination.limit === 100` and at most 100 songs; `?limit=abc&page=-5` -> 200 with `pagination.limit === 20`, `page === 1`; `GET /api/spotify/songs/abc`, `/artists/abc`, `/api/playlists/abc`, `/api/youtube/songs/abc/videos` -> 400 `{error}`; `GET /api/spotify/artists/search?limit=1e9` -> limit 100. A static scan test: none of `routes/{spotify,playlists,youtube,submissions,analytics,analysis,content,stories}.js` contains the text `details:`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** using the helpers; delete `details:` from the six public 500 responses.
- [ ] **Step 4: Run** the file and `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `fix(security): clamp paging, validate ids, stop leaking error details on public routes`.

### Task A6: Submission hardening

**Files:**
- Modify: `backend/routes/submissions.js`
- Test: `backend/test/submissionsRoute.test.js` (sentinel `ZZZSUB`; submitter_name `ZZZSUB ...`, cleanup deletes those rows)

**Interfaces:** Consumes `validateSubmission` (A1). Success response keeps `{message, submission: {id, song_title, artist_name, already_exists, status, created_at}}`; the insert uses `RETURNING id, song_title, artist_name, status, created_at`.

- [ ] **Step 1: Write the failing tests** via `createApp()`: a valid POST -> 201 with exactly those `submission` keys and a stored row; a 501-character `lyrics_excerpt` -> 400 and no row; `youtube_url: 'javascript:alert(1)'` -> 400; numeric `album_name` -> 400 (not 500); `submitter_email: 'not-an-email'` -> 400 with the friendly message already used; the existing duplicate-of-a-live-song behaviour still returns `already_exists: true`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** by validating through `validateSubmission` first, keeping the existing duplicate matching and 23514 mapping.
- [ ] **Step 4: Run** the file and `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `fix(security): cap and validate public song submissions`.

### Task A7: Frontend link guard and relative API URLs

**Files:**
- Create: `frontend/src/utils/safeUrl.js`, `frontend/src/utils/safeUrl.test.js`
- Modify: `frontend/src/pages/SongDetailPage.jsx`, `frontend/src/components/ArtistDetailPage.jsx`, `frontend/src/api/playlistService.js`, `frontend/src/api/spotifyService.js`, `frontend/src/components/SongSubmissionForm.jsx`

**Interfaces:** Produces `isSafeHttpUrl(s) -> boolean` (same contract as A1). A link whose URL is not safe is not rendered.

- [ ] **Step 1: Write the failing test** `safeUrl.test.js` with the same cases as A1. Run `cd frontend && node --test src/utils/safeUrl.test.js`. Expected: FAIL.
- [ ] **Step 2: Implement** `safeUrl.js`; wrap every database-URL `<a href>` on the song page (`bandcamp_url`, `soundcloud_url`, platform links, `lyrics_url`) and artist page (`spotify_url`, `bandcamp_url`, `website_url`); replace the four `http://localhost:5000/...` with relative `/api/...` (the dev proxy already forwards `/api`).
- [ ] **Step 3: Run** the test (PASS), `npm run lint`, `npm run build`, and `Grep` that no `localhost:5000` remains in `frontend/src` outside comments.
- [ ] **Step 4: Commit** `fix(security): only http(s) links are rendered; API calls use relative URLs`.

### Task A8: Remove dead upload code, debug logging, stale assets; update dependencies

**Files:**
- Modify: `backend/routes/admin.js` (delete `/bulk-upload`, the `multer`/`csv-parser`/`fs` requires if unused, `upload`; remove the three debug `console.log` lines in `PUT /update-song/:id`), `backend/package.json` and lock, `frontend/package.json` and lock, `frontend/package.json` (`prebuild`)
- Create: `frontend/scripts/checkPublic.js`
- Delete: `backend/uploads/` (empty), `frontend/public/vector_space.json`, `frontend/dist/` (generated, ignored)

**Interfaces:** Produces `npm run prebuild` (frontend): exits non-zero and names the file when `frontend/public/` contains anything outside the allow-list `['vite.svg']` (the builder adds any real favicon found when checking `index.html`).

- [ ] **Step 1: Write the failing check.** Run `cd frontend && node scripts/checkPublic.js` after creating the script with the allow-list: Expected FAIL while `vector_space.json` is present (create the script first, run it, watch it fail).
- [ ] **Step 2: Find the writer.** `Grep` the repo and the analysis project notes for `vector_space`; the file was rewritten on 2026-11-29 21:21. Record in the commit message what writes it. If it is an external process, add its output path note to `docs/PROJECT_STATE.md` rather than guessing.
- [ ] **Step 3: Delete** `frontend/public/vector_space.json`, `backend/uploads/`, the stale `frontend/dist/`; remove the bulk-upload code and the three debug logs; `npm uninstall multer csv-parser` in backend (check `Grep` first that nothing else requires them).
- [ ] **Step 4: Update dependencies:** `cd backend && npm audit fix`, `cd frontend && npm audit fix` (no `--force`). Then `npm audit --omit=dev` in both and record what remains; any remaining high or critical is reported to the curator, not forced.
- [ ] **Step 5: Run** `cd backend && npm test`, `cd frontend && npm run lint && npm run build && node --test "src/**/*.test.js"` (use the file glob the repo already uses; directory arguments do not work). Expected: all PASS, `checkPublic` PASS, build produces a `dist` with no `vector_space.json`.
- [ ] **Step 6: Commit** `chore(security): delete dead upload route and stale assets, patch dependencies, guard public/`.

### Task A9: Privacy test expansion, evidence report, Part A docs and gate

**Files:**
- Modify: `backend/test/lyrics_privacy.test.js`
- Create: `backend/scripts/longEvidenceReport.js`
- Modify: `CLAUDE.md`, `docs/PROJECT_STATE.md`, `docs/PROJECT_PLAN.md`

**Interfaces:** Produces `node backend/scripts/longEvidenceReport.js` -> writes `evidence_over_400.txt` to the path given as its first argument (default: the system temp directory), one row per quote: song id, dimension, length; **the quote text is written to that file only**, never to the console.

- [ ] **Step 1: Write the failing tests.** (a) "no new file references the lyric tables": walk `routes/`, `services/`, `utils/` and fail on any file not in an explicit allow-list that mentions `song_lyrics`, `song_audio_transcripts` or `manual_songs`; the builder first generates the current list with `Grep`, reviews each hit (text read vs existence check only), and records the allow-list with a one-line reason per file. (b) Runtime payload shape: via `createApp()` and one live song id (looked up with SQL), recursively collect the keys of `/api/spotify/songs/:id`, `/api/spotify/search?limit=5`, `/api/analysis/song/:id`, `/api/spotify/artists/:id` and assert no key matches `/^(lyrics|translation|transcript)$/i`.
- [ ] **Step 2: Run.** Expected: (b) and (a) PASS only after the allow-list is written; run once with an empty allow-list to see the failure, then fill it.
- [ ] **Step 3: Implement** the report script (read-only query of the latest coding pass's evidence over 400 characters across the four dimensions).
- [ ] **Step 4: Docs.** `CLAUDE.md`: replace the `server.js` bullet (app factory, limits, error handler), remove the deleted routes from the router list, add the helpers and `liveSongs`. `PROJECT_STATE.md`: new session entry and Next Tasks (the curator reviews the evidence report; Part B next). `PROJECT_PLAN.md`: Phase 5 security line.
- [ ] **Step 5: Run** `npm test` (backend), `npm run lint` and `npm run build` (frontend). **Curator smoke (write the steps in chat):** start with the launcher; open Browse, a song page (links work, analysis shows), an artist page, Explore map and Data tabs, the Submit form (submit one test suggestion and see the confirmation; delete it from the Inbox afterwards), the admin Playlists tab (delete a throwaway playlist if one exists); admin Dashboard loads.
- [ ] **Step 6: Commit** `docs+test(security): lyric-reference guard, payload shape tests, evidence report, Part A docs`; wait for "Merge", then `--no-ff` merge to `main`, commit, push.

---

## PART B - admin authentication and the on/off switch (branch `session-security-b-admin-auth`, from `main` after A merges)

### Task B1: Admin auth module

**Files:**
- Create: `backend/middleware/adminAuth.js`
- Test: `backend/test/adminAuth.test.js` (pure; builds throwaway auth instances)

**Interfaces:**
- Produces: `createAdminAuth({ password, secret, ttlMs = 12*3600*1000, now = Date.now, loginLimiter }) -> { verifyPassword(given) -> boolean, issueToken() -> string, readToken(token) -> boolean, requireAdmin(req,res,next), login(req,res), logout(req,res), session(req,res) }`. `requireAdmin` passes when the `vp_admin` cookie holds a valid unexpired token **or** the `x-admin-password` header verifies; otherwise 401 `{error:'Admin authentication required'}`. It never reads `req.query` or `req.body`. `login` expects JSON `{password}`, sets the cookie (`HttpOnly; SameSite=Strict; Path=/api; Max-Age=43200`, plus `Secure` when `NODE_ENV === 'production'`), returns `{ok:true}`; 401 on a wrong password. `logout` clears the cookie. `session` -> 200 `{authed:true}` or 401. Cookie parsing is a small local function (no cookie-parser).

- [ ] **Step 1: Write the failing tests:** `verifyPassword` false for empty, `undefined`, wrong, and when the instance password is unset or empty; true for the right one. Token: issue then read true; flipped character false; expired (advance `now`) false; **a token minted by one instance is accepted by a second instance built with the same secret and rejected by one with a different secret** (nodemon restart case). `requireAdmin` with fake `req/res`: valid cookie passes; valid header passes; `?admin_password=<right>` and body `admin_password` -> 401; no credentials -> 401. `login`: wrong password -> 401 and no `Set-Cookie`; right password -> `Set-Cookie` containing `HttpOnly`, `SameSite=Strict`, `Path=/api`; the sixth consecutive failure from one IP -> 429 (inject a small limiter).
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** with `crypto`: SHA-256 both sides + `timingSafeEqual`; token = `<expiryMs>.<hex HMAC-SHA256(secret, expiryMs)>` verified with `timingSafeEqual`; if `secret` is unset, generate `randomBytes(32)` once and `console.warn` a fixed line (no values).
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(security): admin auth module (signed session cookie, constant-time password check)`.

### Task B2: Use it everywhere; startup guard

**Files:**
- Modify: `backend/routes/admin.js` (delete inline `authenticateAdmin`; mount `POST /login`, `POST /logout`, `GET /session` before the guard; `router.use(requireAdmin)`), `backend/routes/spotifyAuth.js` (use the shared factory; keep `createRouter(auth, {adminPassword, returnUrl})` working), `backend/app.js`, `backend/server.js` (guard)
- Test: `backend/test/adminLogin.test.js`; existing `artistMergeRoutes`, `enrichmentRoutes`, `platformLinksRoutes`, `spotifyAuthRoutes` tests must still pass unchanged

**Interfaces:** Consumes `createAdminAuth` (B1). `app.js` builds one default instance from `process.env.ADMIN_PASSWORD` / `ADMIN_SESSION_SECRET` and hands it to both routers. `server.js`: when `ENABLE_ADMIN === 'true'` and the password is missing or shorter than 12 characters, print a fixed error and `process.exit(1)` before listening.

- [ ] **Step 1: Write the failing tests** via `createApp({admin:true})` with throwaway env values: `POST /api/admin/login` wrong -> 401; right -> 200 and a cookie; with that cookie `GET /api/admin/session` -> 200 and `GET /api/admin/leads?status=new` -> 200; without it -> 401; `?admin_password=<right>` -> 401; logout then session -> 401 (client drops the cookie; assert the `Set-Cookie` clears it). A child-process test: `ENABLE_ADMIN=true ADMIN_PASSWORD=short node server.js` exits non-zero without listening.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the new file, the four existing route tests, then `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(security): one admin guard for admin and spotify-auth routes; login, logout, session routes; startup guard`.

### Task B3: `ENABLE_ADMIN` and localhost binding

**Files:**
- Modify: `backend/app.js` (lazy `require` of the admin and spotify-auth routers inside `if (admin)`), `backend/server.js` (`admin = process.env.ENABLE_ADMIN === 'true'`, `HOST` default `127.0.0.1`)
- Test: `backend/test/adminMount.test.js`

**Interfaces:** `createApp({admin:false})` mounts neither `/api/admin` nor `/api/spotify-auth` and never loads `services/curation.js`, `junkLyrics`, `bandcampLyrics`, `bandCheck`.

- [ ] **Step 1: Write the failing tests:** `createApp({admin:false})`: `GET /api/admin/session` -> 404, `POST /api/admin/login` -> 404, `GET /api/spotify-auth/status` -> 404, `GET /api/test` -> 200. A child-process check: `node -e "require('./app').createApp({admin:false}); console.log(Object.keys(require.cache).some(k => /services[\\/]curation\.js$/.test(k)))"` prints `false`; the same with `{admin:true}` prints `true`. `createApp({admin:true})` still serves `/api/admin/session` as 401.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** (move the admin-only `require`s out of module top level in `app.js`; `server.js` passes `host` to `listen`).
- [ ] **Step 4: Run** the file and `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(security): ENABLE_ADMIN switch, admin code not loaded when off, bind to localhost by default`.

### Task B4: Frontend login against the server; password removed from the frontend

**Files:**
- Modify: `frontend/src/api/adminApi.js`, `frontend/src/components/admin/AdminLayout.jsx`, `frontend/.env.example`, `backend/.env.example`
- Create: `frontend/scripts/checkBundle.js`; `frontend/package.json` script `check:bundle`

**Interfaces:**
- Produces in `adminApi.js`: `adminFetch(path, opts)` (same signature; `credentials: 'same-origin'`; no password header; on a 401 it dispatches `window` event `admin-unauthorized`), `adminLogin(password) -> Promise<boolean>`, `adminLogout()`, `adminSession() -> Promise<boolean>`. `ADMIN_PASSWORD` is no longer exported.
- `checkBundle.js`: reads `ADMIN_PASSWORD` from `../backend/.env`, scans `dist/assets/*.js`, prints only `ok` or `FAIL: password found in <file>` (never the value); exits non-zero on a hit or when the password cannot be read.

- [ ] **Step 1: Write the failing check.** With the current code, `npm run build && npm run check:bundle` -> FAIL (the password is in the bundle today). Create `checkBundle.js` and watch that failure first.
- [ ] **Step 2: Implement** the three API helpers; in `AdminLayout` call `adminSession()` on mount (so a reload keeps the login), use `adminLogin` for the form, `adminLogout` for Log out, and listen for `admin-unauthorized` to show the login form with the message "Your session ended. Log in again." (Review Focus 1). Remove `VITE_ADMIN_PASSWORD` from `.env.example` and the matching comment in `backend/.env.example`; add `ENABLE_ADMIN`, `ADMIN_SESSION_SECRET`, `HOST`, `CORS_ALLOWED_ORIGINS`, `TRUST_PROXY` (commented, no values).
- [ ] **Step 3: Verify:** the curator must first delete the `VITE_ADMIN_PASSWORD` line from `frontend/.env.local` (the assistant must not read or edit that file's values); then `cd frontend && npm run lint && npm run build && npm run check:bundle`. Expected: `ok`. Until the line is deleted the check can still fail because Vite loads it only when referenced; with the reference gone it must pass either way, which is the point of the test.
- [ ] **Step 4: Commit** `feat(security): server-side admin login; admin password no longer exists in the frontend`.

### Task B5: Launchers, proxy, docs, rotation, Part B gate

**Files:**
- Modify: `start-vegan-playlist.bat` (backend window command becomes `set ENABLE_ADMIN=true&& npm run dev`; nothing else changes), `frontend/vite.config.js` (proxy target `http://127.0.0.1:5000`), `README.md` (launcher note), `CLAUDE.md`, `docs/PROJECT_STATE.md`, `docs/PROJECT_PLAN.md`

- [ ] **Step 1: Edit** the files above (keep CRLF in the `.bat`).
- [ ] **Step 2: Run** `cd backend && npm test`, `cd frontend && npm run lint && npm run build && npm run check:bundle`.
- [ ] **Step 3: Rotation steps for the curator (write them in chat, exactly):** (1) `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` and paste the result as `ADMIN_SESSION_SECRET=` in `backend/.env`; (2) choose a new `ADMIN_PASSWORD` of 12 or more characters in `backend/.env`; (3) delete the `VITE_ADMIN_PASSWORD` line in `frontend/.env.local`; (4) run `stop-vegan-playlist.bat` then `start-vegan-playlist.bat`.
- [ ] **Step 4: Curator smoke (write the steps in chat):** after the rotation: open `/admin` -> login form; wrong password -> error; right password -> Dashboard; reload the page -> still logged in; save a file under `backend/` (or ask the assistant to touch one) so nodemon restarts, reload `/admin` -> still logged in; Log out -> login form; open `http://localhost:5000/api/admin/leads` directly -> 401; browse the public site; open the admin Songs and Artists areas; the Spotify card status loads.
- [ ] **Step 5: Commit** `feat(security): launcher enables admin, proxy to 127.0.0.1, Part B docs`; wait for "Merge", then `--no-ff` merge, commit, push.

---

## PART C - the data boundary (branch `session-security-c-data-boundary`, from `main` after B merges)

### Task C1: Table classification with a completeness test

**Files:**
- Create: `backend/database/dataBoundary.js`
- Test: `backend/test/dataBoundary.test.js` (reads `information_schema`; no fixtures)

**Interfaces:** Produces `PUBLIC_TABLES`, `PRIVATE_TABLES` (arrays of table names), `INSERT_ONLY = ['song_submissions']`, and `HIDDEN_COLUMNS = { songs: [...], artists: [...] }` (columns the web role gets no SELECT on; initial list: `songs.your_review`, `songs.inclusion_notes`, `songs.status_notes`, `songs.manual_data`; `artists.discography_review_notes`, `artists.vegan_stance`, `artists.no_advocacy_notes_needed`; the smoke in C3 corrects it).

- [ ] **Step 1: Write the failing test:** every table in schema `public` is in exactly one of the two lists; the lists do not overlap; `song_lyrics`, `song_audio_transcripts`, `manual_songs`, `song_submissions` and `artist_enrichment_proposals` are PRIVATE; each `HIDDEN_COLUMNS` entry names a real column.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** with the classification from the spec (PUBLIC: `albums, artists, artist_members, playlist_songs, playlists, song_artists, song_audio_analysis, song_coordinates, song_embeddings, song_lyric_analysis, song_platform_links, song_sample_sources, songs, youtube_videos`; PRIVATE: the other tables listed in the spec; the builder classifies `categories`, `song_categories`, `manual_categorizations`, `manual_audio_features`, `protected_fields` after a `Grep` for each name in `routes/` and `services/`: public if a public route reads it, else private).
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(security): classify every table as public or private, test-enforced`.

### Task C2: Role SQL generator and pool config

**Files:**
- Create: `backend/scripts/webRoleSql.js`
- Modify: `backend/database/db.js`
- Test: `backend/test/webRoleSql.test.js`, `backend/test/poolConfig.test.js` (pure)

**Interfaces:**
- Produces: `buildWebRoleSql() -> string` (CREATE ROLE `vegan_playlist_web` LOGIN with the password taken from a psql variable `:'web_password'`, `REVOKE ALL` on all tables, column-list `GRANT SELECT` on `songs` and `artists` excluding `HIDDEN_COLUMNS`, table `GRANT SELECT` on the other public tables, `GRANT INSERT` on `song_submissions` plus `USAGE` on its id sequence, `ALTER ROLE ... SET statement_timeout = '15s'`); `node backend/scripts/webRoleSql.js` prints it. `poolConfig(env) -> pg PoolConfig`: same fields as today; `ssl: { rejectUnauthorized: true }` when `env.DB_SSL === 'true'`; `statement_timeout` from `env.DB_STATEMENT_TIMEOUT_MS` when a positive integer; `db.js` calls `new Pool(poolConfig(process.env))`.

- [ ] **Step 1: Write the failing tests.** SQL: contains a `GRANT SELECT` for every public table, no private table name in any GRANT except `song_submissions` INSERT, no `SELECT` listing of any hidden column, contains `statement_timeout`, contains `:'web_password'` and no literal password. Config: default env gives no `ssl` and no timeout; `DB_SSL=true` gives `rejectUnauthorized: true`; `DB_STATEMENT_TIMEOUT_MS=15000` sets it; `abc` and `-1` are ignored.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** both files and `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(security): least-privilege role SQL generator and env-driven pool config`.

### Task C3: Public smoke as the restricted role

**Files:**
- Create: `backend/scripts/publicSmoke.js`; `backend/package.json` script `smoke:public`

**Interfaces:** `node scripts/publicSmoke.js` reads `WEB_DB_USER` and `WEB_DB_PASSWORD` from `backend/.env`, sets `DB_USER`/`DB_PASSWORD` from them **before** requiring the pool, starts `createApp({admin:false})` on an ephemeral port, discovers live ids by querying through that role, and requests: `/api/test`, `/api/spotify/{db-stats,songs/featured,songs/:id,search?limit=5,filter-options,browse-facets,artist-filter-options,artists/search,artists/:id}`, `/api/playlists`, `/api/playlists/:id` (if any), `/api/youtube/songs/:id/videos`, `/api/youtube/songs/:id/video/primary`, `/api/analysis/{facets,codebook,explore/points,song/:id,songs/:id/similar}`, `/api/analytics/dataset`, `/api/content/about`, `/api/stories`, a POST to `/api/submissions/submit` with a `ZZZSMOKE` title (then reports that the row exists only if it can be read back as the admin pool; it deletes it using the normal `DB_*` pool). It asserts every GET is 2xx, `/api/admin/session` is 404, and `SELECT 1 FROM song_lyrics LIMIT 1` as the web role fails with a permission error. Prints a pass/fail line per route; never prints credentials.

- [ ] **Step 1: Ask the curator to create the role locally** (security-sensitive action; the assistant does not do it): run `node backend/scripts/webRoleSql.js > <scratchpad>/web_role.sql`, then give the curator the exact `psql -v web_password=<their choice> -f web_role.sql` command; the curator adds `WEB_DB_USER=vegan_playlist_web` and `WEB_DB_PASSWORD=<their choice>` to `backend/.env`.
- [ ] **Step 2: Run** `cd backend && npm run smoke:public`. Expected first run: FAIL on any route needing a table or column the role lacks. Each failure is a decision: widen `PUBLIC_TABLES` or `HIDDEN_COLUMNS` (and rerun C1/C2 tests), or fix the route if it reads something it should not. Repeat until the smoke passes.
- [ ] **Step 3: Commit** `feat(security): public smoke script proves the restricted role can serve every public route and cannot read lyrics`.

### Task C4: Snapshot tooling and the publish routine

**Files:**
- Create: `backend/scripts/snapshotCommand.js`, `backend/scripts/verifySnapshot.js`, `docs/PUBLISH_SNAPSHOT.md`
- Test: `backend/test/snapshotTools.test.js` (pure parts)

**Interfaces:** `buildDumpCommand({dbName, user, outFile}) -> string` (a `pg_dump` command with one `--exclude-table-data=<t>` per PRIVATE table, so their structure is kept and rows are not); `findViolations(counts) -> string[]` (names private tables other than `song_submissions` whose row count is above zero). `verifySnapshot.js` reads `SNAPSHOT_DB_URL` from the environment, counts rows in each private table, prints the violations or `clean`, and exits non-zero on any violation. Neither script prints credentials.

- [ ] **Step 1: Write the failing tests:** the command contains `--exclude-table-data=song_lyrics`, `...=song_audio_transcripts`, `...=manual_songs`, `...=song_submissions` and none for a public table; `findViolations({song_lyrics: 1, song_submissions: 3, leads: 0})` -> `['song_lyrics']`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** the helpers and the two scripts.
- [ ] **Step 4: Write `docs/PUBLISH_SNAPSHOT.md`** in plain language for the curator: local = live on the PC; the hosted site is a snapshot; the publish routine in numbered steps (dump with the printed command, load into the hosted database, run `verifySnapshot`, deploy the build, check the live site); what is not in the snapshot and why; the open item about live submissions; the Phase 5.2 notes from the spec (CSP hosts, `CORS_ALLOWED_ORIGINS`, `TRUST_PROXY`, `HOST=0.0.0.0`, `DB_SSL=true`, `DB_STATEMENT_TIMEOUT_MS=15000`, the web role as the app's `DB_USER`).
- [ ] **Step 5: Run** the test file and `npm test`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(security): snapshot dump command, snapshot verifier, publish routine doc`.

### Task C5: Part C docs and gate

**Files:** Modify `CLAUDE.md` (database section: boundary list, role, smoke, snapshot; env vars), `docs/PROJECT_STATE.md`, `docs/PROJECT_PLAN.md` (Phase 5 note that security prerequisites are done and what remains: hosting, CSP, submissions bring-back).

- [ ] **Step 1: Run** the full backend suite, `npm run smoke:public`, frontend lint, build, `check:bundle`.
- [ ] **Step 2: Curator smoke (write the steps in chat):** launch as normal; admin and public site behave as before; run `npm run smoke:public` and read the result; read `docs/PUBLISH_SNAPSHOT.md` and say whether the routine matches what they expect.
- [ ] **Step 3: Final whole-branch review** of Parts A to C together (fresh reviewer on the most capable model if the curator has chosen subagents; otherwise a self-review stated as such), fix Critical and Important findings with a failing test first.
- [ ] **Step 4: Commit** `docs(security): Part C docs`; wait for "Merge", then `--no-ff` merge, commit, push.
