import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MIN_GROUP_FOR_SENTENCE, MIN_POINT_N,
  yearBounds, filterSongs, computeKpis, genreRanking, median,
} from './dataModel.js';

const song = (o) => ({ id: 1, t: 't', a: 'a', y: 1990, g: 'punk', ha: false, hl: false, tone: null, bpm: null, lufs: null, ...o });

test('thresholds are the documented constants', () => {
  assert.equal(MIN_GROUP_FOR_SENTENCE, 30);
  assert.equal(MIN_POINT_N, 10);
});

test('yearBounds comes from the data and is null when nothing is dated', () => {
  assert.deepEqual(yearBounds([song({ y: 1985 }), song({ y: 2001 }), song({ y: null })]), { min: 1985, max: 2001 });
  assert.equal(yearBounds([song({ y: null })]), null);
  assert.equal(yearBounds([]), null);
});

test('filterSongs: genre, year window, and undated songs drop out only when the window is narrowed', () => {
  const songs = [song({ id: 1, g: 'punk', y: 1990 }), song({ id: 2, g: 'metal', y: 2005 }), song({ id: 3, g: 'punk', y: null })];
  const B = { min: 1990, max: 2005 };
  assert.deepEqual(filterSongs(songs, { pg: '', yf: 1990, yt: 2005 }, B).map(s => s.id), [1, 2, 3]);
  assert.deepEqual(filterSongs(songs, { pg: 'punk', yf: 1990, yt: 2005 }, B).map(s => s.id), [1, 3]);
  assert.deepEqual(filterSongs(songs, { pg: '', yf: 2000, yt: 2005 }, B).map(s => s.id), [2]);
});

test('computeKpis counts songs, songs with a genre, with sound analysis and with lyric coding', () => {
  const k = computeKpis([song({ g: 'punk', ha: true }), song({ g: null, hl: true }), song({ g: 'metal', ha: true, hl: true })]);
  assert.deepEqual(k, { songs: 3, withGenre: 2, audio: 2, lyric: 2 });
});

test('genreRanking is by count, then name', () => {
  const r = genreRanking([song({ g: 'b' }), song({ g: 'a' }), song({ g: 'b' }), song({ g: null })]);
  assert.deepEqual(r, [{ g: 'b', n: 2 }, { g: 'a', n: 1 }]);
});

test('median handles odd, even and empty', () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([1, 2, 3, 4]), 2.5);
  assert.equal(median([]), null);
});
