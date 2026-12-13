import test from 'node:test';
import assert from 'node:assert/strict';
import { animalsPreview, micPreview, overTimePreview, punchcardPreview, soundPreview, themesPreview } from './previewModel.js';

// Two genres across 1985-2024, 6 songs a year each, so every decade and era clears the floor.
function songs() {
  const out = [];
  let id = 1;
  for (let y = 1985; y <= 2024; y += 1) {
    for (let k = 0; k < 6; k += 1) out.push({ id: id++, y, g: k < 4 ? 'rock' : 'folk' });
  }
  return out;
}

test('a dated catalogue gives closed filled paths', () => {
  const { layers } = overTimePreview(songs(), [1985, 2024]);
  assert.ok(layers.length >= 2);
  for (const l of layers) {
    assert.ok(l.key);
    assert.ok(l.d.startsWith('M'), l.d);
    assert.ok(l.d.endsWith('Z'), l.d);
  }
});

test('paths stay inside the box', () => {
  const { layers } = overTimePreview(songs(), [1985, 2024], { w: 320, h: 150 });
  for (const l of layers) {
    for (const n of l.d.match(/-?\d+(\.\d+)?/g).map(Number)) {
      assert.ok(n >= -0.5 && n <= 320.5, `${n} in ${l.d}`);
    }
  }
});

test('no data gives no layers and never throws', () => {
  assert.deepEqual(overTimePreview([], [null, null]), { layers: [] });
  assert.deepEqual(overTimePreview(undefined, undefined), { layers: [] });
  assert.deepEqual(overTimePreview([{ id: 1, y: null, g: 'rock' }], [null, null]), { layers: [] });
});

// Two genres of 12 analysed songs each, with spread-out tempos.
function soundSongs() {
  const out = [];
  let id = 1;
  for (const [g, base] of [['rock', 90], ['folk', 70]]) {
    for (let k = 0; k < 12; k += 1) out.push({ id: id++, g, ha: true, bpm: base + k * 6 });
  }
  return out;
}

test('sound preview gives one dotted path per lane, inside the box', () => {
  const box = { w: 320, h: 150 };
  const { lanes } = soundPreview(soundSongs(), box);
  assert.equal(lanes.length, 2);
  for (const l of lanes) {
    assert.ok(l.key);
    assert.ok(Number.isInteger(l.colourIndex));
    assert.ok(l.d.length > 0);
    assert.ok(l.d.startsWith('M'), l.d);
    assert.match(l.d, /^(M-?\d+(\.\d+)? -?\d+(\.\d+)?h0)+$/, 'only "M x y h0" segments, no separators');
    const nums = l.d.replace(/h0/g, ' ').match(/-?\d+(\.\d+)?/g).map(Number);
    for (let i = 0; i < nums.length; i += 2) {
      assert.ok(nums[i] >= 0 && nums[i] <= box.w, `x ${nums[i]}`);
      assert.ok(nums[i + 1] >= 0 && nums[i + 1] <= box.h, `y ${nums[i + 1]}`);
    }
  }
});

test('sound preview with no audio gives no lanes and is deterministic', () => {
  assert.deepEqual(soundPreview([], {}), { lanes: [] });
  assert.deepEqual(soundPreview(undefined), { lanes: [] });
  assert.deepEqual(soundPreview([{ id: 1, g: 'rock', ha: false, bpm: 100 }]), { lanes: [] });
  assert.deepEqual(soundPreview(soundSongs()), soundPreview(soundSongs()));
});

// ---- Punchcard miniature ----
function punchSongs() {
  const out = [];
  let id = 1;
  const add = (avoc, tone, n) => { for (let k = 0; k < n; k += 1) out.push({ id: id++, ha: true, hl: true, avoc: [avoc], tone }); };
  add('a', 'x', 30); add('a', 'y', 10); add('b', 'x', 10); add('b', 'y', 30);
  return out;
}

