# Explore > Data, Phase 4: Punchcard lens Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the `/explore/data/punchcard` lens ("Which sounds carry which messages?"), turn its landing card live, and retire the old Arguments tab and the code only it used.

**Architecture:** Frontend only. Pure model, text, geometry and URL-state modules (all `node --test`-tested) feed a hand-rolled SVG chart inside the existing Data kit (`ChartFrame`, `SongDrawer`, `LensTooltip`, `Toggle`). The lens reads the one module-cached dataset through the `DataPage` outlet context. Arguments is removed last, after a repository search per file.

**Tech Stack:** React 18 + Vite, react-router-dom, plain SVG, `node:test` (no render-test runner), CSS tokens in `frontend/src/styles/components.css`.

**Spec:** `docs/superpowers/specs/2026-12-12-explore-data-phase4-punchcard-design.md` (approved by the curator 2026-12-12). Where this plan and the spec differ, the spec wins, except the one addition listed under Global Constraints.

**Branch:** the executor creates `session-explore-data-phase4` from `main` before Task 1 (not a task). All paths below are relative to the repo root; frontend commands run from `frontend/`.

## Global Constraints

- Frontend only; no backend, payload or route change. The lens makes **no new network request** (reads the outlet context `{data, songs, labels, meta}` from `DataPage`).
- No `innerHTML` / `dangerouslySetInnerHTML` anywhere under `components/explore/data/` (`noInnerHtml.test.js` scans it). Song titles, artists and labels are React text nodes.
- Design tokens only (`var(--explore-cat-1)`, `var(--accent-ember-60)`, `--text-*`, `--bg-*`, `--border-*`, `--space-*`); no raw colours. A standout is **never colour only**: ring + a "Stands out" Table column.
- `MIN_N = 10` (rows and columns under it are not drawn); `LIFT_MIN = 1.35`, `COUNT_MIN = 5`; dot radius `sqrt(value/max) * maxR`, minimum 3.5 px; `DRAWER_LIMIT` = 120 (from `drawerModel.js`).
- A song counts once per **distinct** code on a dimension; one song may fill several cells. Decades are real decades (`1990s`), never clamped.
- Phone-first: below the grid's own minimum width the lens shows the pairs list (`ChartFrame` `minChartWidth`); never sideways scrolling.
- Song links from the lens carry `state={{ fromLabel: 'Back to Data' }}` (already done by `SongDrawer`).
- URL: every value validated, invalid falls back to the default, writes use `replace`, the lens owns only `pre`, `row`, `col`, `siz`, `drw` and preserves other params.
- Pair titles use the multiplication sign: `Rock × Indictment`; lift text `1.8× the average`.
- **One addition to the spec (honesty):** the model also reports `cut: {rows, cols}` (groups over the floor that the per-dimension maximum cut) and the caption says so when either is above 0.
- Do not run `taskkill /IM node.exe`; stop only processes you started, by id. Never type or print `ADMIN_PASSWORD` / `DB_PASSWORD`. `git add` explicit paths only.

## Review Focus

1. **Empty or still-loading data** (`songs` = `[]`, a dimension nobody carries): the lens shows `Not enough songs carry both traits yet (needs 10 per group).`, builds no chart, throws nothing (Task 1, Task 5).
2. **Forged or inconsistent URLs** (`pre=custom&row=g&col=g`, `pre=bogus`, `siz=x`, `drw=zzz`, `drw=a:b` matching no drawn cell, `row`/`col` present while `pre` is not `custom`): fall back to defaults, the drawer closes, the URL is cleaned (Task 4, Task 5).
3. **Labels for codes the dictionary lacks** (a decade `1990s`, a code missing from `labels`): the label is the code itself, never `undefined` (Task 2).
4. **A song carrying duplicate codes** (`thm: ['a','a']`) or in several cells: counted once per code, never twice in one cell (Task 1).
5. **Changing preset, rows, columns or dot size while a drawer is open**: the drawer closes, no stale `drw` survives (Task 4 format, Task 5 lens).

---

### Task 1: Punchcard model

**Files:**
- Create: `frontend/src/components/explore/data/punchcardModel.js`
- Test: `frontend/src/components/explore/data/punchcardModel.test.js`

