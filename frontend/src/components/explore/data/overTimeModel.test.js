import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TRACKS, GENRE_BROWSE_NOTE, eraBins, buildOverTime, streamLayout, eraReadout, songsFor, browseFilters,
} from './overTimeModel.js';

let nextId = 1;
const song = (o) => ({ id: nextId++, t: 't', a: 'a', y: 1990, g: 'punk', ha: false, hl: false, tone: null, avoc: [], ...o });
const many = (n, o) => Array.from({ length: n }, () => song(o));

test('tracks declare their label key, whether they hold several values and which songs qualify', () => {
  assert.deepEqual(Object.keys(TRACKS), ['genre', 'voice', 'tone']);
  assert.equal(TRACKS.genre.multi, false);
  assert.equal(TRACKS.voice.multi, true);
  assert.equal(TRACKS.voice.labelKey, 'avoc');
  assert.deepEqual(TRACKS.genre.valuesOf(song({ g: 'punk' })), ['punk']);
  assert.deepEqual(TRACKS.genre.valuesOf(song({ g: null })), []);
  assert.deepEqual(TRACKS.voice.valuesOf(song({ ha: false, avoc: ['a'] })), []);
  assert.deepEqual(TRACKS.voice.valuesOf(song({ ha: true, avoc: ['a'] })), ['a']);
  assert.deepEqual(TRACKS.tone.valuesOf(song({ hl: false, tone: 'angry' })), []);
  assert.deepEqual(TRACKS.tone.valuesOf(song({ hl: true, tone: 'angry' })), ['angry']);
  assert.deepEqual(TRACKS.tone.valuesOf(song({ hl: true, tone: null })), []);
});

test('eraBins: a pre-1980 bin, then five-year bins clipped to the last year', () => {
  const b = eraBins([1967, 2026]);
  assert.equal(b.length, 11);
  assert.deepEqual(b[0], { key: 'pre', label: '≤1979', from: null, to: 1979 });
  assert.equal(b[1].label, '1980–84');
  assert.equal(b[1].key, '1980');
  assert.deepEqual(b[10], { key: '2025', label: '2025–26', from: 2025, to: 2026 });
});

test('eraBins: starts at the five-year boundary of the first year when it is 1980 or later', () => {
  const b = eraBins([1985, 2003]);
  assert.equal(b[0].label, '1985–89');
  assert.equal(b[b.length - 1].label, '2000–03');
  assert.ok(!b.some(x => x.key === 'pre'));
});

test('eraBins: a single year, nothing dated, and only pre-1980 years', () => {
  assert.deepEqual(eraBins([2025, 2025]).map(b => b.label), ['2025']);
  assert.deepEqual(eraBins([null, null]), []);
  assert.deepEqual(eraBins([null, 2000]), []);
  assert.deepEqual(eraBins([1967, 1975]).map(b => b.label), ['≤1979']);
});

test('Genres: codes by distinct-song count, an _other bucket, undated songs excluded', () => {
  const songs = [...many(12, { g: 'punk' }), ...many(3, { g: 'metal' }), song({ y: null, g: 'punk' })];
  const m = buildOverTime(songs, { track: 'genre', years: [1990, 1990] });
  assert.deepEqual(m.codes, ['punk', 'metal']);
  assert.equal(m.hasOther, true);
  assert.equal(m.eras.length, 1);
  assert.deepEqual(m.eras[0].counts, { punk: 12, metal: 3, _other: 0 });
  assert.equal(m.eras[0].n, 15);
  assert.equal(m.eras[0].tot, 15);
  assert.deepEqual(m.eras[0].ranked.map(r => [r.key, r.count, r.rank]), [['punk', 12, 1], ['metal', 3, 2]]);
  assert.equal(m.eras[0].ranked[0].share, 12 / 15);
});

test('Genres: a seventh genre goes to _other, and ties resolve by code', () => {
  const songs = ['g', 'f', 'e', 'd', 'c', 'b', 'a'].flatMap(g => many(2, { g }));
  const m = buildOverTime(songs, { track: 'genre', years: [1990, 1990] });
  assert.deepEqual(m.codes, ['a', 'b', 'c', 'd', 'e', 'f']);
  assert.equal(m.eras[0].counts._other, 2);
  assert.equal(m.eras[0].n, 14);
  assert.equal(m.eras[0].tot, 14);
});

