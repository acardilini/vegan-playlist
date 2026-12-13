import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPARISONS, DEFAULT_CMP, ROW_MAX, COL_MAX, MIC_STACK_W, SIZE_REFS, buildMic, micDotRadius,
} from './micModel.js';

let nextId = 1;
const song = (over = {}) => ({
  id: nextId++, hl: true, ha: true, persp: 'CRITIC', emo: [], avoc: [], g: 'rock', bpm: null, lufs: null, ...over,
});
const many = (n, over) => Array.from({ length: n }, () => song(over));

// Critic 30 (rock / OUTRAGE), Activist 20 (punk / DEFIANCE), Storyteller 12 (folk / GRIEF), Tiny 9.
function fixture() {
  return [
    ...many(30, { persp: 'CRITIC', emo: ['OUTRAGE'], avoc: ['RAW_SHOUTED'], g: 'rock', bpm: 140, lufs: -8 }),
    ...many(20, { persp: 'ACTIVIST', emo: ['DEFIANCE', 'OUTRAGE'], avoc: ['GANG_CHANT'], g: 'punk', bpm: 160, lufs: -7 }),
    ...many(12, { persp: 'STORY', emo: ['GRIEF'], avoc: ['CLEAN_MELODIC'], g: 'folk', bpm: 100, lufs: -12 }),
    ...many(9, { persp: 'TINY', emo: ['GRIEF'], avoc: ['CLEAN_MELODIC'], g: 'folk' }),
    ...many(4, { hl: false, persp: 'CRITIC', emo: ['OUTRAGE'] }),
    ...many(3, { persp: null, emo: ['GRIEF'] }),
  ];
}

test('exports the comparisons and constants', () => {
  assert.deepEqual(COMPARISONS, [{ id: 'emo', label: 'Emotions' }, { id: 'avoc', label: 'Vocal delivery' }, { id: 'g', label: 'Genres' }]);
  assert.equal(DEFAULT_CMP, 'emo');
  assert.equal(ROW_MAX, 7);
  assert.equal(COL_MAX, 7);
  assert.equal(MIC_STACK_W, 760);
  assert.deepEqual(SIZE_REFS, [0.1, 0.4, 0.8]);
});

test('voices are the 10+ voices ordered by count, small ones are chips', () => {
  const m = buildMic(fixture(), { cmp: 'emo' });
  assert.deepEqual(m.voices.map((v) => [v.code, v.n]), [['CRITIC', 30], ['ACTIVIST', 20], ['STORY', 12]]);
  assert.deepEqual(m.small.map((v) => [v.code, v.n]), [['TINY', 9]]);
  assert.equal(m.small[0].songs.length, 9);
  assert.equal(m.lyricSongs, 71);
  assert.equal(m.cmpLabel, 'Emotions');
});

test('the voice list and order are the same for every comparison', () => {
  const songs = fixture();
  const lists = ['emo', 'avoc', 'g'].map((cmp) => buildMic(songs, { cmp }).voices.map((v) => v.code));
  assert.deepEqual(lists[0], lists[1]);
  assert.deepEqual(lists[0], lists[2]);
});

test('share is of all lyric songs with a perspective, small voices included', () => {
  const m = buildMic(fixture(), { cmp: 'emo' });
  assert.ok(Math.abs(m.voices[0].share - 30 / 71) < 1e-12);
});

test('a song counts once per voice, and only lyric-coded songs count', () => {
  const m = buildMic([...many(10, { persp: 'A', emo: ['X', 'X'] }), ...many(5, { persp: 'A', hl: false })], { cmp: 'emo' });
  assert.equal(m.voices[0].n, 10);
  assert.equal(m.lyricSongs, 10);
});

test('cells carry the share of the voice and the standout flag', () => {
  const m = buildMic(fixture(), { cmp: 'emo' });
  const activist = m.voices.find((v) => v.code === 'ACTIVIST');
  assert.equal(activist.denom, 20);
  const defiance = activist.cells.find((c) => c.colKey === 'DEFIANCE');
  assert.equal(defiance.n, 20);
  assert.equal(defiance.pct, 1);
  assert.equal(typeof defiance.standout, 'boolean');
  assert.ok(m.cols.length <= COL_MAX);
  assert.deepEqual(activist.cells.map((c) => c.c), [...activist.cells.map((c) => c.c)].sort((a, b) => a - b));
});