**Interfaces:**
- Consumes: `MIN_N`, `countSongsBy`, `rankKeys` from `./lensCommon.js`.
- Produces (all named exports):
  - `LIFT_MIN = 1.35`, `COUNT_MIN = 5`, `DEFAULT_PRESET = 'voice-tone'`, `CUSTOM_DEFAULTS = { row: 'g', col: 'thm' }`.
  - `DIMENSIONS`: object keyed by `avoc g amood aint atex dec tone persp thm act frm tgt`, each `{ key, label, labelKey, max, valuesOf(song) -> string[] }` (`labelKey` is the `labels` dictionary name; `null` for `dec`). Labels and maxima exactly as the spec table: Vocal style 7, Genre 8, Musical mood 9, Intensity 5, Production 7, Decade 6, Attitude 8, Perspective 7, Themes 9, Actions 8, Moral frames 9, Animals & industries 10. `valuesOf` returns **distinct** codes, `[]` when the song does not carry the dimension: audio dims (`avoc amood aint atex`) require `song.ha`; lyric dims (`tone persp thm act frm tgt`) require `song.hl`; `g` requires `song.g` and `song.g !== 'other'`; `dec` is `${Math.floor(y/10)*10}s` for a finite `song.y`, else `[]`. `avoc amood thm act frm tgt` read arrays; `g aint atex tone persp` read a scalar.
  - `DIM_KEYS` (array of the twelve keys, spec-table order) and `PRESETS`: `[{ id, label, row, col }]` = `voice-tone` (Voice × Attitude: `avoc`,`tone`), `genre-tone` (Genre × Attitude: `g`,`tone`), `mood-tone` (Mood × Attitude: `amood`,`tone`), `dec-act` (Decade × Actions: `dec`,`act`), `custom` (Build your own: `row`/`col` are `null`).
  - `comparisonFor({ preset, row, col }) -> { rowDim, colDim }`: a non-custom preset gives its pair; `custom` gives `row`/`col` when both are valid, different dimension keys, else `CUSTOM_DEFAULTS`; an unknown preset is `DEFAULT_PRESET`'s pair.
  - `buildPunchcard(songs, { rowDim, colDim }) -> { rowDim, colDim, eligible, rows, cols, cells, maxPct, maxCount, omitted, cut }` where `eligible` is the song array, `rows`/`cols` are `[{ key, n }]` in display order, `cells` is a flat array over every drawn row × col (including empty ones) of `{ r, c, rowKey, colKey, n, pct, lift, standout, songs }` (`r`,`c` are indexes into `rows`,`cols`; `songs` in dataset order; `pct = n / row.n`), `maxPct`/`maxCount` are the maxima over cells (0 when none), `omitted = { rows, cols }` counts groups under the floor, `cut = { rows, cols }` counts floor-passing groups beyond the maximum. An unknown key, or `rowDim === colDim`, returns the empty grid (`eligible: []`, empty arrays, zero maxima and counts); a missing `songs` is treated as `[]`.

- [ ] **Step 1: Write the failing tests** in `punchcardModel.test.js` (helper `song(over)` builds `{id, ha:true, hl:true, g:'rock', y:1995, avoc:[], amood:[], aint:null, atex:null, tone:null, persp:null, thm:[], act:[], frm:[], tgt:[]}`; `many(n, over)` makes n songs with distinct ids). Tests, each asserting the spec value:
  - `eligibility per dimension`: a song with `ha:false` is not carried by `avoc`/`amood`/`aint`/`atex`; with `hl:false` not by `tone persp thm act frm tgt`; `g:'other'` and `g:null` not by `g`; `y:null` not by `dec`; `y:1979` is `['1970s']`, `y:2024` is `['2020s']`; `valuesOf` of `thm: ['a','a','b']` is `['a','b']`.
  - `floor of 10 and omitted`: 12 songs with tone A, 9 with tone B (all with the same voice) → the tone B column is absent and `omitted.cols === 1`; a row with 9 songs likewise counts in `omitted.rows`.
  - `order and max cut with tie-breaks`: rows ordered by count desc then code asc (two codes with equal counts sort alphabetically); with `dec`, ascending decade order regardless of counts; 9 vocal styles each above the floor give 7 rows and `cut.rows === 2`, the kept ones being the 7 largest; with more than six decades above the floor, the six with most songs are kept and displayed oldest to newest.
  - `a multi-value song counts once per distinct code and fills several cells`: a song with `thm: ['a','a','b']` adds 1 to the `a` row and 1 to the `b` row, and sits in both cells of its column, never twice in one cell (`cell.songs` has no duplicate ids).
  - `pct and lift`: with N = 200, row.n = 40, col.n = 100, cell n = 27 → `pct === 27/40`, `lift === 1.35`; `eligible.length` is 200 (build the fixture so these totals are exact).
  - `standout boundaries as exact fractions`: lift exactly 135/100 with n ≥ 5 → standout true; the same fixture with col.n = 101 (lift 1.3366) → false (compare with integers: `n * N * 100 >= 135 * row.n * col.n`, never a float division); N = 100, row.n = 10, col.n = 10: cell n = 5 (lift 5) → true, n = 4 → false.
  - `an empty cell is present with n 0`: `cells.length === rows.length * cols.length`, empty cell `{ n: 0, pct: 0, standout: false, songs: [] }`.
  - `same dimension and unknown keys give the empty grid` (also `songs` undefined and `[]`).
  - `determinism`: two builds of the same input are deepEqual; input order of songs does not change `rows`/`cols`/counts.
  - `comparisonFor`: presets map to their pairs; `custom` with `row:'g', col:'g'` → `{g, thm}`; `custom` with an unknown row → defaults; `pre` unknown → `voice-tone`'s pair.
