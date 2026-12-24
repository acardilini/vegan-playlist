import test from 'node:test';
import assert from 'node:assert/strict';
import { buildArcs } from './themesModel.js';
import {
  ARCS_MIN_WIDTH, arcsMinWidth, BASE_Y, HEIGHT, PAD, COLUMN, layoutArcs, layoutColumn, hitColumn, hitTest, keepHover,
} from './themesGeometry.js';

let nextId = 1;
const song = (over = {}) => ({ id: nextId++, hl: true, thm: [], frm: [], ...over });
const many = (n, over) => Array.from({ length: n }, () => song(over));
const fixture = () => [
  ...many(30, { thm: ['a', 'b'] }), ...many(10, { thm: ['a'] }), ...many(20, { thm: ['b', 'c'] }), ...many(40, { thm: ['c'] }),
];
const model = () => buildArcs(fixture(), undefined, { idea: 'thm' });
const wide = () => {
  const songs = [];
  for (let i = 0; i < 19; i += 1) songs.push(...many(16, { frm: [`k${i}`] }));
  for (let i = 0; i < 18; i += 1) songs.push(...many(6, { frm: [`k${i}`, `k${i + 1}`] }));
  return buildArcs(songs, undefined, { idea: 'frm' });
};

test('constants', () => {
  assert.equal(ARCS_MIN_WIDTH, 720);
  assert.equal(arcsMinWidth(), 720);
  assert.equal(BASE_Y, 295);
  assert.equal(HEIGHT, 445);
  assert.equal(PAD, 55);
});

test('nodes sit on the baseline, spread inside the padding, with a minimum radius', () => {
  for (const [m, width] of [[model(), 720], [model(), 1080], [wide(), 720], [wide(), 1080]]) {
    const l = layoutArcs(m, width);
    assert.equal(l.w, width);
    assert.equal(l.nodes.length, m.nodes.length);
    for (let i = 0; i < l.nodes.length; i += 1) {
      assert.equal(l.nodes[i].y, BASE_Y);
      assert.ok(l.nodes[i].x >= PAD && l.nodes[i].x <= width - PAD);
      assert.ok(l.nodes[i].r >= 5.5);
      if (i > 0) assert.ok(l.nodes[i].x > l.nodes[i - 1].x);
    }
  }
});

test('arcs run left to right over the top with capped height and bounded widths', () => {
  const l = layoutArcs(model(), 1080);
  assert.equal(l.arcs.length, 2);
  for (const a of l.arcs) {
    assert.ok(a.x1 < a.x2);
    assert.ok(a.d.startsWith('M'));
    assert.ok(a.d.includes(' A '));
    assert.ok(a.ry <= 260 && a.ry >= 26);
  }
  const stand = l.arcs.find(a => a.stands);
  const rest = l.arcs.find(a => !a.stands);
  assert.ok(stand.sw >= 1.4 && stand.sw <= 6.5);
  assert.equal(rest.sw, 1.6);
});

test('layout is deterministic and finite at a tiny width and for an empty model', () => {
  assert.equal(JSON.stringify(layoutArcs(model(), 900)), JSON.stringify(layoutArcs(model(), 900)));
  const tiny = layoutArcs(model(), 300);
  for (const n of tiny.nodes) assert.ok(Number.isFinite(n.x) && Number.isFinite(n.r));
  const empty = layoutArcs(buildArcs([], undefined, {}), 800);
  assert.deepEqual(empty.nodes, []);
  assert.deepEqual(empty.arcs, []);
  const single = layoutArcs(buildArcs(many(20, { thm: ['x'] }), undefined, {}), 800);
  assert.equal(single.nodes.length, 1);
  assert.ok(Number.isFinite(single.nodes[0].x));
});

test('labels sit under each dot', () => {
  const l = layoutArcs(model(), 1000);
  assert.equal(l.labels.length, l.nodes.length);
  assert.equal(l.labels[0].code, l.nodes[0].code);
  assert.equal(l.labels[0].x, l.nodes[0].x);
  assert.ok(l.labels[0].y > BASE_Y);
});

test('hitTest: a dot, an arc only when visible, and nothing far away', () => {
  const l = layoutArcs(model(), 1080);
  const n = l.nodes[1];
  assert.deepEqual(hitTest(l, n.x, n.y, new Set()), { kind: 'node', code: n.code });
  assert.deepEqual(hitTest(l, n.x + n.r + 2, n.y, new Set()), { kind: 'node', code: n.code });
  const arc = l.arcs[0];
  const apex = [(arc.x1 + arc.x2) / 2, BASE_Y - arc.ry];
  assert.deepEqual(hitTest(l, apex[0], apex[1], new Set([arc.key])), { kind: 'arc', key: arc.key });
  assert.equal(hitTest(l, apex[0], apex[1], new Set()), null);
  assert.equal(hitTest(l, 5, 5, new Set(l.arcs.map(a => a.key))), null);
});

test('hitTest: a dot under an arc wins over the arc, and bad input is null', () => {
  const l = layoutArcs(model(), 1080);
  const arc = l.arcs.find(a => a.x1 === l.nodes[0].x) || l.arcs[0];
  const start = l.nodes.find(nd => nd.x === arc.x1);
  assert.deepEqual(hitTest(l, start.x, start.y, new Set([arc.key])), { kind: 'node', code: start.code });
  assert.equal(hitTest(l, NaN, 0, new Set()), null);
  assert.equal(hitTest(l, 10, undefined, new Set()), null);
  assert.equal(hitTest(l, 10, 10, undefined), null);
});

