# Simpler Browse Filters and Snapshot Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Simplify the public browse sidebar (fewer levels, hover descriptions, unambiguous lyric vs sound names) and rebuild the admin dashboard as a Spotify check plus one snapshot card per database area.

**Architecture:** Headings are renamed once at their source constants. The public facet payload gains a `definition` per option (codebook text) which the sidebar shows through the existing `InfoTip`. A new read-only `GET /api/admin/curation/overview` gathers every dashboard count from existing count functions in one request; a pure, node-tested `dashboardModel.js` decides which rows show; `Dashboard.jsx` renders them.

**Tech Stack:** Node/Express + PostgreSQL (`node:test`), React/Vite (pure utils tested with `node --test`; components checked by `npm run lint`, `npm run build` and a browser smoke).

**Spec:** `docs/superpowers/specs/2026-12-09-filters-and-dashboard-design.md` (approved mockups are in the gitignored `.superpowers/brainstorm/1465-1796808542/content/filters-and-dashboard.html`).

## Global Constraints

- Work on a new branch `session-simpler-filters-dashboard` (project convention); merge only after the curator's smoke test.
- YAGNI: no new filters, no change to filter logic, URL params, chip labels or sort. Unused code this work orphans (`FilterSection` `note`, `.dash-tile*` CSS) is deleted.
- Hover only: no "i" icons, no always-on definition text. Hover text is codebook wording only, never lyric text; `lyrics_privacy.test.js` and `publicInput.test.js` must stay green.
- Admin UI follows `docs/ADMIN_UI.md`; all styling uses tokens (`--bg-*`, `--text-*`, `--accent-*`, `--space-*`, `--border-*`), no raw colours.
- The dashboard must not run the duplicate scan or the Spotify validation. Data quality shows only counts that `curation.queueCounts` already returns.
- The Spotify read (`/api/admin/spotify/compare`) stays its own request so the rest of the dashboard never waits for it.
- Backend tests use a unique fixture sentinel per file (this plan uses `ZZZOVW`) and clean up in `after`. Never `taskkill` all node; never create scratch scripts inside `backend/` (nodemon restarts).
- Git: `git add` explicit paths only (never `git add backend`); commit with `git commit -F <message file in the scratchpad>` run from the repo root; end every message with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Commands: backend `cd backend && node --test test/<file>`; frontend `cd frontend && node --test src/utils/<file>`, `npm run lint`, `npm run build`.

## Review Focus

- A suppressed or hidden code (NONE, ABSENT) must never gain a hover definition or appear as an option. Pinned in Task 2.
- The song-page attributes card hides Clarity and Focus by matching the label strings; renaming those headings would silently show them. Pinned in Task 1 (match on `key` instead).
- Dashboard with a zero-everything database, a partial payload (missing keys), or no payload (request failed) must not crash. Pinned in Task 4; the failed request shows a message in Task 7.
- Keyboard users must not gain an extra tab stop per filter option from the tooltip wrapper. Pinned in Task 5 (`focusable={false}` plus a manual Tab check).
- Existing shared links must keep working: `?on_spotify=true&has_youtube=true&has_analysis=true` still checks the three boxes in the merged section and shows a count of 3. Pinned in Task 6.
- The Spotify read failing must leave the rest of the dashboard rendered. Pinned in Task 7.

---

### Task 1: Rename the headings at their source

**Files:**
- Modify: `backend/services/metadataCodebook.js:17-22`, `backend/services/acousticCodebook.js:11-20`, `backend/services/analysis.js:124-129`
- Modify: `frontend/src/components/LyricalAnalysis.jsx:40-42`, `frontend/src/pages/about/AnalysisReference.jsx:80,90`
- Test: `backend/test/metadataCodebook.test.js:13`, `backend/test/acousticCodebook.test.js:14`, `backend/test/analysis.test.js:115-116,168,187-188`, `backend/test/audioAnalysis.test.js:66,140`

**Interfaces:**
- Produces: component headings `'Point of view'`, `'Attitude'`, `'How direct'`, `'How central'`, `'Speaking to'`, `'Emotions'`; audio heading `musical_mood` = `'Musical mood'`. Each entry of `getSongAnalysis(...).attributes` now also carries `key` (the component key, e.g. `'clarity'`, `'focus_amount'`).

