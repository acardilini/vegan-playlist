# Phone figures implementation plan

**Goal:** every Data and Story figure stays a picture on a phone.

**Spec:** `docs/superpowers/specs/2026-12-24-phone-figures-design.md`

**Architecture:** pure layout functions (node:test, written first) feed the existing SVG charts; each chart picks its
phone layout from its measured width. `ChartFrame` no longer forces the table.

**Global constraints:** no new dependency; desktop layout unchanged; Table button on every figure; tap targets at
least 24px; no `innerHTML`; colours from tokens only.

**Review focus:** 320px width; a long label (theme or target name); a figure with no data; resizing across the limit
while a selection or drawer is open; touch taps opening something by accident.

## Tasks

1. `ChartFrame`: remove the forced table (`minChartWidth`).
2. Over Time: `eraTick` short labels (`overTimeText.js`), compact padding in `BumpChart`, `StreamChart`.
3. Sound Shape: `layoutSound` option `head` (a heading line above each lane), compact sizes in `BeeswarmChart`.
4. Punchcard: `punchLayout` turned layout and `cellAt` (`punchcardGeometry.js`), `PunchcardChart`.
5. Theme Arcs: `layoutColumn` / `hitColumn` (`themesGeometry.js`), `ThemesColumn.jsx`.
6. Animals: `layoutAnimalsStacked` (`animalsGeometry.js`), `compactClick` (`animalsText.js`), Highlight drop-down.
7. View drop-down in `DataPage`.
8. Story figures: unit field dots, `worldBars`, `flowLayout` compact, dot rows for the slopegraph.
9. Check: tests, lint, build, screenshots at 390px, 320px and desktop.

Each task: failing test (where it has a pure function), run it, implement, run it.
