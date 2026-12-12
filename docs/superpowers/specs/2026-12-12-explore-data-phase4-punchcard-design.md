# Explore > Data, Phase 4: the Punchcard lens (design)

Date: 2026-12-12. Status: draft for curator approval. Launch sequence step 2 (`docs/PROJECT_STATE.md` > Next Tasks). Builds on the approved sketchbook design (`docs/superpowers/specs/2026-12-10-explore-data-sketchbook-design.md`, the "Phase 4" row), the handoff (`docs/MAIN_PROJECT_EXPLORE_DATA_HANDOFF.md`, Lens 3) and the look reference (`docs/explore_data_sketchbook_template.html`, `renderPunchLens`). Where this document and the template differ, this document wins (the differences are listed under "Corrections to the template").

## Intent and why

The Data landing has six question cards; two are built (Over Time, Sound Shape). The third, **"Which sounds carry which messages?"** (Punchcard), lets a visitor compare two traits across the catalogue as a grid of dots: for example vocal style against lyrical attitude, to see which sounds tend to carry which messages. Curator decision 2026-12-12: this phase also **removes the old Arguments tab now** (the spec had it retire here; the alternative was keeping it until Theme Arcs ships in Phase 6).

## Goals

- A working `/explore/data/punchcard` lens: four presets plus Build your own, dot size by share of row or by song count, orange for combinations that stand out, a song drawer per cell, a Table view, URL state, and a phone form.
- The Data landing's Punchcard card goes live with a miniature of the grid; the strip gets its pill.
- `/explore/data/arguments` redirects to the Punchcard; the Arguments tab, its pill and its landing link are gone, together with the code only it used.
- Every figure is honest: floors, a caption stating exactly which songs are behind the grid, and no colour-only signal.

## Non-goals (deferred)

- Phases 5-7 (Animals & Industries, Holding the Mic, Theme Arcs, final cleanup); the server payload is not changed (the two fields only Arguments read, `aud` and `coverage`, stay until the Phase 7 cleanup).
- Row/column re-ordering controls, more than the 12 dimensions, export or share buttons, per-cell Browse counts shown in the grid, a significance test beyond the stated threshold.

## Anti-goals

- A share or "stands out" mark drawn from fewer songs than the floor.
- The template's clamp of pre-1980 songs into "1980s" (it misrepresents the data).
- Losing the "Themes that travel together" content without a replacement in the plan: it is knowingly gone from the site until Phase 6 (curator decision); the sequence puts Theme Arcs before the 23 December freeze and a "Coming soon" card covers it if it slips.
- Any `innerHTML`, any lyric or transcript text, any new network request (the lens reads the one module-cached dataset).

## Constraints

- Frontend only. Reads the existing dataset payload through the `DataPage` outlet context `{data, songs, labels, meta}`; no backend change, no new route on the server.
- Reuse the Phase 2/3 kit: `ChartFrame` (card, Table view, denominator caption, `minChartWidth`, `table.onRow`), `SongDrawer` (+ `drawerModel.js`), `LensTooltip`, `Toggle`, `lensCommon.js` (`MIN_N = 10`, `countSongsBy`, `rankKeys`, `share`), `utils/lensUrlState.js` conventions (every value validated, invalid falls back to default, writes use `replace`, the lens owns only its own params), `overTimeText.js` `labelFor`.
- Hand-rolled SVG at the measured width, design tokens only (`--*` custom properties from `styles/tokens`, `--explore-cat-*` / the Over Time and Sound colours; no raw colours). `noInnerHtml.test.js` must keep passing (it scans lens files).
- Phone-first: below the width the grid needs, the lens shows its table form; never sideways scrolling.
- Song links from the lens carry `state={{ fromLabel: 'Back to Data' }}` (existing drawer behaviour).
- Pure, DOM-free model modules with `node --test` tests (the project has no frontend render-test runner).

## Approaches considered