- [ ] **Step 1:** Create branch `session-simpler-filters-dashboard`. Commit the spec and this plan first (`docs/superpowers/specs/2026-12-09-filters-and-dashboard-design.md`, `docs/superpowers/plans/2026-12-09-filters-and-dashboard.md`).
- [ ] **Step 2: Update the tests to the new names (they fail first).** `metadataCodebook.test.js:13` expects `['Point of view','Attitude','How direct','How central','Speaking to','Emotions']`; `acousticCodebook.test.js:14` and `audioAnalysis.test.js:66,140` use `'Musical mood'` for the first audio heading/label; `analysis.test.js` `byLabel['Tone']`→`byLabel['Attitude']`, `'Focus'`→`'How central'`, and the `labels.includes` checks use `'How direct'` / `'Attitude'`. Add to `analysis.test.js` next to line 115: `assert.equal(attrs.find(a => a.key === 'lyrical_tone').label, 'Attitude')` (use the test's existing attributes variable).
- [ ] **Step 3:** Run `node --test test/metadataCodebook.test.js test/acousticCodebook.test.js test/analysis.test.js test/audioAnalysis.test.js`. Expected: FAIL on the renamed expectations.
- [ ] **Step 4: Rename.** Change the `heading` values in `metadataCodebook.js` and `HEADINGS.musical_mood` in `acousticCodebook.js`. In `analysis.js` `getSongAnalysis`, add `key: c.key` to each pushed attribute.
- [ ] **Step 5:** In `LyricalAnalysis.jsx` replace the label-string filter with `rawAttributes.filter(a => a.key !== 'clarity' && a.key !== 'focus_amount')` (the `'Intensity'` clause never matches a lyric attribute and is dropped; keep the explanatory comment accurate). In `AnalysisReference.jsx` change the visible text "Lyric metadata" to "The lyrics" in the jump link and the `<h2>`; keep `id="lyric-metadata"` so existing links still work.
- [ ] **Step 6:** Run the Step 3 command, then `node --test test/referenceCodebook.test.js test/lyrics_privacy.test.js`, then `cd ../frontend && node --test src/utils/soundLayout.test.js && npm run lint`. Expected: all PASS.
- [ ] **Step 7:** Commit `feat: rename lyric and sound filter headings` (explicit paths).

### Task 2: Serve a hover definition with every facet option

**Files:**
- Modify: `backend/services/analysis.js` (`scalarFacets` options, `facetTree` codes), `backend/services/audioAnalysis.js` (`audioFacets` options)
- Test (create): `backend/test/facetDefinitions.test.js`

**Interfaces:**
- Consumes: `codebook.codeDefinition(key, code)` (metadataCodebook), `acoustic.codeDefinition(key, code)` (listener text), taxonomy `definition` already in `DEFS` in `analysis.js`.
- Produces: every option in `scalar_facets[*].options[]` and `audio_facets[*].options[]`, and every code in `facets[*].sub_dimensions[].groups[].codes[]`, has `definition: string` (`''` when the codebook has none). Nothing else in the payload changes.

- [ ] **Step 1: Write `facetDefinitions.test.js`** (read-only, no fixtures). Tests:
  - `scalar options carry the codebook definition`: for every component in `analysis.scalarFacets(pool)`, every option has `o.definition === codebook.codeDefinition(key, o.code)`; and `lyrical_tone`'s `INDICTMENT` definition is exactly `'Accusatory, righteous posture framing actions as severe moral crimes.'`.
  - `no option is a suppressed or invented code`: for every scalar and audio option, `cleanSelection(key, [o.code])` returns one element (use the respective codebook module).
  - `audio options carry the listener description`: for every dimension in `audioAnalysis.audioFacets(pool, {})`, `o.definition === acoustic.codeDefinition(key, o.code)`; at least one option overall has a non-empty definition. (If `audioFacets` needs per-key constraints, pass `{}` per `acoustic.FILTER_KEYS` as `test/audioAnalysis.test.js` does.)
  - `theme codes carry a definition string`: every code from `analysis.facetTree(pool)` has `typeof definition === 'string'`; at least one is non-empty.
  - `browse-facets serves them`: mount `routes/spotify.js` on an ephemeral express app (pattern: `test/artistMergeRoutes.test.js`), GET `/api/spotify/browse-facets`, assert `scalar_facets.lyrical_tone.options` entries each have a string `definition`.
- [ ] **Step 2:** Run `node --test test/facetDefinitions.test.js`. Expected: FAIL (`definition` undefined).
- [ ] **Step 3:** Add `definition` in the three option builders (`scalarFacets`: `codebook.codeDefinition(c.key, o.code)`; `audioFacets`: `acoustic.codeDefinition(key, o.code)`; `facetTree` code objects: `definition: i.definition || ''`).
- [ ] **Step 4:** Run `node --test test/facetDefinitions.test.js test/browseFilters.test.js test/analysis.test.js test/audioAnalysis.test.js test/lyrics_privacy.test.js test/publicInput.test.js`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: facet options carry codebook definitions`.

### Task 3: Dashboard overview endpoint

**Files:**
- Modify: `backend/services/leads.js` (extract `leadCounts`, export it), `backend/routes/admin.js` (new route beside `/curation/catalogue-stats`, ~line 1837)
- Create: `backend/services/overview.js`
- Test (create): `backend/test/overview.test.js` (sentinel `ZZZOVW`)

**Interfaces:**
- Produces: `leads.leadCounts(db): Promise<{new:number, checked:number, dismissed:number}>` (`listLeads` now calls it).
- Produces: `overview.overview(db): Promise<Overview>`:
  ```
  { songs:     { stats: {total, live, toFinalise, pending, rejected},   // curation.catalogueStats
                 queues: { <every curation.QUEUE_NAMES key>, inbox } },  // curation.queueCounts
    artists:   { total, queues: { ...artists.counts, ...artistEnrichment.counts } },  // total = queues.all
    leads:     { new, checked, dismissed },
    playlists: { total, empty },        // empty = playlists with no playlist_songs row
    platformLinks: { proposed, confirmed: {deezer, apple_music, tidal} } }  // platformLinks.counts
  ```
- Produces: `GET /api/admin/curation/overview` returns that JSON; failure returns 500 `{error:'Failed to load the overview'}` with no `details`.

- [ ] **Step 1: Write `overview.test.js`.** Setup as `test/artistMergeRoutes.test.js` (set `process.env.ADMIN_PASSWORD` before requiring `routes/admin`, header `X-Admin-Password`, ephemeral express app). Clean `playlists` named `ZZZOVW%` and `songs` titled `ZZZOVW%` in `before`/`after`. Tests:
  - `the route needs the admin header`: 401 without, 200 with.
  - `the payload has every area and integer counts`: top-level keys `songs, artists, leads, playlists, platformLinks`; `Number.isInteger` on `songs.stats.total`, `songs.queues['needs-lyrics']`, `songs.queues.inbox`, `artists.total`, `artists.queues['enr-review']`, `leads.new`, `playlists.total`, `platformLinks.proposed`; `artists.total === artists.queues.all`; `songs.stats.total >= songs.stats.live`.
  - `playlist counts follow the data`: read `overview(pool)`, insert one playlist with no songs and one playlist holding a `ZZZOVW` song; afterwards `total` is +2 and `empty` is +1.
  - `leadCounts matches listLeads`: `leads.leadCounts(pool)` deepEquals `(await leads.listLeads(pool,{status:'all'})).counts`.
- [ ] **Step 2:** Run `node --test test/overview.test.js`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement `leadCounts` (the existing `GROUP BY status` query, zero-filled) and `overview` (`Promise.all` over the existing count functions plus one playlists query). Add the route with the fixed error string.
- [ ] **Step 4:** Run `node --test test/overview.test.js test/leads.test.js test/curation.test.js test/artists.test.js test/enrichmentRoutes.test.js`. Expected: PASS. (`enrichmentRoutes` scans that only `artistEnrichment` names the enrichment tables; `overview.js` must call its `counts`, not query them.)
- [ ] **Step 5:** Commit `feat: admin dashboard overview endpoint`.

### Task 4: Dashboard model (pure)

**Files:**
- Create: `frontend/src/utils/dashboardModel.js`
- Test (create): `frontend/src/utils/dashboardModel.test.js`

**Interfaces:**
- Consumes: the `Overview` shape from Task 3.
- Produces:
  ```
  export const MAX_ROWS = 4
  export function areaCards(overview): Card[]   // [] when overview is null/undefined
  export function jumpBackIn(overview): Tile[]  // [] when overview is null/undefined
  Card = { key: 'songs'|'artists'|'leads'|'playlists'|'quality', title, open: string,
           headline: { value: string, sub: string, tone: 'plain'|'ok'|'work' },
           rows: { key, label, count, to }[], more: number, clear: number }
  Tile = { key: 'lyrics'|'enrichment'|'videos', title, detail, to }
  ```
  Rules (all counts read as 0 when a key is missing):
  - `rows` = the card's listed rows with `count > 0`, in the order listed below, first `MAX_ROWS`; `more` = non-zero rows beyond the cap; `clear` = listed rows with a zero count.
  - Headline numbers use `toLocaleString('en-US')`.
  - **songs** (open `/admin/songs`; headline `stats.total`, sub `"<live> live"`, tone plain; rows in order, each `to` = `/admin/songs?queue=<key>`): `inbox` Inbox, `to-process` To be processed, `to-finalise` To finalise, `needs-lyrics` Needs lyrics, `check-transcripts` Check transcripts, `needs-language` Needs language, `needs-genre` Needs genre, `needs-cover` Needs cover, `needs-album` Needs album, `needs-released` Needs released.
  - **artists** (open `/admin/artists`; headline `artists.total`, sub `""`; `to` = `/admin/artists?queue=<key>`): `needs-identity` Needs identity, `needs-check` Needs catalogue check, `enr-review` Enrichment to review, `needs-bio` Needs bio, `needs-notes` Needs advocacy notes.
  - **leads** (open `/admin/leads`; headline `leads.new`, sub `"to look into"`; rows `checked` Checked, `dismissed` Dismissed, `to` `/admin/leads`).
  - **playlists** (open `/admin/playlists`; headline `playlists.total`, sub `"playlists"`; rows `featured` Featured songs (count `songs.queues.featured`, to `/admin/songs?queue=featured`), `empty` Empty playlists (to `/admin/playlists`)).
  - **quality** (open `/admin/data-quality`; rows from `songs.queues`, `to` = songs queue link: `junk-lyrics` Junk lyrics, `broken-video` Broken video, `genre-conflicts` Genre conflicts, `needs-sample-approval` Needs sample approval, `check-links` Check links). Headline: sum of those five counts; sum 0 → value `"OK"`, sub `""`, tone `ok`; else value the sum, sub `"to fix"`, tone `work`.
  - `jumpBackIn`: `lyrics` "Check lyrics" (counts `needs-lyrics` "need lyrics", `check-transcripts` "transcripts to check"; to `/admin/songs?queue=needs-lyrics`), `enrichment` "Review enrichment" (`artists.queues['enr-review']` "artists"; to `/admin/artists?queue=enr-review`), `videos` "Check videos" (`needs-video` "missing", `broken-video` "broken"; to `/admin/songs?queue=needs-video`). `detail` joins the non-zero parts as `"301 need lyrics · 14 transcripts to check"`; a tile with all-zero counts is omitted.

- [ ] **Step 1: Write `dashboardModel.test.js`** with one fixture overview. Tests: `null and undefined give no cards or tiles`; `the songs card hides zero rows, keeps list order and caps at four` (fixture with six non-zero queues → `rows.length === 4`, `more === 2`, `clear` equals the zero-count listed queues); `headline numbers are formatted` (`1330` → `'1,330'`); `quality is OK only when all five counts are zero, otherwise the sum` (both fixtures); `a payload with missing keys does not throw and reads as zero` (`{songs:{}}`, `{}`); `jumpBackIn builds the detail string and omits an all-zero tile`; `every row link points at a real admin route prefix` (`/admin/songs?queue=`, `/admin/artists?queue=`, `/admin/leads`, `/admin/playlists`).
- [ ] **Step 2:** Run `cd frontend && node --test src/utils/dashboardModel.test.js`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement with one config table per card (key, label, source), so adding a row is one line. No DOM, no imports.
- [ ] **Step 4:** Re-run the test and `npm run lint`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: dashboard model`.

### Task 5: Hover plumbing in the shared filter components

**Files:**
- Modify: `frontend/src/components/InfoTip.jsx`, `FilterSection.jsx`, `ScalarFacetGroups.jsx`, `ThemeFacetTree.jsx`, `GenreFilterTree.jsx`, `frontend/src/styles/components.css` (only if the bubble needs positioning for sidebar width)

**Interfaces:**
- Produces: `<InfoTip text focusable>`: `focusable` defaults `true` (today's behaviour); when `false` the trigger has no `tabIndex`, and the bubble still opens when a descendant (the checkbox or toggle button) takes focus, because the wrapper's `onFocus`/`onBlur` already bubble. An empty `text` still returns `children` unchanged.
- Produces: `<FilterSection title hint count defaultOpen>`: optional `hint` string wraps the title text in `<InfoTip text={hint} focusable={false}>`. The `note` prop is kept until Task 6 removes its last user, then deleted with its CSS.

- [ ] **Step 1:** Add `focusable` to `InfoTip` and `hint` to `FilterSection`.
- [ ] **Step 2:** `ScalarFacetGroups`: pass `hint={g.description}` to each `FilterSection`; wrap each option's label text in `<InfoTip text={o.definition} focusable={false}>`.
- [ ] **Step 3:** `ThemeFacetTree`: dimension `FilterSection` gets `hint={dim.description}`; each code label is wrapped in `InfoTip text={c.definition}` (`focusable={false}`). Sub-dimension and group rows get no tooltip (the payload has none).
- [ ] **Step 4:** `GenreFilterTree`: wrap the parent genre label in `InfoTip text="Selects everything inside it" focusable={false}` (this replaces the removed Genre note; subgenres get none).
- [ ] **Step 5:** `cd frontend && npm run lint && npm run build`. Expected: both succeed.
- [ ] **Step 6: Manual check** (start backend + frontend; `http://localhost:5173`): open the Sound section, hover "Heavy/Intense" and a group heading: a bubble shows the codebook text; press Tab through Sound > Intensity: exactly one tab stop per checkbox and the bubble appears on focus; a code with an empty definition shows no bubble. If the bubble is clipped by the sidebar or drawer, fix the positioning in `components.css` using tokens.
- [ ] **Step 7:** Commit `feat: hover descriptions on filter headings and options`.

### Task 6: Restructure the sidebar

**Files:**
- Modify: `frontend/src/components/SearchAndFilter.jsx` (the `filterGroups` block, ~lines 317-467), `FilterSection.jsx` (delete `note`), `frontend/src/styles/components.css` (add `.filter-inline`; delete `.filter-note` rules at ~954 and ~2355 and `.sidebar-group-label` ~2432 if no longer used: grep first)

**Interfaces:**
- Consumes: `FilterSection` `hint`, facet `definition` (Tasks 2, 5). Filter keys, URL params, chips and `removeChip` are untouched.
- Produces: section order **Genre · Year + Length · Themes · The lyrics · Sound · Show only · Language**.

- [ ] **Step 1:** Delete all four `note` props and both `sidebar-group-label` paragraphs. The Themes caveat moves to the heading hover: `hint={\`Counts only songs with lyrics analysis (${filterOptions.availability?.coded_count || 0}). Pick a group or sub-dimension for any code inside it; picks narrow together.\`}`.
- [ ] **Step 2:** Rename titles: "Genre & style" → "Genre", "Themes & advocacy" → "Themes", "Lyric metadata" → "The lyrics". Sound is unchanged (its Tempo child stays).
- [ ] **Step 3:** Render Year and Song length with no collapse: one `.filter-inline` block (label, the two year inputs; label, the length pills) using the existing input and pill markup, no `FilterSection`. Tokens only.
- [ ] **Step 4:** Replace "Available on" and "Analysis" with one `FilterSection` titled "Show only", `count` = number of true flags among `on_spotify`, `has_youtube`, `has_analysis`. Render the three checkboxes from one array `[['on_spotify','On Spotify'],['has_youtube','Has YouTube'],['has_analysis','Has song analysis']]` (replacing the three duplicated blocks; count source is `filterOptions.availability[key]`; zero-and-unchecked stays disabled with the `is-zero` class). "Has song analysis" gets `InfoTip` text `"Not every song has been analysed yet."`. Language keeps its own section.
- [ ] **Step 5:** Delete the now-unused `note` prop from `FilterSection` and the CSS noted above.
- [ ] **Step 6:** `cd frontend && node --test src/utils/browseUrlState.test.js && npm run lint && npm run build`. Expected: PASS.
- [ ] **Step 7: Manual check:** the sidebar matches the mockup (no notes, no group labels, Year and Length always visible); open `/?on_spotify=true&has_youtube=true&has_analysis=true`: all three boxes are checked inside Show only, the badge shows 3, and the chips are "On Spotify", "Has YouTube", "Has analysis"; the mobile drawer (narrow window) still opens and filters.
- [ ] **Step 8:** Commit `feat: simpler browse filter sidebar`.

### Task 7: Rebuild the dashboard

**Files:**
- Modify: `frontend/src/components/admin/Dashboard.jsx`, `SpotifySyncCard.jsx`, `PlatformLinksCard.jsx`, `frontend/src/styles/admin.css` (replace `.dash-tile*`, `.dash-health`, `.dash-section` rules at ~160-179 with the new ones; delete any the page no longer uses)

**Interfaces:**
- Consumes: `GET /api/admin/curation/overview`, `/api/admin/curation/recent` (unchanged), `areaCards` / `jumpBackIn` (Task 4), the existing Spotify and platform-links routes (unchanged).
- Produces: page order: title row with **+ Add a song**; Spotify check bar; five area cards; Jump back in (tiles plus the Platform links line); Recent activity. The 19-tile `TILES` array, the Catalogue health sentence and the four separate count fetches are deleted; the Leads count the nav shows still comes from `AdminLayout`.

- [ ] **Step 1: `Dashboard.jsx`:** one `adminFetch('/api/admin/curation/overview')` plus the recent fetch; `onAdded` reloads both. While loading show `·` placeholders; if the overview request fails show `Couldn't load the overview.` with a Retry button, and still render the Spotify bar, Jump back in line for platform links, and Recent activity.
- [ ] **Step 2: Area cards.** Each card: title and an Open link, the headline (`.dash-big`, tone class from `headline.tone`), `sub`, then `rows` as `.adm-row` lines (label link, count), then a muted `"<clear> clear"` line when `clear > 0` and a muted `"+<more> more"` when `more > 0` (both link to the card's `open`). Cards sit in a responsive grid (`repeat(auto-fit, minmax(190px, 1fr))`). Jump back in tiles link to `tile.to` and show `detail`.
- [ ] **Step 3: `SpotifySyncCard.jsx`** becomes the check bar: one row with the connect state (Connect/Reconnect button only when needed), the links "<n> on the playlist, not on the site" with **Pull n as pending** and "<n> live songs not on the playlist" with **Push n to Spotify**, then Refresh; the three secondary lists (possible duplicates, no Spotify link, on playlist but not live) as small inline links when non-zero. Left border `--color-warning` when anything needs action, `--color-success` when pull and push are both zero. Behaviour is unchanged: busy lock, 60 s cache with `?fresh=1` on Refresh, push confirm list with **Confirm push** / **Cancel**, reconnect handling, `takeReturnMessage`. It renders its own error text and never blocks the rest of the page.
- [ ] **Step 4: `PlatformLinksCard.jsx`** becomes one line: confirmed counts, "<n> Apple Music links to check" link (or "No links waiting for you."), and **Find links** with the existing polling and progress sentence under it. The always-on "slow on purpose" paragraph moves to the button's `title`. Keep the run logic untouched.
- [ ] **Step 5:** `cd frontend && npm run lint && npm run build && node --test src/utils/dashboardModel.test.js`. Expected: PASS.
- [ ] **Step 6: Manual check** (log in at `/admin` yourself; never type the password): the page matches the mockup; each card row and Open link lands on the right queue or area; zero rows are hidden; stop the Spotify connection (or block `/api/admin/spotify/compare` in devtools) and confirm the cards and recent activity still render; Add a song then Reload refreshes counts.
- [ ] **Step 7:** Commit `feat: snapshot admin dashboard`.

### Task 8: Docs and final verification

**Files:**
- Modify: `CLAUDE.md` (Frontend Structure: the `FilterSection` `note` sentence and the Dashboard mention; Backend: add `services/overview.js` and the route), `docs/PROJECT_STATE.md` (changelog; decision log: headings renamed at source, Data quality card excludes the duplicate scan and Spotify validation, Spotify check first), `docs/PROJECT_PLAN.md`, `docs/PRD.md` §11 and `docs/ADMIN_UI.md` only if they describe the changed screens.

- [ ] **Step 1:** Run all backend tests (`cd backend && npm test`, or `node --test test/`) and all frontend utils tests (`cd frontend && node --test src/utils/`), plus `npm run lint`, `npm run build`, `npm run check:bundle`. Expected: all PASS; report any failure with its output rather than skipping it.
- [ ] **Step 2:** Update the docs listed above (end-session guide).
- [ ] **Step 3:** Write the curator smoke-test steps **in the chat** (not just a pointer to the docs): Browse sidebar layout and hovers, a shared link with the three flags, About > Reference headings, the song page attributes card (Clarity and Focus still hidden, Tone now Attitude), the dashboard cards and links, Spotify bar with a failed read.
- [ ] **Step 4:** Commit `docs: filters and dashboard simplification` and push the branch; do not merge before the curator's smoke test.