- [ ] **Step 2: Run to verify RED**
  Run (from `frontend/`): `node --test src/components/explore/data/punchcardModel.test.js`
  Expected: FAIL (module `punchcardModel.js` not found).
- [ ] **Step 3: Implement `punchcardModel.js`** per the Interfaces block. Approach: compute `eligible`, then `countSongsBy(eligible, d.valuesOf)` for each axis, rank with `rankKeys`, drop counts under `MIN_N` (count them into `omitted`), keep the first `max` (count the rest into `cut`); for `dec` re-sort the kept codes ascending after the cut. Cells come from per-song `Set`s of codes so a song is never listed twice in one cell.
- [ ] **Step 4: Run to verify GREEN**
  Run: `node --test src/components/explore/data/punchcardModel.test.js`
  Expected: PASS, 0 fail.
- [ ] **Step 5: Commit**
  `git add frontend/src/components/explore/data/punchcardModel.js frontend/src/components/explore/data/punchcardModel.test.js` then commit `feat(data): Punchcard model (dimensions, presets, buildPunchcard)`.

---

### Task 2: Punchcard text (caption, table, tip, drawer, Browse link)

**Files:**
- Create: `frontend/src/components/explore/data/punchcardText.js`
- Test: `frontend/src/components/explore/data/punchcardText.test.js`

**Interfaces:**
- Consumes: `buildPunchcard` result and `DIMENSIONS` from `./punchcardModel.js`; `browseHref`, `EMPTY_FILTERS` from `../../../utils/browseUrlState.js`; `GENRE_BROWSE_NOTE` from `./overTimeModel.js`; `labelFor(labels, labelKey, code)` from `./overTimeText.js`; `MIN_N` from `./lensCommon.js`.
- Produces (named exports):
  - `EMPTY_MESSAGE = 'Not enough songs carry both traits yet (needs 10 per group).'` (built from `MIN_N`).
  - `codeLabel(labels, dimKey, code) -> string`: the dictionary label via `labelFor`, the code itself when the dictionary lacks it, and for `dec` the code (`1990s`). Never `undefined`/empty.
  - `cellKey(rowKey, colKey) -> '<rowKey>:<colKey>'`; `resolveCell(built, key) -> cell | null` (only a drawn **non-empty** cell; anything else null).
  - `punchCaption(built) -> string`, `punchTable(built, labels) -> { head, rows, cellKeys }`, `cellTip(built, cell, labels) -> { title, lines }`, `cellDrawer(built, key, labels) -> { title, sub, songs, browseHref, note } | null`, `cellBrowseHref(rowDim, rowCode, colDim, colCode) -> string | null`, `liftText(lift) -> '1.8× the average'`.
  - `BROWSE_KEYS`: `{ avoc:'vocal_style', g:'parent_genres', amood:'musical_mood', aint:'sonic_intensity', atex:'production_texture', tone:'lyrical_tone', persp:'perspective', thm:'themes', act:'actions', frm:'moral_frames', tgt:'targets' }` (`dec` is handled as `year_from`/`year_to`).

- [ ] **Step 1: Write the failing tests** in `punchcardText.test.js`:
  - `caption`: `Based on 200 songs carrying both Vocal style and Attitude. A song can appear in several cells.`; with `omitted.rows + omitted.cols = 3` it appends `3 groups with fewer than 10 songs are left out.` (singular `1 group`); with `cut` above 0 it appends a sentence saying only the largest groups are drawn (assert it is present when `cut` is non-zero and absent when both are 0); nothing about omitted/cut when both are zero.
  - `table`: `head` is `['Pair', 'Songs', 'Share of row', 'Versus average', 'Stands out']`; one row per **non-empty** pair; standouts first, then song count descending, then pair code (`rowKey:colKey`) ascending; the first cell is `Rock × Indictment` (using `codeLabel`); `Stands out` reads `Yes` / `No`; `cellKeys[i]` is the key behind row i; share reads like `27%`, versus average like `1.4×`.
  - `tip/drawer content`: title `Rock × Indictment`; tip lines contain the song count, the share of the row and the lift; drawer `sub` is `57 songs, 27% of Rock, 1.8× the average` (singular `1 song`); drawer `songs` is the cell's songs; `cellDrawer` returns null for an empty cell, an unknown key and a malformed key.
  - `labels`: `codeLabel` with a labels dictionary returns the label; with a missing dictionary or code returns the code; `dec` returns `1990s`.
  - `browse links`: every value of `BROWSE_KEYS` is a key of `EMPTY_FILTERS`; `cellBrowseHref('avoc','x','tone','y')` contains `vocal_style=x` and `lyrical_tone=y`; a decade pair `('dec','1990s','act','z')` contains `year_from=1990`, `year_to=1999` and `actions=z`; a pair with an unknown dimension returns `null`; the drawer `note` says Browse counts a code anywhere on a song, and adds `GENRE_BROWSE_NOTE` when the genre dimension is one of the two.
  - `empty`: `EMPTY_MESSAGE` equals the spec string.
