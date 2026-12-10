# Explore > Data sketchbook, Phase 3: the Sound Shape lens (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/explore/data/sound` becomes the Sound Shape lens: every sound-analysed song is one dot placed by speed (BPM) or loudness (LUFS), grouped into lanes by genre or vocal style, with a median line per lane, a hover tooltip, a lane drawer and a Table view. The Sound card on the Data landing becomes live with a miniature drawn from the same data.

**Architecture:** Pure `node --test` models hold every number (`beeswarmModel.js`: lanes, axis, deterministic dot placement; `soundText.js`: captions, table, tooltip and drawer content; `dotFlight.js`: which dots enter or leave when a control changes; URL state in `lensUrlState.js`). Thin React/SVG components draw them at the measured width. Dot glides use CSS transitions on `transform` (about 1,300 to 2,100 dots; no per-frame React renders), entering dots use a CSS keyframe, and one transparent overlay takes every pointer event (nearest-dot hit test), exactly like Over Time's stream chart. Everything else reuses the Phase 2 kit (`ChartFrame`, `Toggle`, `SongDrawer`, `LensTooltip`, `useWidth`, `lensCommon`, `browseHref`).

**Tech Stack:** React 19, react-router-dom 7, hand-rolled SVG, `node --test` (`cd frontend && node --test`), ESLint (`npm run lint`), Vite.

**Spec:** `docs/superpowers/specs/2026-12-10-explore-data-sketchbook-design.md` (Phase 3; look and geometry reference `docs/explore_data_sketchbook_template.html` `renderSoundLens` at ~line 1026, a reference, not code to port); handoff section 4 item 2 of `docs/MAIN_PROJECT_EXPLORE_DATA_HANDOFF.md`. Previous phase plan (the kit this reuses): `docs/superpowers/plans/2026-12-10-explore-data-phase2-shell-over-time.md`.

## Global Constraints

- Every Global Constraint of the Phase 2 plan still binds (tokens only for colour; no `innerHTML` / `dangerouslySetInnerHTML` (`noInnerHtml.test.js` scans the folder); no retired audio names in `frontend/src`; floors at `MIN_N = 10`; denominators in captions; `MIN_CHART_WIDTH = 560` then table form, never sideways scroll; marks are not keyboard targets and the Table view is the keyboard path; URL state with `replace` and allow-lists; song links carry `state={{ fromLabel: 'Back to Data' }}`; no genre or code names in lens code; explicit `git add` paths; commit trailer `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`; PowerShell commits via `git commit -F <file>`; CRLF working copy, so scripted edits must normalise line endings).
- Motion: the dot glide is **1,050 ms**, cubic-bezier ease-in-out; `prefers-reduced-motion: reduce` turns transitions and the entry keyframe off (CSS) and skips the leaving dots (JS).
- Colour: lane `i` uses `var(--explore-cat-${i + 1})` (at most 7 lanes); median lines and labels use `--text-primary`; grid uses the existing `data-grid` / `data-axis` classes.
- **The axis is the data's own range, never clamped** (curator ruling 2026-11-22, repeated here because the template clamps to 55-225 BPM and -30 to -3 LUFS while the live data runs 58-273 BPM and -28 to -2.97 LUFS).
- The lens reads only `s.ha`, `s.bpm`, `s.lufs`, `s.g`, `s.avoc`, `s.id`, `s.t`, `s.a`, `s.y` and `labels.genres` / `labels.avoc`. A song counts for a lane only when `s.ha` is true and the chosen measure is a finite number (`bpm` is null for unmetered tracks).
- Groups: **Genre** = the top **7** genre codes by measured-song count, **Vocal style** = the top **6** vocal-style codes (`avoc`, multi-valued), each lane needing **>= 10** measured songs (the tail below the floor is dropped). A vocal-style song sits in every lane it carries (`dots > songs`, and the caption says so).

## Review Focus

1. Fewer than 10 measured songs for every lane (for example a dataset with no audio): empty message, nothing throws (Tasks 1, 4).
2. A song with no BPM (unmetered) stays out of the Speed lanes but is in the Loudness lanes; the caption names how many songs lack the measure (Tasks 1, 2).
3. Forged or stale params (`met=zzz`, `grp=`, `drw=<script>`, `drw=nolane`, a lane key from the other grouping): defaults or no drawer, nothing rendered as HTML (Tasks 2, 4).
4. All values in a lane identical, or one lane with a single distinct value: the axis never divides by zero and dots still place (Task 1).
5. Switching Measure or Group by while the 1,050 ms glide runs, or leaving the page mid-glide: no state update after unmount, no stuck leaving dots, no duplicate keys (Tasks 3, 4).

