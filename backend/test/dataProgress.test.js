const { test } = require('node:test');
const assert = require('node:assert');
const { formatProgress } = require('../scripts/dataProgress');

const stats = {
  liveSongs: 1347, liveArtists: 643, artistsWithCountry: 265, songsPlaced: 759,
  songsWithLanguage: 492, realLyrics: 1014, draftsWaiting: 296, applePending: 944, appleConfirmed: 1304, youtubePending: 58, youtubeConfirmed: 856,
  artistsWithBio: 2, songsNoGenre: 136,
};

test('each measure is one line with thousands separators and a percentage', () => {
  const lines = formatProgress(stats).split('\n');
  assert.ok(lines.includes('Countries: 265 of 643 artists (41%), 759 of 1,347 songs placed (56%)'));
  assert.ok(lines.includes('Languages: 492 of 1,347 songs have one (37%)'));
  assert.ok(lines.includes('Lyrics: 1,014 of 1,347 songs have real lyrics (75%), 296 AI drafts waiting'));
  assert.ok(lines.includes('Apple Music links: 1,304 confirmed, 944 proposed'));
  assert.ok(lines.includes('YouTube Music links: 856 confirmed, 58 proposed'));
  assert.ok(lines.includes('Bios: 2 of 643 artists (0%)'));
  assert.ok(lines.includes('Genre: 136 songs show no genre'));
});

test('a missing key prints n/a and never undefined or NaN', () => {
  const text = formatProgress({ liveSongs: 1347 });
  assert.ok(!/undefined|NaN/.test(text));
  assert.ok(text.split('\n').some((l) => l.startsWith('Countries:') && l.includes('n/a')));
  assert.ok(!/undefined|NaN/.test(formatProgress({})));
  assert.ok(!/undefined|NaN/.test(formatProgress(null)));
});

test('a zero denominator gives n/a, not a percentage', () => {
  const text = formatProgress({ liveSongs: 0, liveArtists: 0, artistsWithCountry: 0, songsPlaced: 0 });
  assert.ok(!/NaN|Infinity/.test(text));
});
