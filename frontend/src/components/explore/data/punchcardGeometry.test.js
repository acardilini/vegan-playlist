import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COL_HEAD_H, EMPTY_R, MIN_CELL_W, MIN_R, NARROW, ROW_H, ROW_LABEL_W,
  cellAt, dotRadius, punchLayout, punchMinWidth,
} from './punchcardGeometry.js';

// 2 rows x 3 columns: counts 10, 20, 0 / 30, 40, 5; pct = n / 40 for row 0 and n / 80 for row 1.
function fixture() {
  const rows = [{ key: 'a', n: 40 }, { key: 'b', n: 80 }];
  const cols = [{ key: 'x', n: 40 }, { key: 'y', n: 60 }, { key: 'z', n: 5 }];
  const counts = [[10, 20, 0], [30, 40, 5]];
  const cells = [];
  rows.forEach((row, r) => cols.forEach((col, c) => {
    const n = counts[r][c];
    cells.push({ r, c, rowKey: row.key, colKey: col.key, n, pct: n / row.n, lift: 1, standout: false, songs: [] });
  }));
  return { rows, cols, cells, maxPct: Math.max(...cells.map(c => c.pct)), maxCount: 40 };
}

test('dotRadius: area proportional, floored, tiny when empty', () => {
  assert.equal(dotRadius(0.25, 1, 20), 10);
  assert.equal(dotRadius(1, 1, 20), 20);
  assert.equal(dotRadius(0.0001, 1, 20), MIN_R);
  assert.equal(dotRadius(0, 1, 20), EMPTY_R);
  assert.equal(dotRadius(5, 0, 20), EMPTY_R);
  assert.ok(EMPTY_R < MIN_R);
});

test('punchMinWidth grows by one cell width per column', () => {
  const b = fixture();
  assert.equal(punchMinWidth(b), ROW_LABEL_W + 3 * MIN_CELL_W);
  assert.equal(punchMinWidth({ ...b, cols: b.cols.slice(0, 2) }), ROW_LABEL_W + 2 * MIN_CELL_W);
});

test('punchLayout places every cell inside the grid, radii within maxR, the largest value at maxR', () => {
  const b = fixture();
  for (const size of ['pct', 'count']) {
    const lay = punchLayout(b, 600, size);
    assert.equal(lay.cells.length, 6);
    assert.equal(lay.height, COL_HEAD_H + 2 * ROW_H);
    assert.equal(lay.width, 600);
    for (const c of lay.cells) {
      assert.ok(c.cx >= ROW_LABEL_W && c.cx <= 600, `cx ${c.cx}`);
      assert.ok(c.cy >= COL_HEAD_H && c.cy <= lay.height, `cy ${c.cy}`);
      assert.ok(c.radius <= lay.maxR + 1e-9);
    }
    const top = lay.cells.reduce((m, c) => (c.radius > m.radius ? c : m));
    assert.equal(top.radius, lay.maxR);
    // size 'pct': row a x y (20/40 = 0.5) vs row b x y (40/80 = 0.5) tie; size 'count': b x y (40) is the largest.
    if (size === 'count') assert.equal(top.key, 'b:y');
  }
  const lay = punchLayout(b, 600, 'pct');
  assert.equal(lay.cells.find(c => c.key === 'a:z').radius, EMPTY_R);
  assert.equal(lay.rowLabels.length, 2);
  assert.equal(lay.colLabels.length, 3);
  assert.deepEqual(lay.cells.find(c => c.key === 'a:x'), { key: 'a:x', r: 0, c: 0, cx: lay.cells[0].cx, cy: lay.cells[0].cy, radius: lay.cells[0].radius, n: 10, standout: false });
});

test('cellAt hits the cell centres and misses outside the grid', () => {
  const lay = punchLayout(fixture(), 600, 'pct');
  for (const c of lay.cells) assert.deepEqual(cellAt(lay, c.cx, c.cy), { r: c.r, c: c.c });
  assert.equal(cellAt(lay, ROW_LABEL_W - 1, COL_HEAD_H + 5), null);
  assert.equal(cellAt(lay, ROW_LABEL_W + 5, COL_HEAD_H - 1), null);
  assert.equal(cellAt(lay, ROW_LABEL_W + 5, lay.height + 1), null);
  assert.equal(cellAt(lay, 601, COL_HEAD_H + 5), null);
});

test('an empty grid lays out nothing and does not throw', () => {
  const empty = { rows: [], cols: [], cells: [], maxPct: 0, maxCount: 0 };
  const lay = punchLayout(empty, 600, 'pct');
  assert.deepEqual(lay.cells, []);
  assert.equal(cellAt(lay, 300, 50), null);
});

test('below the grid minimum the grid is turned: rows across the top, columns down the side', () => {
  const b = fixture();
  const lay = punchLayout(b, 300, 'pct');
  assert.equal(lay.turned, true);
  assert.deepEqual(lay.colLabels.map(l => l.key), ['a', 'b']);
  assert.deepEqual(lay.rowLabels.map(l => l.key), ['x', 'y', 'z']);
  assert.equal(lay.cellW, (300 - NARROW.labelW) / 2);
  const cell = lay.cells.find(c => c.key === 'b:z');
  assert.equal(cell.cx, NARROW.labelW + 1.5 * lay.cellW);
  assert.equal(cell.cy, NARROW.headH + 2.5 * NARROW.rowH);
  assert.deepEqual(cellAt(lay, cell.cx, cell.cy), { r: 1, c: 2 });
  assert.ok(lay.keyTop >= NARROW.headH + 3 * NARROW.rowH, 'the size key sits under the grid');
  assert.ok(lay.height > lay.keyTop);
  assert.equal(cellAt(lay, cell.cx, lay.keyTop + 10), null);
});

test('a turned grid keeps the share of the row (the model dimension) as the dot size', () => {
  const b = fixture();
  const lay = punchLayout(b, 300, 'pct');
  for (const c of lay.cells) {
    const n = b.cells.find(x => `${x.rowKey}:${x.colKey}` === c.key);
    assert.equal(c.radius, dotRadius(n.pct, b.maxPct, lay.maxR));
  }
});

test('a narrow grid with more rows than columns keeps its direction and uses the narrow sizes', () => {
  const b = fixture();
  const tall = {
    ...b,
    rows: b.cols.map(c => ({ ...c })),
    cols: b.rows.map(r => ({ ...r })),
    cells: b.cells.map(c => ({ ...c, r: c.c, c: c.r, rowKey: c.colKey, colKey: c.rowKey })),
  };
  const lay = punchLayout(tall, 240, 'pct');
  assert.equal(lay.turned, false);
  assert.equal(lay.labelW, NARROW.labelW);
  assert.deepEqual(lay.colLabels.map(l => l.key), ['a', 'b']);
});

test('at the grid minimum and above nothing changes', () => {
  const b = fixture();
  const lay = punchLayout(b, punchMinWidth(b), 'pct');
  assert.equal(lay.turned, false);
  assert.equal(lay.narrow, false);
  assert.equal(lay.labelW, ROW_LABEL_W);
  assert.equal(lay.headH, COL_HEAD_H);
  assert.equal(lay.keyTop, 0);
  assert.equal(lay.keyCy, 44, 'the size key sits where it always has');
  assert.deepEqual(lay.rowLabels.map(l => l.key), ['a', 'b']);
  const phone = punchLayout(b, 300, 'pct');
  assert.equal(phone.keyCy, phone.keyTop + 40);
});