---

### Task 1: `beeswarmModel.js` (lanes, axis, placement)

**Files:**
- Create: `frontend/src/components/explore/data/beeswarmModel.js`, `beeswarmModel.test.js`

**Interfaces (produces):**
- `METRICS = { bpm: { id: 'bpm', label: 'Speed', unit: 'BPM', field: 'bpm', digits: 0 }, lufs: { id: 'lufs', label: 'Loudness', unit: 'LUFS', field: 'lufs', digits: 1 } }`; `GROUPS = { genre: { id: 'genre', label: 'Genre', labelKey: 'genres', max: 7, valuesOf }, voice: { id: 'voice', label: 'Vocal style', labelKey: 'avoc', max: 6, valuesOf } }` where `valuesOf(song) -> string[]` is `s.g ? [s.g] : []` and `s.avoc || []`.
- `quantile(sortedAscending: number[], p: number) -> number | null` (linear interpolation; empty gives null).
- `buildLanes(songs, { metric: 'bpm'|'lufs', group: 'genre'|'voice' }) -> { metric, group, audio, measured, placements, distinct, lanes: [{ key, colourIndex, n, median, q1, q3, songs }] }`. `audio` = songs with `ha`; `measured` = those with a finite value; `lanes[i].songs` are the measured songs in that lane sorted by value descending then id ascending; `colourIndex` = lane order; `placements` = sum of `n`; `distinct` = songs on at least one lane. An unknown `metric` or `group` falls back to `bpm` / `genre` (use `Object.hasOwn`).
- `axisFor(values: number[]) -> { lo, hi, step, ticks: number[] }`: `lo`/`hi` = min/max padded by 3% of the span (a zero span pads by 1); `step` = the first of `[0.5, 1, 2, 2.5, 5, 10, 20, 25, 30, 50, 100, 200]` with `span / step <= 8`; `ticks` = multiples of `step` inside `[lo, hi]` (no `-0`); empty input gives `{ lo: 0, hi: 1, step: 1, ticks: [] }`.
- `placeLane(xs: {id, x}[], { cy, r, laneH }) -> number[]` (y per input, input order): process by x ascending then id; candidate offsets `0, +s, -s, +2s, -2s ...` with `s = 0.85 * minDist`, `minDist = 2.15 * r`, up to `maxDy = 0.41 * laneH`; take the first offset whose distance to every already placed dot within `minDist` in x is >= `minDist`; when none fits, deterministic jitter `((id * 37) % 17) / 16 * 2 - 1` times `0.82 * maxDy`. Deterministic: same input, same output.
- `layoutSound(built, width, { gutter, rightPad, laneH, r, padT, padB }) -> { width, height, axis, ticks: [{ value, x }], lanes: [{ key, cy, top, bottom }], dots: [{ key, id, laneKey, x, y, r, colourIndex }], medians: [{ laneKey, x, value, anchor: 'start'|'end' }] }`. `xOf(v) = gutter + (v - lo) / (hi - lo) * (width - gutter - rightPad)` with the axis from every shown lane's values; `height = padT + lanes * laneH + padB`; dot `key = ${id}:${occurrence}` where occurrence counts how many earlier lanes already placed that song; a median label anchors `'end'` when its x is within 64 px of the right edge. Zero lanes gives `dots: []`, `lanes: []`, `height = padT + padB`.