test('hitTest: every point along a wide arc hits it, not just the sampled ones', () => {
  const l = layoutArcs(model(), 1280);
  const arc = l.arcs[0];
  const keys = new Set([arc.key]);
  const cx = (arc.x1 + arc.x2) / 2;
  let missed = 0;
  for (let i = 3; i <= 197; i += 1) {
    const t = (Math.PI * i) / 200;
    const x = cx - arc.rx * Math.cos(t);
    const y = BASE_Y - arc.ry * Math.sin(t);
    const hit = hitTest(l, x, y, keys);
    if (!hit || (hit.kind === 'arc' && hit.key !== arc.key)) missed += 1;
  }
  assert.equal(missed, 0);
});

test('keepHover keeps the hovered idea while the pointer is on one of its arcs', () => {
  assert.equal(keepHover('a', { a: 'a', b: 'b' }), 'a');
  assert.equal(keepHover('b', { a: 'a', b: 'b' }), 'b');
  assert.equal(keepHover('c', { a: 'a', b: 'b' }), null);
  assert.equal(keepHover(null, { a: 'a', b: 'b' }), null);
});

test('the box grows to hold the longest full label, and its left end stays inside the box', () => {
  const longName = 'An exceptionally long theme name that must be shown in full';
  const labels = { thm: { a: longName, b: 'Bravo', c: 'Charlie' } };
  const m = buildArcs(fixture(), labels, { idea: 'thm' });
  const l = layoutArcs(m, 900);
  const textPx = (`${longName} (40)`).length * 6.3;
  assert.ok(l.h >= BASE_Y + textPx * Math.sin((70 * Math.PI) / 180));
  m.nodes.forEach((n, i) => {
    const px = (`${n.label} (${n.n})`).length * 6.3;
    assert.ok(l.nodes[i].x - px * Math.cos((70 * Math.PI) / 180) >= 0);
  });
  // A long label on the FIRST dot pushes the dots right so it stays inside the box.
  const first = buildArcs(fixture(), { thm: { c: longName, b: 'Bravo', a: 'Alpha' } }, { idea: 'thm' });
  const lf = layoutArcs(first, 900);
  assert.ok(lf.nodes[0].x - (`${longName} (60)`).length * 6.3 * Math.cos((70 * Math.PI) / 180) >= 0);
  assert.ok(lf.nodes[0].x > PAD);
  assert.ok(layoutArcs(model(), 900).h >= HEIGHT);
});

const families = () => {
  const m = model();
  return { ...m, families: [{ id: 'one', name: 'First family', from: 0, to: 0 }, { id: 'two', name: 'Second family', from: 1, to: m.nodes.length - 1 }] };
};

test('the column layout lists ideas down the side in model order, under their family headings', () => {
  const m = families();
  const L = layoutColumn(m, 320);
  assert.deepEqual(L.nodes.map(n => n.code), m.nodes.map(n => n.code));
  assert.deepEqual(L.families.map(f => f.name), ['First family', 'Second family']);
  assert.ok(L.families[0].y < L.nodes[0].y && L.nodes[0].y < L.families[1].y && L.families[1].y < L.nodes[1].y);
  for (let i = 1; i < L.nodes.length; i += 1) assert.ok(L.nodes[i].y - L.nodes[i - 1].y >= COLUMN.rowH);
  assert.ok(COLUMN.rowH >= 24, 'a row is a big enough tap target');
  assert.ok(L.h > L.nodes[L.nodes.length - 1].y);
  assert.ok(L.nodes.every(n => n.x === L.nodeX && n.r >= COLUMN.minR && n.r <= COLUMN.maxR));
});

test('the column layout keeps every arc inside the width and works without families', () => {
  for (const width of [256, 326, 600]) {
    const L = layoutColumn({ ...model(), families: [] }, width);
    assert.deepEqual(L.families, []);
    for (const a of L.arcs) assert.ok(L.nodeX + a.rx <= width, `arc ${a.key} at ${width}`);
  }
});

test('hitColumn: a tap on a row is that idea, a tap on a drawn arc is the pair, elsewhere is nothing', () => {
  const m = families();
  const L = layoutColumn(m, 326);
  const visible = new Set(L.arcs.map(a => a.key));
  for (const n of L.nodes) {
    assert.deepEqual(hitColumn(L, 4, n.y, visible), { kind: 'node', code: n.code });
    assert.deepEqual(hitColumn(L, n.x, n.y + 9, visible), { kind: 'node', code: n.code });
  }
  const arc = L.arcs[0];
  assert.deepEqual(hitColumn(L, L.nodeX + arc.rx, (arc.y1 + arc.y2) / 2, new Set([arc.key])), { kind: 'arc', key: arc.key });
  assert.equal(hitColumn(L, L.nodeX + arc.rx, (arc.y1 + arc.y2) / 2, new Set()), null);
  assert.equal(hitColumn(L, 325, 1, visible), null);
  assert.equal(hitColumn(L, NaN, 10, visible), null);
});

test('layoutColumn of an empty model is empty and does not throw', () => {
  const L = layoutColumn({ nodes: [], arcs: [], families: [] }, 326);
  assert.deepEqual(L.nodes, []);
  assert.deepEqual(L.arcs, []);
  assert.equal(hitColumn(L, 10, 10, new Set()), null);
});
