# Public Suggestions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Visitors can send five kinds of suggestion from the live site; they wait in an insert-only hosted table, reach the curator's local Inbox only through a pull the curator runs, and a snapshot cannot be published before that pull.

**Architecture:** A hardened public route (`routes/suggestions.js`, six layers) inserts into `visitor_suggestions` (the live role can only insert and count). A local pull script imports rows (new songs into the existing `song_submissions`, the rest into new `suggestion_reports`) then deletes them from the host. The dump excludes the table entirely and a publish gate stamp is required to print the dump command. The Inbox gets a Reports queue that only links into the song or artist page.

**Tech Stack:** Node/Express + PostgreSQL (`node:test`, `pg`, `express-rate-limit`), React/Vite (pure helpers tested with `node --test`), Cloudflare Turnstile (server verify via injected `fetch`).

**Spec:** `docs/superpowers/specs/2026-12-16-public-suggestions-design.md`

## Global Constraints

- Visitor text is plain text everywhere: never HTML, never fetched by a server, never given to a model; links shown only when `isSafeHttpUrl`, with `rel="noopener noreferrer nofollow"`. No `innerHTML` / `dangerouslySetInnerHTML`.
- No email, name, IP or user agent is stored. Public replies carry nothing but `{ ok: true }` on success; errors use fixed text (never `error.message`, enforced by `test/publicInput.test.js`).
- Hosted roles: live role `vegan_playlist_web` gets `INSERT` and `SELECT (id)` on `visitor_suggestions` and nothing else new; `vegan_playlist_pull` gets `SELECT` and `DELETE` on that table only. Pull credentials live only in the curator's `backend/.env` (`SUGGESTIONS_PULL_DB_*`).
- No foreign keys on `visitor_suggestions` (a snapshot restore drops and recreates `songs`/`artists`).
- Nothing a visitor sends changes `songs` or `artists`: Reports have Done / Dismiss (status only) and links.
- Caps: 5 per hour per address (the existing `submit` limiter), `DAILY_CAP = 200` per UTC day, `WAITING_CAP = 500` rows; form token valid 4 s to 2 h after issue; Turnstile verify timeout 5 s and fails closed; `note` 500, `link` / `evidence_url` 300, titles and names 200, publish stamp valid 60 minutes.
- Switches: the route mounts only when `SUGGESTIONS_ENABLED` is exactly `true`; with it on the server refuses to start unless `TURNSTILE_SECRET`, `TURNSTILE_SITE_KEY` and `SUGGESTIONS_SIGNING_SECRET` (32+ characters) are set.
- Admin UI standard `docs/ADMIN_UI.md`; design tokens only; public pages phone-first (single column below 560 px).
- Backend test files each take a unique fixture sentinel (`ZZZSGV`, `ZZZSGG`, `ZZZSGS`, `ZZZSGR`, `ZZZSGP`, `ZZZSGT`, `ZZZSGQ`); DB tests clean up by prefix. Tests never touch the network (Turnstile `fetch` is injected).
- Repo files are CRLF: edit existing files per hunk (or a Python read/replace/write preserving line endings); new files may be LF. Commit trailer: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Hostile input:** forged `song_id` / `artist_id`, unknown kind or field, HTML and `<script>` text, control characters, a `javascript:` link, oversize text, non-string values: 400 or dropped, never stored, never a 500 (Tasks 2, 5, 6).
2. **Bot paths:** a filled honeypot answers success and writes no row; a missing, forged, too-young or expired token; Turnstile saying no, rejecting, or hanging past 5 s; both caps: all refused with no row and nothing echoed (Tasks 3, 5).
3. **Losing or duplicating a suggestion:** a crash between the local commit and the hosted delete; a second pull; a dry run; the gate with an unreachable host, a missing credential or a leftover row; a stale or missing stamp (Tasks 6, 7).
4. **Privilege creep:** the live role reading, updating or deleting a visitor row; the pull role touching any other table; the dump keeping the table's structure (Tasks 1, 7, 8).
5. **Reports changing the catalogue:** Done / Dismiss touching anything but `status`; a row carrying free text from the visitor into a "current value"; a second Done on the same row (Task 9).

---

### Task 1: Tables, boundary and role SQL

**Files:**
- Create: `backend/database/migrations/034_visitor_suggestions.sql` (the hosted table only: run on the host AND locally), `backend/database/migrations/035_suggestion_reports.sql` (local only), `backend/scripts/pullRoleSql.js`, `backend/test/suggestionBoundary.test.js` (sentinel `ZZZSGV`)
- Modify: `backend/database/dataBoundary.js`, `backend/scripts/webRoleSql.js`, `backend/test/dataBoundary.test.js`