- [ ] **Step 2: Run to verify RED**
  Run: `node --test src/components/explore/data/punchcardText.test.js`
  Expected: FAIL (module not found).
- [ ] **Step 3: Implement `punchcardText.js`** per the Interfaces block (plain strings only; no React). Percent rounds to a whole number, lift to one decimal.
- [ ] **Step 4: Run to verify GREEN**
  Run: `node --test src/components/explore/data/punchcardText.test.js`
  Expected: PASS.
- [ ] **Step 5: Commit** `git add` both files; message `feat(data): Punchcard text (caption, pairs table, tip, drawer, Browse links)`.

---

### Task 3: Punchcard geometry

**Files:**
- Create: `frontend/src/components/explore/data/punchcardGeometry.js`
- Test: `frontend/src/components/explore/data/punchcardGeometry.test.js`

**Interfaces:**
- Consumes: the `buildPunchcard` result shape (Task 1).
- Produces:
  - Constants `ROW_LABEL_W = 150`, `COL_HEAD_H = 96`, `MIN_CELL_W = 48`, `ROW_H = 40`, `MIN_R = 3.5`, `EMPTY_R = 1.5` (initial values; Task 5 fixes them in the browser).
  - `dotRadius(value, max, maxR) -> number`: `sqrt(value/max) * maxR`, floored at `MIN_R` for a positive value, `EMPTY_R` for a zero value, `EMPTY_R` when `max` is 0.
  - `punchMinWidth(built) -> number`: `ROW_LABEL_W + built.cols.length * MIN_CELL_W`.
  - `punchLayout(built, width, size) -> { width, height, cellW, rowH, maxR, cells, rowLabels, colLabels }` where `size` is `'pct' | 'count'` (value is `cell.pct` against `built.maxPct`, or `cell.n` against `built.maxCount`), `cells` is `[{ key, r, c, cx, cy, radius, n, standout }]` for every cell (empty cells included, tiny radius), `rowLabels` `[{ key, y }]`, `colLabels` `[{ key, x }]`; `cellW = (width - ROW_LABEL_W) / cols.length`, `maxR = min(cellW, rowH) / 2 - 2`; `height = COL_HEAD_H + rows.length * ROW_H`.
  - `cellAt(layout, x, y) -> { r, c } | null`: hit-test of a point in SVG coordinates against the grid (null outside the grid).
- [ ] **Step 1: Write the failing tests** in `punchcardGeometry.test.js`: `dotRadius(0.25, 1, 20) === 10` (sqrt), `dotRadius(0.0001, 1, 20) === MIN_R`, `dotRadius(0, 1, 20) === EMPTY_R`, `dotRadius(5, 0, 20) === EMPTY_R`; `punchMinWidth` grows by `MIN_CELL_W` per column; `punchLayout` on a 2 × 3 fixture at width 600: `cells.length === 6`, every `cx` inside `[ROW_LABEL_W, 600]`, `cy` inside the grid, all radii ≤ `maxR`, the cell with the largest value has radius `maxR` (size `pct` and size `count` both), `height === COL_HEAD_H + 2 * ROW_H`; `cellAt` returns the right `{r, c}` at a cell centre and `null` left of the grid, above it and below it; an empty grid (`rows: []`) gives `cells: []` and does not throw.
- [ ] **Step 2: Run to verify RED**
  Run: `node --test src/components/explore/data/punchcardGeometry.test.js`
  Expected: FAIL (module not found).
- [ ] **Step 3: Implement `punchcardGeometry.js`** per the Interfaces block (pure; no React).
- [ ] **Step 4: Run to verify GREEN**
  Run: `node --test src/components/explore/data/punchcardGeometry.test.js`
  Expected: PASS.
- [ ] **Step 5: Commit** `git add` both files; message `feat(data): Punchcard geometry (dot radius, layout, hit-test)`.

---

### Task 4: URL state

**Files:**
- Modify: `frontend/src/utils/lensUrlState.js` (add after the Sound section; mirror `SOUND_OWNED`, `deriveSound`, `formatSound`)
- Test: `frontend/src/utils/lensUrlState.test.js` (append)

**Interfaces:**
- Produces (named exports): `PUNCH_PRESETS = ['voice-tone','genre-tone','mood-tone','dec-act','custom']`, `PUNCH_DIMS` (the twelve keys, spec-table order), `PUNCH_SIZES = ['pct','count']`, `derivePunchcard(params) -> { preset, row, col, size, drawer }`, `formatPunchcard(state, prevParams) -> URLSearchParams`.
  - Defaults: `preset 'voice-tone'`, `row 'g'`, `col 'thm'`, `size 'pct'`, `drawer null`.
  - `derive`: an invalid `pre` or `siz` → default; `row`/`col` are read **only when `pre=custom`** and only if both are in `PUNCH_DIMS` and different, otherwise both revert to `g`/`thm`; `drw` kept only when it matches `^[A-Za-z0-9_-]{1,40}:[A-Za-z0-9_-]{1,40}$`, else `null`.
  - `format`: writes `pre` unless it is `voice-tone`; `row` and `col` only when `preset === 'custom'` (both written); `siz` unless `pct`; `drw` only when non-null; deletes the lens's own params first and preserves every other param (clone of `prevParams`).