- **A. Hand-rolled SVG grid inside the existing kit (chosen).** Same technique as Over Time and Sound Shape and as the template; hover, focus and table semantics come from the kit; a grid of at most ~10 × 10 dots draws cheaply.
- **B. Canvas.** Rejected: loses hover/focus/table semantics for no gain at this size (the spec keeps canvas only as a fallback for the largest scatter lenses).
- **C. An HTML table with dots in cells.** Rejected: harder to size dots precisely and to keep the key, row labels and rotated column labels consistent with the other lenses; the table form is already the phone fallback.

## The design (decided parts)

### Dimensions and presets

Twelve dimensions (key, label, which songs carry it, label dictionary in `labels`, how many codes are shown). A song counts once for each **distinct** code it carries; a multi-value dimension can put one song in several rows or columns, and the caption says so.

| key | label | a song carries it when | dict | max shown |
|---|---|---|---|---|
| `avoc` | Vocal style | `ha` (sound-analysed), codes of `avoc` | `avoc` | 7 |
| `g` | Genre | `g` present and not `other` | `genres` | 8 |
| `amood` | Musical mood | `ha`, codes of `amood` | `amood` | 9 |
| `aint` | Intensity | `ha` and `aint` | `aint` | 5 |
| `atex` | Production | `ha` and `atex` | `atex` | 7 |
| `dec` | Decade | `y` present (real decade, see floors) | none (`1990s`) | 6 |
| `tone` | Attitude | `hl` (lyric-coded) and `tone` | `tone` | 8 |
| `persp` | Perspective | `hl` and `persp` | `persp` | 7 |
| `thm` | Themes | `hl`, codes of `thm` | `thm` | 9 |
| `act` | Actions | `hl`, codes of `act` | `act` | 8 |
| `frm` | Moral frames | `hl`, codes of `frm` | `frm` | 9 |
| `tgt` | Animals & industries | `hl`, codes of `tgt` | `tgt` | 10 |

