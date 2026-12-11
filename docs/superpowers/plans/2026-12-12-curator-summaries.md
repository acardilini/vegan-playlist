# Curator-edited "In short" summaries Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The curator can rewrite (or accept) the AI "In short" summary on each side of a song from a Polish summaries queue, and the site shows the curator's text, surviving analysis re-runs.

**Architecture:** A web-owned table `song_summaries` holds the curator's decision per song and side. A tiny read module (`summaryOverlay.js`) feeds the public reads (song page lyrics and sound, Explore > Words); an admin module (`summaries.js`) owns the writer, the workbench view and the queue predicate. The workbench gets a Summaries panel; the Songs rail gets a `polish-summaries` queue.

**Tech Stack:** Node/Express, PostgreSQL (`pg`), `node:test`; React 19 + Vite, `node --test` for pure frontend utils.

**Spec:** [`docs/superpowers/specs/2026-12-12-curator-summaries-design.md`](../specs/2026-12-12-curator-summaries-design.md) (approved 2026-12-12). Branch: `session-curator-summaries` (create from `main` before Task 1). Commit trailer on every commit: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. `git add` explicit paths only.

## Global Constraints

- Table `song_summaries(song_id INTEGER NOT NULL REFERENCES songs(id) ON DELETE CASCADE, side TEXT NOT NULL CHECK (side IN ('lyrics','sound')), text TEXT NULL CHECK (text IS NULL OR char_length(btrim(text)) BETWEEN 1 AND 300), updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (song_id, side))`. No row = undecided; text = curator's text; NULL text = "AI text is fine".
- Text limit **300** characters, trimmed, internal whitespace/line breaks collapsed to single spaces, plain text only.
- The analysis tables are never written. The client never supplies the AI text.
- The public payloads gain **no new fields**; the overlay changes text only and never makes a hidden side appear.
- The new table is `PUBLIC_TABLES` in `backend/database/dataBoundary.js`.
- Queue is **live songs only** (`status='included' AND published=true`).
- Each backend test file uses the unique fixture sentinel `ZZZSUM` in song titles and deletes `songs WHERE title LIKE 'ZZZSUM%'` in `after` (use `ZZZSUM` plus a letter per file if you add files: `ZZZSUMA`, `ZZZSUMB`, ...; cleanup per file is by its own prefix). Backend tests run with `cd backend && npm test` (serial); a single file with `node --test test/<file>`.
- Admin UI follows `docs/ADMIN_UI.md` and the `VideoPanel.jsx` / `AudioPanel.jsx` look (panel text 0.85rem); no explanatory chrome beyond a one-line hint.

## Review Focus

Input classes the spec implies, each pinned by a test in the task named:
1. An analysis re-run (a newer `song_lyric_analysis` / `song_audio_analysis` row) must not displace the curator's text (Task 3).
2. A lyric analysis hidden as junk must not surface the curator's lyrics text, and a song with no OK audio row gets no sound block from an overlay row (Task 3).
3. Text with HTML angle brackets, newlines, tabs, leading/trailing spaces, exactly 300 characters, 301 characters, empty, whitespace-only, and non-string input (Task 4).
4. Double Save, Accept after Save, Revert with no row, and a deleted song (Task 4).
5. Queue count equals the list length, and a song leaves only when **both** available sides are decided (Task 5).

## File Structure

- Create `backend/database/migrations/033_song_summaries.sql`: the table.
- Create `backend/services/summaryOverlay.js`: public read of the curator's text (no dependency on analysis modules, so analysis.js / audioAnalysis.js can require it without a cycle).
- Create `backend/services/summaries.js`: writer, admin view, queue predicate.
- Modify `backend/services/analysis.js` (`getSongAnalysis`), `backend/services/audioAnalysis.js` (`getSongAudio`, `getAdminAudio`), `backend/services/words.js` (`SONGS_SQL`): apply the overlay.
- Modify `backend/services/curation.js`: `setSummary`, `getWorkbench` gains `summaries`, queue `polish-summaries`.
- Modify `backend/routes/admin.js`: one route.
- Modify `backend/database/dataBoundary.js`.
- Create `frontend/src/utils/summariesModel.js` (+ test), `frontend/src/components/admin/SummariesPanel.jsx`; modify `Workbench.jsx`, `QueueRail.jsx`, `SongQueueList.jsx`, `SongsArea.jsx`, `components.css` or `admin.css` (wherever `wb-` panel styles live).
- Tests: `backend/test/summariesStore.test.js`, `summariesOverlay.test.js`, `summariesAdmin.test.js`, `summariesQueue.test.js`, `summariesRoutes.test.js`.