test('punchcardPreview draws one dot per cell of the default grid, sized by share of row', () => {
  const { dots } = punchcardPreview(punchSongs(), { w: 320, h: 150 });
  assert.equal(dots.length, 4);
  for (const d of dots) {
    assert.ok(d.x >= 0 && d.x <= 320 && d.y >= 0 && d.y <= 150, `${d.x},${d.y}`);
    assert.ok(d.r > 0 && d.r <= 75);
  }
  const big = dots.reduce((m, d) => (d.r > m.r ? d : m));
  assert.equal(big.r, Math.max(...dots.map(d => d.r)));
  assert.equal(dots.filter(d => d.r === big.r).length, 2); // a x x and b x y share 75%
  assert.equal(dots.filter(d => d.standout).length, 2); // lift 1.5 on the two big cells, 0.5 on the others
});

test('punchcardPreview is empty without eligible songs and never throws', () => {
  assert.deepEqual(punchcardPreview([]), { dots: [] });
  assert.deepEqual(punchcardPreview(undefined), { dots: [] });
  assert.deepEqual(punchcardPreview([{ id: 1, ha: true, hl: true, avoc: ['a'], tone: 'x' }]), { dots: [] });
});

// Three groups of subjects with 3 to 40 songs each, for the Animals & Industries card.
function animalData() {
  const subjects = [['cow', 'farmed', 40], ['pig', 'farmed', 20], ['dog', 'companion', 30], ['cat', 'companion', 8], ['fox', 'wildlife', 12], ['owl', 'wildlife', 3]];
  const labels = { tgt: {}, target_groups: {}, target_group_names: {} };
  const out = [];
  let id = 1;
  for (const [code, group, n] of subjects) {
    labels.target_groups[code] = { kind: 'animal', group };
    for (let i = 0; i < n; i += 1) out.push({ id: id++, hl: true, tgt: [code] });
  }
  return { songs: out, labels };
}

test('animalsPreview draws bubbles inside the picture, the biggest largest, in the group colours', () => {
  const { songs: s, labels } = animalData();
  const { bubbles } = animalsPreview(s, labels, { w: 320, h: 150 });
  assert.equal(bubbles.length, 6);
  assert.ok(bubbles.length <= 12);
  for (const b of bubbles) {
    assert.ok(b.x - b.r >= 0 && b.x + b.r <= 320, 'x inside');
    assert.ok(b.y - b.r >= 0 && b.y + b.r <= 150, 'y inside');
  }
  const biggest = bubbles.reduce((m, b) => (b.r > m.r ? b : m));
  assert.equal(bubbles.indexOf(biggest), 0);
  assert.deepEqual([...new Set(bubbles.map(b => b.colourIndex))].sort(), [0, 2, 5]);
  assert.deepEqual(animalsPreview(s, labels), animalsPreview(s, labels));
});

test('animalsPreview with no data, no labels or no groups draws nothing and does not throw', () => {
  assert.deepEqual(animalsPreview([], { target_groups: {} }), { bubbles: [] });
  assert.deepEqual(animalsPreview(undefined, undefined), { bubbles: [] });
  assert.deepEqual(animalsPreview(animalData().songs, {}), { bubbles: [] });
});

// Three voices: A 20 songs all Outrage, B 12 songs all Grief, C 11 songs split, so A x Outrage and B x Grief stand out.
function micSongs() {
  const out = [];
  let id = 1;
  const add = (n, persp, emo) => { for (let i = 0; i < n; i += 1) out.push({ id: id++, hl: true, persp, emo: [...emo] }); };
  add(20, 'A', ['OUTRAGE']);
  add(12, 'B', ['GRIEF']);
  add(6, 'C', ['OUTRAGE']);
  add(5, 'C', ['GRIEF']);
  return out;
}

test('micPreview draws a row per voice with a bar and dots inside the box', () => {
  const { rows } = micPreview(micSongs(), { w: 320, h: 150 });
  assert.equal(rows.length, 3);
  for (const row of rows) {
    assert.ok(row.bar > 0 && row.bar <= 70, String(row.bar));
    assert.ok(row.y >= 0 && row.y <= 150);
    assert.ok(row.dots.length > 0);
    for (const d of row.dots) {
      assert.ok(d.r > 0 && d.x - d.r >= 0 && d.x + d.r <= 320, JSON.stringify(d));
      assert.ok(row.y - d.r >= 0 && row.y + d.r <= 150, JSON.stringify(d));
    }
  }
});

