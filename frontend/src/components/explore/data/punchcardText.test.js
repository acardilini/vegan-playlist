import test from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY_FILTERS } from '../../../utils/browseUrlState.js';
import { GENRE_BROWSE_NOTE } from './overTimeModel.js';
import { buildPunchcard } from './punchcardModel.js';
import {
  BROWSE_KEYS, EMPTY_MESSAGE, cellBrowseHref, cellDrawer, cellKey, cellTip, codeLabel, liftText,
  punchCaption, punchTable, resolveCell,
} from './punchcardText.js';

let nextId = 1;
const song = (over = {}) => ({
  id: nextId++, ha: true, hl: true, g: 'rock', y: 1995,
  avoc: [], amood: [], aint: null, atex: null, tone: null, persp: null, thm: [], act: [], frm: [], tgt: [],
  ...over,
});
const many = (n, over) => Array.from({ length: n }, () => song(over));
function grid(spec, extra = {}) {
  const songs = [];
  for (const [r, cols] of Object.entries(spec)) {
    for (const [c, n] of Object.entries(cols)) songs.push(...many(n, { avoc: [r], tone: c, ...extra }));
  }
  return songs;
}
const LABELS = { avoc: { rock: 'Rock', a: 'A voice' }, tone: { ind: 'Indictment', x: 'X tone' } };
// 200 songs: rock x ind is a standout (27 of 40 in a column of 100).
const base = () => buildPunchcard(grid({ rock: { ind: 27, y: 13 }, b: { ind: 73, y: 87 } }), { rowDim: 'avoc', colDim: 'tone' });

test('EMPTY_MESSAGE is the spec string', () => {
  assert.equal(EMPTY_MESSAGE, 'Not enough songs carry both traits yet (needs 10 per group).');
});

test('caption states the songs behind the grid and the several-cells note', () => {
  const built = base();
  assert.equal(punchCaption(built), 'Based on 200 songs carrying both Vocal style and Attitude. A song can appear in several cells.');
});

test('caption adds omitted groups (singular and plural) and the cut note only when needed', () => {
  const built = base();
  const three = punchCaption({ ...built, omitted: { rows: 2, cols: 1 } });
  assert.match(three, /3 groups with fewer than 10 songs are left out\.$/);
  const one = punchCaption({ ...built, omitted: { rows: 0, cols: 1 } });
  assert.match(one, /1 group with fewer than 10 songs is left out\.$/);
  assert.doesNotMatch(punchCaption(built), /left out|largest/);
  const cut = punchCaption({ ...built, cut: { rows: 2, cols: 0 } });
  assert.match(cut, /largest/);
});

test('pairs table: header, non-empty pairs only, standouts first, then count, then pair code', () => {
  const built = buildPunchcard(grid({ rock: { ind: 27, y: 13 }, b: { ind: 73, y: 87 } }), { rowDim: 'avoc', colDim: 'tone' });
  const t = punchTable(built, LABELS);
  assert.deepEqual(t.head, ['Pair', 'Songs', 'Share of row', 'Versus average', 'Stands out']);
  assert.equal(t.rows.length, 4);
  assert.equal(t.cellKeys.length, 4);
  // rock x ind is the only standout, so it leads.
  assert.equal(t.rows[0][0], 'Rock × Indictment');
  assert.equal(t.cellKeys[0], 'rock:ind');
  assert.equal(t.rows[0][1], '27');
  assert.equal(t.rows[0][2], '68%');
  assert.equal(t.rows[0][3], '1.4×');
  assert.equal(t.rows[0][4], 'Yes');
  // the rest by song count descending: b x y (87), b x ind (73), rock x y (13)
  assert.deepEqual(t.cellKeys.slice(1), ['b:y', 'b:ind', 'rock:y']);
  assert.equal(t.rows[1][4], 'No');
});

test('pairs table leaves empty pairs out and breaks equal counts by pair code', () => {
  const built = buildPunchcard(grid({ a: { x: 12 }, b: { y: 12 } }), { rowDim: 'avoc', colDim: 'tone' });
  const t = punchTable(built, LABELS);
  assert.deepEqual(t.cellKeys, ['a:x', 'b:y']);
});

test('tip and drawer content', () => {
  const built = base();
  const cell = built.cells.find(c => c.rowKey === 'rock' && c.colKey === 'ind');
  const tip = cellTip(built, cell, LABELS);
  assert.equal(tip.title, 'Rock × Indictment');
  assert.ok(tip.lines.some(l => l.includes('27')));
  assert.ok(tip.lines.some(l => l.includes('68%')));
  assert.ok(tip.lines.some(l => l.includes('1.4×')));
  const d = cellDrawer(built, 'rock:ind', LABELS);
  assert.equal(d.title, 'Rock × Indictment');
  assert.equal(d.sub, '27 songs, 68% of Rock, 1.4× the average');
  assert.equal(d.songs.length, 27);
  assert.equal(typeof d.browseHref, 'string');
});