---

### Task 1: Table, migration and data boundary

**Files:**
- Create: `backend/database/migrations/033_song_summaries.sql`
- Modify: `backend/database/dataBoundary.js` (add `'song_summaries'` to `PUBLIC_TABLES`, keep the list alphabetical)
- Test: `backend/test/summariesStore.test.js` (sentinel `ZZZSUMA`)

**Interfaces:**
- Produces: table `song_summaries` exactly as in Global Constraints (all later tasks use it).

- [ ] **Step 1: Write the failing test** in `summariesStore.test.js`:
  - `'the table exists and rejects a bad side, an empty text and a 301-character text'`: insert with side `'other'` rejects (code `23514`); text `'   '` rejects; `'x'.repeat(301)` rejects; `'x'.repeat(300)` and NULL succeed.
  - `'deleting a song removes its rows'`: insert a row, `DELETE FROM songs`, count is 0.
  - `'is classified as a public table'`: `require('../database/dataBoundary').PUBLIC_TABLES` includes `'song_summaries'`.
- [ ] **Step 2: Run** `cd backend && node --test test/summariesStore.test.js`. Expected: FAIL (relation does not exist).
- [ ] **Step 3: Write the migration** (header comment in the style of `023_song_sample_sources.sql`, `CREATE TABLE IF NOT EXISTS`, additive, no backfill) and add the boundary entry.
- [ ] **Step 4: Apply the migration** to the dev database with psql, as the project does (`psql` against `vegan_playlist`, credentials from `backend/.env`; never print the password; the pre-work backup is `backups/vegan_playlist_20261211_222801.dump`). Then run the Step 2 command. Expected: PASS.
- [ ] **Step 5: Run** `node --test test/dataBoundary.test.js test/webRoleSql.test.js`. Expected: PASS (the boundary test sees the table classified).
- [ ] **Step 6: Commit** `feat(summaries): song_summaries table and data-boundary entry`.

---

### Task 2: Overlay read module

**Files:**
- Create: `backend/services/summaryOverlay.js`
- Test: `backend/test/summariesOverlay.test.js` (sentinel `ZZZSUMB`; the Task 3 tests join this file)

**Interfaces:**
- Produces: `curatorText(db, songId: number) -> Promise<{ lyrics: string|null, sound: string|null }>`: the trimmed `text` of each side's row, `null` when there is no row, the text is NULL (accepted) or blank. Exports `SIDES = ['lyrics','sound']`.

- [ ] **Step 1: Write the failing tests:** no rows -> both null; a lyrics row with text -> `{lyrics: 'x', sound: null}`; a row with NULL text -> null for that side; sides do not mix between songs.
- [ ] **Step 2: Run** `node --test test/summariesOverlay.test.js`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement `curatorText`** with one `SELECT side, text FROM song_summaries WHERE song_id = $1`.
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Commit** `feat(summaries): curator-text read module`.

---

### Task 3: Public reads show the curator's text

**Files:**
- Modify: `backend/services/analysis.js` (`getSongAnalysis`, ~line 104-162), `backend/services/audioAnalysis.js` (`buildBlock`, `getSongAudio`, `getAdminAudio`, ~lines 169-230), `backend/services/words.js` (`SONGS_SQL`, line 37)
- Test: `backend/test/summariesOverlay.test.js` (add), `backend/test/words.test.js` untouched

**Interfaces:**
- Consumes: `summaryOverlay.curatorText` (Task 2).
- Produces: `getSongAnalysis(...).summary` and `getSongAudio / getAdminAudio(...).summary` equal the curator's text when one exists for that side **and the side is present**, else the AI text (unchanged shape). The admin Analysis panel therefore shows what the public sees.