test('vocal delivery counts only songs with audio analysis', () => {
  const songs = [
    ...many(10, { persp: 'A', ha: true, avoc: ['RAW_SHOUTED'], bpm: 120, lufs: -9 }),
    ...many(10, { persp: 'A', ha: false, avoc: [] }),
  ];
  const m = buildMic(songs, { cmp: 'avoc' });
  assert.equal(m.voices[0].n, 20);
  assert.equal(m.voices[0].denom, 10);
  assert.equal(m.voices[0].audioN, 10);
  assert.equal(m.audioSongs, 10);
  assert.equal(m.voices[0].cells[0].pct, 1);
});

test('a voice with too few audio songs is still listed, with empty cells and no sound', () => {
  const songs = [...many(6, { persp: 'A', ha: true, avoc: ['RAW_SHOUTED'], bpm: 120, lufs: -9 }), ...many(6, { persp: 'A', ha: false }), ...many(12, { persp: 'B', ha: true, avoc: ['RAW_SHOUTED'], bpm: 100, lufs: -9 })];
  const m = buildMic(songs, { cmp: 'avoc' });
  const a = m.voices.find((v) => v.code === 'A');
  assert.ok(a);
  assert.deepEqual(a.cells, []);
  assert.equal(a.denom, 0);
  assert.equal(a.medBpm, null);
  assert.equal(a.medLufs, null);
});

test('medians are exact and need 10 audio values', () => {
  const bpms = [100, 100, 100, 100, 100, 120, 140, 140, 140, 140, 140];
  const songs = bpms.map((bpm, i) => song({ persp: 'A', bpm, lufs: -10 - i }));
  const m = buildMic(songs, { cmp: 'emo' });
  assert.equal(m.voices[0].medBpm, 120);
  assert.equal(m.voices[0].medLufs, -15);
  const few = buildMic([...many(9, { persp: 'B', bpm: 120, lufs: -9 }), song({ persp: 'B', bpm: null, lufs: null })], { cmp: 'emo' });
  assert.equal(few.voices[0].medBpm, null);
  assert.equal(few.voices[0].medLufs, null);
  const noAudio = buildMic(many(12, { persp: 'C', ha: false, bpm: 120, lufs: -9 }), { cmp: 'emo' });
  assert.equal(noAudio.voices[0].medBpm, null);
});

test('at most seven columns, the commonest first, and at most seven voices', () => {
  const songs = [];
  for (let e = 0; e < 9; e += 1) songs.push(...many(10 + e, { persp: 'A', emo: [`E${e}`] }));
  for (let v = 0; v < 9; v += 1) songs.push(...many(10 + v, { persp: `V${v}`, emo: ['E0'] }));
  const m = buildMic(songs, { cmp: 'emo' });
  assert.equal(m.cols.length, 7);
  assert.equal(m.cols[0].key, 'E0');
  assert.ok(m.voices.length <= ROW_MAX);
});

test('an unknown comparison behaves as emotions', () => {
  const m = buildMic(fixture(), { cmp: 'bogus' });
  assert.equal(m.cmp, 'emo');
  assert.equal(buildMic(fixture(), {}).cmp, 'emo');
  assert.equal(buildMic(fixture()).cmp, 'emo');
});

test('micDotRadius', () => {
  assert.equal(micDotRadius(0), 1.5);
  assert.equal(micDotRadius(-1), 1.5);
  assert.equal(micDotRadius(NaN), 1.5);
  assert.equal(micDotRadius(0.01), 3);
  assert.ok(Math.abs(micDotRadius(0.4) - Math.sqrt(0.4) * 16) < 1e-12);
  assert.equal(micDotRadius(1), 16);
});

test('empty, malformed and perspective-less input never throws', () => {
  for (const s of [[], undefined, null, 'x', [null, undefined], many(5, { persp: null }), many(3, { persp: 'A' })]) {
    const m = buildMic(s, { cmp: 'emo' });
    assert.ok(Array.isArray(m.voices) && Array.isArray(m.small));
    assert.equal(m.voices.length, 0);
  }
  assert.equal(buildMic([], {}).lyricSongs, 0);
  assert.equal(buildMic(many(3, { persp: 'A' }), {}).small[0].n, 3);
});

test('deterministic and independent of input order', () => {
  const songs = fixture();
  const a = buildMic(songs, { cmp: 'g' });
  const b = buildMic([...songs].reverse(), { cmp: 'g' });
  assert.deepEqual(a.voices.map((v) => [v.code, v.n, v.cells.map((c) => [c.colKey, c.n])]), b.voices.map((v) => [v.code, v.n, v.cells.map((c) => [c.colKey, c.n])]));
  assert.deepEqual(a, buildMic(songs, { cmp: 'g' }));
});
