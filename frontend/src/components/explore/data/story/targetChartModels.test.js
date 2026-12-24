import test from 'node:test';
import assert from 'node:assert/strict';
import {
  slopeRows, slopeLayout, filterRows, slopeTable, trendWords, gapWords, signatureRows, signatureTable,
  flowLayout, flowHeight, isolate, flowTable, FLOW_MIN_WIDTH, worldBars,
  squarify, treemapLayout, treemapTable, TREEMAP_MIN_WIDTH,
} from './targetChartModels.js';

const metric = (key, cat, values, dir = 'down') => ({ key, label: key.toUpperCase(), cat, dir, basis: 'lyric', values });
const chart = {
  variant: 'focus-shift',
  groups: [
    { key: 'animal_only', label: 'Animal-focused', n: 89, na: 80 },
    { key: 'both', label: 'Both', n: 256, na: 250 },
    { key: 'industry_only', label: 'Industry-focused', n: 363, na: 350 },
  ],
  metrics: [
    metric('compassion', 'care', [46, 30, 20]),
    metric('outrage', 'outrage', [42, 70, 79], 'up'),
    metric('harsh', 'sound', [17, 40.4, 56.2], 'up'),
    metric('clean', 'sound', [55, null, 20]),
    metric('story', 'care', [null, 12, 7]),
  ],
};

test('slopeRows carries every metric, with words for each value and "too few songs" for a null', () => {
  const rows = slopeRows(chart);
  assert.equal(rows.length, 5);
  assert.deepEqual(rows[0].texts, ['46%', '30%', '20%']);
  assert.deepEqual(rows[2].texts, ['17%', '40%', '56%']);
  assert.deepEqual(rows[3].texts, ['55%', 'too few songs', '20%']);
  assert.equal(rows[0].cat, 'care');
  assert.equal(rows[1].dir, 'up');
});

test('slopeRows tolerates a missing or malformed payload', () => {
  assert.deepEqual(slopeRows(null), []);
  assert.deepEqual(slopeRows({ metrics: 'no' }), []);
  assert.deepEqual(slopeRows({ metrics: [{ key: 'x', label: 'X', cat: 'care', dir: 'up', values: [1] }] })[0].values, [1, null, null]);
});

test('slopeLayout maps percent to y on a 0..max scale and clamps', () => {
  const rows = slopeRows({ metrics: [metric('a', 'care', [0, 42.5, 85]), metric('b', 'care', [200, -5, 10])] });
  const { y } = slopeLayout(rows, { top: 60, bottom: 330 });
  assert.deepEqual(y.a, [330, 195, 60]);
  assert.equal(y.b[0], 60); // clamped to the top
  assert.equal(y.b[1], 330); // clamped to the bottom
});

test('slopeLayout drops a line with any null value from the layout but not from the rows', () => {
  const rows = slopeRows(chart);
  const { y, labelY } = slopeLayout(rows, { top: 60, bottom: 330 });
  assert.equal(y.clean, undefined);
  assert.equal(y.story, undefined);
  assert.equal(labelY.clean, undefined);
  assert.ok(y.compassion && y.outrage && y.harsh);
  assert.equal(rows.length, 5);
});

test('slopeLayout never overlaps end labels or leaves the box, even for lines that all end in the same place', () => {
  const same = Array.from({ length: 7 }, (_, i) => metric(`m${i}`, 'care', [30, 30, 30]));
  const { labelY } = slopeLayout(slopeRows({ metrics: same }), { top: 60, bottom: 330, minGap: 14 });
  for (const col of [0, 1]) {
    const ys = Object.values(labelY).map((p) => p[col]).sort((a, b) => a - b);
    for (let i = 1; i < ys.length; i += 1) assert.ok(ys[i] - ys[i - 1] >= 14 - 1e-9, `gap ${ys[i] - ys[i - 1]}`);
    assert.ok(ys[0] >= 60 && ys[ys.length - 1] <= 330);
  }
});