- [ ] **Step 1: Write the failing tests** in `beeswarmModel.test.js`: `quantile([1,2,3,4], 0.5) === 2.5`, `quantile([], 0.5) === null`; `buildLanes` on a hand-built set (12 `genre:'a'` songs with bpm 100-111, 12 `'b'` with 150-161, 5 `'c'`, 3 songs with `ha:false`, 2 with `bpm:null`) gives lanes `a, b` only (c under the floor), `n` 12 each, `audio`/`measured` counts exact, medians and quartiles exact, songs sorted descending; the same set with `metric: 'lufs'` counts the `bpm:null` songs; **voice grouping**: songs carrying `['x','y']` land in both lanes, `placements > distinct`, `distinct` counts a song once; top-N: 9 genres of 10 songs each yield 7 lanes (genre) in count-then-code order; an unknown metric/group falls back; `axisFor([58, 273])` has `lo < 58`, `hi > 273`, step 30, ticks `60..270`; `axisFor([-28, -2.97])` ticks are multiples of 5 inside the range; `axisFor([5, 5])` has `hi > lo` and no NaN; `placeLane` is deterministic (two calls equal), keeps every y within `cy +/- 0.41 * laneH`, and for 10 well-spaced points returns all `cy`; for 40 points at the same x no two non-fallback dots are closer than `minDist` (use points few enough that all fit); `layoutSound`: keys unique across a voice layout, a two-lane song gets occurrences `:0` and `:1`, dots' x lie inside `[gutter, width - rightPad]`, lane `cy` are `padT + (i + 0.5) * laneH`, median x equals `xOf(median)`, a median near the right edge anchors `'end'`, empty lanes gives an empty layout.

- [ ] **Step 2: Run to confirm failure.** `cd frontend && node --test src/components/explore/data/beeswarmModel.test.js`. Expected: FAIL (module missing).

- [ ] **Step 3: Implement** the module to the Interfaces (import `MIN_N`, `countSongsBy`, `rankKeys` from `lensCommon.js`; pass Maps to `rankKeys`).

- [ ] **Step 4: Run to confirm pass.** Same command. Expected: PASS.

- [ ] **Step 5: Commit** `git add frontend/src/components/explore/data/beeswarmModel.js frontend/src/components/explore/data/beeswarmModel.test.js` - "feat(data): Sound Shape model (lanes, axis, deterministic dot placement)".

---

### Task 2: Sound URL state and text (captions, table, tooltip, drawer)

**Files:**
- Create: `frontend/src/components/explore/data/soundText.js`, `soundText.test.js`
- Modify: `frontend/src/utils/lensUrlState.js`, `frontend/src/utils/lensUrlState.test.js`

**Interfaces:**
- Consumes: `buildLanes` result (Task 1), `labelFor` from `overTimeText.js`, `GENRE_BROWSE_NOTE` from `overTimeModel.js`, `browseHref` from `utils/browseUrlState.js`, `songTags` is not needed.
- Produces in `lensUrlState.js`: `SOUND_METRICS = ['bpm', 'lufs']`, `SOUND_GROUPS = ['genre', 'voice']`; `deriveSound(params) -> { metric, group, drawer: string | null }` (params `met`, `grp`, `drw`; defaults `bpm`, `genre`, `null`; `drw` only `^[A-Za-z0-9_-]{1,40}$`); `formatSound(state, prev) -> URLSearchParams` (defaults omitted, params it does not own kept; it owns only `met`, `grp`, `drw`, so it never deletes `trk` / `sty` / `era` / `foc`).
- Produces in `soundText.js`: `formatValue(metric, v) -> string` (`'143 BPM'`, `'-9.9 LUFS'`, rounded to the metric's digits); `resolveLane(built, key) -> string | null` (the key when it is a current lane); `soundCaption(built) -> string`; `soundTable(built, labelOf) -> { head: string[], rows: string[][], laneOf: string[] }` (head `['Group', 'Songs', 'Median', 'Middle half']`, one row per lane, "middle half" = `q1 to q3` as `'120 to 168 BPM'`); `dotTip(song, laneLabel, metric, labels) -> { title, lines }` (title `Title — Artist`, lines: the formatted value with the lane label, then genre label and year when present); `laneTip(lane, laneLabel, metric) -> { title, lines }` (title lane label, lines `'396 songs · median 143 BPM'` and `'Click to list them.'`); `soundDrawer(built, laneKey, labelOf) -> { title, sub, songs, browseHref, note } | null` (null for a key that is not a lane).

**Rules the text must satisfy (tests assert these substrings):**
- `soundCaption` always states `measured` and `audio` (for example `1,282 of 1,294 sound-analysed songs`) with thousands separators; when `audio - measured > 0` it states that many songs have no measure (BPM: "no steady beat"); for `group: 'voice'` it states that a song with several vocal styles appears in every lane and gives `placements` and `distinct` (songs, not tags); it names the number of lanes and the floor (`at least 10`); for `'genre'` it says each song is in one lane.
- `soundDrawer`: `title` = lane label; `sub` = `'396 songs · median 143 BPM'`; `songs` = the lane's songs (already sorted); `browseHref` = `browseHref({ parent_genres: [key] })` for genre, `browseHref({ vocal_style: [key] })` for voice (**an addition to the spec's "omit for LUFS" rule: the link filters by the group, never by the measure, so it exists for both measures and its note says so**); `note`: genre = `GENRE_BROWSE_NOTE` plus ` It also lists songs without a measured speed or loudness.`; voice = `Browse lists every song with this vocal style, including songs without a measured speed or loudness, so it can show more than this lane.`.