- [ ] **Step 1: Write the failing tests** (insert fixtures with `INSERT INTO song_lyric_analysis` / `song_audio_analysis` the way `test/analysis.test.js` and `test/sampleSources.test.js` do):
  - `'lyrics: curator text replaces the AI summary on the song page payload, and an accepted (NULL) row keeps the AI text'`
  - `'sound: same for getSongAudio and getAdminAudio'`
  - `'a newer analysis row from a re-run does not displace the curator text'` (insert a second row with a later `analyzed_at` and a different summary; the curator text is still returned) — both sides
  - `'a lyric analysis hidden as junk never shows the curator lyrics text'` (flag via `song_lyric_flags`/`song_lyrics` the way `test/liveGate.test.js` or `test/lyricFlags.test.js` does; `getSongAnalysis` returns what it returned before)
  - `'a song with no OK audio row gets no audio block from a sound row'`
  - `'the public payload has no new keys'`: `Object.keys` of the analysis payload and audio block equal the same keys as for a song with no overlay row.
  - `'Words payload uses the curator text'`: call `words.buildWordsPayload`/`getWordsPayload` is DB-wide and needs the analysis-owned word tables, so instead test the SQL through `pool.query(SONGS_SQL...)` only if it is exported; otherwise export `SONGS_SQL` as `_SONGS_SQL` for the test and assert on a fixture song joined into `song_word_cloud` (insert a `song_word_cloud` row for the fixture with `source_kind='lyrics'`, lexicon version matching an existing `word_cloud_words` row; clean it up in `after`). If the fixture cannot be built without writing analysis-owned tables, assert the SQL text contains both `song_summaries` joins and keep the behaviour covered by the smoke test.
- [ ] **Step 2: Run** `node --test test/summariesOverlay.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** in `getSongAnalysis`: only when the `LATEST_ANALYSIS` row exists (`r.rows[0]`), `summary = over.lyrics ?? a.lyric_summary ?? null`; the `hasContent` test keeps using `a.lyric_summary` (an overlay never creates content). In `buildBlock`/`getSongAudio`/`getAdminAudio` pass an optional `summaryOverride` so `summary: override || (row.sonic_summary||'').trim() || null`. In `words.js` `SONGS_SQL` LEFT JOIN `song_summaries` for `lyrics` and `sound` and select `CASE WHEN sla.song_id IS NULL THEN NULL ELSE COALESCE(ssl.text, sla.lyric_summary) END AS lyric_summary` (and the sound equivalent with `sau`), so `assemblePayload` is unchanged.
- [ ] **Step 4: Run** the new file plus `test/analysis.test.js test/audioAnalysis.test.js test/words.test.js test/lyrics_privacy.test.js test/liveGate.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(summaries): song page and Words show the curator's summary text`.

---

### Task 4: Writer, admin view and route

**Files:**
- Create: `backend/services/summaries.js`
- Modify: `backend/services/curation.js` (add `setSummary`, export it; `getWorkbench` returns `summaries`), `backend/routes/admin.js` (add route next to line 1947)
- Test: `backend/test/summariesAdmin.test.js` (sentinel `ZZZSUMC`), `backend/test/summariesRoutes.test.js` (sentinel `ZZZSUMD`; pattern of `test/adminLogin.test.js`, which starts the app with `createApp({admin:true})` and sends `X-Admin-Password`)

**Interfaces:**
- Consumes: `summaryOverlay.curatorText`, `analysis.LATEST_ANALYSIS`, `audioAnalysis.LATEST_AUDIO`.
- Produces in `summaries.js`:
  - `MAX_LENGTH = 300`; `cleanText(text: any) -> string` (throws `Error` with `code 'BAD_INPUT'` unless a non-blank string, collapses whitespace, trims, max 300).
  - `adminView(db, songId) -> { lyrics: SideView, sound: SideView }` where `SideView = { available: boolean, ai: string|null, curator: string|null, decision: 'edited'|'kept'|null }`. `available` = a visible `LATEST_ANALYSIS` row (lyrics) / an OK `LATEST_AUDIO` row (sound). `ai` is the raw AI summary (trimmed, null when blank). `decision`: `'edited'` when the row has text, `'kept'` when the row exists with NULL text.
  - `write(db, songId, { side, action, text }) -> Promise<void>`; `action` `save` | `accept` | `revert`. `save`: `cleanText`, side must be `available`, upsert (`ON CONFLICT (song_id, side) DO UPDATE SET text = EXCLUDED.text, updated_at = CURRENT_TIMESTAMP`). `accept`: side `available` and `ai` non-blank, upsert NULL text. `revert`: delete the row (no error when none). Any other side/action -> `BAD_INPUT`.
- Produces in `curation.js`: `setSummary(db, id, body) -> Promise<workbench>` (calls `assertSong`, `summaries.write`, returns `getWorkbench`); `getWorkbench(...).summaries` = `adminView`. Route `PUT /api/admin/workbench/:id/summary` via `panelSave(curation.setSummary)`; body `{ side, action, text? }`.