Presets (`id`: row x column), with the first the default: `voice-tone` (`avoc` x `tone`), `genre-tone` (`g` x `tone`), `mood-tone` (`amood` x `tone`), `dec-act` (`dec` x `act`), `custom` (Build your own: the curator-facing label "Build your own"; row and column chosen from the twelve; defaults row `g`, column `thm`; the two selects may not hold the same dimension, so each excludes the other's current choice).

### The model (`punchcardModel.js`, pure)

`buildPunchcard(songs, { rowDim, colDim })` returns `{ rowDim, colDim, eligible, rows, cols, cells, maxPct, maxCount, omitted }`:
- **eligible** = songs carrying both dimensions; `N = eligible.length`.
- Row and column counts are over eligible songs. A row or column needs at least `MIN_N` (10) songs; the rest are counted into `omitted` (`{rows, cols}`), never drawn.
- Order: by count descending, then code ascending; the `dec` dimension orders by decade ascending. Then cut to the dimension's max.
- A cell holds the songs carrying both codes (so one song may fill several cells). `pctOfRow = cell / row.n`. `lift = (cell * N) / (row.n * col.n)`, i.e. against the average among songs carrying both traits.
- **Stands out** = `lift >= 1.35 && cell >= 5` (constants `LIFT_MIN`, `COUNT_MIN`); an empty cell is drawn as a tiny grey dot.
- Decades are the real decade of the year (no clamp); a decade with fewer than 10 eligible songs falls under the floor and is omitted (so `<=1979` drops out when it is thin, as the spec's honest-data rules require).

### Look and behaviour (`PunchcardLens.jsx`, `PunchcardChart.jsx`)

- Controls: `Comparison` toggle (the five presets), for Build your own two selects (Rows, Columns), `Dot size` toggle (`% of row` | `Song count`).
- A visual key above the grid: orange = "stands out (at least 1.35x the average, 5+ songs)", blue = typical, three size references that follow the chosen dot size.
- Grid: column labels rotated, row labels with their song count (`Rock (212)`), dot area proportional to the value (radius = `sqrt(value/max) * maxR`, minimum 3.5 px), the percentage printed inside large dots. **A standout is never colour only**: it also has a ring, and the Table view has a "Stands out" column.
- Hover shows `Rock x Indictment`, the song count, the share of the row and the lift. Click opens the drawer for that cell. Marks are not keyboard targets; the Table view (a list of pairs, below) is the keyboard path, like the other lenses.
- Drawer (`SongDrawer`): title `Rock x Indictment`, subline `57 songs, 27% of Rock, 1.8x the average`, songs capped at the kit's `DRAWER_LIMIT` (120). A **Browse link** is shown only when Browse can filter both traits (the builder checks which of the twelve have a Browse filter and builds it with `utils/browseUrlState.js`; genre is catalogue genre only and decade is a year range) with a note that Browse counts a code anywhere on a song, so its number can differ; no link for a pair where either side has no filter.
- **Table form / phone.** The table is one row per non-empty pair, **not** a wide matrix (so it never scrolls sideways): columns `Pair`, `Songs`, `Share of row`, `Versus average`, `Stands out`; ordered standouts first, then by song count, then pair code. The first cell is a button that opens that pair's drawer. This list is the Table view on a wide screen and the only view when the container is narrower than the grid needs (`minChartWidth` is computed per grid from its column count: label column + columns x minimum cell width; the builder fixes the constants by checking the lens in the browser at 390, 768 and 1280 px).
- Caption: `Based on N songs carrying both <row dimension> and <column dimension>. A song can appear in several cells. <k> groups with fewer than 10 songs are left out.` An empty grid reads `Not enough songs carry both traits yet (needs 10 per group).`

### URL state (`utils/lensUrlState.js`: `derivePunchcard` / `formatPunchcard`)

The lens owns `pre` (preset id, default `voice-tone` omitted), `row` and `col` (only read and written when `pre=custom`; invalid or equal values fall back to the defaults `g` / `thm`), `siz` (`pct` default omitted | `count`) and `drw` (`<rowCode>:<colCode>`, the open cell). `drw` that does not match a drawn, non-empty cell is dropped once data loads; changing preset, rows, columns or dot size clears it. Codes contain no `:`. `formatPunchcard` keeps other params it does not own.

### Landing and strip

`dataLenses.js`: the `punch` lens becomes `built: true` (its `to`, title, hint and eyebrow stay); `LEGACY_ARGUMENTS` is deleted. `DataLanding.jsx` drops the "Earlier view: Arguments" line; `DataPage.jsx`'s strip is only the built lenses. `PunchcardPreview.jsx` + `previewModel.js` `punchcardPreview(songs)` draw the landing card's miniature: the default preset's grid as dots (size = share of row, standouts in the accent colour), the same way `soundPreview` does for Sound Shape; it is decorative (`aria-hidden`, no tooltips).

### Removing Arguments

- `App.jsx`: remove the `SliceLayout` route group and the `ArgumentsTab`, `SliceLayout` imports; add `data/arguments` -> `<Navigate to="/explore/data/punchcard" replace />` **beside the other redirects, outside `DataPage`** (a redirect must not wait for the dataset); add the `punchcard` route inside `DataPage`. Any query string on the old URL (`flow`, `pg`, `yf`, `yt`) is dropped.
- Delete the code only Arguments used, after confirming with a repository search that nothing else imports it (the builder runs the search per file; **delete only what is unreferenced**): `ArgumentsTab.jsx`, `FlowChart.jsx`, `FlowDetail.jsx`, `PathwayList.jsx`, `ThemePairs.jsx`, `flowModel.js`, `flowPin.js`, `DataFilterBar.jsx`, `pages/SliceLayout.jsx`, `legacyDataset.js`, `utils/dataUrlState.js`, `dataModel.js` (`LineChart.jsx` and `Legend.jsx` stay: Stories and Over Time use them), their tests, the `data-arg-*` rules in `components.css`, and any test that only covers them. Stories, Over Time and Sound Shape keep working unchanged.
- Docs: `CLAUDE.md` (the Data area and Arguments paragraphs are rewritten: the Punchcard added, Arguments removed), `PRD.md`, `PROJECT_STATE.md`, `PROJECT_PLAN.md`.

### Corrections to the template

1. Pre-1980 songs are not clamped into "1980s" (real decades, with the floor).
2. "Catalogue average" in the key and tooltip means the average among songs carrying both traits; the caption states how many songs that is.
3. Phones get the pairs list, not a shrunken matrix (curator's phone-first rule, 2026-12-12).
4. A standout also carries a ring and a Table column (colour is not the only signal).
5. Build your own cannot put the same dimension on both axes.

## Tests (what the plan must pin)

- `punchcardModel.test.js`: eligibility per dimension; the floor of 10 on rows and columns and the `omitted` count; ordering and the max cut with tie-breaks; a multi-value song counted once per distinct code, in several cells, never twice in one; `lift` and the standout thresholds at their boundaries (1.34 vs 1.35 as exact fractions, 4 vs 5 songs); real decades with the floor and ascending order; `pctOfRow`; same-dimension guard; determinism.
- `punchcardText.test.js`: caption (counts, the several-cells note, the omitted groups), pairs table (order, standout column), tooltip and drawer content, empty message, the computed `minChartWidth`.
- `lensUrlState` tests for `derivePunchcard` / `formatPunchcard`: defaults omitted, invalid values fall back, `row`/`col` ignored unless `custom`, equal row/col fallback, a `drw` that is malformed, foreign params preserved.
- `previewModel` test for `punchcardPreview`; `dataLenses` test (the lens is built, `LEGACY_ARGUMENTS` gone); `noInnerHtml` still passes; a routing check that `/explore/data/arguments` is a `Navigate` to the Punchcard (a pure test of the route table is not possible, so the browser smoke covers it).
- Frontend lint 0 errors, `npm run build`, `npm run check:bundle`, the whole frontend suite, the backend suite untouched and green, `npm run smoke:public` passes.

## Calls I made (curator can overrule)

1. If more than six decades pass the floor, the six with the most songs are kept and shown oldest to newest.
2. Build your own starts on Genre (rows) x Themes (columns); the two selects exclude each other's choice.
3. The phone and Table forms are a list of pairs (one row per non-empty pair, standouts first), not a wide matrix.
4. Row and column totals, and "the average", are counted among songs that carry both traits, so a row's number can differ between presets.
5. Backend payload fields `aud` and `coverage` stay until the Phase 7 cleanup (frontend-only phase).
6. The Browse link appears only where Browse can filter both traits; otherwise the drawer has no link.

## Left to the builder

Colours and exact sizes within the tokens; the row and column label wrapping; the per-grid minimum width constants (checked at 390 / 768 / 1280 px in the browser); which of the twelve dimensions have a Browse filter; the miniature's exact layout; the pairs-list wording; CSS class names (`data-punch-*`).

## Smoke test (curator, after the build)

1. `/explore/data`: the Punchcard card is live with a miniature; the strip shows Over Time, Sound Shape and Punchcard (no Arguments).
2. Open it: Voice x Attitude shows a grid with orange and blue dots, a key, and a caption that states the song count. Switch each preset; Build your own lets you pick Rows and Columns and does not allow the same one twice.
3. Dot size: `% of row` and `Song count` change the dots and the key.
4. Click a dot: the drawer lists songs; its Browse link opens a filtered Browse; Back from a song reopens the drawer. Reload: the same view and drawer return.
5. Table view lists pairs, standouts first. Narrow the window below the grid's width (or use a 390 px phone view): the pairs list replaces the grid, with no sideways scrolling.
6. `/explore/data/arguments` lands on the Punchcard; the landing no longer says "Earlier view".
7. Over Time, Sound Shape and Stories still work.
