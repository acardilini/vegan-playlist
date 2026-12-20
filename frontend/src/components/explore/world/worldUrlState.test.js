import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveWorld, formatWorld, defaultsFor } from './worldUrlState.js';
import { buildIndex } from './worldModel.js';

const song = (id, over = {}) => ({ id, t: `S${id}`, a: 'X', y: 1990 + id, g: id % 2 ? 'punk' : 'metal', ha: false, hl: false, bpm: null, lufs: null, avoc: [], tone: null, aids: [1], cs: ['840'], ...over });
const data = {
  meta: { yearRange: [1991, 1996], placedByCountry: { 840: { songs: 6, artists: 1 } }, totalSongs: 6, mappedSongs: 6, totalArtists: 1, mappedArtists: 1 },
  geo: { countries: [{ id: '840', name: 'United States' }] },
  cartograms: { songs: { active: {} }, artists: { active: {} } },
  artists: [{ id: 1, n: 'A', c: '840' }],
  songs: [1, 2, 3, 4, 5, 6].map(i => song(i)),
  labels: { genres: { punk: 'Punk', metal: 'Metal' }, vocals: {}, tones: {} },
};
const idx = buildIndex(data);
const derive = s => deriveWorld(s, { data, idx });

test('an empty query gives the defaults, and the defaults format to nothing', () => {
  const d = derive('');
  assert.deepEqual(d, defaultsFor(data));
  assert.equal(formatWorld(d, '', data), '');
});

test('valid values are kept and round-trip', () => {
  const s = derive('?view=hex&proj=flat&metric=artists&layer=genre&heat=count&c=840&y0=1992&y1=1995&solo=punk');
  assert.deepEqual(s, { view: 'hex', proj: 'flat', metric: 'artists', layer: 'genre', heat: 'count', c: '840', y0: 1992, y1: 1995, solo: 'punk' });
  assert.deepEqual(derive(formatWorld(s, '', data)), s);
});

test('invalid values fall back to their defaults', () => {
  const d = defaultsFor(data);
  assert.deepEqual(derive('?c=999&layer=stance&heat=x&view=3d&proj=cube&metric=none&solo=nope&y0=1800&y1=abc'), d);
});

test('a reversed year range is swapped', () => {
  const s = derive('?y0=1995&y1=1992');
  assert.deepEqual([s.y0, s.y1], [1992, 1995]);
});

test('layer=stance is accepted only when the payload carries stances', () => {
  assert.equal(derive('?layer=stance').layer, 'genre');
  const withStance = { ...data, labels: { ...data.labels, stances: { EXPLICIT_VEGAN_BAND: 'x' } } };
  assert.equal(deriveWorld('?layer=stance', { data: withStance, idx }).layer, 'stance');
});

test('a solo that fits another layer is dropped for this one', () => {
  assert.equal(derive('?layer=vocal&solo=punk').solo, null);
});

test('foreign params are preserved and owned defaults are removed', () => {
  assert.equal(formatWorld({ ...defaultsFor(data), view: 'hex' }, '?foo=1&view=geo&y0=1992', data), '?foo=1&view=hex');
});

test('the page opens on artists, and Songs is the one written to the URL', () => {
  assert.equal(defaultsFor(data).metric, 'artists');
  assert.equal(formatWorld({ ...defaultsFor(data), metric: 'songs' }, '', data), '?metric=songs');
  assert.equal(formatWorld(defaultsFor(data), '', data), '');
});
