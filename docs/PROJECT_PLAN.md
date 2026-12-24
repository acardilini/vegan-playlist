# The Vegan Playlist — Modernisation Project Plan

_Last updated: 2026-07-20_

This is the phased roadmap for modernising the prototype into a clean, branded, deployable
product. See [`PROJECT_OVERVIEW.md`](./PROJECT_OVERVIEW.md) for the philosophy and
[`PROJECT_STATE.md`](./PROJECT_STATE.md) for where we currently are.

## How This Plan Works

- **Phases** are large, ordered stages of the modernisation. Finish one before starting the
  next (though Phase 0 findings may re-shape later phases).
- **Sessions** are the unit of work inside a phase — one focused chunk completable in a
  single working session. Sessions are a guide, not a contract; split or merge as reality
  demands, and record any change in `PROJECT_STATE.md`.
- **Smoke test** — every session that changes code ends with one: launch the backend and
  frontend and exercise the affected flow (as a user would), confirming nothing broke.
  Audit/design-only sessions have no smoke test (nothing to run) — note that instead.
- **YAGNI governs everything** — defer anything not needed now.

Legend: ☐ not started · ◐ in progress · ☑ complete

---

## Phase 0 — Discovery & Audit
**Goal:** Capture the full current state so nothing is lost. No production code changes.
**Exit criteria:** Feature Inventory complete; DB and Spotify audits documented; truth-source
model designed and recorded as a decision.

- ☑ **Session 0.1 — Feature Inventory.** Walk every screen and every endpoint of the running
  prototype. For each feature record: what it does, where it lives, what data it touches, and
  a decision (keep / rebuild / drop / defer). Output: a Feature Inventory document.
  _Smoke test: n/a (audit only). Done 2026-07-07 → [`FEATURE_INVENTORY.md`](./FEATURE_INVENTORY.md)._
- ☑ **Session 0.2 — Database audit.** Document the real schema (including migration files),
  row counts, data-quality issues, orphaned records, and the categorisation data actually
  present vs. empty. _Smoke test: n/a (read-only audit). Done 2026-07-07 →
  [`DATABASE_AUDIT.md`](./DATABASE_AUDIT.md). Headline: the DB holds NO curatorial data —
  all categorisation/review fields are empty; 1,208 = 674 (2025 import) + 534 (Apr 2026
  import); 18 true duplicate pairs; audio features all NULL and unobtainable from Spotify._
- ☑ **Session 0.3 — Spotify API audit.** Document what is currently pulled, what the API
  offers that we could use, the sync mechanism, auth flow, and rate limits. Identify which
  fields should be "enrichment" vs. "truth". _Done 2026-07-07 →
  [`SPOTIFY_API_AUDIT.md`](./SPOTIFY_API_AUDIT.md). Headlines: album covers still available —
  missing ones are our sync's bug (backfillable); audio features/previews/recommendations
  confirmed dead for this app; live playlist = 1,216 tracks vs 1,208 in DB. Shipped one fix:
  sync endpoints defaulted to the WRONG playlist (a Lofi Girl list) — now the real one._
- ☑ **Session 0.4 — Truth-source & data-source strategy.** Design the authoritative data
  model: how the curated dataset becomes the source of truth, how Spotify enrichment attaches,
  and how the messy new-songs file will be consolidated. Record as a decision. _Done
  2026-07-07 → [`TRUTH_SOURCE_DESIGN.md`](./TRUTH_SOURCE_DESIGN.md) (approved by curator).
  **Phase 0 exit criteria met — Phase 0 complete.**_

## Phase 1 — Data Foundation (Truth Source) ✅ complete (2026-07-08)
**Goal:** Stand up the authoritative dataset and the Spotify-enrichment approach.
**Exit criteria:** A single trusted dataset containing existing + newly identified songs;
enrichment pipeline defined; curatorial fields protected from sync overwrites. — _Met: truth
source + publication staging live, enrichment pipeline shipped, integrity pass done, and the
staging-queue admin UI (1.4) gives the curator end-to-end control over the pending → included →
published lifecycle._

- ☑ **Session 1.1 — Schema migration + consolidation import.** Per
  [`TRUTH_SOURCE_DESIGN.md`](./TRUTH_SOURCE_DESIGN.md): add `status`/`lyrics_status`/link
  columns + local-only `song_lyrics` table (first tracked migration file); import both
  spreadsheets (idempotent script, dry-run first, DB backup); public routes filter to
  `status='included'`. _Smoke test: site shows only included songs; counts match the design's
  expected end state; no lyrics reachable via API._ _Done 2026-07-07: migration
  `001_truth_source.sql` + `scripts/consolidateSpreadsheets.js`. End state 1,398 included /
  175 pending / 243 rejected / 929 local lyrics (matches design ±the 18 sheet-vs-DB status
  conflicts, reported not applied). Public routes also gained LEFT JOIN albums so
  non-Spotify songs render. Smoke test ✅._
- ☑ **Session 1.2 — Spotify enrichment pipeline.** Implement/adjust so the truth source is
  authoritative and Spotify fills details where a match exists, without overwriting
  curatorial data. Includes the queued backfill: re-enrich the 534 Apr-2026 songs (275 bare
  albums — covers/dates — and ~245 bare artists), and close the 8-track gap to the live
  playlist. Replaces all three legacy import paths (see `SPOTIFY_API_AUDIT.md` §3).
  _Smoke test: run enrichment on a sample, confirm reviews/coding untouched._ _Done
  2026-07-07: `scripts/enrichFromSpotify.js` + `utils/playlistSync.js`; 151/190 manual songs
  attached (34 to review in 1.3), all albums backfilled (covers/dates/labels), 414 artists
  enriched, 3 playlist tracks added as pending; admin sync endpoints rebuilt import-only.
  Curatorial md5 checksum byte-identical pre/post ✅._
- ☑ **Session 1.2b — Publication staging** (curator-requested, designed + approved
  2026-07-07 → [`PUBLICATION_STAGING_DESIGN.md`](./PUBLICATION_STAGING_DESIGN.md)).
  `published` flag orthogonal to `status`; public site = included **and** published;
  publish/unpublish admin endpoints; 1,359 grandfathered live, 39 in To-finalise.
  _Smoke test ✅: totals 1,359, publish/unpublish cycle, 409 on non-included._
- ☑ **Session 1.3 — Data integrity pass.** Merged the 18 duplicate pairs (kept the 2025
  canonical with its enrichment/YouTube; backfilled only NULL enrichment scalars; the one
  loser-side YouTube video was re-pointed, not lost). Swept 19 orphan albums + 1 orphan
  artist (Flaex — Queen V was no longer orphaned). Re-ran the consolidation: file-1
  multi-matches 27 → 5, lyrics applied to the newly-unblocked rows (song_lyrics 929 → 947).
  End state: **1,801 songs / 1,380 included / 1,341 live / 178 pending / 243 rejected**;
  0 orphans. Remaining curator judgment calls captured in
  [`SESSION_1.3_CURATOR_DECISIONS.md`](./SESSION_1.3_CURATOR_DECISIONS.md) (status conflicts,
  attach typos vs not-on-Spotify, a new CLEARxCUT dup from the 1.2 diff, unmatched rows).
  _Smoke test ✅: db-stats=1341, merged songs render with artists, search returns one row per
  former dup, deleted dup ids 404._
- ☑ **Session 1.4 — Minimal staging-queue admin UI.** Staging tab in `AdminInterface` with
  four sub-views per `PUBLICATION_STAGING_DESIGN.md`: **To process** (pending — Attach
  Spotify / Add play link / Include / Include&Publish / Reject), **To finalise** (included
  but unpublished — shows missing play link/artwork, Publish button), **Live** (published,
  search-to-find — Unpublish), and **Add candidates** (bulk Spotify track/playlist URL
  intake → pending, with spotify_id + title/artist dedupe). Lyrics paste + categorisation
  deferred (categorisation is non-essential per the design §4; YAGNI). Backend =
  `services/staging.js` + 6 admin endpoints + 13 node:test cases. _Smoke test ✅: totals 177
  pending / 39 to-finalise; include/reject/play-link/publish/unpublish and candidate-dedupe
  all exercised reversibly against the real DB, state restored byte-for-byte; frontend build
  clean._ **Branch `session-1.4-staging-queue` awaiting merge to `main` after curator
  click-through.**

## Phase 2 — Architecture Cleanup
**Goal:** A maintainable codebase, same behaviour.
**Exit criteria:** `App.jsx` decomposed into pages/components; dead scripts and duplicate
routes pruned; clear frontend/backend structure and conventions documented.

- ☑ **Session 2.1 — Frontend decomposition** _(done 2026-07-08)_. Extracted the five inline
  pages from `App.jsx` (2,001 → 49 lines) into `src/pages/` (Home, Song Detail, Playlists,
  Playlist Detail, About) and the shared inline components into `src/components/`
  (NavigationMenu, SongCard, PaginationControls, AddToPlaylistModal); deleted the dead
  `ArtistsPage` (~270 lines, Phase 0 drop) and unused `DescriptionSection`. _Smoke test ✅:
  all 9 routes rendered headlessly against the live backend — pages, data, search
  (`?q=vegan` → 198 hits), bad-song-id error state, admin login all behave as before;
  build + lint clean._
