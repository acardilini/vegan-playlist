import { test } from 'node:test';
import assert from 'node:assert';
import {
  readArtistState, writeArtistState, apiParams, changeArtistState, toggleFamily, toggleGenre, artistChips,
} from './artistListState.js';

const read = (qs) => readArtistState(new URLSearchParams(qs));
const tree = { parents: [{ value: 'metal', subgenres: [{ value: 'death metal' }, { value: 'grindcore' }] }] };

test('an empty address is the first page of every artist, most songs first', () => {
  assert.deepStrictEqual(read(''), {
    q: '', genres: [], parent_genres: [], countries: [], year_from: '', year_to: '', sort_by: 'song_count', page: 1,
  });
  assert.strictEqual(writeArtistState(read('')).toString(), '');
});

test('the address round-trips, so Back returns to the same list', () => {
  const qs = 'q=crisis&genres=death+metal&genres=grindcore&parent_genres=metal&countries=Australia&year_from=1990&year_to=2000&sort_by=name&page=3';
  assert.strictEqual(writeArtistState(read(qs)).toString(), qs);
});

test('bad values fall back to the defaults', () => {
  const s = read('page=-2&sort_by=followers&year_from=abc&year_to=199x');
  assert.strictEqual(s.page, 1);
  assert.strictEqual(s.sort_by, 'song_count');
  assert.strictEqual(s.year_from, '');
  assert.strictEqual(s.year_to, '');
  assert.strictEqual(read('page=two').page, 1);
});

test('a half-typed year stays in the box but is not sent', () => {
  const s = read('year_from=19');
  assert.strictEqual(s.year_from, '19');
  assert.strictEqual(apiParams(s).year_from, undefined);
});

test('the server gets the ticked genres, family names and countries', () => {
  // A link can name a family alone; the server reads that as everything inside it.
  assert.deepStrictEqual(apiParams(read('q=a&genres=grindcore&parent_genres=metal&countries=Malta&year_to=2000&page=2')), {
    q: 'a', genres: ['grindcore'], parent_genres: ['metal'], countries: ['Malta'], year_to: '2000', sort_by: 'song_count', page: 2, limit: 20,
  });
  assert.deepStrictEqual(apiParams(read('')), { sort_by: 'song_count', page: 1, limit: 20 });
});

test('any change to search, filters or sort goes back to page 1; a page change keeps the rest', () => {
  const s = read('countries=Malta&page=4');
  assert.strictEqual(changeArtistState(s, { q: 'x' }).page, 1);
  assert.strictEqual(changeArtistState(s, { sort_by: 'name' }).page, 1);
  assert.deepStrictEqual(changeArtistState(s, { page: 5 }), { ...s, page: 5 });
});

test('ticking a genre family ticks everything inside it, and unticking clears it', () => {
  const on = toggleFamily(read('genres=punk'), 'metal', true, ['death metal', 'grindcore']);
  assert.deepStrictEqual(on, { parent_genres: ['metal'], genres: ['punk', 'death metal', 'grindcore'] });
  const off = toggleFamily({ ...read(''), ...on }, 'metal', false, ['death metal', 'grindcore']);
  assert.deepStrictEqual(off, { parent_genres: [], genres: ['punk'] });
});

test('unticking one sub-genre unticks its family box and keeps the others', () => {
  const s = read('parent_genres=metal&genres=death+metal&genres=grindcore');
  assert.deepStrictEqual(toggleGenre(s, 'grindcore', false, tree), { genres: ['death metal'], parent_genres: [] });
  assert.deepStrictEqual(toggleGenre(read(''), 'grindcore', true, tree), { genres: ['grindcore'], parent_genres: [] });
  assert.deepStrictEqual(toggleGenre(read('parent_genres=metal'), 'grindcore', true, tree), { genres: ['grindcore'], parent_genres: [] });
});

test('chips name each filter once, and removing one leaves the others', () => {
  const s = read('q=crisis&parent_genres=metal&genres=death+metal&genres=grindcore&genres=punk&countries=Malta&year_from=1990');
  const chips = artistChips(s, tree);
  assert.deepStrictEqual(chips.map((c) => c.label), ['"crisis"', 'Genre: metal', 'punk', 'Active from 1990', 'Malta']);
  assert.deepStrictEqual(chips[1].patch, { parent_genres: [], genres: ['punk'] });
  assert.deepStrictEqual(chips[3].patch, { year_from: '', year_to: '' });
  assert.deepStrictEqual(chips[4].patch, { countries: [] });
});

test('ticking a family that is already listed does not list it twice', () => {
  const s = read('parent_genres=metal&genres=grindcore');
  assert.deepStrictEqual(toggleFamily(s, 'metal', true, ['death metal', 'grindcore']).parent_genres, ['metal']);
});

test('two years typed the wrong way round mean the range between them', () => {
  const s = read('year_from=2020&year_to=1990');
  assert.deepStrictEqual([apiParams(s).year_from, apiParams(s).year_to], ['1990', '2020']);
  assert.deepStrictEqual(artistChips(s, null).map((c) => c.label), ['Active 1990–2020']);
});

test('the active-years chip words each kind of range', () => {
  const label = (qs) => artistChips(read(qs), tree).map((c) => c.label);
  assert.deepStrictEqual(label('year_from=1990&year_to=2000'), ['Active 1990–2000']);
  assert.deepStrictEqual(label('year_to=2000'), ['Active up to 2000']);
  assert.deepStrictEqual(label('year_to=20'), []);
});
