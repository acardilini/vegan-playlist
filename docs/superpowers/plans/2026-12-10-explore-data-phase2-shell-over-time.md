# Explore > Data sketchbook, Phase 2: shell, shared kit and the Over Time lens (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/explore/data` becomes a six-card landing; the Over Time lens (bump chart + era scrubber + streamgraph, live from the dataset payload) replaces the old Over time tab; the shared kit every later lens reuses (accessible song drawer, tooltip, tween hook, URL state, Browse link helper, narrow-screen fallback) is built once here.

**Architecture:** Pure `node --test` models (`lensCommon.js`, `overTimeModel.js`, `lensUrlState.js`, `drawerModel.js`, `dataLenses.js`) hold every number, rank, layout fraction and URL rule; thin React/SVG components draw them at the container's measured width (`useWidth`) inside the existing `ChartFrame` (title, Table view, caption). Motion is a `useTweenedArray` hook (rAF, `prefers-reduced-motion` jumps to the end, cancelled on unmount). The dataset is fetched once and cached at module level; `DataPage` passes it to lenses by `Outlet` context. The Arguments tab and its `SliceLayout` stay untouched until Phase 4.

**Tech Stack:** React 19, react-router-dom 7, hand-rolled SVG, `node --test` for pure modules (`cd frontend && node --test`), ESLint (`npm run lint`), Vite.

**Spec:** `docs/superpowers/specs/2026-12-10-explore-data-sketchbook-design.md` (look and geometry reference: `docs/explore_data_sketchbook_template.html`, `renderTimeLens` at ~line 1301 and `renderLanding`/`buildPreviewSvg` at ~2889-3190; it is a reference, not code to port). Phase 1 plan/state: `docs/superpowers/plans/2026-12-10-explore-data-phase1-backend.md`.

## Global Constraints

