import test from 'node:test';
import assert from 'node:assert/strict';
import {
  availableLayers, buildIndex, legendEntries, bucketOf, songBuckets, songInWindow, aggregate, heatValue, heatRange,
  countryInsights, hexItems, notDrawn, tableRows, coverageLine, finderHits, histogram, rankNeighbour, NOT_CODED, REST,
} from './worldModel.js';

const COUNTRIES = [
  { id: '840', name: 'United States' }, { id: '124', name: 'Canada' }, { id: '862', name: 'Venezuela' },
];
let nextId = 1;
const song = (over = {}) => ({ id: nextId++, t: `Song ${nextId}`, a: 'X', y: 2000, g: 'punk', ha: false, hl: false, bpm: null, lufs: null, avoc: [], tone: null, aids: [], cs: [], ...over });
function world(songs, artists, extra = {}) {
  const placedByCountry = {};
  for (const s of songs) for (const c of s.cs) { placedByCountry[c] = placedByCountry[c] || { songs: 0, artists: 0 }; placedByCountry[c].songs += 1; }
  for (const a of artists) if (a.c) { placedByCountry[a.c] = placedByCountry[a.c] || { songs: 0, artists: 0 }; placedByCountry[a.c].artists += 1; }
  const years = songs.map(s => s.y).filter(y => y != null);
  return {
    meta: { totalSongs: songs.length, mappedSongs: songs.filter(s => s.cs.length).length, totalArtists: artists.length, mappedArtists: artists.filter(a => a.c).length, yearRange: years.length ? [Math.min(...years), Math.max(...years)] : [null, null], placedByCountry },
    geo: { countries: COUNTRIES },
    cartograms: { songs: { active: { 840: { hexes: new Array(10).fill([0, 0]) } } }, artists: { active: {} } },
    artists, songs,
    labels: { genres: { punk: 'Punk', metal: 'Metal', folk: 'Folk' }, vocals: { RAW_SHOUTED: 'Raw shouted' }, tones: { angry: 'Angry' }, ...extra },
  };
}

// 12 US songs (artist 1 on 6, artist 2 on 6; 6 punk, 4 metal, 2 folk), 8 Canadian metal songs, 1 Venezuelan song.
function fixture() {
  nextId = 1;
  const artists = [{ id: 1, n: 'Ann', c: '840' }, { id: 2, n: 'Bob', c: '840' }, { id: 3, n: 'Cy', c: '124' }, { id: 4, n: 'Di', c: '862' }, { id: 5, n: 'Ed', c: null }];
  const songs = [];
  const genres = ['punk', 'punk', 'punk', 'punk', 'punk', 'punk', 'metal', 'metal', 'metal', 'metal', 'folk', 'folk'];
  genres.forEach((g, i) => songs.push(song({ g, y: 1990 + i, aids: [i % 2 ? 2 : 1], cs: ['840'] })));
  for (let i = 0; i < 8; i++) songs.push(song({ g: 'metal', y: 2010 + i, aids: [3], cs: ['124'] }));
  songs.push(song({ g: 'punk', y: 2015, aids: [4], cs: ['862'] }));
  songs.push(song({ g: 'punk', y: 2016, aids: [5], cs: [] }));
  return world(songs, artists);
}
const view = { layer: 'genre', y0: 1990, y1: 2017 };

test('availableLayers offers Stance only when the payload carries stances', () => {
  assert.deepEqual(availableLayers(fixture()).map(l => l.key), ['genre', 'vocal', 'tone']);
  const d = fixture(); d.labels.stances = { EXPLICIT_VEGAN_BAND: 'Explicit vegan band' };
  assert.deepEqual(availableLayers(d).map(l => l.key), ['genre', 'vocal', 'tone', 'stance']);
});

test('a collaboration counts in each of its countries and a song with no country is left out', () => {
  const d = fixture();
  const collab = song({ aids: [1, 3], cs: ['840', '124'], y: 2000 });
  d.songs.push(collab);
  const idx = buildIndex(d);
  const agg = aggregate(d, idx, view);
  assert.ok(agg.countries.get('840').songIds.has(collab.id));
  assert.ok(agg.countries.get('124').songIds.has(collab.id));
  assert.equal(agg.countries.get('840').songs, 13);
  assert.equal(agg.countries.get('124').songs, 9);
  assert.equal(agg.placedSongs, 22);
  assert.ok(![...agg.countries.values()].some(r => r.songIds.has(d.songs.find(s => !s.cs.length && !s.aids.includes(1) && s.aids[0] === 5).id)));
});