- Note: the allow-lists are repeated here (as `SOUND_METRICS` is for Sound) so this util imports nothing from `components/`; a test in Task 1's file is not required, but Step 1 below pins them against the model.

- [ ] **Step 1: Write the failing tests** (append to `lensUrlState.test.js`; import the new names): defaults for empty params are `{ preset:'voice-tone', row:'g', col:'thm', size:'pct', drawer:null }`; `pre=bogus` → default; `siz=x` → `pct`; `pre=custom&row=amood&col=tone` → read; `pre=custom&row=g&col=g` → `g`/`thm`; `pre=custom&row=nope&col=tone` → `g`/`thm`; `row=amood&col=tone` without `pre=custom` → `g`/`thm`; `drw=rock:indictment` kept, `drw=zzz` → null, `drw=a:b:c` → null, `drw=` of 41-char halves → null; `format` omits the default preset, size and drawer; writes `pre=custom&row=..&col=..` only for custom; clearing `drawer` removes `drw`; a foreign param (`page=3`) survives a format round-trip; `format(derive(p), p)` is stable (idempotent) for a custom example; `PUNCH_PRESETS` deepEquals `PRESETS.map(p => p.id)` and `PUNCH_DIMS` deepEquals `DIM_KEYS` imported from `../components/explore/data/punchcardModel.js` (a test file may import it even though the util may not).
- [ ] **Step 2: Run to verify RED**
  Run: `node --test src/utils/lensUrlState.test.js`
  Expected: FAIL (the new exports are undefined).
- [ ] **Step 3: Implement** `derivePunchcard` / `formatPunchcard` and the three allow-lists in `lensUrlState.js`, reusing the file's existing helpers and the style of `deriveSound`.
- [ ] **Step 4: Run to verify GREEN**
  Run: `node --test src/utils/lensUrlState.test.js`
  Expected: PASS (the earlier Over Time and Sound tests still pass).
- [ ] **Step 5: Commit** `git add frontend/src/utils/lensUrlState.js frontend/src/utils/lensUrlState.test.js`; message `feat(data): Punchcard URL state (pre, row, col, siz, drw)`.

---

### Task 5: Punchcard lens, chart, route, strip and built card

**Files:**
- Create: `frontend/src/components/explore/data/PunchcardChart.jsx`, `frontend/src/components/explore/data/PunchcardLens.jsx`
- Modify: `frontend/src/App.jsx` (add the `punchcard` route inside the `DataPage` route group), `frontend/src/utils/dataLenses.js` (`punch` → `built: true`), `frontend/src/utils/dataLenses.test.js`, `frontend/src/styles/components.css` (new `data-punch-*` block after the Sound block, ~line 3590)
- Test: `frontend/src/utils/dataLenses.test.js`, plus the existing `noInnerHtml.test.js`

**Interfaces:**
- Consumes: Tasks 1-4; `ChartFrame` (`title, legend, caption, empty, minChartWidth, table: {head, rows, onRow}`), `SongDrawer` (`open, title, sub, songs, labels, browseHref, note, onClose, returnFocusRef`), `LensTooltip` (`tip`), `Toggle` (`label, value, options, onChange`); copy the `toBody` portal helper, `rootRef`, `tip` state and `ready`/stale-drawer effect from `SoundLens.jsx`; copy the pointer / overlay-rect hit-testing and `onTip({x, y, title, lines})` shape from `BeeswarmChart.jsx`.
- Produces: default exports `PunchcardLens` (no props; reads `useOutletContext()`), `PunchcardChart` (`{ width, built, size, labels, onTip, onOpenCell }`).

- [ ] **Step 1: Write the failing test** in `dataLenses.test.js`: replace the "sound and time lenses are built today" test with one asserting `DATA_LENSES.filter(l => l.built).map(l => l.id)` is `['sound','time','punch']`, `builtLenses().map(l => l.id)` likewise, and `builtLenses().find(l => l.id === 'punch').to === '/explore/data/punchcard'` (its stripLabel `Punchcard`). Leave the `LEGACY_ARGUMENTS` import for Task 7.
- [ ] **Step 2: Run to verify RED**
  Run: `node --test src/utils/dataLenses.test.js`
  Expected: FAIL (`punch` is not built).
- [ ] **Step 3: Set `built: true`** on `punch` in `dataLenses.js`; run the test again.
  Expected: PASS.
