import test from 'node:test';
import assert from 'node:assert/strict';
import { drawerWidthFor, cloudWidthFor, computeSectors, layoutWords, placeWords } from './wordsLayout.js';

const measure = (t, size) => ({ w: t.length * size * 0.55 + 7, h: size * 1.12 + 4 });

const LIVE_TYPES = ['ANIMALS', 'PLACES', 'HARM', 'FOOD', 'NATURE', 'ETHICS', 'EMOTION', 'ACTION'];
const LIVE_SIZES = [63, 47, 43, 57, 45, 47, 38, 29]; // the live per-type word counts

function makeTypes(keys) {
  return keys.map((key) => ({ key, label: key[0] + key.slice(1).toLowerCase(), color: '#cccccc' }));
}
// Unique, deterministic names 3-8 letters long (the live vocabulary averages 5.8 letters, max 14), so the
// text widths, and with them the crowding, are realistic.
function makeWords(keys, sizes) {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const name = (k, i) => {
    const base = String.fromCharCode(97 + k) + String.fromCharCode(97 + Math.floor(i / 26)) + String.fromCharCode(97 + (i % 26));
    return base + 'e'.repeat(Math.floor(rnd() * 6));
  };
  const out = [];
  keys.forEach((key, k) => {
    for (let i = 0; i < sizes[k]; i++) {
      out.push({ w: name(k, i), type: key, tx: rnd() * 2 - 1, ty: rnd() * 2 - 1, activeCount: 1 + Math.floor(rnd() ** 3 * 329) });
    }
  });
  return out;
}
const live = { types: makeTypes(LIVE_TYPES), words: makeWords(LIVE_TYPES, LIVE_SIZES) };

const run = (over = {}) => layoutWords({
  words: live.words, types: live.types, stageW: 1440, stageH: 900, drawerOpen: false, selected: new Set(), measure, ...over,
});

function assertClean(res, words) {
  const sectorOf = new Map(res.sectors.map((s) => [s.key, s]));
  const typeOf = new Map(words.map((w) => [w.w, w.type]));
  const rows = [...res.targets.entries()].map(([w, t]) => ({ w, ...t, key: typeOf.get(w) }));
  for (const t of rows) {
    const s = sectorOf.get(t.key);
    assert.ok(t.x - t.w / 2 >= 16 - 1e-6 && t.x + t.w / 2 <= res.cloudW - 16 + 1e-6, `${t.w} inside the cloud width`);
    assert.ok(t.y - t.h / 2 >= 46 - 1e-6, `${t.w} below the top margin`);
    assert.ok(Math.hypot((t.x - s.cx) / s.eyeRx, (t.y - s.cy) / s.eyeRy) >= 1 - 1e-9, `${t.w} stays out of the open centre`);
  }
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      const a = rows[i]; const b = rows[j];
      if (a.key !== b.key) continue;
      const overlap = Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
      assert.ok(!overlap, `${a.w} and ${b.w} overlap`);
    }
  }
}

test('drawer and cloud widths', () => {
  assert.equal(drawerWidthFor(800), 0);
  assert.equal(drawerWidthFor(1440), 374);
  assert.equal(drawerWidthFor(1600), 375);
  assert.equal(drawerWidthFor(900), 300);
  assert.equal(cloudWidthFor(1440, true), 1066);
  assert.equal(cloudWidthFor(1440, false), 1440);
  assert.equal(cloudWidthFor(800, true), 800, 'a narrow screen does not shift the cloud');
  assert.equal(cloudWidthFor(100, false), 320, 'never narrower than 320');
});

test('the live-sized vocabulary lays out cleanly at 1440x900, drawer closed', () => {
  const res = run();
  assert.equal(res.unplaced, 0);
  assert.equal(res.targets.size, live.words.length);
  assertClean(res, live.words);
});

test('and with the drawer open the cloud shrinks and every word still fits inside it', () => {
  const res = run({ drawerOpen: true });
  assert.equal(res.cloudW, 1066);
  assert.equal(res.unplaced, 0);
  assertClean(res, live.words);
});

test('words with no active songs get no target; selected words are fully opaque', () => {
  const words = live.words.map((w, i) => (i === 0 ? { ...w, activeCount: 0 } : w));
  const res = run({ words, selected: new Set([words[1].w]) });
  assert.equal(res.targets.has(words[0].w), false);
  assert.equal(res.targets.get(words[1].w).alpha, 1);
});

test('five and nine types lay out too, with at most one flank heading per side', () => {
  for (const n of [5, 9]) {
    const keys = Array.from({ length: n }, (_, i) => `T${i}`);
    const words = makeWords(keys, keys.map(() => 40));
    const res = layoutWords({ words, types: makeTypes(keys), stageW: 1440, stageH: 900, drawerOpen: false, selected: new Set(), measure });
    assert.equal(res.unplaced, 0, `${n} types`);
    assert.ok(res.sectors.filter((s) => s.headAlign === 'left').length <= 1);
    assert.ok(res.sectors.filter((s) => s.headAlign === 'right').length <= 1);
    assertClean(res, words);
  }
});