- ☑ **Session 2.2 — Backend consolidation** _(done 2026-07-08)_. Executed the admin audit
  ([`ADMIN_AUDIT.md`](./ADMIN_AUDIT.md)): deleted the 17 dead `admin.js` routes +
  `admin_simple.js`; converted the 2 DDL-over-HTTP routes to catch-up migrations
  (`003_lyrics_links.sql`, `004_discography_tracking.sql`) and removed their UI callers;
  grouped the 28 live routes into six banner-named domains in `admin.js` (2,926 → 2,237
  lines); added the submissions→pending bridge `POST /api/admin/submissions/:id/add-to-pending`
  (`staging.addSubmissionAsPending`, +4 node:test cases, 17/17 green); executed the Phase 0
  inventory's other drops (9 spotify.js debug/dead routes incl. `GET /artists`, 3 youtube.js
  routes, the lyrics.js router file, submissions `GET /stats`, analytics
  `GET /audio-features` + its Dashboard chart/filter). Net −1,779 lines. _Smoke test ✅:
  44/44 HTTP checks — public API intact (db-stats 1342, search 198 for `vegan`,
  song detail/similar, analytics, playlists, youtube), every deleted route 404s, all 28+1
  admin routes exercised incl. the live Spotify mismatch report, auth 401s without the
  password; frontend build + lint clean._
- ☑ **Session 2.2b — Admin UI consolidation** _(done 2026-07-09)_. Per `ADMIN_AUDIT.md` §3:
  shared `adminFetch` helper (`src/api/adminApi.js`, relative `/api` URLs + password header,
  all 11 admin components); `AdminInterface.jsx` 2,327 → 176 lines (Manage Songs/Playlists →
  `ManageSongsTab.jsx`/`ManagePlaylistsTab.jsx`); one shared `CategorizationFields.jsx`
  behind the manual-song form, edit modal, and Bulk Categorization; Sync + mismatch report
  moved into Staging → Add candidates (first *working* sync UI — the old buttons' functions
  were dead code); Duplicate Manager pure data-quality (dead removed-songs view deleted);
  Submissions "Approve & add to pending" wired to the authed 2.2 bridge. Net ≈ −975 lines.
  _Smoke test ✅ 28/28: headless walk of all 10 tabs + live mismatch report + end-to-end
  submission→pending bridge run, verified in DB and cleaned up; node:test 17/17._
- ☑ **Session 2.3 — Script cleanup** _(done 2026-07-10)_. Deleted 37 of the 41 one-off
  scripts (git history preserves them); kept 4 documented in a new
  `backend/scripts/README.md`: `consolidateSpreadsheets.js`, `enrichFromSpotify.js`,
  `auditDatabase.js`, `exportAllSongsData.js` (+ `database/migrations/` as the schema
  channel). Deviation from the Phase 0 inventory keep-list recorded in the Decision Log
  (`importSpotifyDataEnhanced.js`/`syncSpotifyPlaylist.js` superseded by the 1.2 pipeline;
  `runMigration.js` was hardcoded one-off DDL, not a runner). Stale sync docs in
  `README.md`/`CLAUDE.md` rewritten to the truth-source model. _Smoke test ✅: retained
  `auditDatabase.js` ran clean (read-only); backend started, public featured + search
  routes serve real data (search `vegan` = 198, unchanged)._

## Phase 3 — Brand & UI Rebuild
**Goal:** Apply the brand kit onto the now-clean frontend.
**Exit criteria:** Design system in place; all pages restyled to brand; responsive and
accessible. — _Met — **Phase 3 complete** (3.3 merged to `main` 2026-07-12 on curator
go-ahead): design system live since 3.1, every route
restyled to brand across 3.1–3.3, full-route smoke test found zero horizontal overflow
at 390px and zero console errors on all 11 routes, and Session 3.3's accessibility pass
added keyboard access + aria-labels + one-h1-per-route + focus-visible rings site-wide._

- ☑ **Session 3.1 — Design system foundation.** _Done 2026-07-10; merged to `main`
  2026-07-10 after curator click-through._ Brand-kit tokens →
  `frontend/src/styles/tokens/` + `base.css` + `components.css` (imported after App.css
  to win the cascade); legacy `:root` bridged to tokens so every page re-brands at once;
  Spotify greens + gradients swept; SongCard/MoodBadge de-emoji'd, striped artwork
  placeholder. Bonus: found + fixed the CSS bug (orphaned media query hiding
  `.song-artwork` globally) that had hidden all album covers — the "broken cover API"
  myth. _Smoke test ✅: home (desktop+mobile), song detail, artists, playlists render
  with brand styling; build + lint clean._
- ☑ **Session 3.2 — Public pages restyle.** _Done 2026-07-11; merged to `main`
  2026-07-11 after curator click-through._ Home (kit hero + stat badges +
  new copy), Browse/Search (token restyle of the filter suite), Song Detail (kit 16:9
  scrim hero; "Animal advocacy analysis" renamed + hidden when uncoded — curator
  request; dead audio-features panel removed), Artists (kit cards + photo-hero profile
  with popularity bars). ~2,700 lines of legacy App.css deleted; shared page vocabulary
  added to components.css. _Smoke test ✅: headless walk of all four pages at 1280 +
  390; build + lint clean (0 errors)._
- ☑ **Session 3.3 — Remaining pages & polish.** _Done 2026-07-11; merged to `main`
  2026-07-12 (merge `48a4529`) after curator go-ahead._
  Playlists made read-only (curator decision — create/remove controls deleted,
  `AddToPlaylistModal` removed; backend untouched), Playlist Detail restyled to
  artist-page row conventions (fixes the 3.2 40px-thumbnail clash), Submit (kit form +
  guidelines sidebar), Dashboard (kit layout, brand-token Chart.js), About (kit
  structure + curator's merged copy, live stat badges via new `utils/stats.js`).
  Accessibility pass: keyboard access + aria-labels on all clickable cards, one `<h1>`
  per route (app-shell heading became a `.site-title` link), focus-visible rings. Admin
  light touch: 10-tab headless walk found zero breakage, no admin code changed.
  App.css 6,287 → 5,187 lines; both pre-existing esbuild CSS warnings gone. The
  3.2-era "site-wide 390px overflow" **did not reproduce** — verified fixed already by
  3.2's own follow-up commit, so the planned shell-fix task was dropped (see Decision
  Log). _Smoke test ✅: full walkthrough of every route (11 routes × 1280 + 390 = 22
  checks) — no overflow, no console errors, no emoji in visible text; admin login + all
  10 tabs clean (two pre-existing, admin-only, untouched-this-session issues noted for
  the record, not regressions); `npm run build` clean; `npx eslint src/` → 0 errors._

## Phase 4 — Admin Rebuild
**Goal:** Make the admin the streamlined heart of the operation so the curator keeps adding
songs (anti-stagnation). Reorganise 10 tool-tabs → 5 job-areas around a single full-page
Curation Workbench fed by derived queues.
**Exit criteria:** The curator can take a song from capture → lyrics/enrichment → publish on
one screen; the old scattered tabs are gone; nothing data is lost.
**Design:** [`superpowers/specs/2026-07-12-admin-workbench-design.md`](./superpowers/specs/2026-07-12-admin-workbench-design.md)
(decomposes the rebuild into sub-projects A–F; brainstormed 2026-07-12).

Sub-projects (each = its own spec→plan→build cycle; A is split into plans A1–A4):

- ☑ **A — Curation Workbench & lifecycle/queues** _(complete 2026-07-17 — A1–A4 all merged to
  `main`)._ The spine: single-song workbench, derived queues, `song_processing` table,
  publish-incomplete. _Spec approved; plans:_
  - ☑ **A1 — Data & backend foundation** _(done 2026-07-13, merged to `main`)._ Migration 006
    (`song_processing`, `songs.language`, `song_lyrics.translation`); `curation.js` (processing
    state · queues + counts · workbench read · per-panel saves); `videos.js` (one-primary
    invariant); lyrics-privacy guardrail. Reuses `staging.js` lifecycle. Plan:
    [`superpowers/plans/2026-07-12-admin-workbench-A1-backend.md`](./superpowers/plans/2026-07-12-admin-workbench-A1-backend.md).
    _Smoke test ✅: `node --test` green (40/40) + admin route curl checks (counts/queue/workbench)
    + 404 on missing song + 401 without auth._
  - ☑ **A2 — Admin nav shell + Songs area** _(done 2026-07-14, branch `session-A2-shell-songs`
    merged to `main` 2026-07-14)._ 5-area nested-route shell (`AdminLayout` + top-bar nav);
    Songs area (queue rail off `/curation/counts` incl. new `live` count + paginated list off
    `/curation/queue` + search + Add-a-song); Artists/Playlists/Data-quality re-parented; Workbench
    **stub** at `/admin/song/:id`; old `AdminInterface` deleted. Backend: `live` count +
    `curation.quickCapture` (pending). _Smoke ✅: backend 42/42; build+eslint clean; headless 17/17._
  - ☑ **A3 — The Workbench page** _(done 2026-07-16, branch `session-A3-workbench`)._ Full
    two-column workbench replacing the A2 stub at `/admin/song/:id`: sticky top bar (status badges,
    completeness row, lifecycle buttons, within-page Prev/Next) + panels for Details, Lyrics (+
    interactive highlights picker), Video, Links, Analysis (read-only), Notes; autosave-on-blur via a
    shared `AutoText`/`SaveTag` primitive; reject-confirm; quick-search links. Frontend-only (consumes
    A1 endpoints). Deleted StagingQueue/LyricsLookupManager/YouTubeVideoManager/ManageSongsTab +
    WorkbenchStub after a clean data-parity check. _Executed via subagent-driven development (per-task
    reviews + whole-branch review, all clean). Smoke ✅: backend 42/42; build+eslint clean; headless
    10/10 workbench flow._
  - _Between A3 and A4 (2026-07-16): **curator manual smoke test** of the Phase 3 public site +
    A2/A3 admin — all flows work. 7 polish fixes + 2 quick-search/"Open" features landed in one
    pass (admin login-CSS root cause, filter-chip removal, playlist covers, date-field width,
    Spotify-button move, English quick-pick; YouTube/Bandcamp search links + Open buttons). See
    PROJECT_STATE Changelog/Decision Log. Committed straight to `main`._
  - ☑ **A4 — Dashboard landing + cleanup** _(done 2026-07-17, branch `session-A4-dashboard` merged
    to `main` — merge `77ea3b5`, pushed)._ Real `/admin` Dashboard: action tiles → Songs queues,
    catalogue-health line, recent-activity feed → workbench, Add-a-song; read-only
    `GET /curation/catalogue-stats` + `/curation/recent`. Deleted the old admin `DataCompletionDashboard`
    (NOT the public `DataDashboard.jsx`) + `/completion-stats` route + `DashboardStub`. _Executed via
    subagent-driven development (per-task + opus whole-branch reviews, all clean). Smoke ✅: backend
    45/45; build+eslint clean; live headless + curator manual (13/13)._