test('songs, artists and ratio per country', () => {
  const d = fixture();
  const agg = aggregate(d, buildIndex(d), view);
  const us = agg.countries.get('840');
  assert.deepEqual([us.songs, us.artists, us.ratio], [12, 2, 6]);
  assert.equal(agg.countries.get('124').artists, 1);
});

test('the year window narrows counts and null years only survive the full range', () => {
  const d = fixture();
  d.songs.push(song({ y: null, aids: [3], cs: ['124'] }));
  const idx = buildIndex(d);
  assert.equal(aggregate(d, idx, view).countries.get('124').songs, 9);
  assert.equal(aggregate(d, idx, { layer: 'genre', y0: 2010, y1: 2012 }).countries.get('124').songs, 3);
  assert.equal(songInWindow(song({ y: null }), 2000, 2001, [1990, 2016]), false);
  assert.equal(songInWindow(song({ y: null }), 1990, 2016, [1990, 2016]), true);
});

test('solo marks matched songs without removing any', () => {
  const d = fixture();
  const agg = aggregate(d, buildIndex(d), { ...view, solo: 'punk' });
  const us = agg.countries.get('840');
  assert.equal(us.songs, 12);
  assert.equal(us.matchedSongs, 6);
  assert.equal(agg.countries.get('124').matchedSongs, 0);
});

test('an empty window yields empty structures and no NaN', () => {
  const d = fixture();
  const agg = aggregate(d, buildIndex(d), { layer: 'genre', y0: 1800, y1: 1801 });
  assert.equal(agg.countries.size, 0);
  assert.equal(agg.placedSongs, 0);
  assert.deepEqual(tableRows(agg, buildIndex(d)), []);
  assert.equal(heatRange(agg, 'count'), null);
});

test('median tempo needs ten measured songs', () => {
  const d = fixture();
  d.songs.filter(s => s.cs[0] === '840').slice(0, 9).forEach((s, i) => { s.ha = true; s.bpm = 100 + i; });
  let agg = aggregate(d, buildIndex(d), view);
  assert.equal(agg.countries.get('840').bpm, null);
  d.songs.filter(s => s.cs[0] === '840')[9].ha = true;
  d.songs.filter(s => s.cs[0] === '840')[9].bpm = 200;
  agg = aggregate(d, buildIndex(d), view);
  assert.equal(heatValue(agg.countries.get('840'), 'bpm'), 104.5);
  assert.equal(heatValue(agg.countries.get('840'), 'count', 'artists'), 2);
  assert.deepEqual(heatRange(agg, 'bpm'), [104.5, 104.5]);
});

test('the legend ranks categories, folds the surplus into Other and notes uncoded songs', () => {
  const d = fixture();
  const idx = buildIndex(d);
  const e = legendEntries(d, idx, 'genre');
  assert.deepEqual(e.map(x => x.code), ['metal', 'punk', 'folk']);
  assert.equal(e[0].count, 12);
  const wide = fixture();
  ['a', 'b', 'c', 'd', 'e', 'f', 'g'].forEach(g => wide.songs.push(song({ g, aids: [3], cs: ['124'] })));
  const e2 = legendEntries(wide, buildIndex(wide), 'genre');
  assert.equal(e2.length, 8);
  assert.equal(e2[7].code, REST);
  assert.equal(bucketOf('metal', e2), 'metal');
  assert.equal(bucketOf('zzz', e2), REST);
  const none = fixture(); none.songs.find(s => s.cs.length).g = null;
  assert.equal(legendEntries(none, buildIndex(none), 'genre').at(-1).code, NOT_CODED);
  assert.deepEqual(songBuckets(song({ g: null }), 'genre', idx, e), [NOT_CODED]);
});

test('insights stay silent under ten songs', () => {
  const d = fixture();
  const idx = buildIndex(d);
  const agg = aggregate(d, idx, view);
  assert.deepEqual(countryInsights(agg.countries.get('124'), agg, idx, d, 'genre'), []); // eight songs
  assert.deepEqual(countryInsights(agg.countries.get('862'), agg, idx, d, 'genre'), []);
});