**Interfaces:**
- Produces: table `visitor_suggestions(id serial PK, kind text NOT NULL CHECK kind IN ('new_song','broken_link','song_details','artist_details','vegan_stance'), song_id int, artist_id int, title text, artist_name text, album text, release_year int, field text, link text, evidence_url text, note text, created_at timestamptz NOT NULL DEFAULT now())` with `CHECK (char_length(...))` caps matching Global Constraints and no foreign keys; table `suggestion_reports(id serial PK, hosted_id int NOT NULL UNIQUE, kind, song_id, artist_id, field, note, link, evidence_url, status text NOT NULL DEFAULT 'pending' CHECK IN ('pending','done','dismissed'), created_at timestamptz, pulled_at timestamptz NOT NULL DEFAULT now())`; `ALTER TABLE song_submissions ADD COLUMN hosted_suggestion_id integer UNIQUE`. `dataBoundary`: `INSERT_ONLY = ['visitor_suggestions']`, both new tables added to `PRIVATE_TABLES`. `pullRoleSql.js` exports `PULL_ROLE = 'vegan_playlist_pull'` and `buildPullRoleSql()`; `webRoleSql.buildWebRoleSql()` additionally emits `GRANT SELECT (id) ON visitor_suggestions`.

- [ ] **Step 1: Failing tests.** `dataBoundary.test.js`: replace `assert.deepStrictEqual(INSERT_ONLY, [])` with `['visitor_suggestions']` (still a subset of `PRIVATE_TABLES`; every database table still classified). `suggestionBoundary.test.js`: `buildWebRoleSql()` contains `GRANT INSERT ON visitor_suggestions`, `GRANT SELECT (id) ON visitor_suggestions`, a sequence `USAGE` grant, and no `UPDATE` / `DELETE` / `SELECT ON visitor_suggestions`; `buildPullRoleSql()` creates `vegan_playlist_pull` from a psql variable (`:'pull_password'`, no literal password), revokes everything first, and grants exactly `SELECT, DELETE ON visitor_suggestions`; the migration inserts: a row with an unknown `kind` and a 501-character `note` each violate a CHECK (insert inside a transaction that is rolled back).
- [ ] **Step 2: Run RED.** `cd backend && node --test test/dataBoundary.test.js test/suggestionBoundary.test.js` - Expected: FAIL.
- [ ] **Step 3: Implement** the two migrations (apply both to the local dev database with `psql`), the boundary lists, the `webRoleSql` addition and `pullRoleSql.js` (CLI prints the SQL like `webRoleSql.js`).
- [ ] **Step 4: Run GREEN**, same command plus `node --test test/lyrics_privacy.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** the new and changed files with message `feat(suggestions): visitor_suggestions table, boundary and role SQL`.

### Task 2: The validator

**Files:**
- Create: `backend/utils/suggestionInput.js`, `backend/test/suggestionInput.test.js`

**Interfaces:**
- Produces: `KINDS` (the five ids), `FIELD_CHOICES` (`Map` kind -> allowed `field` values: `broken_link`: `spotify|video|apple_music|deezer|tidal|other`; `song_details`: `title|artist|album|year|genre|language|other`; `artist_details`: `country|formed_year|members|website|other`; `vegan_stance`: `band_vegan|members_vegan|not_vegan|other`; `new_song`: none) and `validateSuggestion(body) -> { ok: true, value } | { ok: false, error }`. `value` = `{ kind, song_id, artist_id, title, artist_name, album, release_year, field, link, evidence_url, note }`, strings trimmed with control characters (`\u0000-\u001f`, `\u007f`) removed, blank optional fields `null`, ids positive safe integers via `parseId`, `release_year` 1000-2100 or null, unknown keys ignored, `error` text safe to show. Required per kind: `new_song` title + artist_name; `broken_link` song_id + field; `song_details` song_id + field + note; `artist_details` artist_id + field + note; `vegan_stance` artist_id + field + **evidence_url**. Fields a kind does not use come back `null`.

- [ ] **Step 1: Failing tests** (sentinel-free, pure): each kind valid with its minimum; each missing required item gives `ok: false`; unknown `kind`, a `field` not in the kind's list, `song_id` of `'12abc'`, `0`, `-1`, `1.5`, `[]`, an object; non-string `note`; `note` of 501 characters; `link` of `javascript:alert(1)`, `data:...`, `ftp://x`, 301 characters; `'<script>x</script>'` kept as the literal text (escaping is the renderer's job); control characters stripped (`'a\u0000b\u0007c'` -> `'abc'`); a body that is `null` / a string / an array; extra keys (`is_admin`, `status`, `created_at`) absent from `value`; `release_year` `'1999'` -> 1999, `'abcd'` and `3000` rejected.
- [ ] **Step 2: Run RED**, `cd backend && node --test test/suggestionInput.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** it, reusing `isSafeHttpUrl` and `parseId`; one table of per-kind rules, not five copies.
- [ ] **Step 4: Run GREEN.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(suggestions): input validator for the five kinds`.