- [ ] **Step 1: Write the failing tests.** `lensUrlState.test.js`: `deriveSound(new URLSearchParams())` is `{ metric: 'bpm', group: 'genre', drawer: null }`; `met=lufs&grp=voice&drw=hip-hop` round-trips; `met=zzz`, `grp=x`, `drw=<script>`, a 41-character `drw` fall back; defaults omitted from `formatSound`; `formatSound({ metric: 'bpm', group: 'genre', drawer: null }, new URLSearchParams('trk=voice&q=1'))` keeps `trk` and `q`. `soundText.test.js`: each rule above on a small hand-built `built` object (one genre example and one voice example with `placements > distinct`), `formatValue('lufs', -9.876) === '-9.9 LUFS'`, `formatValue('bpm', 142.6) === '143 BPM'`, table rows align with `laneOf`, `resolveLane` rejects a key from the other grouping, `soundDrawer(built, 'nolane', ...)` is null, the Browse href of a genre lane parses back (via `readFilterState`) to `parent_genres: [key]` and has no year params, a tooltip title containing `<b>` is returned verbatim (text, not markup).

- [ ] **Step 2: Run to confirm failure.** `cd frontend && node --test src/components/explore/data/soundText.test.js src/utils/lensUrlState.test.js`. Expected: FAIL.

- [ ] **Step 3: Implement** to the Interfaces and rules.

- [ ] **Step 4: Run to confirm pass.** Same command. Expected: PASS.

- [ ] **Step 5: Commit** `git add` the four files - "feat(data): Sound Shape URL state and text (captions, table, tooltip, drawer)".

---

### Task 3: Dot flight (which dots enter or leave) and its hook

**Files:**
- Create: `frontend/src/components/explore/data/dotFlight.js`, `dotFlight.test.js`, `useDotFlight.js`

**Interfaces:**
- Consumes: the `dots` array of `layoutSound` (Task 1): `{ key, id, laneKey, x, y, r, colourIndex }`.
- Produces: `dotDiff(before: dot[] | null, after: dot[]) -> { enter: Map<key, { fromX, fromY } | null>, leaving: [{ key, id, laneKey, colourIndex, x, y, toX, toY, r }] }`. A key in `after` and not in `before` is entering: it starts at the position of its song's occurrence-0 dot in `before` (key `${id}:0`) when that exists, else `null` (fade in place). A key in `before` and not in `after` is leaving: it glides to the song's `:0` dot in `after` when that exists, else stays in place (`toX = x`). `before = null` (first render) gives no entering and no leaving. Keys present in both are neither (their dot just moves).
- `useDotFlight(dots, { ms = 1050 } = {}) -> { items: [{ dot, from: {fromX, fromY} | null, leaving: false } | { dot, leaving: true, toX, toY }] }`: keeps the previous `dots` in state (set during render when the `dots` identity changes, the derived-state pattern), computes `dotDiff`, returns the current dots (with `from` for entering ones) followed by the leaving ones, and clears the leaving ones `ms + 50` ms later with a timeout that is cancelled on unmount or when `dots` changes again; under `prefersReducedMotion()` it returns no leaving dots and no `from`. **Callers must memoise `dots`.**

- [ ] **Step 1: Write the failing tests** for `dotDiff` only (the hook is verified in the browser): first render (`before = null`) gives empty results; a key in both is in neither list; a new `7:1` whose `7:0` was in `before` enters from that position; a new `7:0` with no earlier dot enters with `null`; a vanished `7:1` whose `7:0` remains leaves toward it; a vanished dot whose song is gone leaves in place; two calls with the same input are deep-equal.

- [ ] **Step 2: Run to confirm failure.** `cd frontend && node --test src/components/explore/data/dotFlight.test.js`. Expected: FAIL.

