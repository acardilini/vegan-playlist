import test from 'node:test';
import assert from 'node:assert/strict';
import { YEARS_BROWSE_NOTE, drawerContent, resolveDrawer } from './overTimeDrawer.js';
import { GENRE_BROWSE_NOTE, buildOverTime } from './overTimeModel.js';

let nextId = 1;
const song = (o) => ({ id: nextId++, t: 't', a: 'a', y: 1990, g: 'p', ha: false, hl: false, tone: null, avoc: [], ...o });
const many = (n, o) => Array.from({ length: n }, () => song(o));
const labelOf = c => ({ p: 'Punk', m: 'Metal', _other: 'Other' }[c] || c);

const songs = [...many(8, { y: 1991, g: 'p' }), ...many(4, { y: 1993, g: 'm' }), ...many(1, { y: 1994, g: 'x' })];
const genre = buildOverTime(songs, { track: 'genre', years: [1990, 1994] });

test('a decade dot: title, count, Browse with the decade years and the genre, and the genre note', () => {
  const c = drawerContent(genre, { kind: 'decade', index: 0, code: 'p' }, labelOf);
  assert.equal(c.title, 'Punk in the 1990s');
  assert.equal(c.sub, '8 songs');
  assert.equal(c.songs.length, 8);
  assert.equal(c.browseHref, '/?parent_genres=p&year_from=1990&year_to=1999');
  assert.equal(c.note, GENRE_BROWSE_NOTE);
});

test('an era: label title, the five-year sub, Browse with the era years and the years note', () => {
  const c = drawerContent(genre, { kind: 'era', index: 0 }, labelOf);
  assert.equal(c.title, '1990–94');
  assert.equal(c.sub, '13 songs in this 5-year window');
  assert.equal(c.browseHref, '/?year_from=1990&year_to=1994');
  assert.equal(c.note, YEARS_BROWSE_NOTE);
});

test('an era that is not five years long says its label instead of "this 5-year window"', () => {
  const m = buildOverTime([...many(3, { y: 1975, g: 'p' }), ...many(2, { y: 2026, g: 'p' })], { track: 'genre', years: [1975, 2026] });
  assert.equal(drawerContent(m, { kind: 'era', index: 0 }, labelOf).sub, '3 songs in ≤1979');
  assert.equal(drawerContent(m, { kind: 'era', index: m.eras.length - 1 }, labelOf).sub, '2 songs in 2025–26');
});

test('notes for every track, with and without a code: Browse can list more or fewer songs than the drawer', () => {
  assert.equal(YEARS_BROWSE_NOTE, 'Browse lists every song from these years, so it can show more than this list.');
  const voice = buildOverTime(many(10, { ha: true, avoc: ['v1'] }), { track: 'voice', years: [1990, 1990] });
  const tone = buildOverTime(many(10, { hl: true, tone: 'angry' }), { track: 'tone', years: [1990, 1990] });
  const cases = [
    [genre, undefined, YEARS_BROWSE_NOTE], [genre, 'p', GENRE_BROWSE_NOTE],
    [voice, undefined, YEARS_BROWSE_NOTE], [voice, 'v1', null],
    [tone, undefined, YEARS_BROWSE_NOTE], [tone, 'angry', null],
  ];
  for (const [m, code, note] of cases) {
    for (const kind of ['era', 'decade']) {
      const c = drawerContent(m, { kind, index: 0, code }, labelOf);
      assert.equal(c.note, note, `${m.track} ${kind} ${code}`);
      assert.ok(c.browseHref.includes('year_to='));
    }
  }
});

test('Other has no Browse link; another track has no genre note; a stale descriptor is null', () => {
  const seven = buildOverTime(['a', 'b', 'c', 'd', 'e', 'f', 'g'].flatMap((g, i) => many(7 - i, { g })), { track: 'genre', years: [1990, 1994] });
  const other = drawerContent(seven, { kind: 'era', index: 0, code: '_other' }, labelOf);
  assert.equal(other.title, 'Other in 1990–94');
  assert.equal(other.songs.length, 1);
  assert.equal(other.browseHref, null);
  const tone = buildOverTime(many(10, { hl: true, tone: 'angry' }), { track: 'tone', years: [1990, 1990] });
  const t = drawerContent(tone, { kind: 'era', index: 0, code: 'angry' }, labelOf);
  assert.equal(t.note, null);
  assert.ok(t.browseHref.includes('lyrical_tone=angry'));
  assert.equal(drawerContent(genre, { kind: 'era', index: 9 }, labelOf), null);
  assert.equal(drawerContent(genre, null, labelOf), null);
});

test('resolveDrawer keeps a descriptor only when it fits the current model', () => {
  const seven = buildOverTime(['a', 'b', 'c', 'd', 'e', 'f', 'g'].flatMap((g, i) => many(7 - i, { g })), { track: 'genre', years: [1990, 1994] });
  const ok = [
    { kind: 'era', index: 0, code: null }, { kind: 'era', index: 0, code: 'a' }, { kind: 'era', index: 0, code: '_other' },
    { kind: 'decade', index: 0, code: null }, { kind: 'decade', index: 0, code: 'b' },
  ];
  for (const d of ok) assert.equal(resolveDrawer(seven, d), d, JSON.stringify(d));
  const bad = [
    null, { kind: 'era', index: 1, code: null }, { kind: 'decade', index: 1, code: null },
    { kind: 'era', index: 0, code: 'zzz' }, { kind: 'x', index: 0, code: null },
  ];
  for (const d of bad) assert.equal(resolveDrawer(seven, d), null, JSON.stringify(d));
  assert.equal(resolveDrawer(null, ok[0]), null);
  const voice = buildOverTime(many(10, { ha: true, avoc: ['v1'] }), { track: 'voice', years: [1990, 1990] });
  assert.equal(resolveDrawer(voice, { kind: 'era', index: 0, code: '_other' }), null);
});
