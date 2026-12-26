import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createTitles, fullTitle } from './pageTitles.js';

const server = createRequire(import.meta.url)('../../../backend/utils/pageWords.js');
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const app = createTitles(read('../../../backend/data/page_words.json'), Object.keys(read('../../../backend/data/genre_hierarchy.json')));

test('the app and the server give every address the same title', () => {
  for (const [p, q] of [['/', ''], ['/', '?parent_genres=punk'], ['/', '?targets=cows'], ['/', '?targets=cows&page=2'],
    ['/', '?parent_genres=other'], ['/artists', ''], ['/Artists/', ''], ['/explore/data/sound', ''], ['/song/1', ''],
    ['/artist/7', ''], ['/explore/stories/x', ''], ['/admin', ''], ['/admin/songs', ''], ['/playlists', ''], ['/nowhere', '']]) {
    assert.equal(app.documentTitle(p, q), server.documentTitle(p, q), p + q);
  }
  assert.equal(app.songTitle('T', ['A', 'B']), server.songTitle('T', ['A', 'B']));
  assert.equal(app.songTitle('T', []), server.songTitle('T', []));
  assert.equal(app.artistTitle('A $& {name}'), server.artistTitle('A $& {name}'));
  assert.equal(app.storyTitle('S'), server.storyTitle('S'));
});

test('pages that load a record are dynamic, so their first title is left as the server sent it', () => {
  for (const p of ['/song/12', '/artist/7/', '/explore/stories/x']) assert.equal(app.isDynamic(p), true, p);
  for (const p of ['/', '/artists', '/explore/stories']) assert.equal(app.isDynamic(p), false, p);
});

test('fullTitle puts the page first and the site last', () => {
  assert.equal(fullTitle('Song'), 'Song - The Vegan Playlist');
  assert.equal(fullTitle(null), 'The Vegan Playlist');
  assert.equal(fullTitle(''), 'The Vegan Playlist');
});
