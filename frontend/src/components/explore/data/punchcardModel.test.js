import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CUSTOM_DEFAULTS, DEFAULT_PRESET, DIMENSIONS, DIM_KEYS, LIFT_MIN, COUNT_MIN, PRESETS,
  buildPunchcard, comparisonFor,
} from './punchcardModel.js';

let nextId = 1;
const song = (over = {}) => ({
  id: nextId++, ha: true, hl: true, g: 'rock', y: 1995,
  avoc: [], amood: [], aint: null, atex: null, tone: null, persp: null, thm: [], act: [], frm: [], tgt: [],
  ...over,
});
const many = (n, over) => Array.from({ length: n }, () => song(over));

// spec: { rowCode: { colCode: count } } as a voice (avoc) x attitude (tone) grid.
function grid(spec) {
  const songs = [];
  for (const [r, cols] of Object.entries(spec)) {
    for (const [c, n] of Object.entries(cols)) songs.push(...many(n, { avoc: [r], tone: c }));
  }
  return songs;
}
const VT = { rowDim: 'avoc', colDim: 'tone' };
const cellOf = (built, r, c) => built.cells.find(x => x.rowKey === r && x.colKey === c);

test('constants and tables are the spec values', () => {
  assert.equal(LIFT_MIN, 1.35);
  assert.equal(COUNT_MIN, 5);
  assert.equal(DEFAULT_PRESET, 'voice-tone');
  assert.deepEqual(CUSTOM_DEFAULTS, { row: 'g', col: 'thm' });
  assert.deepEqual(DIM_KEYS, ['avoc', 'g', 'amood', 'aint', 'atex', 'dec', 'tone', 'persp', 'thm', 'act', 'frm', 'tgt']);
  const max = Object.fromEntries(DIM_KEYS.map(k => [k, DIMENSIONS[k].max]));
  assert.deepEqual(max, { avoc: 7, g: 8, amood: 9, aint: 5, atex: 7, dec: 6, tone: 8, persp: 7, thm: 9, act: 8, frm: 9, tgt: 10 });
  assert.deepEqual(PRESETS.map(p => p.id), ['voice-tone', 'genre-tone', 'mood-tone', 'dec-act', 'custom']);
  assert.deepEqual(PRESETS.filter(p => p.id !== 'custom').map(p => [p.row, p.col]), [['avoc', 'tone'], ['g', 'tone'], ['amood', 'tone'], ['dec', 'act']]);
});

test('eligibility per dimension', () => {
  const noAudio = song({ ha: false, avoc: ['x'], amood: ['x'], aint: 'x', atex: 'x' });
  for (const k of ['avoc', 'amood', 'aint', 'atex']) assert.deepEqual(DIMENSIONS[k].valuesOf(noAudio), [], k);
  const noLyric = song({ hl: false, tone: 'x', persp: 'x', thm: ['x'], act: ['x'], frm: ['x'], tgt: ['x'] });
  for (const k of ['tone', 'persp', 'thm', 'act', 'frm', 'tgt']) assert.deepEqual(DIMENSIONS[k].valuesOf(noLyric), [], k);
  assert.deepEqual(DIMENSIONS.g.valuesOf(song({ g: 'other' })), []);
  assert.deepEqual(DIMENSIONS.g.valuesOf(song({ g: null })), []);
  assert.deepEqual(DIMENSIONS.g.valuesOf(song({ g: 'rock' })), ['rock']);
  assert.deepEqual(DIMENSIONS.dec.valuesOf(song({ y: null })), []);
  assert.deepEqual(DIMENSIONS.dec.valuesOf(song({ y: 1979 })), ['1970s']);
  assert.deepEqual(DIMENSIONS.dec.valuesOf(song({ y: 2024 })), ['2020s']);
  assert.deepEqual(DIMENSIONS.thm.valuesOf(song({ thm: ['a', 'a', 'b'] })), ['a', 'b']);
  assert.deepEqual(DIMENSIONS.aint.valuesOf(song({ aint: 'high' })), ['high']);
});

test('floor of 10 on rows and columns and the omitted count', () => {
  const built = buildPunchcard(grid({ A: { T1: 12 }, B: { T1: 9 }, C: { T2: 9 } }), VT);
  // eligible 30: T1 has 21, T2 has 9 -> T2 column omitted; A has 12, B 9, C 9 -> B and C rows omitted.
  assert.deepEqual(built.rows.map(r => r.key), ['A']);
  assert.deepEqual(built.cols.map(c => c.key), ['T1']);
  assert.deepEqual(built.omitted, { rows: 2, cols: 1 });
  assert.equal(built.eligible.length, 30);
});

