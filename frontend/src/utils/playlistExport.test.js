import { test } from 'node:test';
import assert from 'node:assert/strict';
import { YOUTUBE_LIST_CAP, youtubeParts, listText, isYoutubeId } from './playlistExport.js';

const vid = (n) => `video${String(n).padStart(6, '0')}`.slice(0, 11); // 11 characters
const song = (id, v, extra = {}) => ({ id, title: `T${id}`, artists: ['A'], youtube_id: v, ...extra });

test('the cap is the 50 seen on 2026-12-20', () => {
  assert.equal(YOUTUBE_LIST_CAP, 50);
});

test('isYoutubeId accepts 11 url-safe characters only', () => {
  assert.equal(isYoutubeId('RbvTfvUaBxM'), true);
  assert.equal(isYoutubeId('IIhG5vlG-0A'), true);
  assert.equal(isYoutubeId('short'), false);
  assert.equal(isYoutubeId('has space!!'), false);
  assert.equal(isYoutubeId(null), false);
});

test('youtubeParts builds one watch_videos url for a short list', () => {
  const r = youtubeParts([song(1, vid(1)), song(2, vid(2))]);
  assert.deepEqual(r, {
    parts: [{ url: `https://www.youtube.com/watch_videos?video_ids=${vid(1)},${vid(2)}`, from: 1, to: 2, count: 2 }],
    skipped: 0,
  });
});

test('youtubeParts skips songs with no or malformed video id and counts them', () => {
  const r = youtubeParts([song(1, vid(1)), song(2, null), song(3, 'bad'), song(4, vid(4))]);
  assert.equal(r.skipped, 2);
  assert.equal(r.parts[0].count, 2);
  assert.ok(r.parts[0].url.endsWith(`${vid(1)},${vid(4)}`));
});

test('youtubeParts drops a repeated video id but does not count it skipped', () => {
  const r = youtubeParts([song(1, vid(1)), song(2, vid(1)), song(3, vid(3))]);
  assert.equal(r.skipped, 0);
  assert.equal(r.parts[0].count, 2);
});

test('youtubeParts splits at the cap and reports from/to/count per part', () => {
  const songs = [1, 2, 3, 4, 5, 6, 7].map((n) => song(n, vid(n)));
  const r = youtubeParts(songs, 3);
  assert.deepEqual(r.parts.map((p) => [p.from, p.to, p.count]), [[1, 3, 3], [4, 6, 3], [7, 7, 1]]);
  assert.ok(r.parts[2].url.endsWith(`video_ids=${vid(7)}`));
});

test('youtubeParts returns no parts for an empty list', () => {
  assert.deepEqual(youtubeParts([]), { parts: [], skipped: 0 });
});

test('listText joins Title – Artist lines and handles commas, quotes and non-ASCII', () => {
  const text = listText([
    { id: 1, title: 'Hello, "World"', artists: ['Beyoncé'] },
    { id: 2, title: 'Ça ira', artists: ['Les Sans-Culottes'] },
  ]);
  assert.equal(text, 'Hello, "World" – Beyoncé\nÇa ira – Les Sans-Culottes');
});

test('listText joins several artists with ", " and copes with none', () => {
  assert.equal(listText([{ id: 1, title: 'Duet', artists: ['A', 'B'] }]), 'Duet – A, B');
  assert.equal(listText([{ id: 1, title: 'Solo', artists: [] }]), 'Solo');
  assert.equal(listText([]), '');
});