- [ ] **Step 1: Write the failing service tests** (`summariesAdmin.test.js`):
  - `'save stores the curator text and the workbench shows decision edited with the AI text beside it'`
  - `'text is plain: angle brackets are kept as typed, tabs/newlines collapse to single spaces, ends are trimmed'`
  - `'exactly 300 characters saves; 301, empty, whitespace-only, undefined and non-strings are BAD_INPUT and change nothing'`
  - `'accept stores a NULL-text row (decision kept) and is BAD_INPUT when the AI summary is blank'`
  - `'save twice is one row with the newer text; accept after save replaces the text with kept; revert deletes the row; revert with no row is fine'`
  - `'a side with nothing to show (no visible analysis / no OK audio) is not available and save/accept are BAD_INPUT'`
  - `'bad side, bad action and an unknown song (NOT_FOUND) are rejected'`
- [ ] **Step 2: Write the failing route tests** (`summariesRoutes.test.js`): 401 without the admin header; 200 with it and the returned `workbench.summaries.lyrics.decision === 'edited'`; 400 for over-long text; 404 for an unknown song.
- [ ] **Step 3: Run** both files. Expected: FAIL.
- [ ] **Step 4: Implement** `summaries.js`, `curation.setSummary` / `summaries` in `getWorkbench`, and the route. Reuse `assertSong` and the `BAD_INPUT` error style of `setSampleSource` (`curation.js` ~line 623).
- [ ] **Step 5: Run** both files plus `test/audioAdmin.test.js test/sampleSources.test.js`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(summaries): curator summary writer, workbench view and route`.

---

### Task 5: Polish summaries queue

**Files:**
- Modify: `backend/services/summaries.js` (add `queueWhere(alias='s') -> string`), `backend/services/curation.js` (`QUEUE_NAMES`, `queueWhere` case, near the `needs-sample-approval` case)
- Test: `backend/test/summariesQueue.test.js` (sentinel `ZZZSUME`; pattern of `test/audioAdmin.test.js` `queueIds`)

**Interfaces:**
- Consumes: `LATEST_ANALYSIS`, `LATEST_AUDIO`.
- Produces: queue key `polish-summaries`. A song is listed when `s.status='included' AND s.published=true` and (lyrics side: its `LATEST_ANALYSIS` row has a non-blank `lyric_summary` AND no `song_summaries` row for `lyrics`) OR (sound side: its `LATEST_AUDIO` row has a non-blank `sonic_summary` AND no row for `sound`). `queueCounts` picks it up from `QUEUE_NAMES`.

- [ ] **Step 1: Write the failing tests:**
  - `'lists a live song with an AI summary on either side; not a pending or unpublished song'`
  - `'a song with both sides leaves only when both are decided (save or accept); revert returns it'`
  - `'a side with a blank AI summary does not by itself queue the song'`
  - `'a junk-hidden lyric analysis does not queue the lyrics side'`
  - `'the rail count equals the list length'` (`curation.queueCounts(pool)['polish-summaries'] === (await listCurationQueue(...)).rows.length` after filtering to no search: compare against the unfiltered list) and `curation.QUEUE_NAMES.includes('polish-summaries')`.
- [ ] **Step 2: Run.** Expected: FAIL (`BAD_QUEUE`).
- [ ] **Step 3: Implement** the predicate with `EXISTS (SELECT 1 FROM ${LATEST_ANALYSIS} sla WHERE sla.song_id = s.id AND btrim(COALESCE(sla.lyric_summary,'')) <> '' AND NOT EXISTS (SELECT 1 FROM song_summaries x WHERE x.song_id = s.id AND x.side = 'lyrics'))` and the sound twin, joined with OR, wrapped in parentheses; add the queue name and case.
- [ ] **Step 4: Run** the file plus `test/audioAdmin.test.js test/platformLinksRoutes.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(summaries): Polish summaries queue`.

---

### Task 6: Workbench panel and rail wiring

**Files:**
- Create: `frontend/src/utils/summariesModel.js`, `frontend/src/utils/summariesModel.test.js`, `frontend/src/components/admin/SummariesPanel.jsx`
- Modify: `frontend/src/components/admin/Workbench.jsx` (render `<SummariesPanel wb={wb} savePanel={savePanel} />` directly under `<AnalysisPanel wb={wb} />`, main column), `QueueRail.jsx` (add `['polish-summaries', 'Polish summaries', false]` at the end of the "Needs work" list), `SongQueueList.jsx` (`QUEUE_LABELS`), `SongsArea.jsx` (`SELECTABLE_QUEUES`), the admin stylesheet that holds `wb-` panel styles (find with `grep -rn "wb-audio-choices" frontend/src`)

**Interfaces:**
- Consumes: `wb.summaries` (Task 4), `savePanel('summary', { side, action, text })` returning `{ ok, error? }` (existing, `Workbench.jsx` line 37).
- Produces in `summariesModel.js` (pure, no React):
  - `MAX_LENGTH = 300`
  - `startText(sideView) -> string`: the curator's text when decided `edited`, else the AI text, else `''`.
  - `counterText(text) -> string` such as `'123 / 300'` (length after collapsing whitespace as the server does).
  - `canSave(sideView, text) -> boolean`: side available, cleaned text 1-300 characters, and different from what is stored (the curator text, or for an undecided/kept side, the AI text counts as "unchanged" only for the Save button of an edited decision; an undecided side with unchanged AI text may still Save, because saving AI text verbatim is a valid edit).
  - `tagText(sideView) -> string|null`: `'Edited'` | `'AI text kept'` | `null`.
  - `allDecided(summaries) -> boolean`: every available side has a decision.

- [ ] **Step 1: Write the failing util tests** (`node:test`, style of `transcriptConfidence.test.js`): one test per function with the cases above, including an unavailable side (`canSave` false, `allDecided` ignores it) and a 301-character text.
- [ ] **Step 2: Run** `cd frontend && node --test src/utils/summariesModel.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement `summariesModel.js`**, then **`SummariesPanel.jsx`**: a `wb-panel` titled "Summaries" in the `VideoPanel` / `AudioPanel` style; per available side (Lyrics, Sound) a row with the read-only AI text, a textarea seeded with `startText` (re-seeded when the song changes, as `AutoText` does), the counter, a `SaveTag`, and buttons **Save**, **AI text is fine** (shown only while undecided and the AI text is non-blank), **Revert to AI** (shown when decided), plus the `tagText` tag; a side with `available === false` shows one muted line instead of an editor; when `allDecided` it shows "Both sides done." Text is rendered as text, never as HTML.
- [ ] **Step 4: Wire** the panel into `Workbench.jsx`, the rail item, the queue label and `SELECTABLE_QUEUES`.
- [ ] **Step 5: Verify** `cd frontend && node --test src/utils/summariesModel.test.js && npm run lint && npm run build && npm run check:bundle`. Expected: tests pass, lint 0 errors, build ok, `ok`. Then run the whole frontend suite: `node --test` from `frontend`. Expected: all pass.
- [ ] **Step 6: Commit** `feat(summaries): Summaries panel, Polish summaries rail item`.

