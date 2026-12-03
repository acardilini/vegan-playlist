# Duplicate Song Detection Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the curator reject any song in a duplicate group (not just the newer ones), with the detail columns needed to choose, on the shared admin table style.

**Architecture:** The scan query moves from `routes/admin.js` into `services/duplicates.js` as `loadSongs(db)`, skips rejected songs and returns per-song flags (status, published, lyrics, analysis, videos). The frontend `DuplicateManager.jsx` is rewritten on the `.adm-*` classes with a per-row Reject button that calls the existing `POST /api/admin/songs/:id/reject`. The Spotify Issues tab (same file) moves to the same styling and keeps its permanent delete.

**Tech Stack:** Node/Express + `pg`, `node:test` (backend `npm test`), React/Vite, pure helpers tested with `node --test` in `frontend/src/utils`.

**Spec:** `docs/superpowers/specs/2026-12-03-duplicate-detection-redesign-design.md`

## Global Constraints

- Reject, never delete, on the duplicates screen. Reuse `staging.rejectSong` via `POST /api/admin/songs/:id/reject`; write no new reject logic. `DELETE /api/admin/songs/:id` stays untouched (Spotify Issues tab only).
- The scan skips `status = 'rejected'` songs; matching rules in `titlesMatch` / `artistsMatch` and the "Not a duplicate" dismissal are unchanged.
- No lyric text, transcript or sample data in the payload: existence flags only, built from the shared `curation.HAS_LYRICS_SQL` and `analysis.hasAnalysisExists('s')`. `duplicates.js` must not name `song_lyrics` itself.
- Follow `docs/ADMIN_UI.md`: `.adm-list` / `.adm-head` / `.adm-row` / `.adm-col-name` / `.adm-pill`, tokens only, 0.85rem body, no emoji, no `<style jsx>`, no hard-coded colours.
- Backend test sentinel for this work: `ZZZDUP` (own prefix, own file). Backend tests run with `cd backend && npm test`.
- `git add` explicit paths only (`backend/docs/` and `docs/examples/` are deliberately untracked). End commit messages with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`; write the message to a scratchpad file and use `git commit -F`.

## Review Focus

- Song with junk-flagged lyrics: `has_lyrics` must be false (same rule as every queue). Pinned in Task 1.
- A group whose other member was already rejected must not appear. Pinned in Task 1.
- Songs with no artist, no album or no videos still load (LEFT JOINs, `video_count` 0, not null). Pinned in Task 1.
- Rejecting the last-but-one song removes the whole group on reload instead of leaving a one-song group. Pinned in Task 1 (scan) and Task 3 (reload).
- A failed reject (network or 404) shows an error and leaves the row; double-click must not fire two requests. Pinned in Task 2 (helper) and Task 3 (disabled while in flight).

---

### Task 1: Scan query in the service (skip rejected, add flags)

**Files:**
- Modify: `backend/services/duplicates.js`
- Modify: `backend/routes/admin.js:1156-1203` (the `GET /duplicate-songs` handler)
- Test: `backend/test/duplicatesLoad.test.js` (create), `backend/test/duplicates.test.js` (extend)

**Interfaces:**
- Consumes: `curation.HAS_LYRICS_SQL` (string, uses alias `s`), `analysis.hasAnalysisExists(alias)` (returns SQL string), `getDismissedPairKeys(pool)` from `services/duplicateDismissals`.
- Produces: `loadSongs(db): Promise<Array<{ id, title, artists, album_name, status, published, created_at, popularity, has_spotify_id, has_lyrics, has_analysis, video_count }>>`. `findDuplicateGroups` groups no longer carry `recommendedAction`. Route response unchanged in shape: `{ success, duplicateGroups, summary: { totalSongs, duplicateGroups, songsInDuplicates } }`, where `totalSongs` is now the count of scanned (non-rejected) songs.

- [ ] **Step 1: Write the failing tests** in `backend/test/duplicatesLoad.test.js` (sentinel `ZZZDUP`; `after` hook deletes `youtube_videos`, `song_lyrics`, `song_lyric_analysis` rows for songs `title LIKE 'ZZZDUP%'`, then the songs, then `pool.end()`). Fixture helper `mk(title, status, published)` inserts into `songs (title, status, published, data_source) VALUES (..., 'manual')`. Tests:
  - `loadSongs skips rejected songs`: insert `ZZZDUP Keep` (pending) and `ZZZDUP Gone` (rejected); result ids include the first, exclude the second.
  - `loadSongs flags: lyrics, analysis, videos, status, published`: song A included+published with lyrics `'ZZZDUP secret words'`, one analysis row (insert as in `analysis.test.js:264`: `(song_id, model_used, themes, topics, advocacy, tactics, moral_frames)` with `'[]'` values and model `'zzzdup-model'`), two videos (`INSERT INTO youtube_videos (song_id, youtube_id, video_type)` with ids `zzzdup00001`, `zzzdup00002`, type `'official'`); song B pending with nothing. Assert A: `has_lyrics === true`, `has_analysis === true`, `video_count === 2`, `status === 'included'`, `published === true`; B: all three false/0, `status === 'pending'`, `video_count` is the number `0`.
  - `junk-flagged lyrics count as no lyrics`: insert `song_lyrics (song_id, lyrics, junk_kind)` with `'junk'`, `'error'`; assert `has_lyrics === false`.
  - `the payload never carries lyric text`: `JSON.stringify(rows)` must not contain `'ZZZDUP secret words'` and no row has a `lyrics` key.
  - `a song with no artist and no album still loads`: B above satisfies it; assert `artists` and `album_name` are present as `null`/empty without throwing.
  Extend `backend/test/duplicates.test.js` with `findDuplicateGroups carries no recommendedAction`: `assert.equal('recommendedAction' in groups[0], false)`.

- [ ] **Step 2: Run to verify failure**

Run: `cd backend && node --test test/duplicatesLoad.test.js test/duplicates.test.js`
Expected: FAIL (`loadSongs is not a function`; `recommendedAction` still present).

- [ ] **Step 3: Implement `loadSongs(db)` in `backend/services/duplicates.js`** and export it. One SELECT from `songs s` with LEFT JOINs to `song_artists`/`artists`/`albums` as the route does today, `string_agg(a.name, ', ' ORDER BY a.name) AS artists`, `s.spotify_id IS NOT NULL AS has_spotify_id`, `${HAS_LYRICS_SQL} AS has_lyrics`, `${hasAnalysisExists('s')} AS has_analysis`, `(SELECT COUNT(*)::int FROM youtube_videos yv WHERE yv.song_id = s.id) AS video_count`, `WHERE s.status IS DISTINCT FROM 'rejected'`, `GROUP BY s.id, al.name`, `ORDER BY s.title, s.created_at`. Require `HAS_LYRICS_SQL` from `./curation` and `hasAnalysisExists` from `./analysis` at the top of the file (no table name `song_lyrics` in this file). Remove the `recommendedAction` property from `findDuplicateGroups`.

- [ ] **Step 4: Replace the route body** in `backend/routes/admin.js` (`GET /duplicate-songs`): `const songs = await loadSongs(pool);`, `getDismissedPairKeys`, `findDuplicateGroups(songs, dismissed)`, same JSON response with `totalSongs: songs.length`. Import `loadSongs` in the existing `require('../services/duplicates')` line (line 14). Delete the inline SQL.

- [ ] **Step 5: Run to verify pass**

Run: `cd backend && node --test test/duplicatesLoad.test.js test/duplicates.test.js test/lyrics_privacy.test.js`
Expected: all PASS.

- [ ] **Step 6: Commit** (`backend/services/duplicates.js`, `backend/routes/admin.js`, both test files): "feat(duplicates): scan skips rejected songs and returns lyrics/analysis/video flags".

---

### Task 2: Pure display helpers for the screen

**Files:**
- Create: `frontend/src/utils/duplicateModel.js`
- Test: `frontend/src/utils/duplicateModel.test.js`

**Interfaces:**
- Produces:
  - `statusPill(song): { label: string, tone: 'ok' | 'todo' | '' }` , `included` + published -> `{label:'Live', tone:'ok'}`; `included` not published -> `{label:'Included', tone:'todo'}`; `pending` -> `{label:'Pending', tone:''}`; any other status -> `{label: <status>, tone:''}`.
  - `yesNo(flag: boolean): 'Yes' | '-'`.
  - `rejectedMessage(song): string` , `Rejected "<title>". To bring it back, open it in Songs and use Re-include.`
  - `rejectFailureMessage(status: number, body: object): string` , 404 -> `That song no longer exists; refreshing.`; otherwise `body.error` when it is a non-empty string, else `Could not reject the song.`
  - `formatAdded(createdAt): string` , locale date, `-` for missing/invalid input.

- [ ] **Step 1: Write the failing tests** in `duplicateModel.test.js` (`import test from 'node:test'; import assert from 'node:assert/strict'`, import with the `.js` extension): one test per helper covering the cases above, including `statusPill({status:'included', published:false})`, `rejectFailureMessage(404, {})`, `rejectFailureMessage(500, {error:'boom'})`, `rejectFailureMessage(500, {})`, `formatAdded(null) === '-'`, `formatAdded('not a date') === '-'`.

- [ ] **Step 2: Run to verify failure**

Run: `cd frontend && node --test src/utils/duplicateModel.test.js`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement the five helpers** in `duplicateModel.js` as named exports (pure, no DOM).

- [ ] **Step 4: Run to verify pass**

Run: `cd frontend && node --test src/utils/duplicateModel.test.js`
Expected: PASS.

- [ ] **Step 5: Commit** (both files): "feat(duplicates): pure display helpers for the duplicate screen".

---

### Task 3: Rewrite the screen on the admin table style

**Files:**
- Modify: `frontend/src/components/DuplicateManager.jsx` (full rewrite; keep the default export and the route in `App.jsx:82`)
- Modify: `frontend/src/styles/admin.css` (append a small `dm-*` block, tokens only)

**Interfaces:**
- Consumes: `adminFetch(path, { method, body })` from `../api/adminApi`; the Task 1 route payload; Task 2 helpers; `POST /api/admin/songs/:id/reject`, `POST /api/admin/duplicate-dismiss` `{songIds}`, `GET /api/admin/spotify-validation`, `DELETE /api/admin/songs/:id` `{reason}`.
- Produces: no new exports.

- [ ] **Step 1: Rewrite the Duplicates tab.** Wrapper `<div className="dm">`; a tab row of two buttons (`Find duplicates`, `Spotify issues`) using `btn btn-sm` with `btn-primary` for the active one and `aria-pressed`. Heading `<h2>` "Duplicate songs" plus a `Rescan` `btn btn-secondary btn-sm`. A one-line summary (`{songsInDuplicates} songs in {duplicateGroups} groups, {totalSongs} scanned`) in `.admin-stub`. For each group, a `<section className="wb-panel">` with a header line (`Group {groupId}`, `.adm-pill` with `confidence`, and a `btn btn-secondary btn-sm` **Not a duplicate** calling `duplicate-dismiss`), then a `<ul className="adm-list">` with an `.adm-head` row (columns, aria-hidden: Song, Status, Lyrics, Analysis, Videos, Added) and one `.adm-row` per song: `.adm-col-name` showing `title` bold + `by {artists}` + `album_name` (full text in `title` attribute for the ellipsis), a status `.adm-pill` (`statusPill`, `is-ok` / `is-todo` class by tone), then fixed narrow cells for Lyrics / Analysis (`yesNo`), Videos (`video_count`), Added (`formatAdded`), then a `btn btn-secondary btn-sm` **Reject** with `aria-label="Reject {title} by {artists}"`. No song is pre-marked; oldest-first order is kept. Empty state: "No duplicate songs found." in `.admin-stub`.

- [ ] **Step 2: Reject behaviour.** `reject(song)` sets a `busyId` (all Reject buttons in that group disabled while set, so a double-click sends one request), POSTs `/api/admin/songs/${song.id}/reject`, on `ok` sets the message `rejectedMessage(song)` and reloads the scan; on failure sets the error from `rejectFailureMessage(res.status, body)` and, for 404, also reloads. Messages render in `.modal-result` (error text with `role="alert"`), cleared on the next action; no `setTimeout` auto-hide needed.

- [ ] **Step 3: Rewrite the Spotify Issues tab** on the same classes: one `.adm-list` per tab (head: Song, Popularity, Markets, Issues), name cell with title/artists/album, a `Check on Spotify` text link (`href={spotify_url}`, `target="_blank" rel="noreferrer"`), issue `.adm-pill is-warn` tags, and a **Remove** `btn btn-secondary btn-sm` that keeps `window.confirm('Permanently remove this song? This cannot be undone.')` and the existing `DELETE` call with `reason: 'removed-from-spotify'`. Behaviour and endpoints unchanged. Keep the explanatory three-bullet info block as one short `.admin-stub` line.

- [ ] **Step 4: CSS.** Append to `admin.css` a few `dm-*` rules (tab row gap, group header flex with `gap: var(--space-2)`, fixed-width narrow cells for Lyrics/Analysis/Videos/Added, the Reject button column). Tokens only; no hex/rgb values; delete the whole `<style jsx>` block and every emoji from the component.

- [ ] **Step 5: Lint and build**

Run: `cd frontend && npm run lint && npm run build`
Expected: no new lint errors in the two touched files; build succeeds.

- [ ] **Step 6: Commit** (`DuplicateManager.jsx`, `admin.css`): "feat(duplicates): rebuild the duplicate screen on the admin table style with per-song Reject".

---

### Task 4: Smoke test and docs

**Files:**
- Modify: `docs/PROJECT_STATE.md` (changelog entry, decision log: "Duplicate screen rejects instead of deleting; scan skips rejected songs", 2026-12-03)
- Modify: `docs/PROJECT_PLAN.md` if the current session lists this work; `CLAUDE.md` (the `DuplicateManager` / `duplicates.js` description if one exists; add one line for `loadSongs` and `utils/duplicateModel.js`)

- [ ] **Step 1: Full backend suite**

Run: `cd backend && npm test`
Expected: all PASS (privacy and legacy tests included).

- [ ] **Step 2: Smoke test in the real app (per CLAUDE.md End-Session).** Start backend and frontend, open `/admin/data-quality`, and confirm: groups show status/lyrics/analysis/videos columns; every song in a group has a Reject button; rejecting the **older** song of a two-song group removes the group and shows the message; the song appears as Rejected in Songs and **Re-include** in its workbench brings it back (then the group reappears on rescan); **Not a duplicate** still dismisses a group; the Spotify Issues tab lists and its Remove still confirms. Do not type the admin password on the user's behalf; ask the user to sign in, or use the mock-harness route in memory.

- [ ] **Step 3: Update the docs above**, then commit (explicit paths) and push.

---

## Self-review notes

- Spec coverage: per-row reject (T3), detail columns (T1+T3), scan skips rejected (T1), shared admin style (T3), Spotify Issues restyle keeping delete (T3), no lyric text (T1 test + privacy suite), tests with sentinel (T1), docs/smoke (T4). Non-goals respected: matching rules, dismissals and the delete route are untouched.
- Interfaces: `loadSongs` fields in T1 are exactly what T3 renders; helper names in T2 match T3's use.
- Known limit carried from the spec: none remaining for Spotify re-add, since rejected rows keep their Spotify id.
