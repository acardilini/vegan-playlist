import test from 'node:test';
import assert from 'node:assert/strict';
import { songRows, newSongs, sourceHealth, stripMessage, countsLine, applyLabel, alsoOnText } from './catalogueModel.js';

const song = (key, state = 'new', extra = {}) => ({ key, title: key, state, also_on: [], sources: {}, match: null, ...extra });
const releases = [
  { source: 'spotify', name: 'Album A', album_type: 'album', release_date: '2019-05-01', songs: [song('a1'), song('a2', 'in_catalogue')] },
  { source: 'bandcamp', name: 'Held only', album_type: 'single', release_date: '2020-01-01', songs: [song('h1', 'in_catalogue')] },
  { source: 'spotify', name: 'Undated', album_type: null, release_date: null, songs: [song('u1')] },
  { source: 'spotify', name: 'Empty', album_type: 'album', release_date: '2021-01-01', songs: [] },
];

test('songRows New: only new songs, flat, each with its release name and year (blank when undated)', () => {
  const rows = songRows(releases, 'new');
  assert.deepEqual(rows.map((r) => r.kind), ['song', 'song']);
  assert.deepEqual(rows.map((r) => [r.song.key, r.releaseName, r.year]), [['a1', 'Album A', '2019'], ['u1', 'Undated', '']]);
});

test('songRows All: a release row precedes its songs, and a release with no songs is skipped', () => {
  const rows = songRows(releases, 'all');
  assert.deepEqual(rows.map((r) => (r.kind === 'release' ? `R:${r.name}` : r.song.key)), ['R:Album A', 'a1', 'a2', 'R:Held only', 'h1', 'R:Undated', 'u1']);
  assert.deepEqual(rows[0], { kind: 'release', name: 'Album A', albumType: 'album', year: '2019', hasNew: true, songs: releases[0].songs });
  assert.equal(rows[3].hasNew, false);
  assert.equal(rows[5].albumType, '');
});

test('newSongs lists every new song whatever the view', () => {
  assert.deepEqual(newSongs(releases).map((s) => s.key), ['a1', 'u1']);
  assert.deepEqual(newSongs([]), []);
});

test('sourceHealth: a failed source is an error with its message (or a default), a healthy one says nothing', () => {
  const pills = sourceHealth({
    spotify: { status: 'ok', songs: 10, overlap: 4 },
    bandcamp: { status: 'error', message: 'Bandcamp was unreachable' },
    musicbrainz: { status: 'error' },
  }, { catalogueSongs: 3 });
  assert.deepEqual(pills.map((p) => [p.source, p.tone, p.text, p.clickable]), [
    ['bandcamp', 'error', 'Bandcamp: Bandcamp was unreachable', false],
    ['musicbrainz', 'error', 'MusicBrainz: could not be read this time', false],
  ]);
});

test('sourceHealth: partial reads name their limit', () => {
  const pills = sourceHealth({
    bandcamp: { status: 'ok', truncated: true, songs: 5, overlap: 2 },
    musicbrainz: { status: 'ok', truncated: true, songs: 5, overlap: 2 },
    spotify: { status: 'ok', truncated: true, songs: 5, overlap: 2 },
  }, { catalogueSongs: 1 });
  assert.deepEqual(pills.map((p) => [p.source, p.tone, p.text]), [
    ['bandcamp', 'warn', 'Bandcamp: partial (first 40 releases)'],
    ['musicbrainz', 'warn', 'MusicBrainz: partial (first 1,000 recordings)'],
    ['spotify', 'warn', 'Spotify: partial'],
  ]);
});

test('sourceHealth: a source sharing nothing is a clickable warning only when something else could be compared', () => {
  const src = { bandcamp: { status: 'ok', songs: 5, overlap: 0 } };
  const [p] = sourceHealth(src, { catalogueSongs: 2 }); // the catalogue has songs to compare with
  assert.deepEqual([p.source, p.tone, p.clickable], ['bandcamp', 'warn', true]);
  assert.match(p.text, /Bandcamp shares no songs.*right band/);
  assert.equal(sourceHealth({ ...src, spotify: { status: 'ok', songs: 3, overlap: 0 } }, { catalogueSongs: 0 }).length, 2); // another source has songs
  assert.deepEqual(sourceHealth(src, { catalogueSongs: 0 }), []); // nothing to compare with
  assert.deepEqual(sourceHealth({ bandcamp: { status: 'ok', songs: 0, overlap: 0 } }, { catalogueSongs: 9 }), []);
});

test('sourceHealth: a source is never compared with itself, and a failed or empty other source is nothing to compare with', () => {
  const lone = { spotify: { status: 'ok', songs: 12, overlap: 0 }, musicbrainz: { status: 'ok', songs: 0, overlap: 0 } };
  assert.deepEqual(sourceHealth(lone, { catalogueSongs: 0 }), []); // a freshly promoted lead: no catalogue, no other source with songs
  const failed = { spotify: { status: 'ok', songs: 12, overlap: 0 }, bandcamp: { status: 'error', message: 'down', songs: 9 } };
  assert.deepEqual(sourceHealth(failed, { catalogueSongs: 0 }).map((p) => p.source), ['bandcamp']);
});

test('alsoOnText names where else a song is listed, or nothing', () => {
  assert.equal(alsoOnText({ also_on: ['Album B', 'Single C'] }), 'also on Album B, Single C');
  assert.equal(alsoOnText({ also_on: [] }), '');
  assert.equal(alsoOnText({}), '');
});

test('sourceHealth: a failed source with truncated or zero overlap flags is still only the error', () => {
  const pills = sourceHealth({ bandcamp: { status: 'error', truncated: true, songs: 5, overlap: 0 } }, { otherSongs: true, catalogueSongs: 4 });
  assert.equal(pills.length, 1);
  assert.equal(pills[0].tone, 'error');
});

test('stripMessage: only after a complete read, and only for the two reviewed-state mismatches', () => {
  assert.deepEqual(stripMessage({ readOk: true, reviewed: false, counts: { new: 0 } }), { tone: 'info', text: 'Nothing new left.', action: 'mark' });
  assert.deepEqual(stripMessage({ readOk: true, reviewed: true, counts: { new: 3 } }), { tone: 'warn', text: '3 new since you marked this reviewed.', action: 'unmark' });
  assert.equal(stripMessage({ readOk: false, reviewed: false, counts: { new: 0 } }), null);
  assert.deepEqual(stripMessage({ readOk: true, reviewed: true, counts: { new: 0 } }), { tone: 'ok', text: 'Catalogue reviewed, nothing new.', action: null });
  assert.equal(stripMessage({ readOk: true, reviewed: false, counts: { new: 2 } }), null);
  assert.equal(stripMessage({ readOk: true, reviewed: false, counts: null }), null);
});

test('countsLine and applyLabel', () => {
  assert.equal(countsLine({ new: 3, in_catalogue: 120, rejected: 2, single_source: 5 }), '3 new · 120 held · 2 rejected · 5 on one source only');
  assert.equal(countsLine(null), '');
  assert.equal(applyLabel(3, 1), 'Apply: process 3 · reject 1');
  assert.equal(applyLabel(0, 0), 'Apply: process 0 · reject 0');
});