test('drawer sub uses the singular for one song', () => {
  const built = base();
  const lone = { ...built, cells: built.cells.map(c => (c.rowKey === 'rock' && c.colKey === 'y' ? { ...c, n: 1, songs: c.songs.slice(0, 1), pct: 1 / 40, lift: 1 } : c)) };
  assert.match(cellDrawer(lone, 'rock:y', LABELS).sub, /^1 song, /);
});

test('cellDrawer and resolveCell give null for empty, unknown and malformed keys', () => {
  const built = buildPunchcard(grid({ a: { x: 12 }, b: { y: 12 } }), { rowDim: 'avoc', colDim: 'tone' });
  for (const key of ['a:y', 'nope:x', 'a', '', null, undefined, 42, 'a:x:z']) {
    assert.equal(cellDrawer(built, key, LABELS), null, String(key));
    assert.equal(resolveCell(built, key), null, String(key));
  }
  assert.equal(resolveCell(built, 'a:x').n, 12);
  assert.equal(cellKey('a', 'x'), 'a:x');
});

test('labels fall back to the code and decades read as themselves', () => {
  assert.equal(codeLabel(LABELS, 'avoc', 'rock'), 'Rock');
  assert.equal(codeLabel(LABELS, 'avoc', 'missing'), 'missing');
  assert.equal(codeLabel(null, 'avoc', 'rock'), 'rock');
  assert.equal(codeLabel({}, 'tone', 'x'), 'x');
  assert.equal(codeLabel(LABELS, 'dec', '1990s'), '1990s');
  assert.equal(codeLabel(LABELS, 'nope', 'q'), 'q');
});

test('liftText', () => {
  assert.equal(liftText(1.8), '1.8× the average');
  assert.equal(liftText(1.349), '1.3× the average');
});

test('every Browse key exists in the Browse filters', () => {
  for (const [dim, key] of Object.entries(BROWSE_KEYS)) assert.ok(Object.hasOwn(EMPTY_FILTERS, key), `${dim} -> ${key}`);
});

test('cellBrowseHref filters both traits, decades as a year range, null when a side cannot be filtered', () => {
  const a = cellBrowseHref('avoc', 'x', 'tone', 'y');
  assert.match(a, /vocal_style=x/);
  assert.match(a, /lyrical_tone=y/);
  const d = cellBrowseHref('dec', '1990s', 'act', 'z');
  assert.match(d, /year_from=1990/);
  assert.match(d, /year_to=1999/);
  assert.match(d, /actions=z/);
  assert.equal(cellBrowseHref('nope', 'x', 'tone', 'y'), null);
  assert.equal(cellBrowseHref('avoc', 'x', 'nope', 'y'), null);
  assert.equal(cellBrowseHref('dec', 'bogus', 'act', 'z'), null);
});

test('drawer note says Browse counts a code anywhere on a song, and adds the genre note for genre', () => {
  const built = base();
  const n = cellDrawer(built, 'rock:ind', LABELS).note;
  assert.match(n, /anywhere on a song/);
  assert.ok(!n.includes(GENRE_BROWSE_NOTE));
  const g = buildPunchcard(grid({ rock: { ind: 12 } }, {}).map(s => ({ ...s, g: 'rock' })), { rowDim: 'g', colDim: 'tone' });
  const gd = cellDrawer(g, 'rock:ind', { genres: { rock: 'Rock' }, tone: { ind: 'Indictment' } });
  assert.ok(gd.note.includes(GENRE_BROWSE_NOTE));
  assert.match(gd.browseHref, /parent_genres=rock/);
});

test('cellBrowseHref pairs a perspective with an emotion, a vocal style or a genre', () => {
  const emo = cellBrowseHref('persp', 'CAPTIVE_ANIMAL', 'emo', 'GRIEF');
  assert.ok(emo.includes('perspective=CAPTIVE_ANIMAL') && emo.includes('emotions=GRIEF'));
  assert.equal(BROWSE_KEYS.emo, 'emotions');
  assert.ok(cellBrowseHref('persp', 'X', 'avoc', 'RAW_SHOUTED').includes('vocal_style=RAW_SHOUTED'));
  assert.ok(cellBrowseHref('persp', 'X', 'g', 'punk').includes('parent_genres=punk'));
});
