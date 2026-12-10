import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUMP_SLOTS, STREAM_SLOTS, OTHER, seriesKeys, colourFor, activeFocus, bumpTarget, readBump, streamTarget, readStream,
  linePath, areaPath, layerAt, decadeIndexForEra, pickEra, spreadX, indexAtX,
} from './overTimeGeometry.js';
import { buildOverTime, streamLayout } from './overTimeModel.js';

let nextId = 1;
const song = (o) => ({ id: nextId++, t: 't', a: 'a', y: 1990, g: 'p', ha: false, hl: false, tone: null, avoc: [], ...o });
const many = (n, o) => Array.from({ length: n }, () => song(o));

const genreSongs = [
  ...many(12, { y: 1991, g: 'p' }), ...many(5, { y: 1992, g: 'm' }),
  ...many(4, { y: 2001, g: 'p' }), ...many(9, { y: 2002, g: 'm' }), ...many(2, { y: 2003, g: 'x' }),
];
const model = buildOverTime(genreSongs, { track: 'genre', years: [1990, 2004] });

test('series keys add Other only for a single-valued track; colours are slot tokens', () => {
  assert.deepEqual(seriesKeys(model), ['p', 'm', 'x', OTHER]);
  const voice = buildOverTime([song({ ha: true, avoc: ['a', 'b'] })], { track: 'voice', years: [1990, 1990] });
  assert.deepEqual(seriesKeys(voice), ['a', 'b']);
  assert.equal(colourFor(model, 'p'), 'var(--explore-cat-1)');
  assert.equal(colourFor(model, 'x'), 'var(--explore-cat-3)');
  assert.equal(colourFor(model, OTHER), 'var(--explore-not-coded)');
  assert.deepEqual(seriesKeys(null), []);
});

test('a focus outside the current series is ignored', () => {
  assert.equal(activeFocus(model, 'p'), 'p');
  assert.equal(activeFocus(model, OTHER), OTHER);
  assert.equal(activeFocus(model, 'zzz'), null);
  assert.equal(activeFocus(model, null), null);
});

test('bump target: rank fractions per slot and decade, then opacities that dim all but the focus', () => {
  const D = model.decades.length;
  assert.equal(D, 2);
  const v = bumpTarget(model, null);
  assert.equal(v.length, BUMP_SLOTS * D + BUMP_SLOTS);
  const { ys, op } = readBump(v, D);
  // 1990s: p #1 (12), m #2 (5), x #3 (0). 2000s: m #1 (9), p #2 (4), x #3 (2).
  assert.deepEqual(ys[0], [0, 0.5]);
  assert.deepEqual(ys[1], [0.5, 0]);
  assert.deepEqual(ys[2], [1, 1]);
  assert.deepEqual(ys[3], [1, 1]);
  assert.deepEqual(op, [0.95, 0.95, 0.95, 0, 0, 0]);
  const dimmed = readBump(bumpTarget(model, 'm'), D).op;
  assert.deepEqual(dimmed.slice(0, 3), [0.2, 0.95, 0.2]);
  assert.deepEqual(readBump(bumpTarget(model, 'zzz'), D).op.slice(0, 3), [0.95, 0.95, 0.95]);
});

test('bump target keeps the opacities first, so they line up when the decade count changes', () => {
  const one = buildOverTime([...many(12, { y: 1991, g: 'p' }), ...many(11, { y: 2001, g: 'm' })], { track: 'genre', years: [1990, 2004] });
  const three = buildOverTime([...many(12, { y: 1981, g: 'p' }), ...many(12, { y: 1991, g: 'p' }), ...many(11, { y: 2001, g: 'm' })], { track: 'genre', years: [1980, 2004] });
  assert.equal(one.decades.length, 2);
  assert.equal(three.decades.length, 3);
  const a = bumpTarget(one, null);
  const b = bumpTarget(three, null);
  assert.deepEqual(a.slice(0, BUMP_SLOTS), [0.95, 0.95, 0, 0, 0, 0]);
  assert.deepEqual(b.slice(0, BUMP_SLOTS), [0.95, 0.95, 0, 0, 0, 0]);
  assert.deepEqual(readBump(b, 3).op, b.slice(0, BUMP_SLOTS));
  assert.deepEqual(readBump(b, 3).ys[0], [0, 0, 1]);
});