- [ ] **Step 3: Implement** `dotDiff` and the hook (`useState` pair `{ now, before }` updated during render, `useMemo` for the diff, `useEffect` for the clearing timeout, `prefersReducedMotion` from `tween.js`).

- [ ] **Step 4: Run to confirm pass.** Same command, then `npm run lint`. Expected: PASS, 0 lint errors.

- [ ] **Step 5: Commit** `git add` the three files - "feat(data): dot flight diff and hook for the Sound Shape glide".

---

### Task 4: The lens (chart, page, route, CSS, built flag)

**Files:**
- Create: `frontend/src/components/explore/data/BeeswarmChart.jsx`, `SoundLens.jsx`
- Modify: `frontend/src/App.jsx` (route `sound` under `data`, after `over-time`), `frontend/src/utils/dataLenses.js` (`sound`: `built: true`), `frontend/src/utils/dataLenses.test.js` if it asserts the built list (update it), `frontend/src/styles/components.css` (`data-sound-*` classes after the `data-lens-*` block)

**Interfaces:**
- `BeeswarmChart({ width, built, labelOf, labels, onTip, onOpenLane })`: computes `layoutSound(built, width, sizes)` in `useMemo` (sizes by width: >= 800 gutter 138 / laneH 88 / r 3.1; 560-799 gutter 104 / laneH 76 / r 2.6, lane labels cut with `fitText`), draws grid, tick labels, unit label, lane guides, lane label and `n songs`, median lines and labels, then the dots through `useDotFlight`. Each dot is `<circle cx=0 cy=0 r style={{ transform: translate(x px, y px) }} />` (an entering dot sets CSS variables `--from-x` / `--from-y`, a leaving dot renders at `toX/toY` with `data-leaving`), fill through `style={{ color: var(--explore-cat-N) }}` and `fill: currentColor`; the dots group is a `React.memo` child so hover does not re-render it. One transparent overlay rect takes pointer events: `onPointerMove` finds the nearest dot within 8 px (brute force over the lane under the pointer), draws one highlight ring circle for it and calls `onTip(dotTip(...))`, or the lane tooltip when none is near; `onPointerLeave` clears; `onClick` calls `onOpenLane(laneKey)` for the lane under the pointer (works for touch, where no tooltip is shown). The `svg` has `role="img"` and an `aria-label` naming the measure and grouping and saying a table view is available, and `touch-action: pan-y pinch-zoom`.
- `SoundLens()`: reads `{ songs, labels }` from `useOutletContext()`; `deriveSound` / `formatSound` with `replace`; `Toggle`s for **Measure** (`Speed (BPM)`, `Loudness (LUFS)`) and **Group by** (`Genre`, `Vocal style`), both clearing `drw`; `built = useMemo(buildLanes)`; `ChartFrame` titled `Sound shape` with `caption={soundCaption(built)}`, `minChartWidth={MIN_CHART_WIDTH}`, `table={{ ...soundTable(...), onRow: i => open(laneOf[i]) }}`, `empty` = `Not enough sound-analysed songs yet (needs 10 per group).` when there are no lanes; the drawer (`SongDrawer`, portalled, `returnFocusRef` the lens root) opens from `drw` via `resolveLane` + `soundDrawer`; a `drw` that fits no current lane is dropped from the URL by an effect; opening clears the tooltip. Song links come from `SongDrawer`.
- CSS: `.data-sound-dots circle { transition: transform 1050ms cubic-bezier(.65, 0, .35, 1), opacity 1050ms ...; opacity: .84; pointer-events: none }`, `@keyframes data-dot-in { from { transform: translate(var(--from-x), var(--from-y)); opacity: 0 } }` applied to entering dots (an entering dot with no `--from-x` fades in place: give the keyframe a fallback so it does not jump to 0,0), `[data-leaving] { opacity: 0 }`, `.data-sound-ring` (white stroke, no fill), `.data-sound-median` (`--text-primary`, 2 px), `@media (prefers-reduced-motion: reduce)` removes transition and animation. Tokens only.

- [ ] **Step 1: Implement** the two components, route, built flag and CSS to the Interfaces; update `dataLenses.test.js` if needed.

- [ ] **Step 2: Run the suite.** `cd frontend && node --test && npm run lint && npm run build`. Expected: all tests pass, 0 lint errors (the 4 old warnings), build clean.