test('order by count then code, max cut with tie-breaks, and cut counts', () => {
  const tied = buildPunchcard(grid({ B: { T: 20 }, A: { T: 20 }, C: { T: 30 } }), VT);
  assert.deepEqual(tied.rows.map(r => r.key), ['C', 'A', 'B']);
  const nine = {};
  for (let i = 0; i < 9; i++) nine[`v${i}`] = { T: 10 + i }; // v8 largest ... v0 smallest
  const built = buildPunchcard(grid(nine), VT);
  assert.equal(built.rows.length, 7);
  assert.equal(built.cut.rows, 2);
  assert.deepEqual(built.rows.map(r => r.key), ['v8', 'v7', 'v6', 'v5', 'v4', 'v3', 'v2']);
  assert.equal(built.cut.cols, 0);
});

test('decades are real, ascending, floored, and the six largest are kept', () => {
  const songs = [];
  const years = { 1965: 12, 1975: 30, 1985: 25, 1995: 40, 2005: 11, 2015: 50, 2025: 15, 1955: 9 };
  for (const [y, n] of Object.entries(years)) songs.push(...many(n, { y: Number(y), act: ['x'] }));
  const built = buildPunchcard(songs, { rowDim: 'dec', colDim: 'act' });
  // 1950s has 9 (< floor) -> omitted; seven decades pass; the six largest are 2010s,1990s,1970s,1980s,2020s,1960s; 2000s (11) is cut.
  assert.deepEqual(built.rows.map(r => r.key), ['1960s', '1970s', '1980s', '1990s', '2010s', '2020s']);
  assert.equal(built.omitted.rows, 1);
  assert.equal(built.cut.rows, 1);
});

test('a multi-value song counts once per distinct code and fills several cells', () => {
  const songs = [
    ...many(10, { thm: ['a'], act: ['x'] }),
    ...many(10, { thm: ['b'], act: ['x'] }),
    song({ id: 9001, thm: ['a', 'a', 'b'], act: ['x'] }),
  ];
  const built = buildPunchcard(songs, { rowDim: 'thm', colDim: 'act' });
  assert.equal(built.rows.find(r => r.key === 'a').n, 11);
  assert.equal(built.rows.find(r => r.key === 'b').n, 11);
  assert.equal(built.eligible.length, 21);
  for (const key of ['a', 'b']) {
    const ids = cellOf(built, key, 'x').songs.map(s => s.id);
    assert.equal(ids.filter(i => i === 9001).length, 1);
    assert.equal(new Set(ids).size, ids.length);
  }
});

test('pct and lift', () => {
  const built = buildPunchcard(grid({ A: { X: 27, Y: 13 }, B: { X: 73, Y: 87 } }), VT);
  assert.equal(built.eligible.length, 200);
  const c = cellOf(built, 'A', 'X');
  assert.equal(c.pct, 27 / 40);
  assert.equal(c.lift, 1.35);
  assert.equal(built.rows.find(r => r.key === 'A').n, 40);
  assert.equal(built.cols.find(x => x.key === 'X').n, 100);
  assert.equal(built.maxCount, 87);
  assert.equal(built.maxPct, 27 / 40);
});

test('standout at exactly 1.35 but not 1.34 (exact fractions)', () => {
  const at = buildPunchcard(grid({ A: { X: 27, Y: 13 }, B: { X: 73, Y: 87 } }), VT);
  assert.equal(cellOf(at, 'A', 'X').standout, true);
  // column X grows to 101: lift = 27 * 200 / (40 * 101) = 1.3366
  const below = buildPunchcard(grid({ A: { X: 27, Y: 13 }, B: { X: 74, Y: 86 } }), VT);
  assert.equal(below.eligible.length, 200);
  assert.ok(cellOf(below, 'A', 'X').lift < 1.35);
  assert.equal(cellOf(below, 'A', 'X').standout, false);
});

test('standout needs 5 songs even at a high lift', () => {
  const five = buildPunchcard(grid({ A: { X: 5, Y: 5 }, B: { X: 5, Y: 85 } }), VT);
  assert.equal(cellOf(five, 'A', 'X').lift, 5);
  assert.equal(cellOf(five, 'A', 'X').standout, true);
  const four = buildPunchcard(grid({ A: { X: 4, Y: 6 }, B: { X: 6, Y: 84 } }), VT);
  assert.equal(cellOf(four, 'A', 'X').lift, 4);
  assert.equal(cellOf(four, 'A', 'X').standout, false);
});

test('an empty cell is present with n 0', () => {
  const built = buildPunchcard(grid({ A: { X: 12 }, B: { Y: 12 } }), VT);
  assert.equal(built.cells.length, built.rows.length * built.cols.length);
  const e = cellOf(built, 'A', 'Y');
  assert.deepEqual({ n: e.n, pct: e.pct, standout: e.standout, songs: e.songs }, { n: 0, pct: 0, standout: false, songs: [] });
  assert.ok(Number.isInteger(e.r) && Number.isInteger(e.c));
});

