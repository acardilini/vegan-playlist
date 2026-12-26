const { test } = require('node:test');
const assert = require('node:assert');
const w = require('../utils/pageWords');
const taxonomy = require('../data/taxonomy.json');

test('titles', () => {
  assert.equal(w.documentTitle('/', ''), 'The Vegan Playlist - songs about animals, veganism and animal liberation');
  assert.equal(w.documentTitle('/', '?parent_genres=punk'), 'Vegan and animal rights punk songs - The Vegan Playlist');
  assert.equal(w.documentTitle('/', '?targets=fur_trade'), 'Songs about the fur trade - The Vegan Playlist');
  assert.equal(w.documentTitle('/artists', ''), 'Artists - The Vegan Playlist');
  assert.equal(w.documentTitle('/nowhere', ''), 'Page not found - The Vegan Playlist');
  assert.equal(w.songTitle('I Broke The Law', ['Joy Askew']), 'I Broke The Law - Joy Askew - The Vegan Playlist');
  assert.equal(w.songTitle('X', ['A', 'B']), 'X - A, B - The Vegan Playlist');
  assert.equal(w.songTitle('X', []), 'X - The Vegan Playlist');
  assert.equal(w.artistTitle('Sect'), 'Sect - songs about animals - The Vegan Playlist');
  assert.equal(w.storyTitle('Who gets named?'), 'Who gets named? - The Vegan Playlist');
});

test('a list page is exactly one known filter', () => {
  assert.deepEqual(w.listPageOf('?parent_genres=punk'), { kind: 'genre', value: 'punk' });
  assert.deepEqual(w.listPageOf('?targets=cows'), { kind: 'subject', value: 'cows' });
  for (const q of ['', '?parent_genres=punk&page=2', '?parent_genres=punk&parent_genres=metal', '?parent_genres=other',
    '?parent_genres=polka', '?targets=apathy', '?targets=constructor', '?genres=punk', '?q=punk']) {
    assert.equal(w.listPageOf(q), null, q);
  }
});

test('paths', () => {
  const type = (p) => w.classifyPath(p).type;
  assert.deepEqual(w.classifyPath('/song/12/'), { type: 'song', path: '/song/12', id: '12' });
  assert.deepEqual(w.classifyPath('/explore/stories/who-gets-named'), { type: 'story', path: '/explore/stories/who-gets-named', slug: 'who-gets-named' });
  assert.equal(type('/'), 'home');
  assert.equal(type('/artist/7'), 'artist');
  for (const p of ['/artists', '/about/reference', '/explore/data/animals']) assert.equal(type(p), 'page', p);
  for (const p of ['/playlists', '/dashboard', '/explore/data/stories/x']) assert.equal(type(p), 'redirect', p);
  for (const p of ['/nope', '/admin', '/admin/songs', '/song', '/song/1/2', '/explore/zzz', '/constructor']) assert.equal(type(p), 'unknown', p);
});

test('capital letters find the same page, as they do in the app', () => {
  assert.deepEqual(w.classifyPath('/About'), { type: 'page', path: '/about' });
  assert.deepEqual(w.classifyPath('/Song/12'), { type: 'song', path: '/song/12', id: '12' });
  assert.equal(w.classifyPath('/PLAYLISTS').type, 'redirect');
  assert.equal(w.documentTitle('/Artists', ''), 'Artists - The Vegan Playlist');
});

test('every species and every chosen industry has a phrase', () => {
  const groups = ['mammals', 'birds', 'companions', 'marine_mammals', 'marine_fish', 'terrestrial_wildlife',
    'agriculture', 'testing', 'entertainment', 'materials', 'environment'];
  const want = taxonomy.targets.filter((t) => groups.includes(t.group) || t.id === 'speciesism').map((t) => t.id).sort();
  assert.deepEqual(Object.keys(w.words.subjects).sort(), want);
});