test('Voices count every tag; n counts songs; no _other; songs without sound analysis are out', () => {
  const songs = [
    song({ ha: true, avoc: ['a', 'b'] }),
    song({ ha: true, avoc: ['a'] }),
    song({ ha: false, avoc: ['a', 'b', 'c'] }),
  ];
  const m = buildOverTime(songs, { track: 'voice', years: [1990, 1990] });
  assert.equal(m.hasOther, false);
  assert.deepEqual(m.codes, ['a', 'b']);
  const era = m.eras[0];
  assert.equal(era.n, 2);
  assert.deepEqual(era.counts, { a: 2, b: 1 });
  assert.equal(era.tot, 3);
  assert.equal(era.ranked[0].share, 1);
});

test('Voices: a repeated tag on one song counts once', () => {
  const m = buildOverTime([song({ ha: true, avoc: ['a', 'a'] })], { track: 'voice', years: [1990, 1990] });
  assert.deepEqual(m.eras[0].counts, { a: 1 });
});

test('Attitudes need lyric coding and a tone', () => {
  const songs = [song({ hl: true, tone: 'angry' }), song({ hl: false, tone: 'angry' }), song({ hl: true, tone: null })];
  const m = buildOverTime(songs, { track: 'tone', years: [1990, 1990] });
  assert.deepEqual(m.codes, ['angry']);
  assert.equal(m.eras[0].n, 1);
});

test('Decades: only decades with 10 or more songs, derived from the data, with 1-based ranks', () => {
  const songs = [
    ...many(10, { y: 2031, g: 'zed' }),
    ...many(9, { y: 1995, g: 'punk' }),
    ...many(6, { y: 2001, g: 'metal' }),
    ...many(6, { y: 2002, g: 'punk' }),
    ...many(2, { y: 2003, g: 'alpha' }),
  ];
  const m = buildOverTime(songs, { track: 'genre', years: [1995, 2031] });
  assert.deepEqual(m.decades.map(d => d.decade), [2000, 2030]);
  const d = m.decades[0];
  assert.equal(d.label, '2000s');
  assert.equal(d.n, 14);
  assert.equal(d.songs.length, 14);
  assert.deepEqual(d.ranks, { metal: 1, punk: 2, alpha: 3, zed: 4 });
});

test('Decades: ranks break a tie by key', () => {
  const songs = [...many(5, { y: 1990, g: 'b' }), ...many(5, { y: 1991, g: 'a' })];
  const m = buildOverTime(songs, { track: 'genre', years: [1990, 1991] });
  assert.deepEqual(m.decades[0].ranks.a, 1);
  assert.deepEqual(m.decades[0].ranks.b, 2);
});

test('streamLayout share: each kept era sums to 1 and an era under 10 songs is dropped', () => {
  const songs = [...many(12, { y: 1990, g: 'punk' }), ...many(3, { y: 1990, g: 'metal' }), ...many(9, { y: 1985, g: 'punk' }), ...many(10, { y: 2000, g: 'metal' })];
  const m = buildOverTime(songs, { track: 'genre', years: [1985, 2000] });
  const l = streamLayout(m, 'share');
  const kept = m.eras.map((e, i) => (e.n >= 10 ? i : -1)).filter(i => i >= 0);
  assert.deepEqual(l.eraIdx, kept);
  assert.ok(!l.eraIdx.includes(0));
  assert.deepEqual(l.layers.map(x => x.key), ['punk', 'metal', '_other']);
  l.eraIdx.forEach((_, j) => {
    assert.ok(Math.abs(l.layers[l.layers.length - 1].hi[j] - l.layers[0].lo[j] - 1) < 1e-9);
  });
  assert.equal(l.layers[0].lo[0], 0);
});

test('streamLayout stream: keeps every era, centres each stack, flat when empty', () => {
  const songs = [...many(12, { y: 1990, g: 'punk' }), ...many(3, { y: 1990, g: 'metal' }), ...many(4, { y: 1995, g: 'punk' })];
  const m = buildOverTime(songs, { track: 'genre', years: [1990, 2001] });
  const l = streamLayout(m, 'stream');
  assert.deepEqual(l.eraIdx, m.eras.map((_, i) => i));
  const first = l.layers[0];
  const last = l.layers[l.layers.length - 1];
  l.eraIdx.forEach((_, j) => {
    l.layers.forEach(layer => assert.ok(layer.lo[j] <= layer.hi[j]));
    assert.ok(Math.abs(first.lo[j] - (1 - last.hi[j])) < 1e-9);
  });
  const emptyEra = m.eras.findIndex(e => e.tot === 0);
  assert.ok(emptyEra >= 0);
  assert.equal(last.hi[emptyEra] - first.lo[emptyEra], 0);
  assert.equal(last.hi[0] - first.lo[0], 1);
});