test('same dimension, unknown keys and missing songs give the empty grid', () => {
  const songs = grid({ A: { X: 30 } });
  for (const input of [
    buildPunchcard(songs, { rowDim: 'avoc', colDim: 'avoc' }),
    buildPunchcard(songs, { rowDim: 'nope', colDim: 'tone' }),
    buildPunchcard(songs, {}),
    buildPunchcard(undefined, VT),
    buildPunchcard([], VT),
  ]) {
    assert.deepEqual([input.eligible, input.rows, input.cols, input.cells], [[], [], [], []]);
    assert.equal(input.maxPct, 0);
    assert.equal(input.maxCount, 0);
    assert.deepEqual(input.omitted, { rows: 0, cols: 0 });
    assert.deepEqual(input.cut, { rows: 0, cols: 0 });
  }
});

test('deterministic and independent of song order', () => {
  const songs = grid({ A: { X: 27, Y: 13 }, B: { X: 73, Y: 87 } });
  const a = buildPunchcard(songs, VT);
  assert.deepEqual(buildPunchcard(songs, VT), a);
  const b = buildPunchcard([...songs].reverse(), VT);
  assert.deepEqual(b.rows, a.rows);
  assert.deepEqual(b.cols, a.cols);
  assert.deepEqual(b.cells.map(c => [c.rowKey, c.colKey, c.n]), a.cells.map(c => [c.rowKey, c.colKey, c.n]));
});

test('comparisonFor', () => {
  assert.deepEqual(comparisonFor({ preset: 'voice-tone' }), { rowDim: 'avoc', colDim: 'tone' });
  assert.deepEqual(comparisonFor({ preset: 'dec-act' }), { rowDim: 'dec', colDim: 'act' });
  assert.deepEqual(comparisonFor({ preset: 'custom', row: 'amood', col: 'frm' }), { rowDim: 'amood', colDim: 'frm' });
  assert.deepEqual(comparisonFor({ preset: 'custom', row: 'g', col: 'g' }), { rowDim: 'g', colDim: 'thm' });
  assert.deepEqual(comparisonFor({ preset: 'custom', row: 'nope', col: 'tone' }), { rowDim: 'g', colDim: 'thm' });
  assert.deepEqual(comparisonFor({ preset: 'bogus' }), { rowDim: 'avoc', colDim: 'tone' });
  assert.deepEqual(comparisonFor(undefined), { rowDim: 'avoc', colDim: 'tone' });
});

test('emo is valued from lyric songs only, deduplicated, and stays out of the Build your own menu', () => {
  assert.deepEqual(DIMENSIONS.emo.valuesOf(song({ emo: ['OUTRAGE', 'OUTRAGE', 'GRIEF'] })), ['OUTRAGE', 'GRIEF']);
  assert.deepEqual(DIMENSIONS.emo.valuesOf(song({ hl: false, emo: ['OUTRAGE'] })), []);
  assert.deepEqual(DIMENSIONS.emo.valuesOf(song({ emo: null })), []);
  assert.equal(DIMENSIONS.emo.label, 'Emotions');
  assert.equal(DIMENSIONS.emo.labelKey, 'emo');
  assert.deepEqual(DIM_KEYS, ['avoc', 'g', 'amood', 'aint', 'atex', 'dec', 'tone', 'persp', 'thm', 'act', 'frm', 'tgt']);
});

function persEmoGrid() {
  const out = [];
  for (let p = 0; p < 6; p += 1) for (let e = 0; e < 6; e += 1) for (let k = 0; k < 3; k += 1) out.push(song({ persp: `P${p}`, emo: [`E${e}`] }));
  return out;
}

test('rowMax and colMax cap the axes and count the rest as cut', () => {
  const capped = buildPunchcard(persEmoGrid(), { rowDim: 'persp', colDim: 'emo', rowMax: 3, colMax: 2 });
  assert.equal(capped.rows.length, 3);
  assert.equal(capped.cols.length, 2);
  assert.equal(capped.cut.rows, 3);
  assert.equal(capped.cut.cols, 4);
  const plain = buildPunchcard(persEmoGrid(), { rowDim: 'persp', colDim: 'emo' });
  assert.equal(plain.rows.length, 6);
  assert.equal(plain.cols.length, 6);
  assert.deepEqual(plain.cut, { rows: 0, cols: 0 });
});

test('an invalid cap falls back to the dimension max', () => {
  for (const bad of [0, -1, 2.5, 'x', null, NaN]) {
    const b = buildPunchcard(persEmoGrid(), { rowDim: 'persp', colDim: 'emo', rowMax: bad, colMax: bad });
    assert.equal(b.rows.length, 6, String(bad));
    assert.equal(b.cols.length, 6, String(bad));
  }
});