---

### Task 7: Verify end to end, docs, hand to the curator

**Files:**
- Modify: `CLAUDE.md` (a `services/summaries.js` + `summaryOverlay.js` paragraph in the backend structure, and `song_summaries` in the data boundary / public tables mention), `docs/PRD.md` (feature inventory), `docs/PROJECT_STATE.md` (Current State bullet, sequence step 1 marked built and awaiting smoke, Changelog entry), `docs/PROJECT_PLAN.md` (move the "Curator-editable lyric and audio summaries" Deferred item to done/awaiting smoke), the design doc (replace the "dashboard queue row wiring" mention with "rail count only: the Dashboard's four-row cap would push existing rows out; add later if wanted"), `docs/PUBLISH_SNAPSHOT.md` only if it lists public tables by name.

- [ ] **Step 1: Run the full backend suite** `cd backend && npm test`. Expected: all pass (previous baseline 1005/1005 plus the new tests); report any failure with its output.
- [ ] **Step 2: Run** `cd backend && npm run smoke:public` if `WEB_DB_USER` / `WEB_DB_PASSWORD` are set in `backend/.env`; expected PASS. If they are not set, say so; do not skip silently. (The restricted role needs `SELECT` on `song_summaries`: re-running `scripts/webRoleSql.js` output grants it; the curator runs that SQL.)
- [ ] **Step 3: Smoke in the browser** (backend `ENABLE_ADMIN=true` as `start-vegan-playlist.bat` does, frontend `npm run dev`; the curator logs in, never type the password): follow the design doc's six smoke steps on one obscure real song, then **revert every edit made during the smoke** so the catalogue is untouched.
- [ ] **Step 4: Update the docs** listed above, per the CLAUDE.md End-Session guide.
- [ ] **Step 5: Commit** docs and push the branch; do **not** merge: wait for the curator's explicit "Merge". Hand over the smoke steps in the chat (project rule), and note the curator-run actions (re-run the web-role SQL on any hosted database).
