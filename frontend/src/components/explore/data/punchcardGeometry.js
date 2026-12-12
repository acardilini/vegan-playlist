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

// The narrowest container the grid is drawn at; below it the lens shows the pairs list.
export function punchMinWidth(built) {
  return ROW_LABEL_W + built.cols.length * MIN_CELL_W;
}

export function punchLayout(built, width, size) {
  const k = built.cols.length;
  const cellW = k > 0 ? (width - ROW_LABEL_W) / k : 0;
  const maxR = Math.max(0, Math.min(cellW, ROW_H) / 2 - 2);
  const byCount = size === 'count';
  const max = byCount ? built.maxCount : built.maxPct;
  return {
    width,
    height: COL_HEAD_H + built.rows.length * ROW_H,
    cellW,
    rowH: ROW_H,
    maxR,
    cells: built.cells.map(c => ({
      key: `${c.rowKey}:${c.colKey}`,
      r: c.r,
      c: c.c,
      cx: ROW_LABEL_W + (c.c + 0.5) * cellW,
      cy: COL_HEAD_H + (c.r + 0.5) * ROW_H,
      radius: dotRadius(byCount ? c.n : c.pct, max, maxR),
      n: c.n,
      standout: c.standout,
    })),
    rowLabels: built.rows.map((row, r) => ({ key: row.key, y: COL_HEAD_H + (r + 0.5) * ROW_H })),
    colLabels: built.cols.map((col, c) => ({ key: col.key, x: ROW_LABEL_W + (c + 0.5) * cellW })),
  };
}

// The grid cell under a point in SVG coordinates, or null outside the grid.
export function cellAt(layout, x, y) {
  const rows = layout.rowLabels.length;
  const cols = layout.colLabels.length;
  if (rows === 0 || cols === 0) return null;
  const c = Math.floor((x - ROW_LABEL_W) / layout.cellW);
  const r = Math.floor((y - COL_HEAD_H) / layout.rowH);
  return x >= ROW_LABEL_W && y >= COL_HEAD_H && c >= 0 && c < cols && r >= 0 && r < rows ? { r, c } : null;
}
