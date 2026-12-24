import test from 'node:test';
import assert from 'node:assert/strict';
import { MIN_N, MIN_CHART_WIDTH, share, countSongsBy, rankKeys, topCodes, isNarrow, wrapWords } from './lensCommon.js';

test('the floors are the spec values', () => {
  assert.equal(MIN_N, 10);
  assert.equal(MIN_CHART_WIDTH, 560);
});

test('share is count over n, and 0 when n is 0', () => {
  assert.equal(share(3, 12), 0.25);
  assert.equal(share(1, 0), 0);
});

test('countSongsBy counts a song once per distinct code it carries', () => {
  const songs = [{ v: ['a', 'a', 'b'] }, { v: ['b'] }, { v: [] }];
  const counts = countSongsBy(songs, s => s.v);
  assert.equal(counts.get('a'), 1);
  assert.equal(counts.get('b'), 2);
  assert.equal(counts.size, 2);
});

test('countSongsBy tolerates a song with no value list', () => {
  const counts = countSongsBy([{ v: null }, { v: undefined }, { v: ['x'] }], s => s.v);
  assert.deepEqual([...counts], [['x', 1]]);
});

test('rankKeys orders by count desc then key asc, ranks 1-based', () => {
  const out = rankKeys({ b: 2, a: 2, c: 5 }, ['a', 'b', 'c']);
  assert.deepEqual(out, [
    { key: 'c', count: 5, rank: 1 },
    { key: 'a', count: 2, rank: 2 },
    { key: 'b', count: 2, rank: 3 },
  ]);
});

test('rankKeys accepts a Map and counts a missing key as 0', () => {
  const out = rankKeys(new Map([['x', 3]]), ['y', 'x']);
  assert.deepEqual(out, [
    { key: 'x', count: 3, rank: 1 },
    { key: 'y', count: 0, rank: 2 },
  ]);
});

test('topCodes returns at most k codes in rank order', () => {
  const counts = new Map([['b', 2], ['a', 2], ['c', 5], ['d', 1]]);
  assert.deepEqual(topCodes(counts, 2), ['c', 'a']);
  assert.deepEqual(topCodes(counts, 10), ['c', 'a', 'b', 'd']);
  assert.deepEqual(topCodes(counts, 0), []);
});

test('isNarrow is true only for a measured width below the floor', () => {
  assert.equal(isNarrow(559), true);
  assert.equal(isNarrow(560), false);
  assert.equal(isNarrow(0), false);
  assert.equal(isNarrow(undefined), false);
  assert.equal(isNarrow('300'), false);
  assert.equal(isNarrow(NaN), false);
});

test('wrapWords fills up to two lines and cuts what still does not fit', () => {
  assert.deepEqual(wrapWords('Cows', 12), ['Cows']);
  assert.deepEqual(wrapWords('Whales & Dolphins', 12), ['Whales &', 'Dolphins']);
  assert.deepEqual(wrapWords('Fish and Marine Life Everywhere', 10), ['Fish and', 'Marine…']);
  assert.deepEqual(wrapWords('Pharmaceutical', 8), ['Pharmac…']);
  assert.deepEqual(wrapWords('', 8), ['']);
});
