// Pure geometry for the Punchcard chart: dot sizes, the grid layout at a measured width and the pointer hit-test.
// No React, no DOM.

// Starting values; the widths a grid needs were checked in the browser (see the Punchcard lens).
export const ROW_LABEL_W = 168;
export const COL_HEAD_H = 96;
export const MIN_CELL_W = 48;
export const ROW_H = 40;
export const MIN_R = 3.5;
export const EMPTY_R = 1.5;

// Dot area is proportional to the value: radius = sqrt(value / max) * maxR, never below MIN_R (nor above maxR) for a
// real value; a zero value or an unmeasurable maximum is a tiny dot.
export function dotRadius(value, max, maxR) {
  if (!(value > 0) || !(max > 0)) return EMPTY_R;
  return Math.min(maxR, Math.max(MIN_R, Math.sqrt(value / max) * maxR));
}

// The narrowest container the full-size grid is drawn at; below it the narrow (phone) sizes are used.
export function punchMinWidth(built) {
  return ROW_LABEL_W + built.cols.length * MIN_CELL_W;
}

// Phone sizes. keyH is the room under the grid for the dot-size key.
export const NARROW = { labelW: 104, headH: 96, rowH: 34, keyH: 74 };

// Where everything sits. `rowLabels` run down the side and `colLabels` across the top. On a phone the grid is turned
// when that puts the shorter list across: the model's rows go across the top and its columns down the side. Cells keep
// their model row and column, and a dot's size still means the same share of its model row.
export function punchLayout(built, width, size) {
  const narrow = built.cols.length > 0 && width < punchMinWidth(built);
  const turned = narrow && built.rows.length <= built.cols.length;
  const labelW = narrow ? NARROW.labelW : ROW_LABEL_W;
  const headH = narrow ? NARROW.headH : COL_HEAD_H;
  const rowH = narrow ? NARROW.rowH : ROW_H;
  const across = turned ? built.rows : built.cols;
  const down = turned ? built.cols : built.rows;
  const k = across.length;
  const cellW = k > 0 ? (width - labelW) / k : 0;
  const maxR = Math.max(0, Math.min(cellW, rowH) / 2 - 2);
  const byCount = size === 'count';
  const max = byCount ? built.maxCount : built.maxPct;
  const gridBottom = headH + down.length * rowH;
  return {
    width,
    height: gridBottom + (narrow ? NARROW.keyH : 0),
    keyTop: narrow ? gridBottom : 0,
    // Centre line of the key's circles.
    keyCy: narrow ? gridBottom + 40 : 44,
    narrow,
    turned,
    labelW,
    headH,
    cellW,
    rowH,
    maxR,
    cells: built.cells.map(c => ({
      key: `${c.rowKey}:${c.colKey}`,
      r: c.r,
      c: c.c,
      cx: labelW + ((turned ? c.r : c.c) + 0.5) * cellW,
      cy: headH + ((turned ? c.c : c.r) + 0.5) * rowH,
      radius: dotRadius(byCount ? c.n : c.pct, max, maxR),
      n: c.n,
      standout: c.standout,
    })),
    rowLabels: down.map((item, i) => ({ key: item.key, n: item.n, y: headH + (i + 0.5) * rowH })),
    colLabels: across.map((item, i) => ({ key: item.key, n: item.n, x: labelW + (i + 0.5) * cellW })),
  };
}

// The grid cell (model row and column) under a point in SVG coordinates, or null outside the grid.
export function cellAt(layout, x, y) {
  const down = layout.rowLabels.length;
  const across = layout.colLabels.length;
  if (down === 0 || across === 0) return null;
  const i = Math.floor((x - layout.labelW) / layout.cellW);
  const j = Math.floor((y - layout.headH) / layout.rowH);
  if (!(x >= layout.labelW && y >= layout.headH && i >= 0 && i < across && j >= 0 && j < down)) return null;
  return layout.turned ? { r: i, c: j } : { r: j, c: i };
}