### Task 3: Bot-check guards

**Files:**
- Create: `backend/services/suggestionGuards.js`, `backend/test/suggestionGuards.test.js` (sentinel `ZZZSGG` unused: pure)

**Interfaces:**
- Produces: `issueFormToken(secret, nowMs) -> string` (`<ms>.<hex HMAC-SHA256>`); `checkFormToken(secret, token, nowMs, { minMs = 4000, maxMs = 7200000 } = {}) -> { ok: true } | { ok: false, reason: 'bad' | 'young' | 'old' }` (constant-time compare, any non-string or malformed token is `bad`); `verifyTurnstile({ secret, token, fetchImpl = fetch, timeoutMs = 5000 }) -> Promise<boolean>` POSTing form fields `secret` and `response` to `https://challenges.cloudflare.com/turnstile/v0/siteverify`, true only for `success === true`, **false on any non-200, bad JSON, thrown error or timeout**, and an empty or non-string token without calling `fetchImpl`; `makeDailyCounter(nowFn) -> { take(cap) -> boolean }` counting per UTC day (resets at midnight, `take` is false once `cap` is reached).

- [ ] **Step 1: Failing tests:** token round trip ok after 4 s and before 2 h; `young` at 3.9 s; `old` at 2 h + 1 ms; a flipped character, a token signed with another secret, `''`, `null`, `'x.y.z'` are `bad`; `verifyTurnstile` with an injected `fetch`: success true; `{success:false}`; 500; non-JSON; a rejecting fetch; a fetch that never resolves (use `timeoutMs: 20`); empty token -> false and `fetch` not called; the request body carries the secret and token and **neither appears in any thrown error or console output** (spy on `console.error`); daily counter allows exactly `cap` then refuses, and allows again when the injected clock crosses UTC midnight.
- [ ] **Step 2: Run RED** `node --test test/suggestionGuards.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** with `crypto.createHmac` / `timingSafeEqual` and `AbortController`.
- [ ] **Step 4: Run GREEN.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(suggestions): form token, Turnstile verify and daily counter`.

### Task 4: The store

**Files:**
- Create: `backend/services/suggestions.js`, `backend/test/suggestionStore.test.js` (sentinel `ZZZSGS`)

