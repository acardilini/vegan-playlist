import test from 'node:test';
import assert from 'node:assert/strict';
import {
  eraTick, labelFor, pct, fitText, isFiveYear, eraValueText, readoutText, bumpCaption, streamCaption, bumpTable, streamTable,
} from './overTimeText.js';
import { buildOverTime, streamLayout, eraReadout } from './overTimeModel.js';

let nextId = 1;
const song = (o) => ({ id: nextId++, t: 't', a: 'a', y: 1990, g: 'p', ha: false, hl: false, tone: null, avoc: [], ...o });
const many = (n, o) => Array.from({ length: n }, () => song(o));
const labels = { genres: { p: 'Punk', m: 'Metal' }, avoc: { a: 'Shouted' } };

const model = buildOverTime([
  ...many(12, { y: 1991, g: 'p' }), ...many(5, { y: 1992, g: 'm' }),
  ...many(4, { y: 2001, g: 'p' }), ...many(9, { y: 2002, g: 'm' }), ...many(2, { y: 2003, g: 'x' }),
], { track: 'genre', years: [1985, 2004] });
const labelOf = c => labelFor(labels, 'genres', c);

test('labelFor: the payload label, the code as a fallback, Other, and no inherited keys', () => {
  assert.equal(labelFor(labels, 'genres', 'p'), 'Punk');
  assert.equal(labelFor(labels, 'genres', 'zz'), 'zz');
  assert.equal(labelFor(labels, 'genres', '_other'), 'Other');
  assert.equal(labelFor(labels, 'genres', 'constructor'), 'constructor');
  assert.equal(labelFor(null, 'genres', 'p'), 'p');
  assert.equal(labelFor({ genres: { p: 5 } }, 'genres', 'p'), 'p');
});

test('eraTick shortens an era label for a narrow axis', () => {
  assert.equal(eraTick('1980s'), '’80s');
  assert.equal(eraTick('2020s'), '’20s');
  assert.equal(eraTick('1980–84'), '’80');
  assert.equal(eraTick('2025'), '’25');
  assert.equal(eraTick('≤1979'), '≤’79');
  assert.equal(eraTick('undated'), 'undated');
});

test('fitText cuts long labels with an ellipsis', () => {
  assert.equal(fitText('#1 Punk', 10), '#1 Punk');
  assert.equal(fitText('#1 Hardcore punk', 10), '#1 Hardco…');
  assert.equal(fitText('abc', 1), '');
});

test('era value text and readout', () => {
  const era = model.eras[1]; // 1990–94, 17 songs
  assert.equal(pct(0.314), '31%');
  assert.equal(eraValueText(era), '1990–94, 17 songs');
  assert.equal(eraValueText(undefined), '');
  assert.equal(readoutText(era, eraReadout(era), labelOf), '1990–94 (17 songs): #1 Punk (71%) · #2 Metal (29%)');
  assert.equal(readoutText(model.eras[0], eraReadout(model.eras[0]), labelOf), '1985–89 (0 songs): too few songs to rank (needs 10).');
  assert.equal(readoutText(null, [], labelOf), '');
});

test('captions state the denominators from the model', () => {
  assert.equal(bumpCaption(model),
    'Based on 32 dated songs with a genre, in decades with at least 10 of them: 1990s (17), 2000s (15). Rank 1 is the most common of the top 3.');
  const stream = streamCaption(model, streamLayout(model, 'stream'), 'stream');
  assert.ok(stream.startsWith('Based on 32 dated songs with a genre, in five-year eras.'));
  const share = streamCaption(model, streamLayout(model, 'share'), 'share');
  assert.ok(share.endsWith('Eras under 10 songs are left out: 1985–89, 1995–99.'), share);
  const voice = buildOverTime(many(10, { ha: true, avoc: ['a', 'b'] }), { track: 'voice', years: [1990, 1990] });
  assert.ok(bumpCaption(voice).includes('songs, not tags'));
  assert.ok(streamCaption(voice, streamLayout(voice, 'stream'), 'stream').includes('layers count each mention'));
});

test('isFiveYear, and the stream caption names the eras that are not five years long', () => {
  assert.equal(isFiveYear({ from: 1990, to: 1994 }), true);
  assert.equal(isFiveYear({ from: null, to: 1979 }), false);
  assert.equal(isFiveYear({ from: 2025, to: 2026 }), false);
  const odd = buildOverTime(many(3, { y: 1975, g: 'p' }).concat(many(3, { y: 2026, g: 'p' })), { track: 'genre', years: [1975, 2026] });
  const cap = streamCaption(odd, streamLayout(odd, 'stream'), 'stream');
  assert.ok(cap.startsWith('Based on 6 dated songs with a genre, in five-year eras (except ≤1979 and 2025–26).'), cap);
});

test('bump table: one row per decade with each code rank and count', () => {
  const t = bumpTable(model, labelOf);
  assert.deepEqual(t.head, ['Decade', 'Songs', 'Punk', 'Metal', 'x']);
  assert.deepEqual(t.rows[0], ['1990s', '17', '#1 · 12', '#2 · 5', '#3 · 0']);
  assert.deepEqual(t.rows[1], ['2000s', '15', '#2 · 4', '#1 · 9', '#3 · 2']);
});

test('stream table: long form in rank order, Other last, an empty era keeps one row, eraOf maps rows', () => {
  const t = streamTable(model, labelOf);
  assert.deepEqual(t.head, ['Era', 'Rank', 'Genre', 'Songs', 'Share']);
  assert.deepEqual(t.rows[0], ['1985–89 (0 songs)', '—', '—', '0', '—']);
  assert.deepEqual(t.rows[1], ['1990–94 (17 songs)', '#1', 'Punk', '12', '71%']);
  assert.deepEqual(t.rows[2], ['1990–94 (17 songs)', '#2', 'Metal', '5', '29%']);
  assert.equal(t.rows.length, t.eraOf.length);
  assert.deepEqual(t.eraOf, [0, 1, 1, 2, 3, 3, 3]);
  // The first rows of an era match its readout.
  const top = eraReadout(model.eras[1]).map(r => labelOf(r.key));
  assert.deepEqual(t.rows.filter((_, i) => t.eraOf[i] === 1).slice(0, top.length).map(r => r[2]), top);
});

test('stream table: an era under the floor withholds its shares', () => {
  const small = buildOverTime(many(3, { y: 1990, g: 'p' }), { track: 'genre', years: [1990, 1990] });
  assert.deepEqual(streamTable(small, labelOf).rows, [['1990 (3 songs)', '#1', 'Punk', '3', '—']]);
});
