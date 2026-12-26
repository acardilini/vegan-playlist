import test from 'node:test';
import assert from 'node:assert/strict';
import { SONGS_SHOWN, visibleSongs, releaseLine, checkable, checkSummary, songMark } from './songCheck.js';

test('five songs are shown until the rest are asked for', () => {
  const songs = [1, 2, 3, 4, 5, 6, 7].map((id) => ({ id }));
  assert.equal(SONGS_SHOWN, 5);
  assert.deepEqual(visibleSongs(songs, false).map((s) => s.id), [1, 2, 3, 4, 5]);
  assert.equal(visibleSongs(songs, true).length, 7);
});

test('the release line uses what is known', () => {
  assert.equal(releaseLine({ release: 'No Cure for Death', year: 2017 }), 'No Cure for Death, 2017');
  assert.equal(releaseLine({ release: 'No Cure for Death', year: null }), 'No Cure for Death');
  assert.equal(releaseLine({ release: null, year: 2017 }), '2017');
  assert.equal(releaseLine({ release: null, year: null }), '');
});

const titles = (...names) => names.map((title, i) => ({ id: i + 1, title }));
const answer = (found, o = {}) => ({ total: found.length, songs: found.map((f, i) => ({ id: i + 1, found: f, same_release: false })), label_no_match: false, partial: false, ...o });

test('the summary says how many were found, and which were not', () => {
  const two = titles('Transaction', 'Like Animals');
  assert.deepEqual(checkSummary(answer([true, true]), two, 'Sect'), { text: 'Found 2 of 2 songs', tone: 'ok' });
  assert.deepEqual(checkSummary(answer([true]), titles('A'), 'Sect'), { text: 'Found 1 of 1 song', tone: 'ok' });
  assert.deepEqual(checkSummary(answer([true, false]), two, 'Sect'), { text: 'Found 1 of 2. Not found: Like Animals', tone: 'warn' });
  assert.deepEqual(checkSummary(answer([true, false, false, false, false, false]), titles('A', 'B', 'C', 'D', 'E', 'F'), 'Sect'),
    { text: 'Found 1 of 6. Not found: B, C, D and 2 more', tone: 'warn' });
  assert.deepEqual(checkSummary(answer([false, false]), two, 'Sect'),
    { text: "Found none of your 2 songs. That doesn't rule the page out.", tone: 'warn' });
  assert.deepEqual(checkSummary(answer([false]), titles('A'), 'Sect'),
    { text: "Didn't find your song. That doesn't rule the page out.", tone: 'warn' });
});

test('a label page and a part-read catalogue say so', () => {
  const two = titles('Transaction', 'Like Animals');
  assert.deepEqual(checkSummary(answer([false, false], { label_no_match: true }), two, 'Sect'),
    { text: 'A label page with nothing credited to Sect.', tone: 'warn' });
  assert.equal(checkSummary(answer([true, false], { partial: true }), two, 'Sect').text,
    'Found 1 of 2. Not found: Like Animals. Only the first 40 releases were read.');
  assert.equal(checkSummary(answer([false, false], { partial: true }), two, 'Sect').text,
    "Found none of your 2 songs. That doesn't rule the page out. Only the first 40 releases were read.");
});

test('only a bandcamp.com page can be checked', () => {
  assert.equal(checkable('https://a-band.bandcamp.com'), true);
  assert.equal(checkable('http://aband.bandcamp.com/music'), true);
  for (const bad of ['https://bandcamp.example.com', 'https://a.bandcamp.com.evil.com', 'javascript:alert(1)', '', null]) {
    assert.equal(checkable(bad), false, String(bad));
  }
});

test('each listed song is marked from the last answer', () => {
  const r = answer([true, true, false]);
  r.songs[0].same_release = true;
  assert.deepEqual(songMark(r, 1), { text: 'same release', found: true });
  assert.deepEqual(songMark(r, 2), { text: 'title found', found: true });
  assert.deepEqual(songMark(r, 3), { text: 'not found', found: false });
  assert.equal(songMark(null, 1), null);
  assert.equal(songMark(answer([false], { label_no_match: true }), 1), null);
  assert.equal(songMark(r, 99), null);
});

test('releases that could not be read are mentioned', () => {
  const two = titles('Transaction', 'Like Animals');
  assert.equal(checkSummary(answer([true, false], { unread: 1 }), two, 'Sect').text,
    "Found 1 of 2. Not found: Like Animals. 1 release couldn't be read.");
  assert.equal(checkSummary(answer([false, false], { unread: 2, partial: true }), two, 'Sect').text,
    "Found none of your 2 songs. That doesn't rule the page out. Only the first 40 releases were read. 2 releases couldn't be read.");
});