- [ ] **Step 4: Implement `PunchcardLens.jsx`**:
  - State from `derivePunchcard(useSearchParams()[0])`; `update` = `setParams(prev => formatPunchcard({ ...derivePunchcard(prev), ...patch }, prev), { replace: true })`; any change of preset, row, column or size calls `update({ ...patch, drawer: null })` and clears `tip`.
  - `{ rowDim, colDim } = comparisonFor(state)`; `built = useMemo(buildPunchcard(songs, {rowDim, colDim}))`.
  - Controls (`data-lens-controls` / `data-lens-ctrl` / `data-lens-ctrl-label` as in `SoundLens`): `Comparison` Toggle from `PRESETS` (`[id, label]`); when `preset === 'custom'`, two `<select>`s labelled `Rows` and `Columns` over `DIM_KEYS`, each omitting the other's current choice; `Dot size` Toggle `[['pct','% of row'],['count','Song count']]`.
  - `ChartFrame title="Punchcard"`, `caption={punchCaption(built)}`, `empty={built.rows.length === 0 || built.cols.length === 0 ? EMPTY_MESSAGE : null}`, `minChartWidth={punchMinWidth(built)}`, `table={{ ...punchTable(built, labels), onRow: i => open(table.cellKeys[i]) }}` (the `onRow` index maps through `cellKeys`), `legend={<PunchKey size={size} />}` (a small inline component in the same file: an orange dot "Stands out (at least 1.35× the average, 5+ songs)", a blue dot "Typical", three reference dots whose captions follow the size mode; the 1.35 and 5 come from `LIFT_MIN` / `COUNT_MIN`, not typed twice).
  - Drawer: `content = cellDrawer(built, state.drawer, labels)`; the stale-`drw` effect and `ready` guard copied from `SoundLens` (a `drw` that is not a drawn non-empty cell is removed once the context is ready); `SongDrawer` and `LensTooltip` portalled with `toBody`.
  - `data-lens` root with `tabIndex={-1}` and `rootRef` as in `SoundLens`.
- [ ] **Step 5: Implement `PunchcardChart.jsx`**: SVG at the measured `width` using `punchLayout(built, width, size)`; column labels rotated about −40° above their column (truncate with `fitText` from `overTimeText.js`), row labels `Rock (212)` (name plus `row.n`); dots are `<circle>`s: standout fill `var(--accent-ember-60)` **plus** a ring (`stroke: var(--text-primary)`), typical fill `var(--explore-cat-1)`, empty cells a small `var(--border-strong)` dot; the percentage (size `pct`) or count (size `count`) printed inside a dot whose radius is at least 12; hairline gridlines via `var(--border-hairline)`; one transparent overlay `<rect>` handles `onPointerMove` / `onPointerLeave` / `onClick`, finds the cell with `cellAt`, and calls `onTip(cellTip(...) + {x,y})` or `onOpenCell(cellKey(...))` for a non-empty cell only. Marks are not keyboard targets (the Table view is). No `innerHTML`.
- [ ] **Step 6: Add the route and CSS.** In `App.jsx` add `<Route path="punchcard" element={<PunchcardLens />} />` inside the `DataPage` route group, beside `over-time` and `sound` (import the component like `SoundLens`). Add `data-punch-*` rules (key row, labels, dots, ring, tabular numerals for in-dot text) to `components.css`, tokens only, modelled on the `data-sound-*` block.
- [ ] **Step 7: Static checks**
  Run (from `frontend/`): `npm run lint` — Expected: 0 errors (the 4 known warnings in other files may remain). Run `node --test src/components/explore/data/noInnerHtml.test.js` — Expected: PASS. Run `npm run build` — Expected: build completes.
- [ ] **Step 8: Browser check** (the dataset is public; no admin login needed). Follow the app-start routine in `start-vegan-playlist.bat` if the servers are not already up on :5000 / :5173 (check the process tree before restarting; touch edited files and load the page once, because the running Vite server can serve a stale transform). With the Chrome tools open `http://localhost:5173/explore/data/punchcard` at widths 1280, 768 and 390 and confirm: the grid draws with orange and blue dots, labels are readable and not clipped, hover shows the tooltip, click opens the drawer and `?drw=` appears, reload restores it, Table view lists pairs, at 390 the pairs list replaces the grid with no sideways scroll. Adjust `ROW_LABEL_W`, `MIN_CELL_W`, `ROW_H` and `COL_HEAD_H` in `punchcardGeometry.js` (keep its tests green) until all three widths read well. Switch each preset and Build your own (the two selects never offer the same dimension). Report what you saw.
- [ ] **Step 9: Run the whole frontend suite**
  Run: `node --test` (from `frontend/`) — Expected: all pass.
- [ ] **Step 10: Commit** `git add` the five source files, `dataLenses.test.js`, and `punchcardGeometry.js` if adjusted; message `feat(data): Punchcard lens, route and live landing card`.

---

### Task 6: Landing miniature