test('the eight-type flank headings are the left and right islands', () => {
  const sectors = computeSectors({ cloudW: 1440, stageH: 900, types: live.types });
  assert.equal(sectors[6].headAlign, 'left');
  assert.equal(sectors[2].headAlign, 'right');
  assert.equal(sectors[0].headAlign, 'center');
});

test('an empty island is fine', () => {
  const keys = ['ANIMALS', 'HARM', 'FOOD'];
  const words = makeWords(keys, [30, 30, 30]);
  const res = layoutWords({ words, types: live.types, stageW: 1440, stageH: 900, drawerOpen: false, selected: new Set(), measure });
  assert.equal(res.sectors.filter((s) => s.activeWordsCount === 0).length, 5);
  assert.equal(res.targets.size, 90);
});

test('a zero, tiny or NaN stage gives finite positions and terminates', () => {
  for (const [stageW, stageH] of [[0, 0], [10, 10], [NaN, NaN]]) {
    const res = run({ stageW, stageH });
    for (const t of res.targets.values()) {
      assert.ok(Number.isFinite(t.x) && Number.isFinite(t.y) && Number.isFinite(t.size), `${stageW}x${stageH}`);
    }
  }
});

test('a crowded stage steps the font scale down, and fellThrough marks exactly the unplaced words', () => {
  const res = run({ stageW: 1024, stageH: 640 });
  assert.ok(res.fontScale < 1, 'a 1024x640 stage needs a smaller font to fit more words');
  assert.equal([...res.targets.values()].filter((t) => t.fellThrough).length, res.unplaced);
  assert.equal(run().fontScale, 1, 'a roomy stage keeps the full font');
});

test('below 820px the least-used words are dropped island by island until everything fits', () => {
  const res = run({ stageW: 390, stageH: 720 });
  assert.equal(res.unplaced, 0);
  assert.ok(Number.isInteger(res.capPerIsland) && res.capPerIsland >= 3, 'a per-island cap was applied');
  assert.ok(res.targets.size < live.words.length);
  assert.ok(res.targets.size <= res.capPerIsland * live.types.length);
  // the survivors are each island's most-used words
  const kept = [...res.targets.keys()];
  for (const key of LIVE_TYPES) {
    const ofType = live.words.filter((w) => w.type === key).sort((a, b) => b.activeCount - a.activeCount);
    const shown = ofType.filter((w) => res.targets.has(w.w));
    assert.ok(shown.length <= res.capPerIsland);
    if (shown.length) assert.ok(shown.every((w) => w.activeCount >= ofType[shown.length - 1].activeCount));
  }
  assert.ok(kept.length > 0);
});

test('a selected word is kept even when it is below the cap, and wide stages are never capped', () => {
  const low = live.words.filter((w) => w.type === 'ANIMALS').sort((a, b) => a.activeCount - b.activeCount)[0];
  const res = run({ stageW: 390, stageH: 720, selected: new Set([low.w]) });
  assert.ok(res.targets.has(low.w));
  assert.equal(run().capPerIsland, null);
  assert.equal(run({ stageW: 1024, stageH: 640 }).capPerIsland, null);
});

test('informational: unplaced words at smaller stages', () => {
  for (const [w, h] of [[1024, 640], [390, 640]]) {
    const res = run({ stageW: w, stageH: h });
    console.log(`unplaced at ${w}x${h}: ${res.unplaced} of ${res.targets.size}`);
    assert.ok(Number.isInteger(res.unplaced));
  }
});

test('no word sits inside ANY island heading box, including a neighbour\'s flank heading (narrow stages are cramped)', () => {
  for (const [stageW, stageH] of [[390, 640], [600, 700], [768, 800], [1440, 900]]) {
    const res = run({ stageW, stageH });
    for (const [word, t] of res.targets) {
      for (const s of res.sectors) {
        const inBox = Math.abs(t.x - s.headBoxCx) < t.w / 2 + 95 && Math.abs(t.y - s.headY) < t.h / 2 + 20;
        assert.ok(!inBox, `${word} at ${stageW}x${stageH} overlaps the ${s.key} heading`);
      }
    }
  }
});

test('placeWords with failFast stops at the first word that does not fit; without it every word is attempted', () => {
  const dims = { cloudW: 500, stageH: 500 };
  const sectors = computeSectors({ ...dims, types: live.types.slice(0, 2) });
  const mk = () => Array.from({ length: 40 }, (_, i) => ({ word: 'w' + i, tIdx: 0, x: sectors[0].cx, y: sectors[0].cy - 100, w: 160, h: 40, activeCount: 40 - i }));
  const quick = placeWords(mk(), sectors, dims, 5, 3, { failFast: true });
  assert.equal(quick.unplaced, 1, 'stops after the first unplaced word');
  assert.ok(quick.placed.length < 40, 'did not go on to place the rest');
  const full = placeWords(mk(), sectors, dims, 5, 3);
  assert.equal(full.placed.length, 40);
  assert.ok(full.unplaced > 1, 'the full run counts every word that does not fit');
});