test('stream target spans every era, leaves out absent eras as NaN and collapses unused slots', () => {
  const E = model.eras.length;
  const shareLayout = streamLayout(model, 'share');
  const v = streamTarget(model, shareLayout, OTHER);
  assert.equal(v.length, 2 * STREAM_SLOTS * E + STREAM_SLOTS);
  const { lo, hi, op } = readStream(v, E);
  const missing = model.eras.findIndex(e => e.n < 10);
  assert.ok(missing >= 0);
  assert.ok(Number.isNaN(lo[0][missing]));
  const present = shareLayout.eraIdx[0];
  assert.equal(lo[0][present], 0);
  assert.equal(hi[3][present], 1);
  assert.equal(lo[6][present], 1);
  assert.equal(hi[6][present], 1);
  assert.deepEqual(op, [0.16, 0.16, 0.16, 0.86, 0, 0, 0]);
});

test('stream target with no model or layout is all collapsed and invisible', () => {
  const v = streamTarget(null, null, null);
  assert.deepEqual(v, Array(STREAM_SLOTS).fill(0));
});

test('paths: smooth line, closed area, non-finite points skipped, too few points draw nothing', () => {
  assert.equal(linePath([0, 10], [5, 15]), 'M0.0,5.0 C5.0,5.0 5.0,15.0 10.0,15.0');
  assert.equal(linePath([0], [1]), '');
  assert.equal(linePath([0, 10, 20], [NaN, 1, 2]), 'M10.0,1.0 C15.0,1.0 15.0,2.0 20.0,2.0');
  const a = areaPath([0, 10], [0, 0], [5, 5]);
  assert.ok(a.startsWith('M0.0,0.0'));
  assert.ok(a.includes(' L10.0,5.0'));
  assert.ok(a.endsWith(' Z'));
  assert.equal(areaPath([0, 10], [0, NaN], [1, 1]), '');
});

test('layerAt finds the layer under a height fraction in an era', () => {
  const layout = { eraIdx: [0, 2], layers: [{ key: 'a', lo: [0, 0], hi: [0.4, 0.5] }, { key: 'b', lo: [0.4, 0.5], hi: [1, 1] }] };
  assert.equal(layerAt(layout, 0, 0.2), 'a');
  assert.equal(layerAt(layout, 2, 0.7), 'b');
  assert.equal(layerAt(layout, 1, 0.2), null);
  assert.equal(layerAt(null, 0, 0.2), null);
});

test('an era maps to the plotted decade it starts in', () => {
  const decades = [{ decade: 1970 }, { decade: 1990 }];
  assert.equal(decadeIndexForEra(decades, { from: null, to: 1979 }), 0);
  assert.equal(decadeIndexForEra(decades, { from: 1995, to: 1999 }), 1);
  assert.equal(decadeIndexForEra(decades, { from: 1980, to: 1984 }), -1);
  assert.equal(decadeIndexForEra(decades, null), -1);
});

test('pickEra: requested when in range, else the third from the end, never negative', () => {
  assert.equal(pickEra(11, 4), 4);
  assert.equal(pickEra(11, null), 8);
  assert.equal(pickEra(11, 11), 8);
  assert.equal(pickEra(11, 99), 8);
  assert.equal(pickEra(2, null), 0);
  assert.equal(pickEra(0, 3), -1);
});

test('spreadX and indexAtX agree, and a lone item sits in the middle', () => {
  assert.equal(spreadX(0, 5, 10, 100), 10);
  assert.equal(spreadX(4, 5, 10, 100), 110);
  assert.equal(spreadX(0, 1, 10, 100), 60);
  assert.equal(indexAtX(spreadX(3, 5, 10, 100), 5, 10, 100), 3);
  assert.equal(indexAtX(-50, 5, 10, 100), 0);
  assert.equal(indexAtX(500, 5, 10, 100), 4);
  assert.equal(indexAtX(42, 1, 10, 100), 0);
});
