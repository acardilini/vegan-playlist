import { test } from 'node:test';
import assert from 'node:assert';
import { groupReleases, factsLine, listenLinks, formatDuration, thumbnail } from './artistPageModel.js';

const song = (id, title, album, date, extra = {}) => ({ id, title, album_name: album, release_date: date, ...extra });

test('releases are newest first, with songs that have no release last', () => {
  const out = groupReleases([
    song(1, 'Old', 'First', '1999-05-01'), song(2, 'Loose', null, null), song(3, 'New', 'Second', '2024-02-01'),
  ]);
  assert.deepStrictEqual(out.map((r) => r.name), ['Second', 'First', 'Other songs']);
});

test('a release with one song is a single row that says where it came from', () => {
  const [own, album, loose] = groupReleases([
    song(1, 'Desolate', 'Amidst The Gray', '2024-01-01'),
    song(2, 'Show Them The Bodies', 'show them the bodies ', '2025-01-01'),
    song(3, 'Loose', null, null),
  ]);
  assert.deepStrictEqual([own.single, own.subtitle], [true, 'Single · 2025']);
  assert.deepStrictEqual([album.single, album.subtitle], [true, 'Amidst The Gray · 2024']);
  assert.deepStrictEqual([loose.single, loose.subtitle], [true, '']);
});

test('a release with more songs gets a heading with its year and count', () => {
  const [r] = groupReleases([song(1, 'A', 'Still', '2025-03-01'), song(2, 'B', 'Still', '2025-03-01')]);
  assert.deepStrictEqual([r.single, r.subtitle, r.songs.map((s) => s.id)], [false, '2025 · 2 songs', [1, 2]]);
});

test('a release takes its cover from the small picture, else the first', () => {
  const images = [{ url: 'big', width: 640 }, { url: 'small', width: 64 }];
  assert.strictEqual(groupReleases([song(1, 'A', 'X', '2000-01-01', { album_images: images })])[0].cover, 'small');
  assert.strictEqual(groupReleases([song(1, 'A', 'X', '2000-01-01')])[0].cover, null);
});

test('the facts line shows only what is recorded', () => {
  assert.strictEqual(
    factsLine({ country: 'Australia', first_release_year: 2013, last_release_year: 2026 }, 31),
    'Australia · 31 songs · Released 2013–2026');
  assert.strictEqual(factsLine(null, '1'), '1 song');
  // The formed year is deliberately never printed (curator, 2026-11-23: it often clashes with the releases).
  assert.strictEqual(factsLine({ formed_year: 2009 }, 2), '2 songs');
});

test('listen links: safe addresses only, and one Bandcamp button', () => {
  const labels = (a) => listenLinks(a).map((l) => l.label);
  assert.deepStrictEqual(labels({ spotify_url: 'https://s', bandcamp_url: 'https://x.bandcamp.com', website_url: 'https://x.bandcamp.com' }), ['Spotify', 'Bandcamp']);
  assert.deepStrictEqual(labels({ bandcamp_url: 'https://x.bandcamp.com', website_url: 'https://y.bandcamp.com/music' }), ['Bandcamp']);
  assert.deepStrictEqual(labels({ website_url: 'https://y.bandcamp.com' }), ['Bandcamp']);
  assert.deepStrictEqual(labels({ spotify_url: 'javascript:alert(1)', website_url: 'https://band.example' }), ['Website']);
});

test('a song with no length shows nothing rather than 0:00', () => {
  assert.strictEqual(formatDuration(188000), '3:08');
  assert.strictEqual(formatDuration(null), '');
});

test('a thumbnail is the smallest picture that is still sharp enough', () => {
  const images = [{ url: 'big', width: 640 }, { url: 'mid', width: 320 }, { url: 'tiny', width: 160 }];
  assert.strictEqual(thumbnail(images, 200), 'mid');
  assert.strictEqual(thumbnail(images, 900), 'big');
  assert.strictEqual(thumbnail([], 200), null);
});