test('slopeLayout keeps label order and pushes a crowd at the bottom edge back up', () => {
  const low = Array.from({ length: 5 }, (_, i) => metric(`m${i}`, 'care', [0, 0, i]));
  const { labelY } = slopeLayout(slopeRows({ metrics: low }), { top: 60, bottom: 330, minGap: 14 });
  const right = Object.keys(labelY).map((k) => labelY[k][1]);
  assert.ok(Math.max(...right) <= 330);
  const order = Object.keys(labelY).sort((a, b) => labelY[a][1] - labelY[b][1]);
  assert.deepEqual(order, ['m4', 'm3', 'm2', 'm1', 'm0']); // higher value = higher up the page = smaller y
});

test('slopeLayout with nothing to draw is empty', () => {
  assert.deepEqual(slopeLayout([], { top: 0, bottom: 100 }), { y: {}, labelY: {} });
});

test('filterRows: all, care, outrage and sound select by category; an unknown id means all', () => {
  const rows = slopeRows(chart);
  assert.equal(filterRows(rows, 'all').length, 5);
  assert.deepEqual(filterRows(rows, 'care').map((r) => r.key), ['compassion', 'story']);
  assert.deepEqual(filterRows(rows, 'outrage').map((r) => r.key), ['outrage']);
  assert.deepEqual(filterRows(rows, 'sound').map((r) => r.key), ['harsh', 'clean']);
  assert.equal(filterRows(rows, 'nonsense').length, 5);
});

test('slopeTable keeps a null line and says too few songs; the head names the groups', () => {
  const t = slopeTable(chart);
  assert.deepEqual(t.head, ['Measure', 'Animal-focused (89 songs)', 'Both (256 songs)', 'Industry-focused (363 songs)']);
  assert.equal(t.rows.length, 5);
  assert.deepEqual(t.rows[0], ['COMPASSION', '46%', '30%', '20%']);
  assert.deepEqual(t.rows[3], ['CLEAN', '55%', 'too few songs', '20%']);
});

test('trendWords says down or up from the first to the last value, and null when either end is missing', () => {
  const rows = slopeRows(chart);
  assert.equal(trendWords(rows[0]), 'down from 46% to 20%');
  assert.equal(trendWords(rows[1]), 'up from 42% to 79%');
  assert.equal(trendWords(rows[3]), 'down from 55% to 20%'); // the middle may be missing; the ends are what is quoted
  assert.equal(trendWords(rows[4]), null);
  assert.equal(trendWords(slopeRows({ metrics: [metric('e', 'care', [10, 10, 10])] })[0]), 'level at 10%');
});

test('gapWords names the higher pole and the whole-point difference as displayed', () => {
  const rows = slopeRows(chart);
  assert.equal(gapWords(rows[0], chart.groups), '26 percentage points higher in animal-focused songs');
  assert.equal(gapWords(rows[1], chart.groups), '37 percentage points higher in industry-focused songs');
  assert.equal(gapWords(rows[4], chart.groups), null);
});

// ---- genre signature ------------------------------------------------------------------------------------------
const subj = (code, kind, count, pct, lift) => ({ code, label: code.toUpperCase(), kind, count, pct, lift, examples: [] });
const sig = {
  variant: 'genre-signature',
  genres: [
    { code: 'metal', label: 'Metal', n: 263, subjects: [subj('cows', 'animal', 14, 5.3, 0.5), subj('vivisection', 'industry', 39, 14.8, 1.3), subj('mink', 'animal', 2, 0.8, null), subj('whaling', 'industry', 5, 1.9, 2.5)] },
    { code: 'hip-hop', label: 'Hip-Hop', n: 91, subjects: [] },
  ],
};

test('signatureRows distinctive mode ranks by lift, leaves out a null lift, and scales bar widths to the largest', () => {
  const rows = signatureRows(sig.genres[0], 'lift');
  assert.deepEqual(rows.map((r) => r.code), ['whaling', 'vivisection', 'cows']);
  assert.equal(rows[0].widthPct, 100);
  assert.equal(rows[1].widthPct, 52); // 1.3 / 2.5
  assert.equal(rows[0].liftText, '2.5x the catalogue rate');
  assert.equal(rows[2].liftText, '0.5x the catalogue rate');
});

test('signatureRows frequent mode ranks by count, keeps a null-lift subject, and scales on the share', () => {
  const rows = signatureRows(sig.genres[0], 'freq');
  assert.deepEqual(rows.map((r) => r.code), ['vivisection', 'cows', 'whaling', 'mink']);
  assert.equal(rows[0].widthPct, 100);
  assert.equal(rows[3].liftText, null);
  assert.ok(rows[3].widthPct >= 4); // a bar never vanishes
});

