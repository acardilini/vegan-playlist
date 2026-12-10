# Explore > Data redesign: six-card landing and six lenses (design)

Status: draft for curator approval, 2026-12-10. Inputs: `docs/MAIN_PROJECT_EXPLORE_DATA_HANDOFF.md` (the curator-approved spec) and `docs/explore_data_sketchbook_template.html` (the data-free visual reference). This design records what the review found and what we do about it; it does not repeat the handoff.

## Intent

Replace today's two Data tabs (Over time, Arguments) with a calm landing of six question cards, each opening one spacious "lens" over the whole live catalogue. A visitor asks a question ("how do genres sound?", "who is holding the mic?") and sees one chart that answers it. Every number comes from PostgreSQL through the existing `GET /api/analytics/dataset`, so the analysis project's updates show up with no code change.

## Goals

- `/explore/data` is a 3x2 card landing (2 columns tablet, 1 phone); each card's preview is drawn live from the payload.
- Six bookmarkable routes: `sound`, `over-time`, `punchcard`, `animals`, `voices`, `themes`. A slim strip gives "All views" plus quick-switching.
- Clicking a mark opens a drawer of matching songs (links to `/song/:id`) and a "Browse matching songs" link built by `browseUrlState.js`.
- Lens controls live in the URL (`replace`, validated against allow-lists) so Back from a song page restores the lens, as Map and Words already do.
- Phones: each lens redraws at the measured container width with real-pixel text (no shrinking of a fixed 1080-wide drawing). Where a chart cannot be legible at that width, the lens shows a simpler list/table instead. **No horizontal scrolling anywhere** (curator decision 2026-12-10).
- Every lens has a Table view (the project's `ChartFrame` convention). It is also the keyboard and screen-reader path, because the marks themselves are not keyboard targets.
- Every lens states its denominator (songs with audio 1,294 / lyric coding 941 / both 921 today) and applies the n >= 10 floor wherever a share or rank is shown.

## Non-goals

- No new analysis data, no pgvector, no per-song text of any kind.
- No world map lens (that stays the "Coming soon" card on `/explore`).
- No server-side aggregation: the single payload plus pure client models stays, as with `explore.mapPayload`.
- No canned prose between charts (handoff decision).

## Anti-goals (a failure even if it "works")

- Any lyric, transcript, evidence, sample or retired-audio name reaching `dataset.js` or the frontend source.
- A chart that quietly disagrees with Browse (the drawer must say when its count and Browse's can differ).
- A taxonomy or codebook edit silently moving a bubble or killing a filter pill.
- Hover-only information with no touch or keyboard route.

## Constraints

- `lyrics_privacy.test.js`: `dataset.js` and `routes/analytics.js` may not contain `song_lyrics`, `translation`, `song_audio_transcripts`, `audio_samples` anywhere, comments included. `legacyAudio.test.js` scans `frontend/src` too (no `s.energy`, `vocal_delivery`, `audioFeatures`, ...).
- Tokens only for colour (`--explore-cat-1..7`, `--explore-not-coded`, `--tl-grit`, `--tl-pulse`, read through `palette.js`; no hex in components). The palette is validated dark-only.
- YAGNI, and the curator prefers less UI: key bars only where colour carries meaning; definitions belong on About.
- Single sentinel per backend test file; tests that create songs use `ZZZ` prefixes.

## Approaches considered

1. **Port the template as written** (imperative DOM, `innerHTML`, in-memory state). Fastest to look right; but unescaped tooltip HTML is a stored-XSS path, state is lost on Back, nothing is keyboard-reachable, and a fixed 1080 viewBox is unreadable on phones. Rejected.
2. **React + pure `node --test` models + shared kit, SVG for charts with CSS transitions for dot glides and rAF only for path morphs.** Matches how Map, Words and the current Data tabs are built; the template becomes the geometry and look reference. **Chosen** (my call: the curator handed me the "how").
3. **Canvas for everything** (as `ExploreMap`). Best for 1,300 animated dots, but loses native hover/focus/table semantics and is overkill for the matrix and arcs. Kept as a fallback for Lens 1 / Lens 4 only if SVG profiling on a phone shows jank.

## Design

### Backend (`services/dataset.js`)

- Add per song, from the handoff schema, **minus the fields no lens reads**: drop `mode` (zero template references); `aud` is also unused by the lenses but is kept until the old Arguments tab is deleted in Phase 7. Keep `bpm`, `lufs`, `aint`, `atex`, `amood`, `avoc`, `persp`, `tone`, `emo`, `thm`, `tgt`, `act`, `frm`. `frm/act/emo/avoc` become full deduped arrays.
- `meta` (`total, audio, lyric, both, years`) added next to the existing `coverage` (kept until the old views are gone). `labels` gain `persp, tgt, amood, aint, atex, thm_group` and `target_groups`.
- **Target grouping is computed on the server from taxonomy `sub_dimension` + `group` only** and served as ready-made lens groups (Farmed / Companion & Lab / Wild & Marine; Farming & Slaughter / Lab Testing / Fashion, Hunting & Captivity), so no taxonomy id (`mice_rats`, `primates`, ...) lives in the frontend. A test fails if any taxonomy target lands in no group. Short bubble labels come from a small explicit map with a fall-back to the full label.
- Hardening copied from `words.js`: in-flight dedupe and stale-if-error on the 60 s cache.
- Payload is ~351 KB today and ~670 KB estimated after; decide compression in Phase 1 (check Render's edge behaviour, else add `compression`).
- Tests: extend `dataset.test.js` (sentinel `ZZZDSET`) for new fields, arrays, UNMETERED -> null bpm, codebook gating; add a **runtime key allow-list** on the payload; privacy and legacy-audio suites unchanged and must pass.
- While old views exist, a one-line adapter in `useDataset` exposes `first()` of the four arrays for `flowModel` / `dataModel`; deleted with them.

### Frontend structure

- `DataPage` loads the dataset once (module cache, like Words) and passes it by `Outlet` context. Index route = landing; detail routes get the strip. Old redirects: `arguments` -> `punchcard`, `stories*` -> `/explore/stories`, `/dashboard` -> `/explore/data`. The slice params (`pg`, `yf`, `yt`) are dropped; old links simply open the lens unfiltered.
- Pure models in `components/explore/data/` with `node --test` files: `beeswarmModel`, `overTimeModel`, `punchcardModel`, `animalsModel`, `voicesModel`, `themesModel`, `previewModel` (landing cards), plus `lensCommon` (median, share, lift, floors, deterministic tie-breaks, "songs where"). Models take the measured **width** and return layout, so phone layouts are real redraws.
- Shared kit: `useLensTween` (rAF + `prefers-reduced-motion` + unmount cleanup), accessible `SongDrawer` (focus moves in, is trapped, returns to the mark; `inert` when closed; `aria-modal`), `LensTooltip` (React nodes only, never HTML strings; not a live region), `LensTable` (table view), `browseHref(filters)` in `browseUrlState.js` (built with `URLSearchParams`), `lensUrlState.js` (allow-listed params per lens, node-tested).
- No `dangerouslySetInnerHTML` anywhere in the new files (a test greps for it).
- Cards are `<Link>`s. The template's own `<h1>` header is not ported (the Explore breadcrumb header already exists). `ExploreLanding`'s Data screenshot is retaken at the end.

### Phones

Each lens declares a minimum readable width. At or above it, the chart is drawn at the container width with fixed-pixel text. Below it, the lens renders its list/table form (the same component as the Table view, with the drawer on row tap). Expected: Sound, Over Time and Punchcard keep a chart down to roughly tablet width and get a reduced-label version on phones; Animals & Industries and Theme Arcs go to lists on phones. The thresholds are constants verified in the browser at 390, 768 and 1280 px, not guessed.

### Honest-data rules (found in review)

- Floors: lanes, rows, columns and stream bins need n >= 10; a smaller group is dropped or labelled "n = 7", never drawn as a share. The `<=1979` bin (about 6 coded songs) is merged or withheld in the 100% Share view.
- **The template clamps pre-1980 songs into "1980s"** (`Math.max(1980, ...)` in Punchcard's Decade dimension). The port uses real decades with the floor instead.
- Multi-value fields count songs, not tags; a song may appear in several beeswarm lanes and the caption says so.
- Lift highlights (orange) need the stated thresholds and show the row n; ties are broken deterministically (count, then code).
- Browse links: omitted for LUFS (no filter exists); genre links carry a note that Browse matches catalogue genres only, so its count can be lower.
- Highlight pills and perspective chips are looked up by code from the live codebook; a missing code hides the pill and a test checks every configured code exists.

## Phased plan (one session each; each ends with a smoke test and the End-Session routine)

1. **Backend payload** (above), tests, compression decision, adapter. No UI change.
2. **Shell + shared kit + Over Time** (replaces the current Over time tab); landing with the six cards (unbuilt ones "Coming soon"); lens URL state; drawer; Table view.
3. **Sound Shape.**
4. **Punchcard** (retires Arguments, adds the redirect).
5. **Animals & Industries** (hardest geometry; leader-line labels; phone list).
6. **Holding the Mic + Theme Arcs.**
7. **Cleanup and polish:** delete `FlowChart`, `ThemePairs`, `DataFilterBar`, `SliceLayout`, `flowModel`, old tests and the adapter; retake the landing screenshot; update `CLAUDE.md`, `PRD.md`, `PROJECT_STATE.md`; keyboard, reduced-motion and 390 px pass; `npm run smoke:public`.

## Left to the builder

Exact phone thresholds per lens; whether Lens 1 / 4 need canvas; the visual detail of the reduced-label phone variants; short bubble-label map contents; wording of floors and denominator captions; which cards show "Coming soon" in each interim phase.

## Calls I made that the curator should check

- Dropped `mode` from the payload (unused). `aud` is also unused by the new lenses but stays until Phase 7, because the current Arguments tab reads it.
- Server-side target grouping instead of frontend id lists.
- Slice params and the Sankey/ThemePairs views are retired, not kept.
- Table view and URL-state per lens added although the handoff does not list them.
- Real decades instead of the template's 1980 clamp.