test('a category stands out at 1.35 times the overall share with five songs, and not with four', () => {
  const d = fixture();
  const idx = buildIndex(d);
  const agg = aggregate(d, idx, view);
  const us = countryInsights(agg.countries.get('840'), agg, idx, d, 'genre');
  assert.ok(us.some(i => i.kind === 'lift' && i.text.startsWith('Punk')));
  assert.ok(us.some(i => i.kind === 'concentration' && i.text.includes('6 of its 12 songs')));
  // Four punk songs in a ten-song country are under the five-song floor even at a high lift.
  nextId = 1;
  const small = world([
    ...Array.from({ length: 4 }, () => song({ g: 'punk', aids: [1], cs: ['840'] })),
    ...Array.from({ length: 6 }, () => song({ g: 'metal', aids: [2], cs: ['840'] })),
    ...Array.from({ length: 30 }, () => song({ g: 'metal', aids: [3], cs: ['124'] })),
  ], [{ id: 1, n: 'A', c: '840' }, { id: 2, n: 'B', c: '840' }, { id: 3, n: 'C', c: '124' }]);
  const idx2 = buildIndex(small);
  const agg2 = aggregate(small, idx2, { layer: 'genre', y0: 1990, y1: 2017 });
  assert.ok(!countryInsights(agg2.countries.get('840'), agg2, idx2, small, 'genre').some(i => i.kind === 'lift'));
});

test('hex items put active items first, then legend order, then id', () => {
  const d = fixture();
  const idx = buildIndex(d);
  const items = hexItems(d, idx, '840', { ...view, metric: 'songs', solo: 'punk' });
  assert.equal(items.length, 12);
  assert.ok(items.slice(0, 6).every(i => i.active && i.cat === 'punk'));
  assert.ok(items.slice(6).every(i => !i.active));
  const artists = hexItems(d, idx, '840', { ...view, metric: 'artists' });
  assert.deepEqual(artists.map(i => i.id), [1, 2]);
  assert.ok(artists.every(i => i.kind === 'artist'));
});

test('notDrawn names countries without hexes and counts items beyond the hexes', () => {
  const d = fixture();
  const idx = buildIndex(d);
  d.cartograms.songs.active['840'].hexes = new Array(10).fill([0, 0]);
  const r = notDrawn(d, idx, 'songs');
  assert.deepEqual(r.noHexes.map(c => [c.id, c.n]), [['124', 8], ['862', 1]]);
  assert.equal(r.overflow, 2);
});

test('table rows sort by songs then name', () => {
  const d = fixture();
  const idx = buildIndex(d);
  const rows = tableRows(aggregate(d, idx, view), idx);
  assert.deepEqual(rows.map(r => r.name), ['United States', 'Canada', 'Venezuela']);
  assert.equal(rows[0].ratio, 6);
});

test('the coverage line reads plainly', () => {
  assert.equal(coverageLine({ mappedSongs: 759, totalSongs: 1347, mappedArtists: 265, totalArtists: 643 }), '759 of 1,347 songs placed on a country · 265 of 643 artists');
  assert.equal(coverageLine({ mappedSongs: 1, totalSongs: 1, mappedArtists: 1, totalArtists: 1 }), '1 of 1 song placed on a country · 1 of 1 artist');
});

test('the Finder finds countries, artists and songs, ignoring case and accents', () => {
  const d = fixture();
  d.songs.push(song({ t: 'Café Venezuela', aids: [4], cs: ['862'] }));
  const hits = finderHits('VENEZ', d, buildIndex(d));
  assert.equal(hits[0].kind, 'country');
  assert.equal(hits[0].title, 'Venezuela');
  assert.ok(hits.some(h => h.kind === 'song' && h.title === 'Café Venezuela'));
  assert.deepEqual(finderHits('', d, buildIndex(d)), []);
  assert.deepEqual(finderHits('cafe', d, buildIndex(d)).map(h => h.title), ['Café Venezuela']);
});

test('the histogram counts placed songs per year and is empty without years', () => {
  const d = fixture();
  const h = histogram(d);
  assert.equal(h.length, 2017 - 1990 + 1); // the catalogue's own range, 1990 to 2017
  assert.equal(h.reduce((a, b) => a + b, 0), 21);
  assert.deepEqual(histogram({ songs: [], meta: { yearRange: [null, null] } }), []);
});

test('rankNeighbour steps through the ranked rows, wrapping, and starts at an end when nothing is chosen', () => {
  const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.equal(rankNeighbour(rows, null, 1).id, 'a');
  assert.equal(rankNeighbour(rows, null, -1).id, 'c');
  assert.equal(rankNeighbour(rows, 'a', 1).id, 'b');
  assert.equal(rankNeighbour(rows, 'c', 1).id, 'a');
  assert.equal(rankNeighbour(rows, 'a', -1).id, 'c');
  assert.equal(rankNeighbour([], 'a', 1), null);
});