test('signatureRows honours the limit and an empty or missing genre gives no rows', () => {
  assert.equal(signatureRows(sig.genres[0], 'freq', 2).length, 2);
  assert.deepEqual(signatureRows(sig.genres[1], 'lift'), []);
  assert.deepEqual(signatureRows(null, 'lift'), []);
});

test('signatureTable lists every subject of the chosen genre by count with the share and the lift', () => {
  const t = signatureTable(sig, 'metal');
  assert.deepEqual(t.head, ['Animal or industry', 'Kind', 'Songs', 'Share of genre', 'Versus catalogue']);
  assert.deepEqual(t.rows[0], ['VIVISECTION', 'Industry', '39', '15%', '1.3x']);
  assert.deepEqual(t.rows[3], ['MINK', 'Animal', '2', '1%', 'too few songs']);
  assert.deepEqual(signatureTable(sig, 'nope').rows, []);
});

// ---- bipartite flow -------------------------------------------------------------------------------------------
const flow = {
  variant: 'bipartite-flow',
  animals: [{ code: 'dogs', label: 'Dogs', count: 73 }, { code: 'cows', label: 'Cows', count: 120 }, { code: 'cats', label: 'Cats', count: 20 }],
  industries: [{ code: 'viv', label: 'Vivisection', count: 114 }, { code: 'dairy', label: 'Dairy farming', count: 83 }],
  edges: [
    { a: 'dogs', i: 'viv', count: 18, examples: [] },
    { a: 'cows', i: 'dairy', count: 37, examples: [] },
    { a: 'cats', i: 'viv', count: 9, examples: [] },
    { a: 'ghost', i: 'viv', count: 5, examples: [] }, // names an animal that is not listed: no ribbon
  ],
  presets: [{ code: 'dogs', kind: 'animal' }],
};

test('flowLayout puts every node inside the box and draws ribbons only for edges whose two ends are listed', () => {
  const L = flowLayout(flow, { width: 700, height: 300 });
  assert.equal(L.animals.length, 3);
  assert.equal(L.industries.length, 2);
  for (const n of [...L.animals, ...L.industries]) assert.ok(n.y >= 0 && n.y <= 300, `y ${n.y}`);
  assert.ok(L.animals[0].y < L.animals[1].y && L.animals[1].y < L.animals[2].y); // payload order, top to bottom
  assert.equal(L.ribbons.length, 3);
  assert.ok(L.ribbons.every((r) => typeof r.d === 'string' && r.d.startsWith('M ')));
});

test('flowLayout ribbon width grows with the count and never falls under the minimum', () => {
  const L = flowLayout(flow, { width: 700, height: 300 });
  const w = (a) => L.ribbons.find((r) => r.a === a).w;
  assert.ok(w('cows') > w('dogs') && w('dogs') > w('cats'));
  assert.ok(w('cats') >= 1.6);
});

test('flowLayout survives an empty chart', () => {
  const L = flowLayout({}, { width: 700, height: 300 });
  assert.deepEqual([L.animals, L.industries, L.ribbons], [[], [], []]);
});

test('isolate: none lights everything, an animal lights its ribbons and partners, an industry likewise', () => {
  const all = isolate(flow, null);
  assert.equal(all.activeEdges.size, 4);
  assert.equal(all.activeNodes.size, 5);
  const dogs = isolate(flow, { kind: 'animal', code: 'dogs' });
  assert.deepEqual([...dogs.activeEdges], ['dogs|viv']);
  assert.deepEqual([...dogs.activeNodes].sort(), ['dogs', 'viv']);
  const viv = isolate(flow, { kind: 'industry', code: 'viv' });
  assert.deepEqual([...viv.activeEdges].sort(), ['cats|viv', 'dogs|viv', 'ghost|viv']);
  assert.ok(viv.activeNodes.has('cats') && viv.activeNodes.has('viv'));
  assert.equal(isolate(flow, { kind: 'animal', code: 'nobody' }).activeEdges.size, 0);
});