**Files:**
- Modify: `frontend/src/components/explore/data/previewModel.js` (add `punchcardPreview`), `frontend/src/components/explore/data/DataLanding.jsx` (render the new preview for `punch`)
- Create: `frontend/src/components/explore/data/PunchcardPreview.jsx`
- Test: `frontend/src/components/explore/data/previewModel.test.js` (append)

**Interfaces:**
- Consumes: `buildPunchcard`, `comparisonFor`, `DEFAULT_PRESET` from `./punchcardModel.js`.
- Produces: `punchcardPreview(songs, { w = 320, h = 150 } = {}) -> { dots: [{ x, y, r, standout }] }` (the default preset's grid, size = share of row, `dots: []` when the grid is empty); default export `PunchcardPreview({ songs })` (memoised, `aria-hidden`, same `viewBox`/classes as `SoundPreview.jsx`).

- [ ] **Step 1: Write the failing tests** (append to `previewModel.test.js`): with a fixture whose voice × tone grid has two rows and two columns above the floor, `punchcardPreview` returns one dot per cell, every `x`/`y` inside `[0, w]` × `[0, h]`, radii positive and ≤ half the cell size, the dot with the largest share has the largest radius, `standout` mirrors the model; a `songs` list with no eligible songs (and `undefined`) gives `{ dots: [] }` without throwing.
- [ ] **Step 2: Run to verify RED**
  Run: `node --test src/components/explore/data/previewModel.test.js`
  Expected: FAIL (`punchcardPreview` is not exported).
- [ ] **Step 3: Implement** `punchcardPreview` (even grid over the area, `r = sqrt(pct / maxPct) * maxR`, minimum 1.2), `PunchcardPreview.jsx` (circles filled `var(--accent-ember-60)` for standouts, `var(--explore-cat-1)` otherwise) and the `DataLanding.jsx` branch next to the `OverTimePreview` / `SoundPreview` ones (selected by `lens.id === 'punch'`).
- [ ] **Step 4: Run to verify GREEN**, then lint
  Run: `node --test src/components/explore/data/previewModel.test.js` — Expected: PASS. Run `npm run lint` — Expected: 0 errors.
- [ ] **Step 5: Browser check:** `http://localhost:5173/explore/data` shows a live Punchcard card with a dot-grid miniature (not "Coming soon"), and clicking it opens the lens.
- [ ] **Step 6: Commit** `git add` the four files; message `feat(data): Punchcard landing miniature`.

---

### Task 7: Remove the Arguments tab and its code

**Files:**
- Modify: `frontend/src/App.jsx`, `frontend/src/pages/DataPage.jsx`, `frontend/src/components/explore/data/DataLanding.jsx`, `frontend/src/utils/dataLenses.js`, `frontend/src/utils/dataLenses.test.js`, `frontend/src/styles/components.css`
- Delete (each only after the search in Step 2 shows no live importer): `components/explore/data/{ArgumentsTab,FlowChart,FlowDetail,PathwayList,ThemePairs,DataFilterBar}.jsx`, `components/explore/data/{flowModel,flowPin,legacyDataset,dataModel}.js`, `components/explore/data/{flowModel,legacyDataset,dataModel}.test.js`, `pages/SliceLayout.jsx`, `utils/dataUrlState.js`, `utils/dataUrlState.test.js` (all under `frontend/src/`)
- Keep: `LineChart.jsx`, `Legend.jsx`

**Interfaces:**
- Consumes: nothing new.
- Produces: `data/arguments` redirects to `/explore/data/punchcard`; `DataPage` strip shows `builtLenses()` only; `DataLanding` has no "Earlier view" line; `dataLenses.js` no longer exports `LEGACY_ARGUMENTS`.

- [ ] **Step 1: Write the failing test** in `dataLenses.test.js`: remove `LEGACY_ARGUMENTS` from the import and assert `import('./dataLenses.js')` exposes no `LEGACY_ARGUMENTS` export (`assert.equal('LEGACY_ARGUMENTS' in mod, false)`).
  Run: `node --test src/utils/dataLenses.test.js` — Expected: FAIL (the export still exists).
- [ ] **Step 2: Search before deleting.** For every file in the Delete list, run a repository search for its module name across `frontend/src` (for example `grep -rn "flowPin" frontend/src`) and list who imports it. Expected: only other files on the Delete list or their own tests. **A file with any other importer is not deleted;** record it in the ledger and keep it (and say so in the final report). Also confirm `LineChart.jsx`/`Legend.jsx` importers (Stories, Over Time) are unchanged.
- [ ] **Step 3: Edit the live files.** `App.jsx`: remove the `SliceLayout` route group and the `ArgumentsTab`, `SliceLayout` imports; add `<Route path="data/arguments" element={<Navigate to="/explore/data/punchcard" replace />} />` next to the other `data/stories` redirects **outside** `DataPage` (before the `data` route, so it matches first and does not wait for the dataset). `DataPage.jsx`: `PILLS` becomes `builtLenses()` (drop the Arguments pill and `LEGACY_ARGUMENTS`). `DataLanding.jsx`: delete the `data-landing-earlier` paragraph and the `LEGACY_ARGUMENTS` import. `dataLenses.js`: delete `LEGACY_ARGUMENTS`.
- [ ] **Step 4: Delete the unreferenced files** from Step 2 with `git rm`.
- [ ] **Step 5: Remove dead CSS.** Delete every `data-arg-*` rule from `components.css` (38 rules at the time of writing) and any rule whose class is used only by a deleted component (search each class name before removing it, including `data-landing-earlier`).
- [ ] **Step 6: Verify**
  Run (from `frontend/`): `node --test` — Expected: all pass, none of the deleted tests remain. `npm run lint` — Expected: 0 errors. `npm run build` — Expected: completes. `npm run check:bundle` — Expected: prints `ok`.
- [ ] **Step 7: Browser check:** `http://localhost:5173/explore/data/arguments?flow=x&pg=rock` lands on `/explore/data/punchcard` with the query dropped; the strip shows Over Time, Sound Shape, Punchcard; the landing has no "Earlier view" line; `/explore/data/over-time`, `/explore/data/sound` and `/explore/stories` still load and draw.
- [ ] **Step 8: Commit** with explicit paths (`git add` the modified files; `git rm` already staged the deletions); message `feat(data): retire the Arguments tab and its code; /arguments redirects to the Punchcard`.

---

### Task 8: Docs and full verification

**Files:**
- Modify: `CLAUDE.md`, `docs/PRD.md`, `docs/PROJECT_STATE.md`, `docs/PROJECT_PLAN.md`

- [ ] **Step 1: Update `CLAUDE.md`.** In the Frontend Structure bullet for `DataPage` / the Data area, add the Punchcard (route, the shared model/text/geometry/URL files, `pre row col siz drw`, the standout rule 1.35× and 5 songs, the pairs-list phone form, the 12 dimensions, the `cut` note) and remove the sentences saying Arguments is reached from the strip / "Earlier view" link and "until Phase 4"; replace the **Arguments (frontend, Data phase 2)** bullet with a short note that Arguments was retired in Phase 4 (2026-12-12), `/explore/data/arguments` redirects, and "Themes that travel together" is gone until Phase 6 Theme Arcs; update the `SliceLayout` sentences (it no longer exists) and the list of "still shared with the older code" (`dataModel`, `legacyDataset` are deleted; `LineChart` and `Legend` stay). Keep the payload note that `aud` and `coverage` stay until Phase 7.
- [ ] **Step 2: Update `docs/PRD.md`** (feature inventory: Punchcard added, Arguments removed), `docs/PROJECT_PLAN.md` (Phase 4 row ◐ or ☑ as built; Arguments retirement), and `docs/PROJECT_STATE.md` (Current State "Latest" bullet, changelog entry, Next Tasks sequence step 2 marked built-awaiting-smoke, and the next step stays Phase 5).
- [ ] **Step 3: Full verification.** From `frontend/`: `node --test` (all pass), `npm run lint` (0 errors), `npm run build`, `npm run check:bundle` (prints `ok`). From `backend/`: `npm test` (all pass, unchanged by this phase). From `backend/`: `npm run smoke:public` (all checks pass; needs `WEB_DB_USER` / `WEB_DB_PASSWORD` already in `backend/.env`). Report the counts.
- [ ] **Step 4: Commit** `git add CLAUDE.md docs/PRD.md docs/PROJECT_STATE.md docs/PROJECT_PLAN.md`; message `docs: Explore Data Phase 4 (Punchcard) built; Arguments retired`.
- [ ] **Step 5: Hand the curator the smoke test as explicit numbered steps** (program, address, exact click, expected result), from the spec's Smoke test 1-7, written with: open Chrome; address `http://localhost:5173/explore/data`; and so on. Wait for the curator's report and an explicit "Merge" before merging; do not push `main` without being asked.

---

## Self-review

- **Spec coverage:** dimensions/presets/model (T1); caption, pairs table, tooltip, drawer, Browse link only where possible, labels (T2); radius/min width/hit-test (T3); URL state (T4); lens, controls, key, chart, drawer, route, strip pill, built card (T5); miniature (T6); redirect, deletions, CSS, `LEGACY_ARGUMENTS`, landing line, strip (T7); docs and verification, smoke steps (T8). The spec's "tests the plan must pin" are each in a task. The routing check cannot be unit-tested; Task 7 Step 7 covers it in the browser.
- **Names:** `buildPunchcard`, `comparisonFor`, `cellKey`, `resolveCell`, `cellDrawer`, `punchLayout`, `punchMinWidth`, `cellAt`, `derivePunchcard`/`formatPunchcard`, `punchcardPreview` are used with the same signatures where consumed.
- **Proportion:** the plan is about three times the spec's decided-parts section; no function bodies are given, only signatures, values and test assertions.
