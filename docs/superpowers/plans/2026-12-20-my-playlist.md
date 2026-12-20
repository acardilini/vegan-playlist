# My playlist Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Visitors build a list of songs (from cards, song pages, artist pages and any Browse result set) and take it to YouTube or copy it elsewhere; the site plays nothing.

**Architecture:** The list is ids in `localStorage`, held by one tiny store read through a hook; every Add button, the nav count and the `/my-playlist` page use it. Two new read-only public routes on `/api/spotify` (`songs/by-ids`, `search/export`) return slim song rows with a YouTube id; YouTube "Open" links and the copy-able text are built in the browser by pure modules. Nothing about a visitor reaches the server.

**Tech Stack:** React 19 / Vite, react-router, node:test, Express + PostgreSQL (`pg`), axe-core sweeps.

**Spec:** `docs/superpowers/specs/2026-12-20-my-playlist-design.md`

## Global Constraints

- Feature freeze 23 December 2026; YAGNI. Branch `session-my-playlist` (from `main`), explicit `git add` paths only, commit trailer `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`, message written to a scratchpad file and `git commit -F`.
- Public reads keep the live gate `s.status = 'included' AND s.published = true`; only public tables (`songs`, `song_artists`, `artists`, `albums`, `youtube_videos`); never `song_lyrics`, transcripts or analysis tables; public routes never return `error.message`/SQL (use fixed `{error: ...}` and let the shared `errorHandler` answer unexpected errors).
- Validation: ids via `utils/params.js` `parseId`; `by-ids` accepts 1 to 300 ids; export ceiling 2000 rows.
- The playlist limit is **300** songs (`MAX_PLAYLIST`); `localStorage` key `vp.myPlaylist`, value `{"v":1,"ids":[...]}`.
- The chosen video per song is the one the song page defaults to: `ORDER BY is_primary DESC, created_at DESC` (see `routes/youtube.js`), tie-broken by `id DESC`.
- YouTube link format `https://www.youtube.com/watch_videos?video_ids=ID1,ID2,...` (undocumented by YouTube: comment it as such).
- Accessibility (WCAG 2.2 AA, phone-first): one polite `role="status"` region for the whole app; no `window.confirm`; targets at least 24 px; control names start with their visible text; no sideways scroll at 320 px; the statement's "Last reviewed" date is NOT changed by this work.
- Frontend checks: `cd frontend && node --test && npm run lint && npm run build && npm run check:bundle`. Backend: `cd backend && npm test` (serial). Each new backend test file has its own sentinel prefix; clean up by that prefix. `frontend/public/` stays empty except `vite.svg`.
- Repo files are mostly CRLF: edit per hunk with the Edit tool, or normalize, edit and restore the line ending; run `grep -nP '[^\x00-\x7F]'` after any scripted rewrite.

## Review Focus

- A saved id whose song was unpublished or removed since: the page drops it silently and the count and "N songs" follow the live result (test: `by-ids` omits non-live ids, `reconcile` removes missing ids).
- Corrupt or hostile storage and shared links (`localStorage` JSON garbage, ids like `1e3`, `-4`, huge numbers, 400 ids, duplicates): never crashes, never exceeds 300 (tests in `myPlaylist.test.js`).
- `localStorage` unavailable or throwing (private mode, quota): the list works for the session and says it will not be saved.
- "Add all" when it would pass the 300 limit: adds what fits, says "Added X of Y; My playlist holds up to 300" (test: `addIds` `blocked`).
- Two songs sharing one video id, or a song with no video: the YouTube link has no duplicate ids and the page says how many songs were skipped (tests in `playlistExport.test.js`).
- Titles or artists with commas, quotes or non-ASCII: `listText` and the share link stay intact (test).
- Export parity: a Browse filter and the export return the same songs (test in `searchExport.test.js`).

---

## File Structure