**Interfaces:**
- Consumes: `validateSuggestion` value shape (Task 2); `isLive` from `services/liveSongs.js`.
- Produces: `insertSuggestion(db, value) -> Promise<void>` (one parameterised INSERT of exactly the value's columns, nothing returned); `waitingCount(db) -> Promise<number>` (`SELECT count(*)` from `visitor_suggestions`); `targetExists(db, value) -> Promise<boolean>` (a song target must be `isLive`; an artist target must exist and have at least one live song; `new_song` needs no target; a value with both ids is false); `findExistingSong(db, title, artistName) -> Promise<number | null>` (the fuzzy title/artist match lifted unchanged from the old `routes/submissions.js`, returns the best live-first song id).

- [ ] **Step 1: Failing tests:** insert then read back the sentinel row with all columns; `waitingCount` rises by one; `targetExists` true for a live sentinel song and for an artist with one live song, false for a pending / unpublished song, an artist whose only song is unpublished, a missing id; `findExistingSong` finds an exact title+artist, a ` - 2011 Remaster` variant, returns null for no match and treats `%` and `_` in the title literally.
- [ ] **Step 2: Run RED** `node --test test/suggestionStore.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run GREEN.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(suggestions): store, target check and catalogue match`.

### Task 5: The route, the switch and the old route removed

**Files:**
- Create: `backend/routes/suggestions.js`, `backend/test/suggestionRoutes.test.js` (sentinel `ZZZSGR`)
- Modify: `backend/app.js`, `backend/server.js`, `backend/.env.example`, `start-vegan-playlist.bat` (remove `set SUBMISSIONS_ENABLED=true&&`), `backend/test/publicInput.test.js` (scan the new router for `error.message`)
- Delete: `backend/routes/submissions.js`, `backend/test/submissions.test.js`, `backend/test/submissionsRoute.test.js`, `backend/test/submissionsSwitch.test.js`

**Interfaces:**
- Consumes: Tasks 2-4. The `submit` limiter from `makeLimiters`.
- Produces: `createSuggestionsRouter({ db, fetchImpl = fetch, now = Date.now, env = process.env, caps = { daily: 200, waiting: 500 } }) -> express.Router` with `GET /status` -> `{ enabled: true, siteKey }`, `GET /start` -> `{ token }`, `POST /` -> `200 { ok: true }`. `createApp({ admin, suggestions, limits })`: `suggestions` is falsy (off) or an options object passed to `createSuggestionsRouter` (`{}` = defaults from env); when off, `GET /api/suggestions/status` still answers `{ enabled: false }` and `POST /api/suggestions` is 404. The `submissions` option and `/api/submissions/*` are gone. `server.js`: `SUGGESTIONS_ENABLED === 'true'` -> `{}` and the startup refusal in Global Constraints (fixed text, nothing echoed).
- Order inside `POST /`: validate -> honeypot (`website` non-empty -> `200 {ok:true}`, no row) -> `checkFormToken` -> `verifyTurnstile` (token in `cf_turnstile_response`) -> daily counter `take` -> `waitingCount` against the cap -> `targetExists` -> `insertSuggestion`. Failures: validation text as is (400); token and Turnstile `400 { error: 'Please reload the page and try again.' }`; cap `503 { error: 'Suggestions are paused, please try again later.' }`; missing target `400 { error: 'That song or artist could not be found.' }`.

- [ ] **Step 1: Failing tests** (build the app with `createApp({ admin: false, suggestions: { db: pool, fetchImpl, now, env: { TURNSTILE_SECRET, TURNSTILE_SITE_KEY, SUGGESTIONS_SIGNING_SECRET } , caps } })`; clean `visitor_suggestions` rows whose `title` / `note` start with the sentinel): a good request stores one row and replies exactly `{ ok: true }`; the filled honeypot replies `200 { ok: true }` and stores nothing; token missing / forged / issued 1 s ago / issued 3 h ago -> 400, no row; Turnstile `false`, a rejecting fetch and a hanging fetch -> 400, no row; the daily cap of 2 refuses the third with 503; a waiting cap of 1 refuses the next with 503; a `song_id` for a pending song -> 400; a stance suggestion with no evidence link -> 400; an HTML note is stored as the literal text; the response and any 4xx / 5xx body never contain the secret, the token or `error.message`; the sixth request in an hour from one address is 429 (override `limits.submit.max`); with `suggestions: false` `POST /api/suggestions` is 404 and status says `{ enabled: false }`; a forced database error answers `500 { error: 'Server error' }` and logs no SQL (spy on `console.error`).
- [ ] **Step 2: Run RED** `node --test test/suggestionRoutes.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** the router, wire `app.js` / `server.js`, delete the four old files, add the `.env.example` lines (Cloudflare's published test keys as comments), extend `publicInput.test.js`.
- [ ] **Step 4: Run GREEN**, then the whole backend suite `cd backend && npm test` (old submissions tests are gone; report the count). Expected: all pass.
- [ ] **Step 5: Commit** `feat(suggestions): hardened public route, SUGGESTIONS_ENABLED switch, old submit route removed`.

### Task 6: The pull

**Files:**
- Create: `backend/services/suggestionPull.js`, `backend/scripts/pullSuggestions.js`, `backend/test/suggestionPull.test.js` (sentinel `ZZZSGP`)

**Interfaces:**
- Consumes: `validateSuggestion`, `findExistingSong`.
- Produces: `pullSuggestions({ hosted, local, dryRun = false, maxRows = 1000 }) -> Promise<{ imported: { [kind]: number }, alreadyImported: number, dropped: number, deleted: number, dryRun: boolean }>` where `hosted` and `local` are `pg` pools. Reads `visitor_suggestions` ordered by id (limit `maxRows`), re-validates each row (a row that fails is `dropped`), then in ONE local transaction inserts `new_song` rows into `song_submissions` (`song_title`, `artist_name`, `album_name`, `release_year`, `youtube_url` = link, `submission_reason` = note, `existing_song_id` = `findExistingSong`, `hosted_suggestion_id`) and the other kinds into `suggestion_reports` (`hosted_id`), both `ON CONFLICT DO NOTHING` on the hosted id; commits; **only then** `DELETE FROM visitor_suggestions WHERE id = ANY($1)` for every processed id (imported, already imported and dropped). `dryRun` writes and deletes nothing. The CLI builds the hosted pool from `SUGGESTIONS_PULL_DB_HOST|PORT|NAME|USER|PASSWORD|SSL` via `poolConfig`, the local pool from `db.js`, supports `--dry-run`, prints counts by kind, never prints a row's text or a credential.

- [ ] **Step 1: Failing tests** (use the one test database as both `hosted` and `local`, sentinel text in each row, cleanup of all three tables by sentinel): a mixed batch imports each kind to the right table and deletes the hosted rows; a second run imports 0; a crash simulated by a wrapper pool whose hosted `DELETE` throws leaves the local rows in place, keeps the hosted rows, and the rerun imports 0 new and deletes them (no duplicate, no loss); a malformed hosted row (kind forged by direct SQL bypassing the CHECK is impossible, so use a `link` of `javascript:x`) is dropped, counted and deleted; `dryRun` leaves all three tables unchanged; `maxRows: 2` pulls two; imported `new_song` rows carry `existing_song_id` for a catalogue match and show in `inbox.listInbox`; imported text is byte-identical to the row (no HTML escaping at rest).
- [ ] **Step 2: Run RED** `node --test test/suggestionPull.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** both files.
- [ ] **Step 4: Run GREEN**, then `node --test test/inbox.test.js test/staging.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(suggestions): pull script (import first, delete after commit)`.

### Task 7: The publish gate and the dump lock

**Files:**
- Create: `backend/services/publishGate.js`, `backend/scripts/publishGate.js`, `backend/test/publishGate.test.js` (sentinel `ZZZSGT`, pure plus the test database)
- Modify: `backend/scripts/snapshotCommand.js`, `backend/test/snapshotCommand.test.js` (existing), `.gitignore` (add `backend/.publish-clear.json`)

**Interfaces:**
- Consumes: `pullSuggestions`.
- Produces: `runGate({ hosted, local, now = Date.now, stampPath, pull = pullSuggestions }) -> Promise<{ ok: true, clearedAt } | { ok: false, reason }>` (runs the pull, then `SELECT count(*)` on the hosted table; ok only at zero, then writes `{ clearedAt: <ISO> }` to `stampPath`; any thrown error, an unreachable host or a count above zero is `{ ok: false, reason }` with fixed wording and **no stamp written**, and an existing old stamp is removed on failure); `isStampFresh(stamp, now, maxMs = 3600000) -> boolean` (false for a missing, malformed, future-dated or older-than-60-minutes stamp); `readStamp(stampPath) -> object | null`. `buildDumpCommand` additionally emits `--exclude-table=<t>` for every `INSERT_ONLY` table and no `--exclude-table-data` for it. The `snapshotCommand.js` CLI refuses (exit 1, message "Run the publish gate first: node scripts/publishGate.js") unless `isStampFresh(readStamp(...))`.

- [ ] **Step 1: Failing tests:** gate ok with an empty hosted table writes a fresh stamp; a hosted row left by a pull stub that imports nothing -> not ok, no stamp; a pull stub that throws -> not ok, no stamp, an older stamp deleted; `isStampFresh` at 59 min true, 61 min false, `null`, `{}`, `{clearedAt:'x'}`, a future time all false; `buildDumpCommand` output contains `--exclude-table=visitor_suggestions`, does NOT contain `--exclude-table-data=visitor_suggestions`, still contains `--exclude-table-data=song_lyrics`; the CLI refuses with no stamp and with an expired stamp (spawn `node scripts/snapshotCommand.js` with a temp stamp path via an env var `PUBLISH_STAMP_PATH`) and prints the command with a fresh one.
- [ ] **Step 2: Run RED** `node --test test/publishGate.test.js test/snapshotCommand.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** the service, the gate CLI (`SUGGESTIONS_PULL_DB_*` via the same builder the pull CLI uses; export it from `services/suggestionPull.js` rather than copying) and the `snapshotCommand` changes.
- [ ] **Step 4: Run GREEN**, same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(suggestions): publish gate and the dump excludes the suggestions table`.

### Task 8: verifySnapshot and the public smoke

**Files:**
- Modify: `backend/scripts/verifySnapshot.js`, `backend/scripts/publicSmoke.js`, `backend/test/verifySnapshot.test.js` (existing)

**Interfaces:**
- Produces: `privilegeTargets().tables` excludes `INSERT_ONLY` tables; new pure `findInsertOnlyProblems(facts)` where `facts[table] = { exists, insert, selectId, selectOther, update, delete, truncate }` (booleans; anything not exactly as required, including a missing answer, is a problem and the check fails closed): required `exists && insert && selectId && !selectOther && !update && !delete && !truncate`; new pure `findPullRoleProblems(facts)` where `facts = { exists, tables: { name: { select, insert, update, delete } } }`: the pull role must exist, have `select` and `delete` on `visitor_suggestions` and **nothing** on any other table. The CLI gathers the facts with `has_table_privilege` / `has_column_privilege` and fails with the names of the problems.

- [ ] **Step 1: Failing tests:** `findInsertOnlyProblems` returns `[]` for the exact required shape and names the table for each of: missing table, can't insert, can select another column, can update, can delete, can truncate, an empty facts object; `findPullRoleProblems` returns `[]` for the exact shape and a problem for a missing role, a missing delete, and any privilege on `songs`; `findViolations` no longer flags rows in `visitor_suggestions`; `privilegeTargets().tables` does not contain it.
- [ ] **Step 2: Run RED** `node --test test/verifySnapshot.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** the helpers and CLI wiring. In `publicSmoke.js` replace the old "submit is 404" check with: `POST /api/suggestions` is 404 on the public-only app (suggestions off); as the live role, inside a transaction rolled back, an `INSERT` into `visitor_suggestions` succeeds and `SELECT count(*)` works; `expectDenied` for `SELECT note FROM visitor_suggestions`, `UPDATE visitor_suggestions SET note = 'x'`, `DELETE FROM visitor_suggestions`.
- [ ] **Step 4: Run GREEN**, then re-run the role SQL on the local database (`node scripts/webRoleSql.js | psql ...` per `docs/PUBLISH_SNAPSHOT.md`) and `cd backend && npm run smoke:public`. Expected: tests pass, smoke ends `Public smoke passed.`.
- [ ] **Step 5: Commit** `feat(suggestions): verifySnapshot and public smoke cover the insert-only table and pull role`.

### Task 9: Reports backend

**Files:**
- Create: `backend/services/suggestionReports.js`, `backend/test/suggestionReports.test.js` (sentinel `ZZZSGQ`)
- Modify: `backend/routes/admin.js` (after the inbox routes), `backend/services/curation.js` (`out.reports` pending count next to `out.inbox`), `backend/services/overview.js` if it needs the key

**Interfaces:**
- Produces: `listReports(db) -> Promise<Row[]>` pending rows oldest first, each **exactly** `{ id, kind, field, note, link, evidence_url, created_at, target: { type: 'song' | 'artist', id, name } | null, current: string | null }` where `current` is read server-side from an allow-listed `Map` (`kind:field` -> one column or joined value: song `title`, `artist` (credited names), `album`, `year`, `genre`, `language`; artist `country`, `formed_year`, `website`, `members` (member names, comma-joined), and for `vegan_stance` the stored `artists.vegan_stance` text; `other` and `spotify|video|...` link fields show `null`) and never contains visitor text; `setReportStatus(db, id, status: 'done' | 'dismissed') -> Promise<void>` changing only `status` of a PENDING row, else `coded('NOT_PENDING')` / `coded('NOT_FOUND')` (same codes as `services/inbox.js`); `reportCounts(db) -> { pending }`. Routes `GET /api/admin/curation/reports`, `POST /api/admin/curation/reports/:id/done`, `POST .../dismiss`, errors through `inboxError`.

- [ ] **Step 1: Failing tests** (sentinel artist, song, report rows): a pending report lists with the target name and the current value of its field; a report whose song was deleted lists with `target: null`; row keys are exactly the listed set (`assert.deepEqual(Object.keys(row).sort(), [...])`); visitor note text never appears in `current`; Done sets `done` and changes no `songs` / `artists` column (snapshot the sentinel rows before and after); a second Done is `NOT_PENDING`; an unknown id is `NOT_FOUND`; routes need the admin header (401 without) and `done` answers 200; `curation.counts` carries `reports`.
- [ ] **Step 2: Run RED** `node --test test/suggestionReports.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run GREEN**, then `node --test test/curationCounts.test.js test/overview.test.js` (the existing files that cover those; use the actual names found with `ls test | grep -i -E "counts|overview"`). Expected: PASS.
- [ ] **Step 5: Commit** `feat(suggestions): Reports service and admin routes (status only, links only)`.

### Task 10: Reports in the admin

**Files:**
- Create: `frontend/src/components/admin/ReportsList.jsx`, `frontend/src/utils/reportsModel.js`, `frontend/src/utils/reportsModel.test.js`
- Modify: `frontend/src/components/admin/QueueRail.jsx` (Capture group gets `['reports', 'Reports', false]`), `frontend/src/components/admin/SongsArea.jsx` (`'reports'` is a known queue rendering `ReportsList`), `frontend/src/utils/dashboardModel.js` (`['reports', 'Reports']` in the Songs rows), `frontend/src/styles/admin.css` (only if a rule is missing)

**Interfaces:**
- Produces: `reportsModel.js`: `KIND_LABELS` (`Map` kind -> label), `targetLink(report) -> { to, state } | null` (`/admin/song/:id` or `/admin/artist/:id`, `state: { backTo: '/admin/songs?queue=reports', backLabel: 'Back to Reports' }`), `safeLink(url) -> string | null` (http(s) only), `fieldLabel(kind, field)`. `ReportsList` default export (props: none; loads `GET /api/admin/curation/reports`, posts Done / Dismiss, reloads and refreshes counts via the existing counts reload the `SongsArea` passes as `onChanged`).

- [ ] **Step 1: Failing tests** (`reportsModel.test.js`): labels for all five kinds; `targetLink` for a song, an artist and a null target; `safeLink('javascript:alert(1)')` and `'data:x'` -> `null`, `'https://a.example/x'` unchanged; `fieldLabel` for a known and an unknown field (falls back to the raw text, never throws, never reads an inherited property: `fieldLabel('song_details', 'constructor')`).
- [ ] **Step 2: Run RED** `cd frontend && node --test src/utils/reportsModel.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** the model, then `ReportsList.jsx` as the shared `.adm-*` table: kind pill, target link (a `Link`), "Site says: <current>" in a quiet line, the visitor's note as plain text, the evidence or other link as an `<a rel="noopener noreferrer nofollow" target="_blank">` only when `safeLink`, and **Done** / **Dismiss** buttons; empty state `Nothing waiting.`; error line with Reload. Wire the rail, `SongsArea` and `dashboardModel`.
- [ ] **Step 4: Run GREEN** `node --test`, `npm run lint` (0 errors), `npm run build`. Then a browser check in the throwaway mock harness (see memory `admin-ui-mock-harness-review`, port 5199; stop only your own process): rows, links, Done reloads, Back from a target page returns to Reports. Expected: all pass; report what you saw.
- [ ] **Step 5: Commit** `feat(suggestions): Reports queue in the admin Inbox area`.

### Task 11: The public Suggest page

**Files:**
- Create: `frontend/src/pages/SuggestPage.jsx`, `frontend/src/utils/suggestForm.js`, `frontend/src/utils/suggestForm.test.js`, `frontend/src/utils/turnstile.js`, `frontend/src/components/useSuggestionsStatus.js`
- Modify: `frontend/src/App.jsx` (route `/suggest`, `/submit` redirects to it), `frontend/src/components/NavigationMenu.jsx`, `frontend/src/pages/SongDetailPage.jsx`, `frontend/src/components/ArtistDetailPage.jsx`, `frontend/src/styles/components.css`, `frontend/src/noInnerHtml.test.js` (or the existing guard test) to scan the new files
- Delete: `frontend/src/components/SongSubmissionForm.jsx`, `frontend/src/components/useSubmissionsStatus.js`, `frontend/src/utils/submissionsStatus.js` and its test

**Interfaces:**
- Produces: `suggestForm.js`: `KINDS` (`[['new_song','New song'],['broken_link','Broken link'],['song_details','Song details are wrong'],['artist_details','Artist details are wrong'],['vegan_stance',"Artist's vegan stance"]]`), `CHOICES` (kind -> `[value, label]` pairs matching the server's `FIELD_CHOICES`), `fieldsFor(kind) -> string[]` (the inputs that kind shows), `prefillFromSearch(search) -> { kind, target: { type, id } | null }` (`?kind=&song=&artist=`; an unknown kind, a non-numeric or mismatched id gives the default and no target), `canSend(form) -> boolean` (required items per kind, stance needs an http(s) evidence link, note at most 500), `buildPayload(form, { honeypot = '' , turnstileToken, formToken }) -> object` (only the kind's fields plus `website: ''`, `cf_turnstile_response`, `form_token`), `suggestionsEnabled(json) -> boolean` (true only for `{ enabled: true, siteKey: <non-empty string> }`). `turnstile.js`: `loadTurnstile() -> Promise<window.turnstile>` injecting `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit` once, only when called. The form payload field for the form token is named `form_token` and the server (Task 5) reads it: **reconcile the name in Task 5's router if it differs**.

- [ ] **Step 1: Failing tests** (`suggestForm.test.js`): `fieldsFor` for every kind; `prefillFromSearch('?kind=broken_link&song=12')`, bad kind, `?song=abc`, `?kind=vegan_stance&song=12` (a song for an artist kind) -> default no target; `canSend` false/true per kind and for a javascript: evidence link; `buildPayload` contains only that kind's fields, never `status` or `created_at`, always `website: ''`; `suggestionsEnabled` for `{enabled:true,siteKey:'k'}`, `{enabled:true}`, `{enabled:false}`, `null`, `'true'`.
- [ ] **Step 2: Run RED** `cd frontend && node --test src/utils/suggestForm.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** the helpers, the status hook (one cached `GET /api/suggestions/status`, like the old hook), `SuggestPage` (kind picker, the kind's fields only, the target shown by name (fetched from the public song/artist API) and never an editable id, a visually hidden honeypot input `website` with `tabIndex={-1}` `autoComplete="off"` `aria-hidden`, `GET /api/suggestions/start` on mount, the Turnstile widget rendered into a div only after `loadTurnstile`, Send disabled until `canSend` and a token exist, one quiet "Thanks, we'll take a look." on success, generic errors from the server shown as text), the nav item `Suggest` (hidden unless enabled), and a small "Suggest a correction" link on the song page (`?kind=broken_link&song=<id>` and a second `Song details` link) and the artist page (`?kind=artist_details&artist=<id>` and `?kind=vegan_stance&artist=<id>`), each shown only when enabled. Phone-first CSS (single column below 560 px, 44 px tap targets, labels on every control). Delete the old form and hook files.
- [ ] **Step 4: Run GREEN** `node --test`, `npm run lint`, `npm run build`, `npm run check:bundle` (`ok`: no secret in the bundle). Browser check with the dev server and `SUGGESTIONS_ENABLED=true` plus Cloudflare's published test keys in the environment: the five kinds, the prefilled links, the widget, a send, the row in `visitor_suggestions`, 390 px width, keyboard order. Report what you saw; send nothing to the real Cloudflare keys.
- [ ] **Step 5: Commit** `feat(suggestions): public Suggest page, correction links and nav item; old Submit form removed`.

### Task 12: Docs and full verification

**Files:**
- Modify: `CLAUDE.md`, `docs/PROJECT_STATE.md`, `docs/PROJECT_PLAN.md`, `docs/PUBLISH_SNAPSHOT.md`, `backend/scripts/README.md`

- [ ] **Step 1: `CLAUDE.md`:** replace the `SUBMISSIONS_ENABLED` / `routes/submissions.js` text with the suggestions system (route layers, tables, roles, the pull and the two publish locks, Reports queue, switches and the startup refusal, sentinels, the plain-text rule); add the suggestions table to the data-boundary paragraph.
- [ ] **Step 2: `docs/PUBLISH_SNAPSHOT.md`:** step 0 of the routine is `node scripts/publishGate.js`; the dump now excludes `visitor_suggestions` entirely; the new hosted settings and the curator-only steps as numbered steps (Cloudflare account and Turnstile widget with site key and secret; run migration 034 and `pullRoleSql.js` on the hosted database choosing the pull password in psql; re-run the live-role SQL; `SUGGESTIONS_PULL_DB_*` in `backend/.env`; host variables; CSP gains `https://challenges.cloudflare.com`); the one line that deleting the whole hosted database by hand is the only thing the locks cannot stop. `backend/scripts/README.md`: `pullSuggestions.js`, `publishGate.js`, `pullRoleSql.js`.
- [ ] **Step 3: `docs/PROJECT_STATE.md`** (Latest bullet, pre-freeze item (ii) built, changelog, Decision Log: the author's calls: Reports is a rail item under Capture; honeypot field name `website`; cap values; the local `/submit` route and form are gone; code deploys are not gated) and `docs/PROJECT_PLAN.md`.
- [ ] **Step 4: Full verification.** `cd backend && npm test` and `npm run smoke:public`; `cd frontend && node --test`, `npm run lint`, `npm run build`, `npm run check:bundle`. Report the counts (the previous backend count is 1073, frontend 677).
- [ ] **Step 5: Commit** `docs: public suggestions built`.
- [ ] **Step 6: Hand the curator the local smoke** as numbered steps (program, address, exact click, expected result): start the site with `SUGGESTIONS_ENABLED=true` and the Cloudflare test keys from `.env.example`; send one of each kind from `/suggest` and from a song page's correction link; run `node scripts/pullSuggestions.js --dry-run`, then without `--dry-run`; open Admin > Songs > Inbox (new song) and Reports (the other four) and click a target link and Back; run `node scripts/publishGate.js`, then `node scripts/snapshotCommand.js` (refuses before the gate, prints after). Wait for the report and an explicit "Merge"; push only when asked.

---

## Self-review

- **Spec coverage:** storage and boundary (Task 1), five kinds and validation (2), honeypot, token, Turnstile, caps, insert-only, fixed reply (3, 5), pull (6), Lock 1 and Lock 2 and verify (7, 8), Inbox Reports with links only (9, 10), public page, correction links, nav, switches and phone-first (11), hosting-day steps and docs (12). Code-deploys-not-gated is recorded in Task 12.
- **Names:** `validateSuggestion`, `FIELD_CHOICES`, `issueFormToken`, `checkFormToken`, `verifyTurnstile`, `makeDailyCounter`, `insertSuggestion`, `waitingCount`, `targetExists`, `findExistingSong`, `createSuggestionsRouter`, `pullSuggestions`, `runGate`, `isStampFresh`, `readStamp`, `findInsertOnlyProblems`, `findPullRoleProblems`, `listReports`, `setReportStatus`, `reportCounts` are used with the same signatures where consumed. One cross-task name to confirm: the form-token request field `form_token` (Tasks 5 and 11).
- **Review Focus:** 1 -> Tasks 2, 5, 6; 2 -> Tasks 3, 5; 3 -> Tasks 6, 7; 4 -> Tasks 1, 7, 8; 5 -> Task 9.
- **Proportion:** signatures, values and assertions only; SQL beyond the stated columns, markup and CSS are the builder's inside the stated rules.