test('flowTable lists every edge by count with names, strongest first', () => {
  const t = flowTable(flow);
  assert.deepEqual(t.head, ['Animal', 'Industry', 'Songs']);
  assert.deepEqual(t.rows[0], ['Cows', 'Dairy farming', '37']);
  assert.deepEqual(t.rows[1], ['Dogs', 'Vivisection', '18']);
  assert.equal(t.rows.length, 3); // the unlisted ghost animal has no name to show
  assert.equal(FLOW_MIN_WIDTH, 560);
});

// ---- world treemap --------------------------------------------------------------------------------------------
const area = (c) => c.w * c.h;
const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

test('squarify tiles the rectangle: areas add up to it, are proportional to value, and cells never overlap', () => {
  const rect = { x: 10, y: 20, w: 400, h: 200 };
  const cells = squarify([{ key: 'a', value: 50 }, { key: 'b', value: 30 }, { key: 'c', value: 15 }, { key: 'd', value: 5 }], rect);
  assert.equal(cells.length, 4);
  assert.ok(Math.abs(cells.reduce((s, c) => s + area(c), 0) - rect.w * rect.h) < 1e-6);
  const by = Object.fromEntries(cells.map((c) => [c.key, c]));
  assert.ok(Math.abs(area(by.a) / (rect.w * rect.h) - 0.5) < 1e-9);
  assert.ok(Math.abs(area(by.d) / (rect.w * rect.h) - 0.05) < 1e-9);
  for (const c of cells) assert.ok(c.x >= rect.x - 1e-9 && c.y >= rect.y - 1e-9 && c.x + c.w <= rect.x + rect.w + 1e-6 && c.y + c.h <= rect.y + rect.h + 1e-6);
  for (let i = 0; i < cells.length; i += 1) for (let j = i + 1; j < cells.length; j += 1) assert.ok(overlap(cells[i], cells[j]) < 1e-6);
});

test('squarify drops values of zero or less, handles one item and no items, and is deterministic', () => {
  const rect = { x: 0, y: 0, w: 100, h: 50 };
  assert.deepEqual(squarify([], rect), []);
  assert.deepEqual(squarify([{ key: 'z', value: 0 }, { key: 'n', value: -3 }], rect), []);
  assert.deepEqual(squarify([{ key: 'only', value: 7 }], rect), [{ key: 'only', x: 0, y: 0, w: 100, h: 50 }]);
  assert.deepEqual(squarify([{ key: 'a', value: 2 }, { key: 'b', value: 2 }, { key: 'c', value: 1 }], rect), squarify([{ key: 'a', value: 2 }, { key: 'b', value: 2 }, { key: 'c', value: 1 }], rect));
  assert.deepEqual(squarify([{ key: 'a', value: 1 }], { x: 0, y: 0, w: 0, h: 50 }), []);
});

const kindData = {
  label: 'Animals', songs: 120,
  worlds: [
    { key: 'farmed', title: 'Farmed animals', songs: 100, pct: 10, children: [
      { code: 'cows', label: 'Cows', count: 60, topGenres: ['Punk'], examples: [] },
      { code: 'pigs', label: 'Pigs', count: 30, topGenres: [], examples: [] },
      { code: 'sheep', label: 'Sheep and Lambs', count: 2, topGenres: [], examples: [] },
    ] },
    { key: 'ocean', title: 'Ocean life', songs: 20, pct: 2, children: [{ code: 'whales', label: 'Whales and Dolphins', count: 20, topGenres: [], examples: [] }] },
    { key: 'empty', title: 'Nothing here', songs: 0, pct: 0, children: [] },
  ],
};

test('treemapLayout lays out the worlds that have songs, each with its own cells inside its block', () => {
  const L = treemapLayout(kindData, { width: 700, height: 400 });
  assert.deepEqual(L.worlds.map((w) => w.key), ['farmed', 'ocean']);
  for (const w of L.worlds) {
    assert.ok(w.x >= 0 && w.y >= 0 && w.x + w.w <= 700 + 1e-6 && w.y + w.h <= 400 + 1e-6);
    for (const c of w.cells) assert.ok(c.x >= w.x - 1e-6 && c.y >= w.y - 1e-6 && c.x + c.w <= w.x + w.w + 1e-6 && c.y + c.h <= w.y + w.h + 1e-6);
  }
  assert.equal(L.worlds[0].cells.length, 3);
  assert.ok(area(L.worlds[0]) > area(L.worlds[1])); // farmed has more mentions
  assert.deepEqual(L.worlds[0].cells.map((c) => c.code), ['cows', 'pigs', 'sheep']);
});