- ◐ **B — Analysis integration** _(in progress — brainstormed + spec'd 2026-07-17; B1 plan written,
  executing)._ Replace the mocked 5-array categorisation with the real `song_lyric_analysis` coding +
  `vector_space.json` across five display-only surfaces: public song page ("Option C" layout), full
  faceted browse (all-AND, coded-only), a new **Explore** vector-space map page (2D+3D, spotlight
  filter), the public DataDashboard theme chart (`vegan-themes` repointed), and the admin workbench
  read-only Analysis panel + "Needs-analysis" queue. `gemma4:latest` only; `taxonomy.json` vendored in;
  migration 007 drops the five empty mock columns. Spec:
  [`superpowers/specs/2026-07-17-B-analysis-integration-design.md`](./superpowers/specs/2026-07-17-B-analysis-integration-design.md).
  Plans (one spec → four builds, like A1–A4):
  - ☑ **B1 — Backend & data foundation** _(done 2026-07-18, branch `session-B1-analysis-backend` merged
    to `main` — merge `4d5d6ee`, pushed)._ `services/analysis.js` (4-level taxonomy loader,
    `getSongAnalysis` w/ sub-dimension enrichment, `facetTree` hierarchical facets w/ distinct-song rollup
    counts, `facetFilterConditions` all-AND, `themeCounts`); public `/api/analysis` router; `/search` facet
    filtering; `vegan-themes` repoint; `getWorkbench` full analysis; migration 007 dropped the 5 mock columns
    + a dead dependent view; mock-reference removal from spotify/analytics/admin + export/audit scripts.
    _Executed via subagent-driven development (per-task + opus whole-branch reviews, all clean). Smoke ✅:
    backend 54/54; live headless smoke (facet tree, sub-dimension analysis, /search AND-narrowing, real
    vegan-themes, workbench analysis)._ Plan:
    [`superpowers/plans/2026-07-17-B1-analysis-backend.md`](./superpowers/plans/2026-07-17-B1-analysis-backend.md).
  - ☑ **B2 — Song page + workbench panel + mock-UI deletion** _(done 2026-07-19, branch
    `session-B2-song-page-analysis` merged to `main`, pushed)._ `LyricalAnalysis` Option-C component
    (attributes card + sub-dimension-coloured chips + inline mini-legend + evidence toggle) on the public
    song page + read-only admin workbench; enriched analysis payload (per-code definitions + scalar
    attribute labels); shared `subDimensionPalette.js`; DataDashboard theme chart on real `vegan-themes`;
    mock categorisation UI deleted (`CategorizationFields`/`BulkCategorizationWorkflow`/`BulkEditModal`).
    _Smoke ✅: backend 56/56; build + lint clean; live smoke of all 3 surfaces, curator-confirmed._ Plan:
    [`superpowers/plans/2026-07-18-B2-song-page-analysis.md`](./superpowers/plans/2026-07-18-B2-song-page-analysis.md).
  - ☑ **B3 — Browse & Search overhaul** _(done 2026-07-20, branch `session-B3-browse-search` merged to
    `main`, pushed; grew to four curator-smoke rounds)._ Effective-genre fix (`COALESCE(songs.genre,
    primary artist's first genre)`, query-time, 492→~1,003 coverage); thematic facet tree with
    **selectable sub-dimensions/groups** (AND-of-terms — code=exact, group/sub-dim=OR over its codes);
    new filters (length/availability/analysis/language); removable chips; **left-sidebar layout** + mobile
    drawer; **dynamic exclude-self counts** (`/api/spotify/browse-facets` + shared
    `services/browseFilters.buildWhere`); Date-added sort (`COALESCE(playlist_added_at, date_added)`);
    colour-forward theme-tree hierarchy restyle; Popularity sort dropped. Backend 75/75; two clean opus
    whole-branch reviews; curator-confirmed all four rounds. Specs/plans under `superpowers/`
    (`2026-07-19-B3-browse-search*`, `2026-07-19-B3-rework-*`, `2026-07-20-B3-facet-selection-*`,
    `2026-07-20-B3-theme-tree-restyle-*`).
  - ☑ **B4 — Explore vector map** _(brainstorm **completed** 2026-07-27; spec `491733c`, plan `3f479c7`.
    **MERGED to `main` 2026-08-03 — merge `16629c5`, no-ff, branch deleted.** All 12 tasks + post-smoke
    Batch A, **both curator smoke rounds passed**, final opus review done and its findings fixed —
    30 commits, backend **165/165**, lint 0 errors, build clean. **The
    2026-08-02 curator smoke passed §1–§3 and §6/§6.4 outright** — the first end-to-end human confirmation.
    Its §4/§5 answers were **split**: **Batch A** shipped here (Semantic space dropped behind a named
    `HIDDEN_SPACES` exception, with the `space` **and** `colour` URL params now validated; the genre legend
    **names every value**, colouring the top 3 and nesting the rest as spotlightable children sharing slot
    4, because **four simultaneous categorical colours is a measured hard ceiling** on a scatter; per-space
    descriptions; dots 3.2 → 4; a quieter coverage line).
    Two premises are recorded as **measured false** in that spec: the 11-colour palette, and a 59%-uncoded
    genre figure that was really 13.9% (raw `songs.genre` read instead of `EFFECTIVE_GENRE_EXPR`). The final
    review verified every project invariant against the code and caught 2 Important — a zero-result search
    dimmed all 640 dots, and the `colour` param was unvalidated — fixed in `d6fc20a`; the 17 carried Minors
    were triaged and all carry.
    See [`B4_CURATOR_SMOKE.md`](./B4_CURATOR_SMOKE.md). The map half (1–7) was per-task reviewed and
    stopped for the first smoke; the curator was away from a computer and asked for the recommendations half
    (8–12: similarity registry, 768-dim cosine, z-scored 6-dim sound distance, genre fallback, song-page
    tabs, deleting `vector_space.json`, docs) to proceed meanwhile. **3D remains a deliberate follow-up
    session, not an omission** — 2D needs no charting dependency, where 3D adds ~150KB of WebGL plus
    raycast hit-testing and roughly doubles the surface to test. Marked ☑ once the smoke passes and it
    merges.)_ **Reshaped by data that landed
    mid-brainstorm:** the analysis project created a
    **`song_coordinates`** table (664 rows, one per song, eight `float8[]` columns — semantic/thematic/
    **audio**/**holistic** × 2D/3D), so B4 reads the **DB through a publish-filtered API endpoint** instead
    of `frontend/public/vector_space.json`, which is superseded and gets deleted (it leaked 24 non-live
    songs). Scope now: **2D canvas scatter only — no new frontend dependency — with 3D as its own
    follow-up**; a four-way space toggle; a curated low-cardinality colour-by menu (absence codes as neutral
    grey); spotlight via a clickable legend + song search. Coverage is a first-class concern: the map can
    show **640 of 1,333 live songs**. _(with the vector "You might also like" rework — now **two tabs**,
    message (768-dim `lyric_embedding` cosine) and sound (6D `audio_embedding`, which needs per-dimension
    standardisation), plus an honest "More in this genre" fallback for the 52% of live songs with no
    embeddings). **Sequenced after curator-triage items 1–5** — see the reprioritised order in the Fixes
    Round 1 note below and `CURATOR_TRIAGE_BACKLOG.md`._
    **☑ Batch B — the map's interaction layer — BUILT (2026-08-04), branch `session-B4-batch-b`,
    plan [`2026-08-03-B4-batch-b-map-interaction.md`](./superpowers/plans/2026-08-03-B4-batch-b-map-interaction.md).**
    Zoom/pan with the viewport carried in the URL as `view=k,tx,ty` (wheel toward the cursor, drag,
    `+`/`−`/Reset, 1×–12×, a 4px drag-vs-click threshold), hover growth + a ~450ms tweened space
    switch (interruptible, `prefers-reduced-motion`-aware), and the narrow-width (≤860px) layout —
    legend above the plot, selected song as a bottom sheet capped at 30vh. Five code tasks
    (`exploreUrlState.js` and `mapGeometry.js` extracted first, per the final B4 review's request,
    before the `view` param was added) plus this docs/smoke task. **Three of the five code tasks
    had review findings that were defects in the plan's own sample code** — a wheel listener that
    never attached on a normal page load, a hover halo that ignored the dim/lit split, and a CSS
    media block that lost the cascade — all caught by per-task review and fixed on branch, not by
    any test. Backend **165/165** (unchanged — no backend file touched), 26 frontend module tests,
    lint 0 errors, build clean. **Puppeteer smoke 17/17** on isolated `:5001`/`:5199`, but only
    after two of its own checks turned out to be flawed comparisons, not app defects: reading pixel
    data via `getImageData` (for a dot-radius measurement) silently switches a Chromium canvas onto
    a different internal rendering path for everything drawn on it afterwards, so a byte-exact
    `canvas.toDataURL()` comparison taken after that read no longer matches one taken before it —
    fixed by moving those reads onto disposable pages; and the URL's `view` param deliberately
    rounds the pan to the nearest whole pixel and the zoom to 2 decimals ("nobody can see a
    hundredth of one"), which a live gesture's unrounded state does not exactly equal — fixed by
    asserting the redrawn dot position is within 1px instead of demanding identical bytes. Both
    were verified by tracing the actual `arc()` calls the draw loop made, not by guessing. See
    [`BATCH_B_CURATOR_SMOKE.md`](./BATCH_B_CURATOR_SMOKE.md).
    **MERGED to `main` 2026-08-04 — merge `2acbe77`, no-ff, branch deleted local + remote.** The
    curator's smoke **passed all four judgement sections** (the tween genuinely shows which songs
    travel together; the narrow layout and capped sheet work; zoom and the URL round-trip; the
    gated dimmed-dot hover reads as correct) and asked for **one change**: no sideways page scroll
    at narrow width — the page should reflow and the map should pan. Fixed in `8339ff7`, where the
    real cause turned out to be neither of the two things previously written down: an **in-flow
    canvas sized from its own container floors that container**, pinning the plot to exactly 800px
    at every viewport from 390 to 1440, and beneath that `.explore-page` had never filled its
    1200px max-width because **a flex item with `margin: 0 auto` does not stretch**. Desktop map
    800px → **920px**. Merged `main` re-verified: backend **165/165**, 27 frontend module tests,
    lint 0 errors, build clean, plus a 10/10 layout regression pass.
- ☑ **C — Community submissions + moderation — MERGED to `main` 2026-10-01 (merge `4cc0284`), curator-smoke-confirmed (4/4).** Public "Submit a song" → **Inbox** (oldest first) → accept into
  To-be-processed / dismiss. Reuses `staging.addSubmissionAsPending` via the new `services/inbox.js`;
  catalogue matches stay visible with an "Already in catalogue" badge; the submitter is told when the
  song is already live. The unauthenticated `/api/submissions/admin*` routes and `SubmissionsManager`
  are deleted. Spec/plan: `specs/2026-10-01-C-submissions-inbox-design.md`,
  `plans/2026-10-01-C-submissions-inbox.md`.
- ☑ **D — YouTube assist — DONE, curator-smoked and MERGED 2026-10-02 (`f995358`).** Branch
  `session-D-youtube-assist`. "Find videos" in the workbench Video panel: real candidates from the official
  YouTube Data API (first artist + title), multi-select with a guessed-but-editable type per row, one bulk
  add. Needs `YOUTUBE_API_KEY` in `backend/.env`. Spec/plan:
  `specs/2026-10-01-D-youtube-assist-design.md`, `plans/2026-10-01-D-youtube-assist.md`.
- ☑ **E — Lyrics-search assist — DONE, curator-smoked and MERGED 2026-10-12 (`086cdf8`)** (branch
  `session-E-lyrics-assist`; `specs/2026-10-02-E-lyrics-assist-design.md`, `plans/2026-10-12-E-lyrics-assist.md`):
  one-click multi-site lyric search links (no paid API), To-transcribe queue, Lyrics-on-hold shelf, lyrics-found exit.
  Also queued: no-video-available option; band/album catalogue checker.
- ☑ **G — Junk-lyrics checker — BUILT, curator-smoked and MERGED 2026-10-13 (`831110c`, follow-ups `83b5eb5`)**: detector, migrations 012/013, Scan / Not junk / Clear lyrics queue, flagged and cleared-lyrics analysis hidden publicly, Explore map and lyric-similarity only for real-lyrics + analysed songs.
- ☑ **Song-page video picker — MERGED 2026-10-13 (`068cafa`)**: buttons by type when a song has several videos.
- ☑ **H — Band check (band/album catalogue checker) — BUILT 2026-10-14 on `session-band-check` and MERGED to `main` (`12cc1c8`) after the curator's first smoke; a few real-world smoke items remain (see PROJECT_STATE).** Multi-source (Spotify + Bandcamp + MusicBrainz) per-band review over ALL bands (searchable); curator confirms each band's identity per source (migration 014); add chosen songs as To be processed (tagged *From band check*). Merge to `main` waits for the smoke.
- ☑ **Dormant Spotify link + own-site links first — BUILT, curator-confirmed and MERGED 2026-10-13 (`da01c94`)**: migration 011 `songs.spotify_dormant`, Links-panel checkbox, song page leads with Bandcamp/website then SoundCloud then Spotify (hidden when dormant), push skips dormant songs.
- ☑ **"No video available" — BUILT, curator-confirmed and MERGED 2026-10-13 (`eec6e55`)**: migration 010 `songs.no_video_display`, Video-panel mark (cover / hide / clear), **No video available** queue, `needs-video` excludes marked songs, song-page slot honours the choice.
- ☑ **F — Spotify sync — BUILT, curator-smoked and MERGED 2026-10-13 (`3edac04`, branch `session-F-spotify-push`)**
  (`specs/2026-10-13-F-spotify-push-design.md`, `plans/2026-10-13-F-spotify-sync.md`): one-time Spotify sign-in (refresh token in a
  gitignored file), add-only click-only **push** (per song from the workbench; bulk from the Dashboard card, with a confirm
  list), the first UI for the existing import-only **pull**, a **possible-duplicate** check, and a **Songs > Spotify sync**
  view (to push / to pull / possibly on the playlist / no Spotify link / not live). Also added "From Spotify" / "From
  submit form" tags on pending songs.

_**Fixes Round 1** (curator-triage bug round, 2026-07-20, branch `session-fixes-round-1`, merged to
`main`) landed between B3 and B4 — a cross-cutting fix round, not a Phase-4 sub-project: data-integrity
fixes (`saveLyrics`/`setProcessing` partial-update data loss; duplicate detection gated on title+artist
with a persistent "Not a duplicate" reject — migration 008 `duplicate_dismissals`), an admin **All songs**
search scope, and browse UX polish (Sort-by beside search, chips relocated, redundant summary removed).
Backend 88/88; curator smoke-confirmed. Spec: [`specs/2026-07-20-fixes-round-1-design.md`](./superpowers/specs/2026-07-20-fixes-round-1-design.md).
Remaining curator-triage backlog captured in [`CURATOR_TRIAGE_BACKLOG.md`](./CURATOR_TRIAGE_BACKLOG.md).
**Reprioritised 2026-07-20 — items 1–5 run BEFORE B4:** (1) ☑ **analysis tiers + scalar browse filters —
BUILT 2026-07-22** on `session-triage-1a1b-analysis-tiers` (pending curator smoke + merge). The curator's
reanalysis closed the DB-cleaning gate and changed the shape of the work: it is a **two-tier split read** —
code dimensions from `gemma4:key_focus_pipeline`, the seven scalar components from the new, enum-clean
`gemini-3.5-flash-lite` — with `DEFAULT_MODEL` removed in favour of `CODE_MODEL`/`SCALAR_MODEL`, "has
analysis" measured across either tier (640 → 665 live), and **item 1b un-deferred and shipped**: all seven
components are browse filters (OR within, AND across) with exclude-self counts. Backend 114/114. Spec:
[`specs/2026-07-22-triage-1a-1b-analysis-tiers-and-scalar-filters-design.md`](./superpowers/specs/2026-07-22-triage-1a-1b-analysis-tiers-and-scalar-filters-design.md); (2) ☑ **persist browse sort/filter state across navigation —
BUILT+merged** (`bf2f1da`, URL query params via `useSearchParams` + a sessionStorage layer for Home);
(3) ☑ **featured-songs redesign — DONE, merged `6718cec`** (⚠ pending curator smoke): curated pins +
recency fill, cycle a random 4 when >4 pinned, restored workbench Featured toggle, dropped the card date;
(4) ☑ **browse/search polish — merged `d3887ad`, curator-confirmed**: bidirectional
sort via a pure `buildOrderBy` + `dir` URL param, sidebar independent scroll; (5) ☑ **lyric highlights
from the translation + multi-language `songs.language` — MERGED `577d139` (2026-07-25),
curator-confirmed** (smoke drove three on-branch fixes: source-named buttons grouped under Key lyrics,
and tight-verse line-break preservation via a two-level highlight format + a one-time reshape of 25
songs): `songs.language`
→ `text[]` (migration 009, `Mouri`→`Māori` fixed, already applied to the live dev DB), workbench chip
editor + `GET /api/admin/languages`, `unnest` facets + `&&` filter so a bilingual song counts under and
is found by each language; a second "+ Add selection" on the translation field (flat highlights, no
schema change); a song-page "Sung in" cell + translation-aware note. Backend 130/130; final opus review
READY TO MERGE (0 Critical/0 Important). Spec:
[`specs/2026-07-23-triage-5-translation-highlights-and-multi-language-design.md`](./superpowers/specs/2026-07-23-triage-5-translation-highlights-and-multi-language-design.md); then
☑ **song-page Lyrical Analysis / Themes layout — MERGED `47229bb` (2026-07-25), curator-confirmed**
(subagent-driven, 8 commits, display-only): the whole analysis surface reads each song's **latest coding
pass** (`MAX(analyzed_at)` via `LATEST_ANALYSIS`; the `CODE_MODEL`/`SCALAR_MODEL`/`ANY_TIER_SQL` constants
deleted — no hard-coded model string remains), the song page codebook-gates thematic codes to match the
filters, **Option C** layout (conditional **"In short"** summary from `song_lyric_analysis.lyric_summary`
— 668/672 live songs, curator-corrected from `explanation` — + **"Style & tone"** / **"What it's about"**
sections + per-section **"Show quotes"**), and renames Audience→**"Speaking to"** / Targets→**"Subjects"**.
Backend 131/131; final opus review READY TO MERGE (0 Critical/0 Important/5 Minor→backlog). Spec:
[`specs/2026-07-25-lyrical-analysis-layout-design.md`](./superpowers/specs/2026-07-25-lyrical-analysis-layout-design.md); then
☑ **acoustic dimensions — MERGED 2026-07-26, curator-confirmed** (branch `session-acoustic-dimensions`,
10 commits, subagent-driven): the pipeline's six audio-derived dimensions reach the song page as an **"In the sound"**
group inside Style & tone (beside a newly labelled **"In the lyrics"**) and the browse sidebar as a
**"Sound"** group of five checkbox facets plus a **Tempo** BPM range, via a new pure
`services/acousticCodebook.js` and `analysis.acousticFacets`/`tempoRange` — **reusing the existing `sca`
latest-analysis join, so no new SQL join was added**. Also renames "Key lyrics"→**"Lyric highlights"**,
"Lyrical analysis"→**"Song analysis"**, "Has lyrics analysis"→**"Has song analysis"**. **Display is
ungated / filter selections gated** — deliberately the reverse of the lyrical rule. The data began as
schema defaults and the curator ran the real derivation mid-build (692 songs, tempo 45–235); the spec
carries dated corrections. Backend 151/151; live smoke 11/11; final opus review 0 Critical / 0 Important
(one real `NaN`-tempo 500 caught and fixed) / 6 Minor→backlog. Spec:
[`specs/2026-07-26-acoustic-dimensions-design.md`](./superpowers/specs/2026-07-26-acoustic-dimensions-design.md); then
**B4** (with vector "You might also like"); then (6) ☑ **About analysis-explainer + AI-disclosure
page — BUILT 2026-08-04** on `session-triage-6-about-analysis` (from `main` at `84e0841`),
**held for the curator's own smoke before merge (not yet merged).** `/about` becomes a three-tab
section (About · "How the analysis works" · Reference) over an `ExplorePage`-mirroring shell: a
narrative AI-disclosure explainer, and a Reference glossary rendered from a new
`GET /api/analysis/codebook` (via `services/referenceCodebook.js`) listing all 141 thematic terms
(including zero-count ones), all 7 lyric-metadata components, and all 6 acoustic dimensions with
their Librosa derivation sources and per-code thresholds — the content this item was waiting for,
composed from the existing codebook services rather than duplicated. Page copy for About and the
explainer moved into curator-editable Markdown (`backend/data/{about,analysis}.md`, served live by a
new `GET /api/content/:slug`, with a build-time bundled fallback) rendered via a new dependency,
`react-markdown` + `remark-gfm`. Ten tasks, subagent-driven; Task 8's review caught 2 Important
findings that were defects in the plan's own sample code, fixed in one round. Backend **179/179**;
frontend module tests **36** (9 utils + 27 explore); lint 0 errors; build clean (726.27 kB);
Puppeteer smoke **10/10**. Spec:
[`specs/2026-08-04-triage-6-about-analysis-explainer-design.md`](./superpowers/specs/2026-08-04-triage-6-about-analysis-explainer-design.md);
plan: [`plans/2026-08-04-triage-6-about-analysis-explainer.md`](./superpowers/plans/2026-08-04-triage-6-about-analysis-explainer.md);
curator smoke checklist: [`TRIAGE_6_CURATOR_SMOKE.md`](./TRIAGE_6_CURATOR_SMOKE.md). _(1b
scalar filters did reactivate — the reanalysis normalized the scalars to codebook enums, so they shipped
with 1a on 2026-07-22.)_

_**Filter/analysis presentation batch** (2026-07-22, ☑ **merged**) follows the triage backlog: it came
out of the curator's 1a+1b smoke rather than the original backlog. Two new shared primitives —
`FilterSection` (every sidebar group collapses the same way; nests, so the five theme dimensions and
seven metadata components read as one family) and `InfoTip` (~120ms tooltip replacing the native
`title`'s ~1s delay) — plus API-served description text (five new dimension descriptions written into
`taxonomy.json`), emotions on one line, and a two-up song-page dimension layout. **Two rounds of curator
smoke subtracted UI:** the always-on group descriptions went to hover, then the "i" icons and the song
page's colour legends were removed outright — the description copy stays on the API for the **About
pages** (item 6), which is now where it belongs. Backend 121/121. Spec:
[`specs/2026-07-22-filter-and-analysis-presentation-design.md`](./superpowers/specs/2026-07-22-filter-and-analysis-presentation-design.md)._ _

## Phase 5 — Deployment Hardening
**Goal:** Ship it, cheaply, from GitHub.
**Exit criteria:** Live deployment; secrets managed; DB hosted; documented deploy process.

- ◐ **Session 5.1 — Environment & security.** Externalise config/secrets; input validation
  and basic hardening on public + admin endpoints; admin access control. _Smoke test: run
  locally from env config; confirm secrets not committed._ **Designed and planned 2026-11-29;
  Part A MERGED 2026-12-06 (`864fc46`); Part B MERGED 2026-12-06 after the
  curator's rotation and smoke; Part C MERGED 2026-12-06 after the
  curator's role creation and a passing `npm run smoke:public`. The security prerequisites are done; remaining for Phase 5.2: hosting,
  CSP, the snapshot load method, and (later, separate project) public suggestions.** Approach A (admin stays on the curator's PC,
  never hosted; the live site is a lyric-free snapshot). Three parts, each its own branch and
  "Merge" gate: **A** close the public holes, **B** server-side admin login + `ENABLE_ADMIN`,
  **C** the data boundary (restricted DB role, public smoke, snapshot tooling). Spec
  [`specs/2026-11-29-security-hardening-design.md`](./superpowers/specs/2026-11-29-security-hardening-design.md),
  plan [`plans/2026-11-29-security-hardening.md`](./superpowers/plans/2026-11-29-security-hardening.md).
  Session 5.2 inherits the deferred list in the design (CSP, CORS origins, proxy, bring-back of
  live submissions).
- ◐ **Session 5.2 — Deploy pipeline & DB hosting.** Choose final platform; add deploy config
  (e.g. `render.yaml`); provision hosted Postgres; migrate data. _Smoke test: deploy a branch
  and load the live site._ **Watch out:** `frontend/src/pages/about/*.jsx` imports
  `../../../../backend/data/*.md?raw`, reaching outside the `frontend/` package. It builds
  today because Vite's workspace root resolves to the repo root, but a deploy pipeline that
  builds the frontend with `frontend/` as its own build context (e.g. copying only that
  directory into a container) will fail with a hard "module not found" — loud, not silent,
  but plan for it rather than being surprised mid-deploy.
  **Decided 2026-12-06 (curator): launch read-only, with live submissions off; the hosted site is a snapshot (see the PROJECT_STATE Decision Log).**
  **Designed and planned 2026-12-09: Render (one Web Service serving the API and the built site, plus Render Postgres, about US$13/month), launching on the free `onrender.com` address with a custom domain added later. Spec [`specs/2026-12-09-render-hosting-design.md`](./superpowers/specs/2026-12-09-render-hosting-design.md), plan [`plans/2026-12-09-render-hosting.md`](./superpowers/plans/2026-12-09-render-hosting.md); code built 2026-12-23 on `session-render-hosting` (the server can serve the built site itself, an explicit Content-Security-Policy, `DB_SSL=private`, three cost guards, `render.yaml`, the publish routine); **merged to `main` 2026-12-23, not deployed yet: next are the first deploy on the free `onrender.com` address (Task 8), then the domain and Cloudflare (Task 8b).** Cost: about US$13/month plus a domain of about US$10/year, with three switchable guards against a surprise bandwidth bill.**
- ☐ **Session 5.3 — Launch checklist.** Domain, HTTPS, performance/load-time check, backups.
  _Smoke test: full production walkthrough against the PRD's launch success criteria._

---

## Explorer upgrade (curator-requested, 2026-11-06)

Round 1 (3D map, motion, Themes colouring) ☑ merged to `main` 2026-11-06 (`d0abe0a`) after the curator's first look. Round 2 (cluster labels,
year scrubber, neighbour lines, guided walk) ☑ merged to `main` 2026-11-09 (`b457bee`) after the curator's smoke and a feedback pass; then the artist location map (own brainstorm). Spec
`docs/superpowers/specs/2026-11-06-explorer-3d-design.md`; plans `docs/superpowers/plans/2026-11-06-explorer-3d-round1.md` and `docs/superpowers/plans/2026-11-06-explorer-round2.md`.

## Data stories (curator-requested, 2026-11-22)
Spec `docs/superpowers/specs/2026-11-22-data-stories-design.md`, plan `docs/superpowers/plans/2026-11-22-data-stories.md`. Scrollytelling stories as the first Data tab, authored as editable Markdown in `backend/data/stories/`. **Phase 1 ☑ (merged 2026-11-22):** story engine + Stories tab + story 1 'From shouts to growls' (opening, decade bars, decade lines, song cards, closing). **Phases 2-3 PARKED (curator): the visual pages come first.** **Stories to tell (parked, curator 2026-11-22: more story development waits; the Explore > Data visual pages come first).** (1) **From shouts to growls** - vocal style by decade (BUILT, story 1). (2) **From accusation to resistance** - lyrical tone by decade (shares of tone codes per decade; likely a decade-lines panel plus songs). (3) **What the songs are angry about** - themes and targets ranked (needs a ranked-bars panel and `themes`/`topics` dimensions). (4) **The long road from 1967** - catalogue growth by year, framed as the catalogue's growth rather than the movement's (needs a year-columns panel and `songsPerYear`). Plan tasks 6-8 in `docs/superpowers/plans/2026-11-22-data-stories.md` carry the build steps. **Derived-values rule (curator, 2026-11-22): every figure in a story comes from the data, never typed by hand, so stories stay true as songs are added.** Enforced in `parseStory`: prose with a `%` or any digit outside a `{{token}}` (four-digit years and decades like 1980 / 1980s are allowed as scope labels) is `BAD_FORMAT`, a `@songs` caption may contain no digits (the card shows the year from the data), and `storiesLoad.test.js` loads every shipped story so a bad edit fails a test. **Known limits, not enforced:** the author's interpretive words (e.g. 'the growl had arrived', 'held its ground') and a caption's claim about a song's coding (e.g. 'shouted, with a chant') are authored; re-read them when the catalogue grows or a song is re-analysed. A later idea: tag a `@songs` row with the code it illustrates and verify it at load. Explorer phases 2-5 below are un-paused and are NEXT.

## Explore > Data redesign (curator-requested, 2026-11-22)
Spec `docs/superpowers/specs/2026-11-22-explore-data-redesign-design.md`. Each phase is built on its own branch and curator-smoked before the next. **Phase 1 ☑ (merged 2026-11-22):** dataset service + endpoint, Data sub-tab shell, shared slice bar, Over time tab; Chart.js and the five old analytics routes retired. **Phase 2 (Arguments: flow + theme pairs) ☑ merged 2026-11-22 (`45a1d0f`; spec `docs/superpowers/specs/2026-11-22-data-arguments-design.md`, plan `docs/superpowers/plans/2026-11-22-data-arguments.md`).** **Artist enrichment intake (see PROJECT_STATE Next Tasks) is noted to come before phases 3-5.** **Phases 3-5 ☐ (Sound is next; the enrichment fix pass merged 2026-11-29 first):** Sound (tempo vs loudness scatter, major/minor), Compare (+ Advanced cross-tab), Artists (depth, leaderboard, language once at least a quarter of live songs have a curated language).

**Artist workbench redesign (2026-11-27; spec `docs/superpowers/specs/2026-11-27-artist-workbench-redesign-design.md`).** Four slices, each curator-smoked before the next. Slice 1 (shell: banner, tabs, section 1, done footer, merge dialog) ☑ merged to `main` 2026-11-27. Slice 2 (Basics + members, migration 030) ☑ merged to `main` 2026-11-29, slice 3 (Story, migration 031) ☑ merged to `main` 2026-11-29 (a member-role pass-through and a UI polish pass followed, also merged), slice 4 (Catalogue tab, retire old panels and CSS) ☑ merged to `main` 2026-11-29. The workbench redesign is complete.

**Artist enrichment (2026-11-23 to 2026-11-26; spec `docs/superpowers/specs/2026-11-23-artist-enrichment-design.md`).** Piece 1 (provenance + published-work range) ☑ merged `461000c`. Piece 2 (match and facts review in the artist workbench) ◐ built on `session-enrichment-review`, curator-smoked 2026-11-24. Smoke fixes + piece 3 (artist merge, migration 026) ◐ built on the same branch, awaiting curator smoke and "Merge" (plan `docs/superpowers/plans/2026-11-25-artist-enrichment-smoke-fixes-and-merge.md`). Next: the artist admin layout redesign (own brainstorm), then the Data visuals resume (Sound, Compare + Advanced cross-tab, Artists).

## Explore > Data sketchbook (curator-approved 2026-12-10)
Spec `docs/superpowers/specs/2026-12-10-explore-data-sketchbook-design.md`; handoff `docs/MAIN_PROJECT_EXPLORE_DATA_HANDOFF.md`, look reference `docs/explore_data_sketchbook_template.html`. Six-card landing and six lenses over the live dataset payload, replacing the Over time and Arguments tabs. **Phase 1 ☑ (backend payload; plan `docs/superpowers/plans/2026-12-10-explore-data-phase1-backend.md`; merged to `main` `0dde408`).** **Phase 2 ◐ (shell, shared kit and the Over Time lens; plan `docs/superpowers/plans/2026-12-10-explore-data-phase2-shell-over-time.md`; built on `session-explore-data-phase2` 2026-12-10, the old Over time tab retired; curator-smoked and merged to `main` `09383db`).** **Phase 3 ☑ Sound Shape (plan `docs/superpowers/plans/2026-12-10-explore-data-phase3-sound-shape.md`; built on `session-explore-data-phase3` 2026-12-10, the Sound card is live; curator-smoked and merged to `main` 2026-12-10). Follow-ups from the smoke test (a LUFS description; a phone-first audit including Stories) are in `PROJECT_STATE.md`. Phase 4 ☑ Punchcard (plan `docs/superpowers/plans/2026-12-12-explore-data-phase4-punchcard.md`; built on `session-explore-data-phase4` 2026-12-13; the Arguments tab and its code are retired, `/explore/data/arguments` redirects to `/explore/data/punchcard`; curator-smoked and merged to `main` 2026-12-13). Phase 5 is NEXT.** Phase 5 ☐ Animals & Industries. Phase 6 ☐ Holding the Mic and Theme Arcs. Phase 7 ☑ cleanup (2026-12-13: unread payload fields `aud`, `labels.aud` and `coverage` removed; no other dead code found). Smoke test per phase: the old and new routes load with no console errors; each lens's Table view sums match its caption; Browse links land on the stated counts or say why not; 390 px has no horizontal scroll. **Phase 5 ☑ (Animals & Industries lens `/explore/data/animals`; spec `docs/superpowers/specs/2026-12-13-explore-data-phase5-animals-design.md`, plan `docs/superpowers/plans/2026-12-13-explore-data-phase5-animals.md`): built, smoked and merged to `main` 2026-12-13.** **Phase 6 is split by the curator's choice: Phase 6a ☑ Holding the Mic (lens `/explore/data/voices`; spec `docs/superpowers/specs/2026-12-13-explore-data-phase6a-holding-the-mic-design.md`, plan `docs/superpowers/plans/2026-12-13-explore-data-phase6a-holding-the-mic.md`): built on `session-explore-data-phase6a`, smoked and merged to `main` 2026-12-13; Phase 6b ☑ Theme Arcs (lens `/explore/data/themes`; spec `docs/superpowers/specs/2026-12-13-explore-data-phase6b-theme-arcs-design.md`, plan `docs/superpowers/plans/2026-12-13-explore-data-phase6b-theme-arcs.md`; built on `session-explore-data-phase6b` 2026-12-13, curator-smoked and merged to `main` 2026-12-13).**

## Backlog / Deferred (YAGNI)

- **Before the next website update (curator, 2026-12-23):** replace the Explore > Data card image (out of date), redesign the artist pages (clean, tight, minimalist), tighten the home page song cards (cover image to the top and side edges), and possibly design a logo. Details in `PROJECT_STATE.md` Next Tasks.
- **From the home page review (curator, 2026-12-24):** ☑ header gap, edge-to-edge and sideways song cards, country filter, filter heading +/−, test songs removed locally (merged and pushed 2026-12-24; the live database still needs a publish). The logo is the curator's to do. See `docs/design/2026-12-24-home-page-review/index.html`.
- **Artist pages redesign (2026-12-24):** ☑ built, merged and pushed 2026-12-24, with a tick-box dash for partly ticked genres and a fix for links naming a whole genre. Plan `docs/superpowers/plans/2026-12-24-artist-pages-redesign.md`; review `docs/design/2026-12-24-artist-page-review/index.html`.

Items intentionally deferred until needed (from the PRD and the Session 0.1
[Feature Inventory](./FEATURE_INVENTORY.md)). Nothing here is built until it earns its place.

### To implement (curator, 2026-11-09)

- ☑ **Link the artist name on the song page to the artist page** - built 2026-11-09 (`SongDetailPage.jsx`; each credited artist
  links separately to `/artist/:id`; the song payload already carried the ids).
- ☑ **Artists strip on the homepage song search** - built 2026-11-09 (chips layout, curator-chosen over small cards). Songs and
  Artists stay separate (no mode toggle). When the typed search text matches artist **names**, an "Artists" row of up to 5 chips
  (name + song count, most songs first) links to `/artist/:id`, with "See all artists" to `/artists?q=`. Hidden for an empty query
  or no name match, so topic searches are unchanged. `GET /api/spotify/artists/search` gained `name_only=1`; `ArtistsStrip.jsx`.

### To consider (curator ideas, 2026-11-09 - each needs its own brainstorm before any build)

- **Better artist search and filters.** As the artist page gains facts (country, years active, members, status - migration 016)
  and notes, make artists searchable and filterable by them, the way songs are.
- **Artist analysis section.** An overview built from an artist's details plus their songs' coding: common themes, animal
  focus, tone, etc. (read-only, from the existing analysis rows). Open: how to summarise honestly when an artist has few
  analysed songs.
- **Conversational / semantic search ("ask the catalogue").** Open questions answered from the song data, using embeddings and
  retrieval, so people can reach songs by meaning beyond the fixed coding (which necessarily simplifies each song). Open:
  retrieval over what (lyric embeddings exist for only ~half the live songs; lyrics themselves are local-only for copyright, so
  answers could use the analysis fields and summaries but must never expose lyrics), hosting and per-query cost (the curator
  rejects paid APIs), and guardrails against invented songs.

- ☑ **Explore > Words tab (2026-12-05)** - built, curator-smoked and merged to `main` (handoff `docs/MAIN_PROJECT_EXPLORE_WORDS_HANDOFF.md`); still to do before hosting: the production `GRANT SELECT ON word_cloud_words, song_word_cloud`.
- **Site-wide accessibility review (curator, 2026-12-05).** Review the whole public site so it is usable by people with
  vision impairment: machine-readable (semantic landmarks and headings, real buttons and links, labelled controls, text
  alternatives, canvas/chart content with a non-visual equivalent) and WCAG 2.2 AA compliant (contrast against the dark
  tokens, visible focus, keyboard-only paths, reduced motion, zoom/reflow, live regions). Session 3.3 did a first pass
  (aria-labels, one `<h1>`); this is a full audit. Needs its own brainstorm and an automated + screen-reader pass. Known
  starting points: the Explore map and Data charts are canvas/SVG; Explore > Words ships with a hidden-button mirror of the
  canvas (the pattern to reuse).

### To implement later (curator, 2026-12-10): stories from the analysis project

- ☑ **Data Story 1, "Who do we hear from?"** (built 2026-12-19 on `session-data-stories`, merged to `main` 2026-12-19; design `superpowers/specs/2026-12-19-data-story-1-design.md`, plan `superpowers/plans/2026-12-19-data-story-1.md`.) (`perspective`: who speaks in songs about animals, and how the narrator changes the sound and emotion). The analysis project has written the handoff [`MAIN_PROJECT_STORY_WHO_DO_WE_HEAR_FROM_HANDOFF.md`](./MAIN_PROJECT_STORY_WHO_DO_WE_HEAR_FROM_HANDOFF.md) (story draft, backend spec for `backend/services/stories.js`: new dimensions and cross-dimensional tokens, three new non-time `@chart` variants `unit-field` / `profile-shift` / `contrast-mirror`; frontend panel spec; verification checklist) and a data-free layout reference [`story1_who_do_we_hear_from_template.html`](./story1_who_do_we_hear_from_template.html) (a reference to match, never code to port). The analysis project is making more stories for **Explore > Stories**. **Order (curator): finish Explore > Data (Phases 3-7) first, then come back to the stories**, each brainstormed and planned like the Data phases. Before building, check the handoff against the current code (its figures are a 2026-12-10 snapshot, `stories.js` privacy rules in `lyrics_privacy.test.js`, `DATA_STORIES_GUIDE.md`, and that Browse can express each story's closing link).

- ☑ **Accessibility review** (pre-freeze item (v); built 2026-12-20 on `session-accessibility`, smoked and merged to `main` 2026-12-20; design `superpowers/specs/2026-12-19-accessibility-review-design.md`, plan `superpowers/plans/2026-12-19-accessibility-review.md`.) WCAG 2.2 AA sweep of every public route (axe-core at 1280 px and a real 375 px viewport, then manual keyboard, reflow, text-spacing, target-size and motion passes), everything found fixed, a `jsx-a11y` lint guard, and the public `/accessibility` statement. Not tested: a real screen reader or phone. Remaining before the 23 Dec freeze: (vi) background-play brainstorm; then Render hosting.

- ☑ **Data Story 2, "Who gets named?"** (built 2026-12-19 on `session-data-story-2`, branched from `session-data-stories` because it extends Story 1's engine; MERGED to `main` 2026-12-19 after Story 1; design `superpowers/specs/2026-12-19-data-story-2-design.md`, plan `superpowers/plans/2026-12-19-data-story-2.md`.) (`topics`/targets: which animals and industries songs name, which pair together, and how centring an animal versus an industry changes the sound and message). Handoff [`MAIN_PROJECT_STORY_WHO_GETS_NAMED_HANDOFF.md`](./MAIN_PROJECT_STORY_WHO_GETS_NAMED_HANDOFF.md) (story draft for `backend/data/stories/who-gets-named.md`, `stories.js` spec: the taxonomy `topics` grouping into 22 animal and 22 industry codes, an `exclude=` argument so spotlight songs never repeat Stories 0 and 1, four new `@chart` variants `world-treemap` / `bipartite-flow` / `genre-signature` / `focus-shift`; frontend panel spec; verification checklist) and the data-free layout reference [`story2_who_gets_named_template.html`](./story2_who_gets_named_template.html) (match it, never port its code). **Notes for when it is picked up:** it overlaps Data Phase 5 (Animals & Industries), so reuse `services/datasetGroups.js` and the Phase 5 target grouping rather than a second grouping; its treemap, ribbon web and slopegraph need a phone form per the phone-first rule (a list below 560 px, never sideways scroll); its `@closing browse=topic:cows` link must be checked against what Browse can express; its figures are a 2026-12-10 snapshot. Order as for Story 1: after Explore > Data (Phases 4-7).

### To implement later (curator, 2026-12-13): geography, world map and artists from the analysis project

The analysis project's handoffs are committed in `docs/`: [`MAIN_PROJECT_EXPLORE_DATA_GEO_ARTISTS_HANDOFF.md`](./MAIN_PROJECT_EXPLORE_DATA_GEO_ARTISTS_HANDOFF.md) (Explore > Data lenses 07 Geography and 08 Artists, with the data-free template `explore_data_geo_artists_template.html`) and [`MAIN_PROJECT_EXPLORE_WORLD_HANDOFF.md`](./MAIN_PROJECT_EXPLORE_WORLD_HANDOFF.md) (a new Explore > World globe / hex atlas, template `explore_world_template.html`). The static atlas `backend/data/world_hex_atlas.json` (198 KB, public geometry only, counts match the live database: 1,347 published songs, 643 artists, 43 countries) is still untracked and is committed with the work that reads it. The analysis repo holds identical copies (checked 2026-12-13). **Review verdict: the design and the atlas are good, but the data source is not usable as written** (see the first task). Task 1 is decided (see below); the rest may be built ahead of the data, never before the countries are confirmed on the public site.

- ☑ **1. DECIDED by the curator 2026-12-13: option (i), publish only curator-confirmed countries; no public stance or scene tags.** Country-based features are a post-release option shown as "Coming soon" cards, but the features may be built ahead so they are ready when the confirmed data exists. (Original question, kept for the record:) Where countries and stances come from. The handoff reads countries, stances and scene tags from `artist_enrichment_proposals` (staged AI proposals). Checked against the live database: only **15 of 643** published artists have a curator-reviewed `artists.country` (609 more exist only as unreviewed proposals); only **5** have a curator-set `artists.vegan_stance`; the proposals say 191 artists are "Explicit Vegan Band", 92 "Vegetarian / AR", 65 "Vegan Members", 230 "Thematic / Single Song", 65 "Searched Unverified"; 171 artists carry subculture scene tags (including "hardline"). Conflicts with standing decisions: (a) `artist_enrichment_proposals` is a PRIVATE table (not in the hosted snapshot, and only `services/artistEnrichment.js` may read it, test-enforced), so a public lens cannot read it; (b) `artists.vegan_stance` is a HIDDEN, curator-only column (`dataBoundary.js`), never public; (c) the 2026-12-06 rule that claims about real artists never publish without evidence and the curator's check. **Options for the curator:** (i) publish only curator-confirmed countries (needs task 2) and drop stance and scenes from the public site; (ii) also confirm stances and scenes and make a public column (migration, data-boundary change, evidence rule) which is far more work; (iii) wait until after launch. Recommended: (i).
- ☑ **2. Bulk country review for the Artists area** (BUILT, smoked and MERGED 2026-12-14) (prerequisite for 3 and 5): a fast admin queue listing each published artist's proposed country, its source and evidence, with tick / untick and one Apply (through the existing single writer `artistFacts.saveFacts`, source recorded), so the 609 unconfirmed countries can be confirmed in one sitting. Brainstorm, design and plan first.
- ☐ **3. Backend: atlas service and payload fields.** `services/worldAtlas.js` (loads the atlas, builds `countryNameToId`, strips polygons), `dataset.js` gains `artists` (id, name, curated country id) and per song `aids` / `cs`, plus `meta` and label additions; privacy test registration; reads `artists.country` only (never the proposals table); the hosted role needs SELECT on what it reads (re-run `webRoleSql`). Adapt the handoff to our existing payload names (`avoc`, `tone`, `genres`; the handoff's `vocs` / `vb` / `labels.vocals` / `labels.tones` differ) and take its Option A (one cached payload), not a second `/api/analytics/world` copy of every song.
- ☐ **4. Data lens 07 "Where does this music come from?"** (`/explore/data/geography`): Country Profiles, Breadth vs Depth, Global Spread. Needs 2 and 3. Rebuild on our kit (`ChartFrame`, `SongDrawer`, `Toggle`, the Punchcard rule for "stands out") rather than the template's own `.viz-card` grammar; a phone list form below its minimum width; the landing grows from 6 to 7-8 cards (grid and strip updated).
- ☐ **5. Data lens 08 "Who makes this music?"** (`/explore/data/artists`): the output distribution and the Prolific and Long Tail view (credits per artist, buckets 1 / 2-4 / 5-9 / 10+, top artists) can be built without any stance; the stance share-shift alluvial, stance colouring, stance-filtered leaderboard and scene colouring are DROPPED (task 1 decision); the lens is built on credits per artist and, once confirmed, country. New: an Artist Spotlight drawer variant.
- ☐ **6. Explore > World** (`/explore/world`: globe to Equal Earth morph, hex atlas, finder, dossier and compare): a large canvas build (several tasks of its own); switch the "World map" card on only when it ships. Needs 2 and 3. Reuse the engine modules the handoff lists (`worldGeo.js`, `worldModel.js`).
- **Sequencing (curator agreed 2026-12-13):** with the freeze on 23 December, finish 6b Theme Arcs and Phase 7 first; run task 2 (the curator's review time is the long pole) in parallel only if the curator wants these lenses; 4 to 6 are likely after launch, shipping as "Coming soon" cards until then.

### Deferred

- **☑ Curator-editable lyric and audio summaries: BUILT, curator-smoked and MERGED 2026-12-12 (`a93da2f`) (design `docs/superpowers/specs/2026-12-12-curator-summaries-design.md`, plan `docs/superpowers/plans/2026-12-12-curator-summaries.md`; launch sequence step 1). Original notes (parked 2026-12-07):** The
  curator wants to edit the two AI-written "In short" summaries on a song: `song_lyric_analysis.lyric_summary` (lyrics side of
  Song analysis) and `song_audio_analysis.sonic_summary` (The Sound side). Both tables belong to the analysis project and are
  read-only here, and a re-run would overwrite a direct edit. Leading idea (a proposal, not agreed): a **web-owned overlay table**,
  like `song_sample_sources`; public song page, Explore > Words blurb (`words.js`) and the workbench show the curator's text when
  present and fall back to the AI text; a revert-to-AI action; edit panel in the song workbench beside Lyrics / Audio; the new
  table must be classified `PUBLIC_TABLES` in `backend/database/dataBoundary.js` (the text is shown on the site). Open question
  asked, not yet answered: why the edits are wanted (fix factual errors, tighten wording, or write missing ones), which decides
  whether an edit must survive a re-run and whether the AI text should show beside the editor. Other read sites to cover:
  `curation.js` audio-genres panel (`sonic_summary`).

- **Public suggestions project (decided 2026-12-06; BUILT 2026-12-16 on `session-public-suggestions` as pre-freeze item (ii), awaiting the curator's smoke and merge; design `docs/superpowers/specs/2026-12-16-public-suggestions-design.md`; the hosting-day steps are in `docs/PUBLISH_SNAPSHOT.md`). Original brief:** One general suggestions system replacing the single Submit Song form on the live site: kinds (new song, correction, broken link, artist info, evidence of an artist's vegan stance), structured choice + short note + evidence URL, a "Suggest a correction" link on song and artist pages, a local pull script as the screening checkpoint (hosted role insert-only; imports inbox rows, never songs), side-by-side review in the Inbox, applied only through the existing single writers. Needs its own brainstorm and design first; see the 2026-12-06 Decision Log entry for the rules already agreed (allow-listed fields only ever reach a model, claims about real artists need an evidence link and the curator's check).

- **Genre handoff from the analysis project - deferred parts (2026-11-20).** The taxonomy fix, `genre_hierarchy.json` and
  `songs.genre_source` are built (see `PROJECT_STATE.md`). Not built, each waiting for a real need: (1) the suffix/keyword
  fallback in `getParentGenre` for future regional Spotify tags such as "swedish hardcore" (the exact entries already cover every
  current value; if built, keep `zz totally unknown genre` -> `other`); (2) `songs.genre_confidence` and `songs.secondary_genre`
  (nothing writes them until the audio pipeline does); (3) the **genre-from-audio** workflow, now settled as Option B (see the 2026-11-21 Decision Log entry): the analysis project keeps
  inferred genres in `song_audio_analysis`; the main project adds a workbench compare panel and a review queue that writes
  `songs.genre` / `parent_genre` / `genre_source` only on curator accept - **BUILT 2026-11-22 (Step A, branch `session-genre-choice`):** Genre options on
  the Details panel, Genre from audio + Genre conflicts queues with a disagreement-pair filter; a bulk accept for HIGH confidence was **not** built (per-song choice only). **Step B** (switch the site and admin to the new audio data, remove old audio connections) is **BUILT 2026-11-22 (branch `session-audio-switch`, awaiting the curator's smoke and merge):** The Sound section, the eight-dimension Sound filters, the card mood badge, Similar sound over the hybrid embedding, the Explore colour swap, the Reference/explainer copy, per-song samples approval with the **Needs sample approval** rail, and a guard test against the old names. **Step C** (Explore on audio-only points, audio region labels, multi-value colours) and **Step D** (broken-YouTube-link queue + keyless oEmbed checker) are next; (4) **Phase 2 audio changes** (`song_audio_analysis`
  table, 8-dimension acoustic codebook with multi-value array filters, Explore "Sound" similarity on neural embeddings) - wait
  for the analysis pilot sign-off and a second handoff. (The three leftover hard-coded copies of the hierarchy were removed on
  2026-11-20, branch `session-genre-copies`.)

- **Next / Back on the song page (parked 2026-11-09).** A "next closest song" button (and back) on each song page, like the
  Explore map's guided walk. Needs its own brainstorm first: what "closest" means (the page's Message / Sound similarity tabs
  vs the map's own coordinates), what to do for the ~half of live songs with no embeddings (the page falls back to "More in
  this genre"), and how it relates to the existing "You might also like" block.

- **Reddit / forum thread song-suggestion finder (tool 2 of the playlist-building pair).** Link or share a thread, have an
  LLM extract suggested songs, and cross-check them against the catalogue. Needs its own brainstorm (Playlist cross-check,
  tool 1, is built — see `PROJECT_STATE.md`).

- **Public playlist creation/editing with accounts.** The public site is browse-only for
  playlists (Session 3.3 deleted the anonymous create/remove UI — see Decision Log); the
  backend routes still exist for the admin Manage Playlists tab. Public creation/editing
  returns once there is an auth/spam story (Phase 4 at the earliest); curated playlists
  remain browsable.
- **Audio previews / embedded player.** Song-card play buttons currently show a "coming soon"
  alert.
- ☑ **Explore > World** (pre-freeze item (vii); built 2026-12-20 on `session-explore-world`, smoked and merged to `main` 2026-12-20; design `superpowers/specs/2026-12-20-explore-world-design.md`, plan `superpowers/plans/2026-12-20-explore-world.md`): `/explore/world`, a globe that unfurls to a flat map plus the World Hex, from confirmed artist countries; the hex atlas refresh is a regular pipeline requirement. Backlog: Lenses 07/08, Compare, Story Lenses, scenes, Languages layer.
- ☑ **Last items before hosting + Site text editor** (pre-freeze, built 2026-12-20/21 on `session-last-items`, curator-smoked; design/plan `superpowers/specs|plans/2026-12-20-last-items*` and `2026-12-20-site-text-review*`.) Review languages, exact Apple confirm, Fill safe facts, data progress report and the curator's data work (`CURATOR_DATA_WORK.md`), deferred-minors sweep, footer feedback link, and Admin > Site text (editable static lines, Markdown pages, stories). Remaining: the curator's data passes, the data-lock date (TBD), then Render hosting (Phase 5.2) and Session 5.3.
- ☑ **My playlist** (pre-freeze item (vi), the former "background play" idea; built 2026-12-20 on `session-my-playlist`, smoked and merged to `main` 2026-12-20; design `superpowers/specs/2026-12-20-my-playlist-design.md`, plan `superpowers/plans/2026-12-20-my-playlist.md`): no player on the site (YouTube's policy forbids background play; Spotify creation is closed to us). Visitors build a list in their own browser (Add buttons on cards, song and artist pages, similar songs; Add all / Open all on a filtered Browse view) and take it to a YouTube list or copy it. Also hides the public Admin nav link outside development.
- _(original note, kept for the record)_ **Background play / search-to-playlist (curator idea, 2026-12-16; brainstorm before the freeze).** A play function someone can leave running in the background that plays through songs, perhaps those in a particular search, or that turns a search into a playlist they can add to YouTube, Spotify, etc. Related to Audio previews and to Public playlist creation; needs its own brainstorm (what actually plays, export routes and their sign-in limits, phone background-play behaviour).
- **Clickable stat tiles** ("show all songs/artists" from the homepage stats).
- **Analytics event tracking** (PRD §3.4).
- **Custom visualisation builder** (PRD §3.4).
- **Offline capability / PWA** (PRD deferral).