- [ ] **Step 3: Browser check** (Vite on the live database; start the backend with `node server.js`, never nodemon, and stop servers by PID): `/explore/data/sound` shows seven genre lanes in rank order with medians; switch Measure and Group by (dots glide, voice lanes gain dots; no console errors); hover a dot (tooltip), click a lane (drawer opens, `drw` in the URL, Escape closes, focus returns), open a song then Back (drawer reopens); Table view rows open lane drawers; `?met=zzz&grp=x&drw=<script>` shows defaults and no markup; a 390 px wrapper shows the table with no horizontal overflow; reduced motion (`matchMedia` override) jumps with no glide. Record what was seen; anything not seen goes in the smoke test.

- [ ] **Step 4: Commit** `git add` the new and modified files by path - "feat(data): Sound Shape lens".

---

### Task 5: The Sound card's live miniature

**Files:**
- Create: `frontend/src/components/explore/data/SoundPreview.jsx`
- Modify: `frontend/src/components/explore/data/previewModel.js`, `previewModel.test.js`, `DataLanding.jsx`

**Interfaces:**
- `soundPreview(songs, { w = 320, h = 150 } = {}) -> { lanes: [{ key, colourIndex, d }] }` in `previewModel.js`: `buildLanes(songs, { metric: 'bpm', group: 'genre' })`, the first 4 lanes, `layoutSound` with `gutter 6`, `rightPad 6`, `padT 6`, `padB 6`, `laneH = (h - 12) / lanes`, `r 1.3`, and for each lane one path string `M x y h0 M ...` (one segment per dot, drawn with a round linecap) so a card is 4 elements, not 1,000. No lanes (no audio) gives `{ lanes: [] }`.
- `SoundPreview({ songs })`: memoised, an `aria-hidden` `svg` (`className="data-landing-art"`, same `viewBox` as the Over Time miniature) with one `<path stroke="var(--explore-cat-N)" stroke-linecap="round" stroke-width="2.6" fill="none">` per lane.
- `DataLanding.jsx`: the `sound` card renders `<SoundPreview songs={songs} />` in the art box, like Over Time.

- [ ] **Step 1: Write the failing test** in `previewModel.test.js`: on a hand-built set with two lanes of 12 songs, `soundPreview` returns two lanes with non-empty `d` starting with `M`, every coordinate inside `[0, w] x [0, h]`; an empty set returns `{ lanes: [] }`; two calls are deep-equal.
- [ ] **Step 2: Run to confirm failure.** `cd frontend && node --test src/components/explore/data/previewModel.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `soundPreview`, `SoundPreview.jsx` and the landing wiring.
- [ ] **Step 4: Run** `node --test && npm run lint && npm run build`, then look at `/explore/data` in the browser: six cards, two live (Sound with a dot picture, Over Time), four "Coming soon". Expected: pass; picture visible.
- [ ] **Step 5: Commit** `git add` the files - "feat(data): live Sound Shape miniature on the Data landing".

---

### Task 6: Verification, documentation and the curator's smoke test

**Files:**
- Modify: `docs/PROJECT_STATE.md`, `docs/PROJECT_PLAN.md`, `CLAUDE.md` (the Data bullet)

- [ ] **Step 1: Full checks.** `cd frontend && node --test && npm run lint && npm run build && npm run check:bundle`; `cd backend && node --test --test-concurrency=1` (serial); `npm run smoke:public` only if `WEB_DB_USER` is set (otherwise say so). Expected: green, counts recorded.
- [ ] **Step 2: Update the docs** (Current State bullet for Phase 3 with what was verified and what was not seen in the browser; a Decision Log entry for the author's calls: the unclamped data axis, the group-based Browse link for both measures, no `other`-genre exclusion, CSS-transition dots instead of per-frame renders, top-7 / top-6 lane counts; a Changelog entry; the written-out curator smoke test; PLAN: Phase 3 ◐, Phase 4 NEXT; CLAUDE.md Data bullet: the Sound lens files, `beeswarmModel` / `soundText` / `dotFlight` / `useDotFlight`, the `met` / `grp` / `drw` params).
- [ ] **Step 3: Commit** `git add` the three docs - "docs: Explore Data Phase 3 (Sound Shape) state, plan and smoke test".