test('eraReadout is the top k in rank order and skips zero counts', () => {
  const songs = [...many(5, { g: 'a' }), ...many(3, { g: 'b' }), ...many(1, { g: 'c' })];
  const m = buildOverTime(songs, { track: 'genre', years: [1990, 1990] });
  assert.deepEqual(eraReadout(m.eras[0]).map(r => r.key), ['a', 'b', 'c']);
  assert.deepEqual(eraReadout(m.eras[0], 2).map(r => r.key), ['a', 'b']);
  assert.equal(eraReadout(m.eras[0])[0].share, 5 / 9);
  const m2 = buildOverTime([...many(3, { y: 1990, g: 'a' }), ...many(2, { y: 1995, g: 'b' })], { track: 'genre', years: [1990, 1995] });
  assert.deepEqual(eraReadout(m2.eras[1]).map(r => r.key), ['b']);
});

test('songsFor: the songs of an era or decade carrying a code, _other, or all', () => {
  const songs = [...many(7, { g: 'a' }), ...many(6, { g: 'b' }), ...many(5, { g: 'c' }), ...many(4, { g: 'd' }), ...many(3, { g: 'e' }), ...many(2, { g: 'f' }), ...many(1, { g: 'g' })];
  const m = buildOverTime(songs, { track: 'genre', years: [1990, 1990] });
  assert.equal(songsFor(m, { eraIndex: 0 }).length, 28);
  assert.equal(songsFor(m, { eraIndex: 0, code: 'a' }).length, 7);
  assert.deepEqual(songsFor(m, { eraIndex: 0, code: '_other' }).map(s => s.g), ['g']);
  assert.equal(songsFor(m, { decadeIndex: 0, code: 'b' }).length, 6);
  assert.deepEqual(songsFor(m, {}), []);
});

test('songsFor on Voices matches any tag', () => {
  const songs = [song({ ha: true, avoc: ['a', 'b'] }), song({ ha: true, avoc: ['b'] })];
  const m = buildOverTime(songs, { track: 'voice', years: [1990, 1990] });
  assert.equal(songsFor(m, { eraIndex: 0, code: 'a' }).length, 1);
  assert.equal(songsFor(m, { eraIndex: 0, code: 'b' }).length, 2);
  assert.deepEqual(songsFor(m, { eraIndex: 0, code: '_other' }), []);
});

test('browseFilters builds the Browse query for a group and a code', () => {
  assert.deepEqual(browseFilters('genre', 'punk', { from: 1990, to: 1994 }), { year_from: '1990', year_to: '1994', parent_genres: ['punk'] });
  assert.deepEqual(browseFilters('genre', 'punk', { from: null, to: 1979 }), { year_to: '1979', parent_genres: ['punk'] });
  assert.deepEqual(browseFilters('voice', 'x', { from: 1990, to: 1994 }).vocal_style, ['x']);
  assert.deepEqual(browseFilters('tone', 'x', { from: 1990, to: 1994 }).lyrical_tone, ['x']);
  assert.deepEqual(browseFilters('voice', '_other', { from: 1990, to: 1994 }), { year_from: '1990', year_to: '1994' });
  assert.deepEqual(browseFilters('genre', null, { from: 1990, to: 1994 }), { year_from: '1990', year_to: '1994' });
});

test('the genre note is the documented sentence', () => {
  assert.equal(GENRE_BROWSE_NOTE, 'Browse lists catalogue genres only, so it can show fewer songs than this chart.');
});

test('an empty catalogue builds an empty model and an empty layout', () => {
  const m = buildOverTime([], { track: 'genre', years: [null, null] });
  assert.deepEqual([m.eras, m.codes, m.decades], [[], [], []]);
  for (const mode of ['stream', 'share']) {
    assert.deepEqual(streamLayout(m, mode), { eraIdx: [], layers: [] });
  }
});

test('an unknown track falls back to genres', () => {
  const m = buildOverTime([song({})], { track: 'zzz', years: [1990, 1990] });
  assert.equal(m.track, 'genre');
});