- Tokens only for colour: `--explore-cat-1..7`, `--explore-not-coded`, `--tl-grit`, `--tl-pulse` (read through `components/explore/palette.js` `colourScale`/CSS vars, never hex in components); spacing/type tokens as in `components.css` (`--space-*`, `--text-*`, `--bg-*`, `--border-*`). New CSS goes in `frontend/src/styles/components.css` under `data-lens-*` / `data-landing-*` class names.
- No `dangerouslySetInnerHTML` and no `innerHTML` anywhere in new files; every song title, artist and label renders as a React text node. A test scans for this (Task 3).
- No retired audio names in `frontend/src` (`vocal_delivery`, `audioFeatures`, `s.energy`, `s.danceability`, `s.valence`, `custom_mood`, `sonic_energy`, `emotional_mood`, `rhythmic_style`, `acoustic_type`, `acoustic_facets`, `acousticFacets`, `acousticSelectionClauses`); `backend/test/legacyAudio.test.js` scans `frontend/src`. The visible heading "Voices" is fine; the key is `avoc`.
- Floors: a share, rank or stream layer needs **n >= 10** songs behind it (`MIN_N = 10`); a smaller group is withheld, never drawn as a share. Every chart states its denominator in its caption and says "songs, not tags" where a field is multi-valued.
- Motion: tweens are 950 ms (Over Time), cubic ease-in-out; `window.matchMedia('(prefers-reduced-motion: reduce)').matches` jumps straight to the end state.
- Phones: no horizontal scroll anywhere. A lens chart is drawn at its container's measured width with real-pixel text; below `MIN_CHART_WIDTH = 560` px the lens shows its table form instead of the chart (curator decision, spec "Phones").
- Marks are not keyboard targets; the Table view is the keyboard and screen-reader path (rows with an action are real `<button>`s). The drawer is a modal dialog: focus moves in, is trapped, Escape closes, focus returns to the opener, `inert` while closed.
- Lens state lives in the URL with `replace` (never `push`) and every value is validated against an allow-list; an invalid value falls back to its default.
- Song links from a lens carry `state={{ fromLabel: 'Back to Data' }}` (`utils/backNav.js`: label length 1-40).
- No live-DB hard-coding: eras, decades, top codes and labels come from the payload (`songs`, `labels`, `meta`); no genre or code names appear in lens code.
- Frontend test files sit next to their module and use `node:test` + `node:assert/strict` (see `dataModel.test.js`). Component files are verified in the browser (project convention). Run `cd frontend && node --test` for the suite and `npm run lint` (4 old warnings, 0 errors expected).
- Staged git paths explicitly (`git add <paths>`); commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`; on PowerShell use `git commit -F <file>`. Working-copy files are CRLF (autocrlf): scripted edits must normalise line endings, or use the Edit tool.

## Review Focus

1. A dataset with no dated songs (`meta.years` is `[null, null]`) or a track with no coded songs: the lens shows an empty message and nothing throws (Tasks 2, 5).
2. Forged or stale URL params (`trk=zzz`, `sty=`, `era=999`, `foc=<script>`, a `foc` code not in the current series): defaults are used, nothing is rendered as HTML (Tasks 1, 5).
3. A song title or artist containing `<`, `&` or quotes: shown as literal text in the drawer, tooltip and tables (Task 3).
4. Switching track or style while a tween runs, or leaving the page mid-tween: no state update after unmount, no stuck half-drawn chart (Tasks 2, 5).
5. Container narrower than 560 px or width 0 on first render: table form, no horizontal overflow at 390 px (Tasks 4, 7).

---

### Task 1: Pure kit modules (common helpers, URL state, Browse link)

**Files:**
- Create: `frontend/src/components/explore/data/lensCommon.js`, `lensCommon.test.js`, `frontend/src/utils/lensUrlState.js`, `lensUrlState.test.js`
- Modify: `frontend/src/utils/browseUrlState.js`, `frontend/src/utils/browseUrlState.test.js`

**Interfaces (produces):**
- `lensCommon.js`: `MIN_N = 10`; `share(count, n) -> number` (0 when `n` is 0); `countSongsBy(songs, valuesOf) -> Map<code, number>` (a song counts once per DISTINCT code it carries); `rankKeys(counts: Map|object, keys: string[]) -> {key, count, rank}[]` sorted by count desc then key ascending (deterministic ties), ranks 1-based; `topCodes(counts: Map, k) -> string[]` (same order); `MIN_CHART_WIDTH = 560`; `isNarrow(width) -> boolean` (true when `width < MIN_CHART_WIDTH`, and when width is 0 or not a number is `false`: an unmeasured chart is not narrow, it is not drawn yet).
- `lensUrlState.js`: `OVER_TIME_TRACKS = ['genre', 'voice', 'tone']`, `OVER_TIME_STYLES = ['stream', 'share']`; `deriveOverTime(params: URLSearchParams) -> { track, style, era: number|null, focus: string|null }` (params `trk`, `sty`, `era`, `foc`; defaults `genre`, `stream`, `null`, `null`; `era` a non-negative integer <= 99 else null; `focus` only `^[A-Za-z0-9_-]{1,40}$`, else null); `formatOverTime(state, prev = new URLSearchParams()) -> URLSearchParams` (defaults omitted, params it does not own kept).
- `browseUrlState.js`: `browseHref(partial: object) -> string` returning `/?` plus the browse query for `{...EMPTY_FILTERS, ...partial}` (reuse `applyFilterState`; with an empty partial it returns `/`). Arrays are written with one param per value.

- [ ] **Step 1: Write the failing tests.** `lensCommon.test.js`: `share(3, 12) === 0.25`, `share(1, 0) === 0`; `countSongsBy` with songs `[{v:['a','a','b']},{v:['b']},{v:[]}]` and `s => s.v` gives `a:1, b:2`; `rankKeys` on `{b:2, a:2, c:5}` with keys `['a','b','c']` orders `c, a, b` with ranks 1,2,3 (tie broken by key); `topCodes` limits to k; `isNarrow(559) === true`, `isNarrow(560) === false`, `isNarrow(0) === false`, `isNarrow(undefined) === false`. `lensUrlState.test.js`: defaults from an empty query; `trk=voice&sty=share&era=3&foc=punk` round-trips through `formatOverTime(deriveOverTime(p))`; invalid values (`trk=zzz`, `sty=x`, `era=-1`, `era=abc`, `era=100`, `foc=<script>`, `foc=` plus 41 characters) fall back to defaults; defaults are omitted from the output; an unrelated param (`q=1`) is kept. `browseUrlState.test.js`: `browseHref({})` is `/`; `browseHref({ parent_genres: ['metal'], year_from: '1990', year_to: '1994' })` parses back (via `readFilterState(new URLSearchParams(href.slice(2)))`) to the same filters; two `vocal_style` values keep both; a value with `&` or spaces is encoded and decodes unchanged.

- [ ] **Step 2: Run to confirm failure.** `cd frontend && node --test src/components/explore/data/lensCommon.test.js src/utils/lensUrlState.test.js src/utils/browseUrlState.test.js`. Expected: the new files FAIL (modules missing), existing browse tests still pass.

- [ ] **Step 3: Implement** the three modules exactly to the Interfaces above (`browseHref` in `browseUrlState.js` next to `termHref`).

- [ ] **Step 4: Run to confirm pass.** Same command. Expected: PASS.

- [ ] **Step 5: Commit** `git add frontend/src/components/explore/data/lensCommon.js frontend/src/components/explore/data/lensCommon.test.js frontend/src/utils/lensUrlState.js frontend/src/utils/lensUrlState.test.js frontend/src/utils/browseUrlState.js frontend/src/utils/browseUrlState.test.js` - "feat(data): shared lens helpers, Over Time URL state and browseHref".

---

### Task 2: The Over Time model and the tween helpers

**Files:**
- Create: `frontend/src/components/explore/data/overTimeModel.js`, `overTimeModel.test.js`, `frontend/src/components/explore/data/tween.js`, `tween.test.js`, `frontend/src/components/explore/data/useTweenedArray.js`

**Interfaces:**
- Consumes: Task 1 `MIN_N`, `share`, `countSongsBy`, `rankKeys`, `topCodes`; song fields `y, g, ha, hl, avoc (array), tone`; `meta.years`.
- Produces (`overTimeModel.js`):
  - `TRACKS`: `{ genre: {id, label: 'Genres', labelKey: 'genres', multi: false, valuesOf: s => s.g ? [s.g] : []}, voice: {id, label: 'Voices', labelKey: 'avoc', multi: true, valuesOf: s => s.ha ? s.avoc : []}, tone: {id, label: 'Attitudes', labelKey: 'tone', multi: false, valuesOf: s => s.hl && s.tone ? [s.tone] : []} }`.
  - `eraBins(years: [min|null, max|null]) -> {key, label, from: number|null, to: number}[]`: `[]` when either year is null; a first bin labelled `'≤1979'` (`from: null`, `to: 1979`) only when `min <= 1979`; then 5-year bins `from..from+4` starting at 1980 (or at `floor(min/5)*5` when `min >= 1980`), labelled `'1980–84'` (en dash, two-digit end), the last bin's end clipped to `max` (`'2025–26'`, or `'2025'` when from equals to); `key` is the string of `from` (`'pre'` for the first bin).
  - `buildOverTime(songs, { track, years }) -> { track, codes: string[], hasOther: boolean, eras: Era[], decades: Decade[] }` where `codes` are the (up to 6) most common codes of the track across all DATED songs by distinct-song count (`topCodes`), `hasOther` is true for single-valued tracks (Genres, Attitudes) and false for Voices; `Era = { key, label, from, to, songs, n, counts: {[code|'_other']: number}, tot, ranked: {key, count, share, rank}[] }` where `songs` are dated songs with at least one value for the track, `n = songs.length`; single-valued tracks count a song under its first value (or `'_other'` when that is not in `codes`), multi-valued count a song under each of its distinct values that is in `codes` (tags); `tot` is the sum of `counts`; `ranked` ranks `codes` by distinct-song count with `share = count / n`. `Decade = { decade, label: '1990s', n, songs, counts, ranked, ranks: {[code]: number} }` for every decade present in the data whose `n >= MIN_N` (decades derived from the songs, never a fixed list; same song-counting rule as `ranked`, by distinct songs).
  - `streamLayout(model, mode: 'stream'|'share') -> { eraIdx: number[], layers: { key, lo: number[], hi: number[] }[] }`: layers in order `codes` then `'_other'` (when `hasOther`); values are fractions of the chart height from the bottom (0..1). `'share'` mode stacks from 0 normalised by each era's `tot`, and drops eras with `n < MIN_N` (`eraIdx` lists only the kept eras); `'stream'` mode keeps every era (`eraIdx` is all indices, even an era with `tot` 0, which is simply flat), centres each era's stack vertically (silhouette: `base = (maxTot - tot) / 2`) and scales by `maxTot` (the largest `tot`; at least 1).
  - `eraReadout(era, k = 3) -> {key, share}[]` (top k of `era.ranked` with count > 0).
  - `songsFor(model, { eraIndex?, decadeIndex?, code? }) -> song[]`: the songs of that era or decade that carry `code` (any value of the track; `'_other'` means songs whose first value is outside `codes`); with no `code` all of the group's songs.
  - `browseFilters(trackId, code, group: {from, to}) -> object` for `browseHref`: `year_from` (omitted when `from` is null) and `year_to` as strings, plus `parent_genres: [code]` (genre), `vocal_style: [code]` (voice) or `lyrical_tone: [code]` (tone) when `code` is a real code (not `'_other'`/null).
  - `GENRE_BROWSE_NOTE = 'Browse lists catalogue genres only, so it can show fewer songs than this chart.'`
- Produces (`tween.js`, pure): `easeInOutCubic(t)`, `lerp(a, b, t)`, `lerpArray(a, b, t) -> number[]` (b's length wins; a missing start value uses the end value), `prefersReducedMotion(win = globalThis.window) -> boolean` (false when `matchMedia` is missing).
- Produces (`useTweenedArray.js`, React hook, browser-verified): `useTweenedArray(target: number[], ms = 950) -> number[]`: returns the array currently shown, gliding from the previous shown values to `target` with `easeInOutCubic`; reduced motion or `ms <= 0` returns `target` immediately; the pending `requestAnimationFrame` is cancelled when `target` changes again and on unmount (no state update after unmount).

- [ ] **Step 1: Write the failing tests.**
  - `overTimeModel.test.js` (synthetic songs, helper `song(o)` with defaults `{id, t, a, y:1990, g:'punk', ha:false, hl:false, tone:null, avoc:[]}`): `eraBins([1967, 2026])` has 11 bins, first `{label:'≤1979', from:null, to:1979}`, second `'1980–84'`, last `'2025–26'`; `eraBins([1985, 2003])` starts `'1985–89'` and ends `'2000–03'` with no `≤1979` bin; `eraBins([2025, 2025])` is one bin labelled `'2025'`; `eraBins([null, null])` is `[]`. `buildOverTime` Genres: 12 punk + 3 metal songs in 1990 era -> `codes` order `['punk','metal']`, the era's `counts` `{punk:12, metal:3, _other:0}` and `n: 15`; a song with `y: null` is excluded; a 7th genre falls into `_other`; ties in `codes` resolve by code alphabetically. Voices: a song with `avoc: ['a','b']` increments both (`tot` counts tags, `n` counts songs) and `hasOther` is false; a song with `ha: false` is excluded even if it has `avoc`. Attitudes needs `hl` true. Decades: `decades` lists only decades with `n >= 10`, derived from the data (a 2030s decade with 10 songs appears; a decade with 9 does not), `ranks` are 1-based with the key tie-break. `streamLayout(model, 'share')`: for a single-valued track every kept era's top minus bottom of the stack sums to 1 (within 1e-9), and an era with `n = 9` is absent from `eraIdx`; `'stream'` keeps it, each layer's `lo <= hi`, and the stack is vertically centred (`lo` of the first layer plus `1 - hi` of the last layer are equal within 1e-9 per era). `eraReadout` returns the top 3 in rank order and skips zero counts. `songsFor` with `code:'_other'`, with a code, and with no code. `browseFilters('genre', 'punk', {from: 1990, to: 1994})` is `{year_from:'1990', year_to:'1994', parent_genres:['punk']}`; with `from: null` there is no `year_from`; `browseFilters('voice', '_other', ...)` carries no code key. A model built from `[]` songs with `years: [null, null]` has `eras: []`, `codes: []`, `decades: []` and `streamLayout` returns empty arrays without throwing.
  - `tween.test.js`: `easeInOutCubic(0) === 0`, `(1) === 1`, `(0.5) === 0.5`, monotonic over 0..1 in steps of 0.1; `lerp(0, 10, 0.25) === 2.5`; `lerpArray([0, 0], [10, 20, 30], 0.5)` is `[5, 10, 30]` (the missing start for index 2 uses the end value); `prefersReducedMotion({ matchMedia: () => ({ matches: true }) }) === true`, `{ matchMedia: () => ({ matches: false }) }` false, `{}` false, `undefined` false.

- [ ] **Step 2: Run to confirm failure.** `cd frontend && node --test src/components/explore/data/overTimeModel.test.js src/components/explore/data/tween.test.js`. Expected: FAIL (modules missing).

- [ ] **Step 3: Implement `overTimeModel.js` and `tween.js`** to the Interfaces; implement `useTweenedArray.js` on top of `tween.js` (state holds the shown array; an effect starts a rAF loop from the current shown values to the new target, cancels the previous frame first and cleans up on unmount).

- [ ] **Step 4: Run to confirm pass,** then `cd frontend && node --test` (whole suite) and `npm run lint`. Expected: PASS, 0 lint errors.

- [ ] **Step 5: Commit** `git add frontend/src/components/explore/data/overTimeModel.js frontend/src/components/explore/data/overTimeModel.test.js frontend/src/components/explore/data/tween.js frontend/src/components/explore/data/tween.test.js frontend/src/components/explore/data/useTweenedArray.js` - "feat(data): Over Time model, tween helpers and tween hook".

---

### Task 3: Accessible song drawer and tooltip

**Files:**
- Create: `frontend/src/components/explore/data/drawerModel.js`, `drawerModel.test.js`, `SongDrawer.jsx`, `LensTooltip.jsx`, `frontend/src/components/explore/data/noInnerHtml.test.js`
- Modify: `frontend/src/styles/components.css` (drawer and tooltip classes `data-drawer-*`, `data-tooltip`)

**Interfaces:**
- Produces (`drawerModel.js`, pure): `DRAWER_LIMIT = 120`; `songTags(song, labels) -> string[]` (genre label from `labels.genres`, falling back to the code; `${bpm} BPM` when `bpm` is a number; `tone` label; first `amood` label; each only when present; plain strings); `capSongs(songs, limit = DRAWER_LIMIT) -> { shown: song[], hidden: number }`; `songSubline(song) -> string` (`"Artist · 1994"`, `"Unknown artist"` when `a` is empty, no year part when `y` is null).
- Produces (`SongDrawer.jsx`): `<SongDrawer open title sub songs labels browseHref note onClose />` where `browseHref` is a string or null and `note` is optional text under the title. Behaviour: `role="dialog"` `aria-modal="true"` `aria-labelledby` the title; when it opens, focus moves to the title (`tabIndex={-1}`) and the previously focused element is remembered and refocused on close; Tab and Shift+Tab are trapped inside; Escape closes; clicking the backdrop closes; `inert` while closed (React 19 boolean, as `WordsDrawer` does); each song is a `<Link to={`/song/${id}`} state={{ fromLabel: 'Back to Data' }}>`; shows at most `DRAWER_LIMIT` songs with "Showing 120 of N matching songs." and a **Browse these songs ↗** `<Link to={browseHref}>` when `browseHref` is set; an empty list says "No matching songs."
- Produces (`LensTooltip.jsx`): `<LensTooltip tip />` with `tip = null | { x, y, title, lines: string[] }` (viewport coordinates). A fixed-position `div` clamped inside the viewport, `pointer-events: none`, **not** a live region, content as React text nodes only.

- [ ] **Step 1: Write the failing tests.** `drawerModel.test.js`: `songTags` with `{g:'metal', bpm:120, tone:'INDICTMENT', amood:['UPBEAT_JOYFUL']}` and labels `{genres:{metal:'Metal'}, tone:{INDICTMENT:'Indictment'}, amood:{UPBEAT_JOYFUL:'Upbeat'}}` gives `['Metal', '120 BPM', 'Indictment', 'Upbeat']`; a code missing from `labels` falls back to the code; absent fields add nothing; a title like `'<b>x</b> & "y"'` passes through unchanged as a plain string (no escaping or markup added). `capSongs` over 130 songs gives `shown.length === 120, hidden === 10`; under the limit `hidden === 0`. `songSubline` cases above. `noInnerHtml.test.js`: read every `.js`/`.jsx` file under `frontend/src/components/explore/data/` (excluding `*.test.js`) with `node:fs`, assert none contains `dangerouslySetInnerHTML` or `.innerHTML` (assert the scan found more than 10 files so it cannot pass vacuously).

- [ ] **Step 2: Run to confirm failure.** `cd frontend && node --test src/components/explore/data/drawerModel.test.js src/components/explore/data/noInnerHtml.test.js`. Expected: `drawerModel` FAILS (missing); `noInnerHtml` passes today (it is a standing guard) - note that in the ledger.

- [ ] **Step 3: Implement** `drawerModel.js`, `SongDrawer.jsx`, `LensTooltip.jsx` and the CSS (drawer docked right on wide screens, full-width sheet under 700 px; tokens only; the template's `.drawer`/`.tooltip` rules are the look reference).

- [ ] **Step 4: Run to confirm pass:** the two tests above, then `cd frontend && node --test` and `npm run lint`. Expected: PASS.

- [ ] **Step 5: Commit** `git add frontend/src/components/explore/data/drawerModel.js frontend/src/components/explore/data/drawerModel.test.js frontend/src/components/explore/data/noInnerHtml.test.js frontend/src/components/explore/data/SongDrawer.jsx frontend/src/components/explore/data/LensTooltip.jsx frontend/src/styles/components.css` - "feat(data): accessible song drawer and tooltip".

---

### Task 4: `ChartFrame` narrow fallback and actionable table rows

**Files:**
- Modify: `frontend/src/components/explore/data/ChartFrame.jsx`, `frontend/src/styles/components.css`
- Create: `frontend/src/components/explore/data/Toggle.jsx` (the segmented toggle currently private to `OverTimeTab.jsx`, extracted)

**Interfaces:**
- Consumes: Task 1 `isNarrow`.
- Produces: `ChartFrame` gains two optional props, both backward compatible (the Arguments tab and story panels keep working unchanged): `minChartWidth` (number; when the measured width is below it the chart is replaced by the table, the Chart/Table toggle button is hidden, and a one-line note "Shown as a table on narrow screens." is displayed) and `table.onRow` (`(rowIndex) => void`; when present the first cell of each row renders as a `<button type="button">` calling it, so a keyboard user can open the drawer from the table). `Toggle({ label, value, options: [[value, text]], onChange })` is the same markup as today (`data-toggle`, `aria-pressed`).

- [ ] **Step 1: Define the check.** No DOM test runner exists in this project; the pure part (`isNarrow`) is already tested in Task 1. Write the browser checks into the ledger now: (a) Arguments and one Story still render their charts and Table toggles exactly as before; (b) a frame given `minChartWidth={560}` inside a 400 px container shows the table and the note and no toggle button; (c) a table with `onRow` has focusable first-cell buttons.

- [ ] **Step 2: Implement** the two props and extract `Toggle.jsx` (update `OverTimeTab.jsx` to import it so nothing duplicates; that file is deleted in Task 7).

- [ ] **Step 3: Verify.** `cd frontend && npm run lint && node --test`; then load `/explore/data/arguments` and a story in the browser (start servers per the stale-server hazard: check the :5000 process tree first, touch a changed file before loading Vite) and confirm check (a). Checks (b) and (c) are performed in Task 5 with the real lens.

- [ ] **Step 4: Commit** `git add frontend/src/components/explore/data/ChartFrame.jsx frontend/src/components/explore/data/Toggle.jsx frontend/src/components/explore/data/OverTimeTab.jsx frontend/src/styles/components.css` - "feat(data): ChartFrame narrow fallback and actionable table rows".

---

### Task 5: The Over Time lens

**Files:**
- Create: `frontend/src/components/explore/data/OverTimeLens.jsx`, `BumpChart.jsx`, `StreamChart.jsx`, `EraScrubber.jsx`, `LensLegend.jsx` (a clickable legend: each item a `<button aria-pressed>` that spotlights its code; reuse `Legend.jsx` markup if it fits)
- Modify: `frontend/src/styles/components.css` (`data-lens-*`)

**Interfaces:**
- Consumes: Tasks 1-4 (`buildOverTime`, `streamLayout`, `eraReadout`, `songsFor`, `browseFilters`, `GENRE_BROWSE_NOTE`, `deriveOverTime`/`formatOverTime`, `browseHref`, `useTweenedArray`, `SongDrawer`, `LensTooltip`, `ChartFrame`, `Toggle`, `isNarrow`/`MIN_CHART_WIDTH`, `colourScale`/`--explore-cat-*`); Outlet context `{ data, songs, labels, meta }` from `DataPage` (Task 6; until then the lens may be mounted through a throwaway route for browser checking).
- Produces: `<OverTimeLens />` default export, no props, reads `useOutletContext()` and `useSearchParams()`.

Behaviour (the template's `renderTimeLens` is the visual reference):
- Controls: **Track** (Genres | Voices | Attitudes) and **Stream style** (Flowing stream | 100% share), URL-backed through `lensUrlState` (`replace`). Switching track clears `foc`.
- **Bump chart** (top): one line per code in `model.codes` (up to 6) over `model.decades`, rank #1 at top, left and right direct labels (the label text is the code's label from `labels[labelKey]`), rank dots clickable. Fewer than two plottable decades: show "Not enough songs per decade yet (needs 10)." instead of the chart.
- **Era scrubber** (middle): a native `<input type="range">` over eras with an `aria-valuetext` of "1990–94, 52 songs", a live readout "1990–94 (52 songs): #1 Metal (31%) · #2 Punk (24%) · #3 …" (`eraReadout`, text node, `aria-live="polite"` on the readout only) and a **View era songs** button opening the drawer. The scrub position is the `era` URL param (default: the third era from the end, like the template; clamped to the era count).
- **Streamgraph** (bottom): layers from `streamLayout` (silhouette in Flowing stream, 0-100% in 100% share; in share mode eras under 10 songs are absent and the caption names them), a scrub line at the selected era, hover columns that move the scrubber and click to open the era drawer; layer click spotlights a code.
- **Spotlight** (`foc`): legend or layer click dims every other series across BOTH charts (opacity 0.16-0.22) and clicking again clears it; a `foc` not in the current series is ignored.
- **Motion:** numeric geometry (bump line y values, stream `lo`/`hi`, opacities) goes through `useTweenedArray` at 950 ms; colours are fixed per slot (`--explore-cat-1..6` by code order, `--explore-not-coded` for Other), so no colour tween.
- **Tooltips** (`LensTooltip`) on hover for bump dots and stream layers; on touch a tap opens the drawer directly. Drawer titles: `"{Label} in the {decade label}"` (bump) and `"{era label}"` with sub "N songs in this 5-year window" (era); the drawer's Browse link is `browseHref(browseFilters(track, code, group))` and for the genre track the drawer `note` is `GENRE_BROWSE_NOTE`.
- **Frames:** each chart sits in its own `ChartFrame` with a caption stating its denominator ("Based on N dated songs with a genre ...", multi-valued Voices: "A song can have several vocal styles; layers count each mention.") and a Table view (`table.onRow` opens the drawer for that era/decade). Both frames get `minChartWidth={MIN_CHART_WIDTH}` so a phone sees the tables.
- Empty states: no dated songs or no coded songs for the track -> a plain message, no chart, no throw.

- [ ] **Step 1: Write the browser check list into the ledger** (the lens is verified in the browser, its logic already by Task 2's tests): load with a throwaway route or after Task 6; track and style switches animate and the URL updates with `replace` (history length unchanged); `?trk=zzz&sty=zzz&era=999&foc=zzz` loads the defaults without error; scrubbing updates readout, scrub line and URL; legend click spotlights both charts; the drawer opens from a bump dot, an era hover column click, the scrubber button and a Table row button; focus returns to the opener on close; a song link opens `/song/:id` and its Back button reads "← Back to Data" and returns to the same track/style/era.

- [ ] **Step 2: Implement** the five components and the CSS to the behaviour above, keeping each component under ~200 lines (geometry fractions come from the model; components only scale them to pixels).

- [ ] **Step 3: Verify in the browser** against the live database (backend on :5000, Vite on :5173; check the process tree first; touch a changed file before loading): run the Step 1 list; confirm the numbers: the readout's top-3 for the selected era equal the first three rows of that era in the Table view, the era n in the caption equals the Table's total, and with track Voices the Table shows tag counts that may exceed the song count (caption says so). Check the console for errors (start `read_console_messages` before loading the page).

- [ ] **Step 4: Check the narrow fallback.** Use `resize_window` to 390 wide; if the window will not resize, constrain a wrapper to 390 px via the page and say so in the report. Both frames show tables, there is no horizontal scroll (`document.documentElement.scrollWidth <= innerWidth`), and a table row button opens the drawer. At 768 the charts draw with fewer axis labels (`labelStep` in `chartScale.js`).

- [ ] **Step 5: Check reduced motion.** In the page, override `window.matchMedia` to report `prefers-reduced-motion: reduce` before the toggle is used; switching track changes the geometry in one frame (no intermediate `d` values observed within 100 ms).

- [ ] **Step 6: Commit** `git add frontend/src/components/explore/data/OverTimeLens.jsx frontend/src/components/explore/data/BumpChart.jsx frontend/src/components/explore/data/StreamChart.jsx frontend/src/components/explore/data/EraScrubber.jsx frontend/src/components/explore/data/LensLegend.jsx frontend/src/styles/components.css` - "feat(data): Over Time lens".

---

### Task 6: The landing, the strip and the routes

**Files:**
- Create: `frontend/src/utils/dataLenses.js`, `dataLenses.test.js`, `frontend/src/components/explore/data/DataLanding.jsx`, `previewModel.js`, `previewModel.test.js`, `OverTimePreview.jsx`
- Modify: `frontend/src/pages/DataPage.jsx`, `frontend/src/App.jsx`, `frontend/src/components/explore/data/useDataset.js`, `frontend/src/utils/exploreOptions.js` (Data hint only if needed), `frontend/src/styles/components.css` (`data-landing-*`)

**Interfaces:**
- Produces (`dataLenses.js`, pure): `DATA_LENSES`: six entries in this order, `{ id, to, title, stripLabel, hint, built, eyebrow(meta) }`: `sound` (`/explore/data/sound`, "How do the genres sound?", strip "Sound Shape", eyebrow `Sound · {meta.audio.toLocaleString('en-US')} songs`), `time` (`/explore/data/over-time`, "How has the catalogue shifted across the decades?", "Over Time", `History · {years[0]}–{years[1]}`, **built: true**), `punch` (`/explore/data/punchcard`, "Which sounds carry which messages?", "Punchcard", `Sound × Message · {meta.both} songs`), `animals` (`/explore/data/animals`, "Which animals and industries do songs talk about?", "Animals & Industries", `Targets · {meta.lyric} songs`), `mic` (`/explore/data/voices`, "Who is holding the mic?", "Holding the Mic", `Perspectives · {meta.lyric} songs`), `arcs` (`/explore/data/themes`, "Which ideas travel together?", "Theme Arcs", `Ideas · {meta.lyric} songs`); hints are one line each (take the template's `renderLanding` wording, trimmed). `builtLenses() -> entries with built`; `LEGACY_ARGUMENTS = { to: '/explore/data/arguments', stripLabel: 'Arguments' }` (shown in the strip, and as a plain text link under the cards, until Phase 4 removes it).
- Produces (`previewModel.js`, pure): `overTimePreview(songs, years, { w = 320, h = 150 }) -> { layers: { key, d: string }[] }`: a miniature Flowing-stream silhouette for the Genres track built from `buildOverTime`/`streamLayout` (top six genres + other, path strings in a 320x150 box, `[]` layers when there is no data); `legend` is not drawn on cards.
- Produces: `useDataset` keeps one fetch per page load and a module-level cache (5 minutes; an in-flight fetch is shared; an error is not cached); its return shape `{ status, data }` is unchanged.
- Routes (`App.jsx`, under `/explore` > `data`): index -> `DataLanding`; `over-time` -> `OverTimeLens`; `arguments` stays inside `SliceLayout`; `stories` and `stories/:slug` redirects stay; any other subpath -> `<Navigate to="/explore/data" replace />` (so `/explore/data/sound` etc. land on the cards until their phases). The index no longer redirects to `over-time`.
- `DataPage`: fetches the dataset (`useDataset`), shows a loading or error line (`role="status"` / `role="alert"`) in place of the page body, renders `DataLanding` on the index and otherwise a strip (`← All views` link to `/explore/data`, then a `NavLink` pill per built lens plus the legacy Arguments entry) above `<Outlet context={{ data, songs: data.songs, labels: data.labels, meta: data.meta }} />`. The old tab row is removed.

- [ ] **Step 1: Write the failing tests.** `dataLenses.test.js`: six entries with unique ids and routes, all `to` start with `/explore/data/`, exactly one `built` (`time`) today, every eyebrow function returns a string for `{audio: 1294, lyric: 941, both: 921, years: [1967, 2026]}` and contains the formatted number or the year range (`"Sound · 1,294 songs"`, `"History · 1967–2026"`) and does not throw for `years: [null, null]`; `LEGACY_ARGUMENTS.to` is not one of the six routes. `previewModel.test.js`: with synthetic songs across 1985-2024 and two genres the result has `layers` with non-empty `d` strings starting with `M` and ending with `Z`; with `[]` songs and `[null, null]` it returns `{ layers: [] }`.

- [ ] **Step 2: Run to confirm failure.** `cd frontend && node --test src/utils/dataLenses.test.js src/components/explore/data/previewModel.test.js`. Expected: FAIL (modules missing).

- [ ] **Step 3: Implement** `dataLenses.js`, `previewModel.js`, `OverTimePreview.jsx` (an `aria-hidden` 320x150 SVG filled with `--explore-cat-*`), `DataLanding.jsx` (a 3x2 grid, 2 columns under 1000 px, 1 under 640 px; each built card is a `<Link>` with the preview, the eyebrow from `meta`, the question as an `h2`, the hint and "Open view →"; each unbuilt card is a non-link dashed "Coming soon" card like the World map card; below the grid, until Phase 4, a plain line "Earlier view: <Link>Arguments</Link>"), the `DataPage` strip, the `useDataset` cache and the routes. Landing look reference: the template's `.landing-grid`/`.data-card` CSS (lines ~180-330).

- [ ] **Step 4: Run to confirm pass,** then `cd frontend && node --test`, `npm run lint`, `npm run build` and `npm run check:bundle`. Expected: PASS, 0 lint errors, build OK, `ok`.

- [ ] **Step 5: Browser check.** `/explore/data` shows six cards (one live with a preview drawn from the real data, five "Coming soon"), the eyebrows match `meta`, the card opens `/explore/data/over-time`, the strip's `← All views` and pills work, `/explore/data/arguments` still works (its three presets render; its tab row is gone, the strip shows), `/explore/data/sound` lands on the cards, `/dashboard` still ends on the cards, `/explore/data/stories/<slug>` still redirects to `/explore/stories/<slug>`, the dataset is requested once when moving between the landing, the lens and Arguments (Network panel), and the console has no errors.

- [ ] **Step 6: Commit** `git add frontend/src/utils/dataLenses.js frontend/src/utils/dataLenses.test.js frontend/src/components/explore/data/DataLanding.jsx frontend/src/components/explore/data/previewModel.js frontend/src/components/explore/data/previewModel.test.js frontend/src/components/explore/data/OverTimePreview.jsx frontend/src/pages/DataPage.jsx frontend/src/App.jsx frontend/src/components/explore/data/useDataset.js frontend/src/utils/exploreOptions.js frontend/src/styles/components.css` - "feat(data): six-card landing, strip and routes".

---

### Task 7: Retire the old Over time tab, polish, verify and document

**Files:**
- Delete (only when no importer remains; verify with a search for each name first): `frontend/src/components/explore/data/OverTimeTab.jsx`, `EraChart.jsx`; from `dataModel.js` the functions `buildEraSeries`, `buildToneByDecade`, `topGenreSentence`, `insightSentences` and their tests in `dataModel.test.js`; from `utils/dataUrlState.js` the era params (`ERA_MODES`, `ERA_BUCKETS`, `eraMode`, `eraBucket`, `era_m`, `era_b`) and their tests. **Keep** `LineChart.jsx` and anything the Stories panels (`components/explore/data/story/*`) or `SliceLayout`/`DataFilterBar`/Arguments still import.
- Modify: `docs/PROJECT_STATE.md`, `docs/PROJECT_PLAN.md`, `CLAUDE.md` (Frontend Structure: Data area paragraph), `docs/superpowers/specs/2026-12-10-explore-data-sketchbook-design.md` only if a call below changes the design

- [ ] **Step 1: Retire and prove.** Search `frontend/src` for each name above; delete what has no importer; run `cd frontend && node --test`, `npm run lint`, `npm run build`, `npm run check:bundle`. Expected: PASS, 0 lint errors, build OK, `ok`. Report any removed test counts.

- [ ] **Step 2: Full verification.** `cd frontend && node --test`; `cd backend && node --test --test-concurrency=1` (the privacy and legacy-audio scans cover the new frontend files); `cd backend && npm run smoke:public`.

- [ ] **Step 3: End-to-end browser pass** against the live database, in this order: landing -> Over Time -> switch track to Voices and style to 100% share -> scrub to an era -> open the drawer from the bump chart and from a Table row -> open a song -> Back (the lens returns to the same track, style and era) -> change the URL to forged values (Review Focus 2) -> keyboard only (Tab to the toggles, scrubber, legend buttons and Table row buttons; open and close the drawer with Enter/Escape; focus returns) -> 390 px and 768 px (tables below 560, no horizontal scroll) -> reduced motion (Task 5 Step 5) -> Arguments and one Story unchanged -> console clean. Record what was seen and what was not (for example if the window could not be resized and a constrained wrapper was used).

- [ ] **Step 4: Docs.** `PROJECT_STATE.md`: current-state entry (what is built, verified counts and what was seen in the browser, the retired files, the legacy Arguments link until Phase 4, curator smoke steps written in full), Decision Log (shared kit choices: reuse `ChartFrame` instead of a new `LensTable`; era bins from `meta.years`, pre-1980 merged into one bin, share mode drops eras under 10; the lens has no slice bar; Arguments kept reachable through the strip and a text link) and Changelog. `PROJECT_PLAN.md`: mark Phase 2 and list Phase 3 next. `CLAUDE.md`: update the Data frontend description (landing, strip, lens routes, kit modules, deleted files).

- [ ] **Step 5: Commit** `git add <the deleted and changed files, the three docs>` - "feat(data): retire the old Over time tab; record Explore Data Phase 2". Merging and pushing follow the End-Session routine on the curator's go-ahead.