test('treemapLayout hides the label of a cell too small for its text and truncates a long one', () => {
  const L = treemapLayout(kindData, { width: 700, height: 400 });
  const cows = L.worlds[0].cells.find((c) => c.code === 'cows');
  const sheep = L.worlds[0].cells.find((c) => c.code === 'sheep');
  assert.equal(cows.showLabel, true);
  assert.equal(sheep.showLabel, false);
  const tight = treemapLayout({ worlds: [{ key: 'w', title: 'W', songs: 1, pct: null, children: [{ code: 'x', label: 'A very long animal name indeed', count: 5, examples: [] }] }] }, { width: 120, height: 80 });
  const x = tight.worlds[0].cells[0];
  assert.equal(x.showLabel, true);
  assert.ok(x.text.length < 'A very long animal name indeed'.length && x.text.endsWith('…'));
});

test('treemapLayout with nothing to show is empty', () => {
  assert.deepEqual(treemapLayout(null, { width: 700, height: 400 }), { worlds: [] });
  assert.deepEqual(treemapLayout({ worlds: [] }, { width: 700, height: 400 }), { worlds: [] });
});

test('treemapTable lists every group of the chosen kind with its world, songs and share of coded songs', () => {
  const chart = { total: 1000, kinds: { animal: kindData } };
  const t = treemapTable(chart, 'animal');
  assert.deepEqual(t.head, ['Group', 'World', 'Songs', 'Share']);
  assert.deepEqual(t.rows[0], ['Cows', 'Farmed animals', '60', '6%']);
  assert.deepEqual(t.rows[3], ['Whales and Dolphins', 'Ocean life', '20', '2%']);
  assert.equal(t.rows.length, 4);
  assert.deepEqual(treemapTable(chart, 'industry').rows, []);
  assert.equal(treemapTable({ total: 5, kinds: { animal: kindData } }, 'animal').rows[0][3], '–'); // under 10 songs: no share
  assert.equal(TREEMAP_MIN_WIDTH, 560);
});

test('flowLayout on a phone: narrow side columns, wrapped names, taller rows', () => {
  const height = flowHeight(flow, 326);
  const L = flowLayout(flow, { width: 326, height });
  assert.equal(L.narrow, true);
  assert.ok(L.x1 >= 84 && L.x1 <= 112 && L.x2 === 326 - L.x1);
  assert.ok(L.x2 - L.x1 >= 90, 'room for the links between the columns');
  assert.ok(L.animals[1].y - L.animals[0].y >= 40, 'room for a two-line name and its count');
  assert.deepEqual(L.industries[1].lines, ['Dairy farming']);
  assert.ok(height > flowHeight(flow, 700));
  for (const n of [...L.animals, ...L.industries]) assert.ok(n.y >= 0 && n.y <= height);
});

test('flowLayout on a wide screen is unchanged: no wrapped names', () => {
  const L = flowLayout(flow, { width: 700, height: flowHeight(flow, 700) });
  assert.equal(L.narrow, false);
  assert.equal(L.animals[0].lines, undefined);
  assert.equal(flowHeight(flow, 700), flowHeight(flow));
});

test('worldBars lists every named group under its world, biggest first, on one scale', () => {
  const bars = worldBars(kindData);
  assert.deepEqual(bars.map(w => w.key), ['farmed', 'ocean']);
  assert.deepEqual(bars[0].rows.map(r => r.code), ['cows', 'pigs', 'sheep']);
  assert.equal(bars[0].rows[0].widthPct, 100);
  assert.equal(bars[0].rows[1].widthPct, 50);
  assert.equal(bars[1].rows[0].widthPct, 33.3);
  assert.equal(bars[0].rows[2].count, 2);
  assert.ok(bars[0].rows[2].widthPct >= 2, 'a small group is still visible');
  assert.deepEqual(worldBars(null), []);
});