test('micPreview: the first (biggest) row has the longest bar and a standout dot is flagged', () => {
  const { rows } = micPreview(micSongs());
  assert.equal(rows[0].bar, Math.max(...rows.map(r => r.bar)));
  assert.ok(rows.some(r => r.dots.some(d => d.standout)));
  assert.deepEqual(micPreview(micSongs()), micPreview(micSongs()));
});

test('micPreview draws at most seven rows', () => {
  const many = [];
  let id = 1;
  for (let v = 0; v < 9; v += 1) for (let i = 0; i < 10 + v; i += 1) many.push({ id: id++, hl: true, persp: `V${v}`, emo: [i % 2 ? 'GRIEF' : 'OUTRAGE'] });
  assert.equal(micPreview(many).rows.length, 7);
});

test('micPreview is empty (and does not throw) with too few voices', () => {
  assert.deepEqual(micPreview([]), { rows: [] });
  assert.deepEqual(micPreview(undefined), { rows: [] });
  const one = [];
  for (let i = 0; i < 15; i += 1) one.push({ id: i + 1, hl: true, persp: 'A', emo: ['GRIEF'] });
  assert.deepEqual(micPreview(one), { rows: [] });
});

// Themes fixture: a (40 songs), b (50), c (60); a+b share 30 songs (stands out), b+c share 20 (does not).
const themeSongs = () => {
  const out = [];
  let id = 1;
  const add = (n, thm) => { for (let i = 0; i < n; i += 1) out.push({ id: id++, hl: true, thm }); };
  add(30, ['a', 'b']); add(10, ['a']); add(20, ['b', 'c']); add(40, ['c']);
  return out;
};
const themeLabels = { thm: { a: 'A', b: 'B', c: 'C' }, thm_group: { a: 'f1', b: 'f1', c: 'f2' }, thm_group_names: { f1: 'Family one', f2: 'Family two' } };

test('themesPreview draws every idea on a line, inside the box including radii', () => {
  const { dots } = themesPreview(themeSongs(), themeLabels, { w: 320, h: 150 });
  assert.equal(dots.length, 3);
  for (const d of dots) {
    assert.ok(d.r >= 2 && d.r <= 5);
    assert.ok(d.x - d.r >= 0 && d.x + d.r <= 320);
    assert.ok(d.y - d.r >= 0 && d.y + d.r <= 150);
    assert.equal(d.y, 105);
  }
  assert.ok(dots[0].x < dots[1].x && dots[1].x < dots[2].x);
});

test('themesPreview draws only the standout arcs, inside the box', () => {
  const { arcs } = themesPreview(themeSongs(), themeLabels, { w: 320, h: 150 });
  assert.equal(arcs.length, 1);
  const m = /^M ([\d.]+),([\d.]+) A ([\d.]+),([\d.]+) 0 0,1 ([\d.]+),([\d.]+)$/.exec(arcs[0].d);
  assert.ok(m, arcs[0].d);
  const [x1, y1, rx, ry, x2, y2] = m.slice(1).map(Number);
  assert.ok(x1 >= 0 && x2 <= 320 && x1 < x2);
  assert.equal(y1, y2);
  assert.ok(y1 - ry - arcs[0].sw / 2 >= 0);
  assert.ok(rx > 0 && ry > 0);
  assert.ok(arcs[0].sw >= 1 && arcs[0].sw <= 3);
});

test('themesPreview colours a dot by its family and is deterministic', () => {
  const { dots } = themesPreview(themeSongs(), themeLabels);
  assert.deepEqual(dots.map(d => d.colourIndex), [0, 0, 1]);
  assert.deepEqual(themesPreview(themeSongs(), themeLabels), themesPreview(themeSongs(), themeLabels));
});

test('themesPreview is empty (and does not throw) with too few ideas', () => {
  assert.deepEqual(themesPreview([]), { dots: [], arcs: [] });
  assert.deepEqual(themesPreview(undefined), { dots: [], arcs: [] });
  const one = [];
  for (let i = 0; i < 20; i += 1) one.push({ id: i + 1, hl: true, thm: ['a'] });
  assert.deepEqual(themesPreview(one, undefined), { dots: [], arcs: [] });
});