Create:
- `frontend/src/utils/myPlaylist.js` (+ `.test.js`): pure list rules (parse stored, add, remove, reconcile, shared-link parse and build).
- `frontend/src/utils/playlistExport.js` (+ `.test.js`): pure YouTube parts and copy text; owns `YOUTUBE_LIST_CAP`.
- `frontend/src/utils/myPlaylistStore.js`: the browser store (`localStorage`, subscribe, announcements, `storage` event) and `useMyPlaylist` hook.
- `frontend/src/components/AddToPlaylistButton.jsx`, `PlaylistStatus.jsx` (the app's one live region), `YouTubeParts.jsx` (the part links, shared by the page and Browse).
- `frontend/src/pages/MyPlaylistPage.jsx`.
- `frontend/src/api/playlistExportApi.js`: `fetchSongsByIds(ids)`, `fetchSearchExport(query)`.
- `backend/services/browseQuery.js`: the shared live-filter query pieces (used by `/search` and the export).
- `backend/test/songsByIds.test.js` (sentinel `ZZZSBI`), `backend/test/searchExport.test.js` (sentinel `ZZZSEX`).

Modify: `backend/routes/spotify.js`, `backend/scripts/publicSmoke.js`, `frontend/src/App.jsx`, `NavigationMenu.jsx`, `SongCard.jsx`, `SimilarSongs.jsx`, `ArtistDetailPage.jsx`, `SongDetailPage.jsx`, `pages/HomePage.jsx`, `api/spotifyService.js`, `utils/pageTitles.js` (+ test), `styles/components.css`, `docs/ACCESSIBILITY_CHECK.md`, `CLAUDE.md`, `docs/PROJECT_STATE.md`, `docs/PROJECT_PLAN.md`. Delete: `pages/PlaylistsPage.jsx`, `pages/PlaylistDetailPage.jsx` (and dead CSS for them if nothing else uses it; keep `api/playlistService.js`, still used by nothing public but admin tab may use its own calls: check with grep before deleting, leave it if unsure).

---

### Task 1: Pure list rules (`myPlaylist.js`)

**Files:**
- Create: `frontend/src/utils/myPlaylist.js`
- Test: `frontend/src/utils/myPlaylist.test.js`

**Interfaces:**
- Produces:
  - `MAX_PLAYLIST = 300`
  - `parseStored(raw: string|null): number[]`: JSON `{v:1, ids:[...]}` to a clean id list; anything invalid gives `[]`; keeps order, drops duplicates and non-positive-safe-integers, truncates to 300.
  - `serialize(ids: number[]): string`
  - `addIds(list: number[], ids: number[], max = MAX_PLAYLIST): { list: number[], added: number, blocked: number }`: appends only ids not already present, in order; ids that would pass `max` count as `blocked`; ids already present count as neither.
  - `removeId(list, id): number[]`
  - `reconcile(list, liveIds: number[]): number[]`: keeps list order, drops ids not in `liveIds`.
  - `parseShared(search: string): number[]|null`: reads `?songs=1,2,3`; digits-only entries via the same rules, dedupe, cap 300; `null` when the param is absent or yields nothing.
  - `sharePath(ids: number[]): string`: `/my-playlist?songs=1,2,3` (literal commas).

- [ ] **Step 1: Write the failing tests** in `myPlaylist.test.js` (node:test, `assert`): `parseStored returns [] for null, garbage JSON, wrong version and non-arrays`; `parseStored drops 1e3, -4, 0, 2.5, strings, duplicates and keeps order`; `parseStored truncates to 300`; `addIds appends new ids in order and skips ones already there` (`added` counts only new); `addIds blocks ids past the limit and reports blocked` (max 3, list [1,2], add [3,4,5] gives `{list:[1,2,3], added:1, blocked:2}`); `removeId and reconcile keep order`; `parseShared reads songs=12,40,7`, `ignores junk entries`, `caps at 300`, `returns null when absent or empty`; `sharePath writes literal commas` (`/my-playlist?songs=12,40,7`) and round-trips through `parseShared`.
- [ ] **Step 2: Run** `cd frontend && node --test src/utils/myPlaylist.test.js`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** the functions above in `myPlaylist.js` (pure, no DOM; ES module like `songListNav.js`).
- [ ] **Step 4: Run** the same command. Expected: all pass.
- [ ] **Step 5: Commit** `feat(playlist): pure list rules`.

---

### Task 2: YouTube parts and copy text (`playlistExport.js`) + the live cap check

**Files:**
- Create: `frontend/src/utils/playlistExport.js`, `frontend/src/utils/playlistExport.test.js`

**Interfaces:**
- Consumes: song rows `{id, title, artists: string[], youtube_id: string|null}` (the shape both new routes return).
- Produces:
  - `YOUTUBE_LIST_CAP` (number; set in Step 1 below).
  - `youtubeParts(songs, perList = YOUTUBE_LIST_CAP): { parts: {url: string, from: number, to: number, count: number}[], skipped: number }`: skips rows without a `youtube_id`, drops repeated video ids (first kept), splits into parts of `perList`; `from`/`to` are 1-based positions among the kept videos; `url` is `https://www.youtube.com/watch_videos?video_ids=<ids joined by ,>`; `skipped` counts rows with no video (a repeated video id is not counted as skipped).
  - `listText(songs): string`: one `Title – Artist, Artist` line per song (en dash), `\n` joined, no trailing newline.
  - `isYoutubeId(s): boolean`: `/^[A-Za-z0-9_-]{11}$/`; `youtubeParts` ignores a row whose id fails it (counts it as skipped).

- [ ] **Step 1: Find the real cap (manual, record in the ledger).** Pull 60 real ids: run in `backend` a one-off script from the scratchpad (absolute dotenv path, see memory note): `SELECT DISTINCT ON (song_id) youtube_id FROM youtube_videos ORDER BY song_id, is_primary DESC LIMIT 60`. In the Chrome tab (read-only, public YouTube) open `watch_videos?video_ids=<first 60>` and read how many videos the playlist panel shows. Set `YOUTUBE_LIST_CAP` to that number (it will be 50 if YouTube truncates there; if all 60 load, try 100 and set to the highest that fully loads, but never above 50 when you cannot confirm, since an unconfirmed higher number would drop songs silently). If Chrome cannot show it, use 50 and ledger `Ruling: cap unconfirmed, 50`.
- [ ] **Step 2: Write the failing tests**: `youtubeParts builds one watch_videos url for a short list`; `skips songs with no or malformed video id and counts them`; `drops a repeated video id but does not count it skipped`; `splits at the cap and reports from/to/count per part` (use `perList` 3 with 7 songs: parts 1-3, 4-6, 7-7); `returns no parts for an empty list`; `listText joins Title – Artist lines and handles commas, quotes and non-ASCII`; `listText joins several artists with ", "`.
- [ ] **Step 3: Run** `node --test src/utils/playlistExport.test.js`. Expected: FAIL.
- [ ] **Step 4: Implement** the module. Put a comment on `youtubeParts`: the `watch_videos` link is not documented by YouTube; it was seen working on 2026-12-20 (303 to a temporary playlist); if it stops working "Copy list" is the fallback.
- [ ] **Step 5: Run** the test. Expected: pass. **Commit** `feat(playlist): YouTube parts and list text`.

---

### Task 3: Backend shared query pieces, `search/export` and `songs/by-ids`

**Files:**
- Create: `backend/services/browseQuery.js`, `backend/test/searchExport.test.js`, `backend/test/songsByIds.test.js`
- Modify: `backend/routes/spotify.js` (the `/search` route; two new routes; **`/songs/by-ids` must be registered before `/songs/:songId`**)

**Interfaces:**
- Produces in `browseQuery.js`:
  - `liveSearchParts(query: object): { fromSql: string, whereClause: string, params: any[], nextIndex: number }`: builds exactly what `/search` builds today from `browse.buildWhere(query, {startIndex: 1})` (the live gate first, then `bw.where`; `effectiveGenreJoin` and the facet joins from `bw.joins`). `fromSql` is the part from `FROM songs s` through all joins, ending before `WHERE`, identical to the current `/search` FROM (including the `LEFT JOIN LATERAL UNNEST(...) genre_elem` join).
- Routes (both public, read-only):
  - `GET /api/spotify/search/export?<same filters as /search>` returns `{ total: number, songs: [{id, title, artists: string[], youtube_id: string|null}] }`: every match in `browse.buildOrderBy(sort_by, dir)` order, at most 2000 rows (`total` is the true match count). Video = latest primary per Global Constraints via `LEFT JOIN LATERAL (SELECT youtube_id FROM youtube_videos WHERE song_id = s.id ORDER BY is_primary DESC, created_at DESC, id DESC LIMIT 1) yv ON true`.
  - `GET /api/spotify/songs/by-ids?ids=1,2,3` returns `{ songs: [same shape] }` for the live songs among the ids, in the order given. `ids` must be one string of digits and commas only, 1 to 300 entries after `parseId`, else `400 {error: 'Bad request'}`; duplicates collapse to the first.

- [ ] **Step 1: Write the failing tests.**
  `songsByIds.test.js` (sentinel `ZZZSBI`; fixtures: live song A with two videos (one primary), live song B with no video, an included-but-unpublished song, a pending song, each with an artist; follow `liveGate.test.js` for the app/server/cleanup scaffolding and delete `youtube_videos` rows in cleanup): `returns live songs in the order asked`; `omits unpublished, pending and unknown ids`; `picks the primary video, null when none`; `collapses duplicate ids`; `rejects empty, non-digit, 1e3, negative, more than 300 ids and a repeated ids parameter with 400`; `error bodies carry no details field`.
  `searchExport.test.js` (sentinel `ZZZSEX`, fixtures: three live songs titled `ZZZSEX a/b/c` (two share an artist; one has a video), one unpublished): `export total and ids equal /search for q=ZZZSEX over all pages` (page through `/search` with `limit=2`); `export matches /search for a year range and for has_youtube=true` (give the albums release dates); `export never contains unpublished or pending songs`; `export order follows sort_by=title&dir=desc`; `export with no filters has total equal to /search pagination.total`; `export ceiling: songs.length is at most 2000 and total is the real count` (assert `songs.length <= 2000`).
- [ ] **Step 2: Run** `cd backend && node --test test/songsByIds.test.js test/searchExport.test.js`. Expected: FAIL (404s).
- [ ] **Step 3: Implement** `browseQuery.liveSearchParts` by moving the where/join assembly out of `/search`, then change `/search` to call it (keep its SELECT, ORDER BY, pagination and count query unchanged). Run `node --test test/browseFilters.test.js test/publicInput.test.js test/liveGate.test.js test/languageFilter.test.js` to prove `/search` did not change. Expected: pass.
- [ ] **Step 4: Implement** both routes in `routes/spotify.js` using `liveSearchParts`, `browse.buildOrderBy`, `parseId`, `ARRAY_AGG(DISTINCT a.name)` for artists, `GROUP BY s.id, al.id, yv.youtube_id`, `LIMIT 2000`, and a separate `COUNT(DISTINCT s.id)` over the same `fromSql`/`whereClause` for `total`. `by-ids` orders with `array_position($1::int[], s.id)`. On error answer a fixed `500 {error: 'Failed to ...'}` and log nothing but a fixed string plus `err.code`.
- [ ] **Step 5: Run** both new tests, then the whole suite `cd backend && npm test`. Expected: all pass (record the count). Add the two routes to `scripts/publicSmoke.js` (call with real ids from the first search result and assert 200 and a non-empty `songs`), and run `npm run smoke:public` only if the curator's `WEB_DB_*` are set; otherwise ledger that it was not run.
- [ ] **Step 6: Commit** `feat(playlist): search export and songs by ids`.

---

### Task 4: Store, announcer and the Add button

**Files:**
- Create: `frontend/src/utils/myPlaylistStore.js`, `frontend/src/components/PlaylistStatus.jsx`, `frontend/src/components/AddToPlaylistButton.jsx`
- Modify: `frontend/src/App.jsx` (render `<PlaylistStatus />` once inside `AppShell`, before the header), `frontend/src/styles/components.css` (button and visually-hidden reuse; use existing `.visually-hidden`)

**Interfaces:**
- Consumes: `myPlaylist.js` (Task 1).
- Produces in `myPlaylistStore.js`:
  - `useMyPlaylist(): { ids: number[], count: number, has(id): boolean, addSongs(songs: {id: number, title?: string}[]): { added: number, blocked: number }, removeSong(id: number, title?: string): void, clear(): void, persisted: boolean, message: string }`
  - A module-level store using `useSyncExternalStore`: loads `parseStored(localStorage.getItem('vp.myPlaylist'))` lazily; every change writes `serialize(ids)` inside try/catch (a throw sets `persisted = false` and keeps the in-memory list); listens to the `storage` event to follow other tabs; sets `message` (one string, new object identity each time so the same text can be announced twice) to `Added <title>. My playlist has N songs.` / `Added X of Y; My playlist holds up to 300.` / `Removed <title>. My playlist has N songs.` / `My playlist cleared.`
  - `PlaylistStatus` renders `<div className="visually-hidden" role="status" aria-live="polite">{message}</div>`.
  - `AddToPlaylistButton({ song: {id, title} })`: `<button type="button" className="playlist-add">` showing `+ Add` (symbol `aria-hidden`) or `✓ Added`; the accessible name is built from visible text plus a visually-hidden suffix: not added gives name `Add <title> to my playlist`, added gives `Added, remove <title> from my playlist`; no `aria-pressed` (the name carries the state). Click toggles. Minimum 24 px target; on cards it is positioned above the stretched `.card-link::after` (`position: relative; z-index: 1`).

- [ ] **Step 1: Write failing tests** for what is pure: none beyond Task 1 (the store is browser glue). Add `frontend/src/utils/myPlaylistStore.test.js` only for the storage-read path if you extract `loadIds(storage)` as a pure function taking a storage-like object: `loadIds returns [] when getItem throws`, `loadIds parses a stored value`. Run `node --test src/utils/myPlaylistStore.test.js`. Expected: FAIL, then pass after implementing.
- [ ] **Step 2: Implement** the store, `PlaylistStatus`, the button and the CSS (colours and spacing from tokens only).
- [ ] **Step 3: Verify** `npm run lint && node --test` and `npm run build`. Expected: clean, all pass.
- [ ] **Step 4: Commit** `feat(playlist): store, status region and Add button`.

---

### Task 5: Put the Add button on every song surface

**Files:**
- Modify: `frontend/src/components/SongCard.jsx` (button beside the title block, inside `.song-info`), `SimilarSongs.jsx` (`SongGrid` cards), `ArtistDetailPage.jsx` (each `.song-item`, and an **Add all N songs** button above the album list: calls `addSongs` with every song id and title, count shown in its visible text), `pages/SongDetailPage.jsx` (hero: next to the existing action row; title is `song.title`), `styles/components.css`.

- [ ] **Step 1:** Add `<AddToPlaylistButton song={{ id: songId, title: song.title }} />` to `SongCard` (use the `songId` prop it already takes). Add it to similar cards, artist rows (`song.id`, `song.title`) and the song page hero. On the artist page add the **Add all N songs** button (`btn btn-secondary`; N is the unique song count; after clicking the shared status announces the result; the button text stays "Add all N songs").
- [ ] **Step 2:** Style so a card keeps its look: the button sits on its own line below the artist on a song card and at the end of a row on an artist row; on a 320 px viewport nothing overflows.
- [ ] **Step 3: Verify** lint, `node --test`, build. Then load `http://localhost:5173/` (the curator's Vite; it serves the working copy, so touch the edited files first, see the stale-transform note) and confirm: clicking Add on a card turns it to Added, the nav count (Task 6 adds it; skip for now) and the status text update, and a card's title link still navigates.
- [ ] **Step 4: Commit** `feat(playlist): Add buttons on cards, artist rows, similar songs and the song page`.

---

### Task 6: The My playlist page, nav and routes

**Files:**
- Create: `frontend/src/api/playlistExportApi.js`, `frontend/src/components/YouTubeParts.jsx`, `frontend/src/pages/MyPlaylistPage.jsx`
- Modify: `frontend/src/App.jsx` (route `/my-playlist`; `/playlists` becomes `<Navigate to="/my-playlist" replace />`; remove `/playlist/:playlistId` and the two page imports), `NavigationMenu.jsx`, `utils/pageTitles.js` and its test, `utils/navActive.js` only if its test shows the new path is not highlighted, `styles/components.css`
- Delete: `frontend/src/pages/PlaylistsPage.jsx`, `frontend/src/pages/PlaylistDetailPage.jsx` (first `grep -rn "PlaylistsPage\|PlaylistDetailPage" frontend/src` must show only `App.jsx`)

**Interfaces:**
- Produces: `fetchSongsByIds(ids: number[]): Promise<song[]>` (calls `/api/spotify/songs/by-ids?ids=1,2,3`, 300 per call, throws on a non-OK response); `fetchSearchExport(query: string): Promise<{total, songs}>` (calls `/api/spotify/search/export?` + query; used in Task 7). `YouTubeParts({ songs })`: runs `youtubeParts(songs)`, renders nothing for no parts; one part renders one link `Open in YouTube`; several render a list of links `Part 1 (songs 1 to 50)`; a line `N songs have no video and are left out.` when `skipped > 0`; links are `target="_blank" rel="noopener noreferrer"` with a visually-hidden ` (opens YouTube in a new tab)`.
- Nav: the item is `{ path: '/my-playlist', label: 'My playlist' }`; when `count > 0` the link text is `My playlist (N)`, and the link's accessible name is the same visible text (no `aria-label` override).
- Page behaviour: own list: load `fetchSongsByIds(ids)`, then `reconcile` the stored list to the returned ids if any are missing (so unpublished songs disappear); shared view (`parseShared(location.search)` not null): fetch those ids, show "A shared playlist (N songs)", the same Open / Copy buttons, and **Add these to my playlist** (calls `addSongs`); it never changes the visitor's own list otherwise. Own view shows `h1` "My playlist", "N songs", the note `Saved in this browser only.` (or `This browser cannot save your list, so it will be lost when you close the page.` when `persisted` is false), buttons **Open in YouTube** (the `YouTubeParts` links directly, since the data is already loaded), **Copy list** (`listText`; `navigator.clipboard.writeText`, fallback to selecting a readonly `<textarea>`; announces `Copied` via a local `role="status"`), **Copy share link** (`window.location.origin + sharePath(ids)`), and **Clear list** which first shows an in-page `Clear all N songs? [Yes, clear] [Keep]` pair (focus moves to Keep). Rows: `<ol>`; each row = title as `<Link to="/song/:id" state={listState(ids)}>`, the artists, and a **Remove** button named `Remove <title> from my playlist`; after Remove, focus moves to the next row's Remove button, else the previous, else the `h1` (give the `h1` `tabIndex={-1}`). Empty state: a sentence and links to Browse (`/`) and Explore. Titles via `useDocumentTitle` is already done by `AppShell` (`pageName`).
- `pageTitles.js`: add static `'/my-playlist': 'My playlist'`; remove `'/playlists'` and the `/playlist/:id` dynamic entry; update `pageTitles.test.js` (find the assertions that name them with grep).

- [ ] **Step 1: Write the failing test** edits first: in `pageTitles.test.js` assert `pageName('/my-playlist') === 'My playlist'` and that `/playlists` and `/playlist/3` are now `null`. Run `node --test src/utils/pageTitles.test.js`. Expected: FAIL.
- [ ] **Step 2: Implement** `pageTitles.js` changes; run the test. Expected: pass.
- [ ] **Step 3: Implement** the API module, `YouTubeParts`, the page, nav item and routes; delete the two old pages and any CSS block used only by them (confirm with grep before deleting).
- [ ] **Step 4: Verify** lint, `node --test`, build, `check:bundle`. In the browser at `http://localhost:5173/my-playlist`: empty state; add three songs from Browse; the page lists them; Open in YouTube link opens a YouTube list; Copy list text pastes as `Title – Artist` lines; Remove moves focus as specified; `/my-playlist?songs=<three real ids>` shows the shared view and does not change the stored list; `/playlists` redirects.
- [ ] **Step 5: Commit** `feat(playlist): My playlist page, nav item and routes`.

---

### Task 7: Browse bulk buttons

**Files:**
- Modify: `frontend/src/api/spotifyService.js` (`searchSongs` also returns `exportQuery`), `frontend/src/pages/HomePage.jsx`, `styles/components.css`

**Interfaces:**
- `searchSongs` result gains `exportQuery: string`: the same serialized parameters it sent minus `page` and `limit` (build it from the same loop; `sort_by`/`dir` stay).
- In `SearchSection` (HomePage), shown only when a filter or query is active (the same `isActiveFilterValue` test that picks "N songs found"), next to that heading: a **Add all N to my playlist** button and an **Open all N in YouTube** button (N is `pagination.total`).
  - Add all: `fetchSearchExport(exportQuery)`, then `addSongs(songs)`; status text comes from the store (blocked count included); while loading the button is disabled and reads `Adding…`.
  - Open all: `fetchSearchExport(exportQuery)`, then show `YouTubeParts` in place under the buttons (two-step on purpose: a link opened after an `await` is blocked by phone pop-up blockers; the visitor clicks the revealed link). A failed fetch shows `Could not load the list. Try again.` in a `role="status"` line. If `total` exceeds the 2000 ceiling (`songs.length < total`), say `Showing the first 2000 of N.`.

- [ ] **Step 1: Implement** the `exportQuery` field and the two buttons with their states (a small `useReducer` or two `useState`s inside `SearchSection`; keep it out of `SearchAndFilter`).
- [ ] **Step 2: Verify** lint, build; in the browser filter to `genres=blues` (or any genre with results), confirm both buttons appear with the right N, Add all adds every match (nav count), Open all reveals the part links, and that with no filters the buttons are absent.
- [ ] **Step 3: Commit** `feat(playlist): Add all and Open all on Browse results`.

---

### Task 8: Hide the Admin link outside development, and fix the review-date guidance

**Files:**
- Modify: `frontend/src/components/NavigationMenu.jsx`, `CLAUDE.md`, `docs/PROJECT_STATE.md`

- [ ] **Step 1:** In `NavigationMenu.jsx` include `{ path: '/admin', label: 'Admin' }` only when `import.meta.env.DEV` is true (a comment says the hosted site never mounts admin and the curator's launcher runs the dev server). Verify: `npm run build` then `grep -c "Admin" frontend/dist/assets/*.js` is not needed; instead confirm in the dev site the link still shows, and that `grep -rn "path: '/admin'" frontend/dist` finds nothing after build (the `import.meta.env.DEV` branch is dead-code-eliminated; if it is not, say so in the ledger and accept: the route stays reachable by URL either way).
- [ ] **Step 2:** In `CLAUDE.md` (the `App.jsx` bullet, the sentence "re-check it when a public page changes and update its 'Last reviewed' date") and the matching Decision Log line in `docs/PROJECT_STATE.md` ("Re-check and re-date it when a public page changes"), change to: re-check the statement when a public page changes, but change its "Last reviewed" date only when an accessibility review has actually been done. Use the Edit tool per hunk.
- [ ] **Step 3: Commit** `chore: hide the Admin nav link outside development; re-date the accessibility statement only after a real review`.

---

### Task 9: Accessibility sweep, docs and full verification

**Files:**
- Modify: `docs/ACCESSIBILITY_CHECK.md`, `CLAUDE.md`, `docs/PROJECT_STATE.md`, `docs/PROJECT_PLAN.md`

- [ ] **Step 1: Sweep.** Restart the one-file axe server (see `docs/ACCESSIBILITY_CHECK.md` for the procedure; stop it by PID afterwards) and run axe (wcag2a, wcag2aa, wcag21aa, wcag22aa, best-practice) at 1280 wide and in a real 375 px iframe on: `/my-playlist` (empty, with 5 songs, shared view, confirm-clear open), Browse with a filter and both new buttons (and with the YouTube part links revealed), an artist page with Add buttons, a song page, and the home page with Added and not-Added cards. Expected: 0 violations, 0 best-practice, no horizontal scroll at 375 and 320. Fix anything found (a fix to a button name goes through `AddToPlaylistButton` so every surface follows). Also check by keyboard: Tab reaches each Add button and the order is title, Add; Enter toggles; the status text updates.
- [ ] **Step 2: Docs.** Append a dated results block for these new surfaces to `docs/ACCESSIBILITY_CHECK.md` **without changing the statement's "Last reviewed" date or `backend/data/accessibility.md`**. In `CLAUDE.md` add an item-(vi) entry (frontend: the store, button, page and routes; backend: `browseQuery.js`, the two routes and their rules; the YouTube link caveat; the two-step Open all; the Admin link now dev-only) next to the other pre-freeze items; update the nav sentence about Playlists. In `docs/PROJECT_STATE.md` (Latest, Decision Log with this plan's rulings, Changelog) and `docs/PROJECT_PLAN.md` (item vi) record the state as built, awaiting smoke.
- [ ] **Step 3: Full verification.** `cd backend && npm test` (all pass, record the count); `cd frontend && node --test && npm run lint && npm run build && npm run check:bundle` (lint errors 0, build ok, bundle `ok`); `git status` shows `frontend/public/` unchanged.
- [ ] **Step 4: Commit** `docs: My playlist built (item vi)`.

---

## Self-review (run before handing over)

- **Spec coverage:** Add buttons on cards, similar cards, artist rows, song page (Task 5); artist Add all (Task 5); nav, redirect, old pages removed (Task 6); My playlist page with Remove, Clear, Open, Copy, Share link, shared view (Task 6); Browse Add all + Open all (Task 7); backend routes with parity and live gate tests (Task 3); storage limits and failure (Tasks 1, 4); YouTube cap test (Task 2); Admin link and the date-guidance fix (Task 8); sweep and docs (Task 9).
- **Deliberate differences from the spec, to ledger as rulings:** (1) `by-ids` returns the same slim shape as the export and **no `year`**, because nothing displays it; (2) "Open all N in YouTube" on Browse is two-step (fetch, then reveal the links) because a link opened after an `await` is blocked by phone pop-up blockers; (3) parts links open in a new tab.
- **Type consistency:** the song row shape `{id, title, artists: string[], youtube_id: string|null}` is used by both routes (Task 3), `youtubeParts` / `listText` (Task 2) and the page (Task 6); `addSongs` takes `{id, title?}` (Task 4) and is fed export rows (Task 7) and artist songs (Task 5).
- **Names:** `MAX_PLAYLIST`, `YOUTUBE_LIST_CAP`, `liveSearchParts`, `fetchSongsByIds`, `fetchSearchExport`, `useMyPlaylist`, `sharePath`, `parseShared`, `reconcile` are used with the same spelling throughout.
