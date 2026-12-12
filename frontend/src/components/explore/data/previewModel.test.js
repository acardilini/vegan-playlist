import test from 'node:test';
import assert from 'node:assert/strict';
import { animalsPreview, overTimePreview, punchcardPreview, soundPreview } from './previewModel.js';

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
