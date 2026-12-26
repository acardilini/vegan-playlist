import test from 'node:test';
import assert from 'node:assert/strict';
import { SONGS_SHOWN, visibleSongs, releaseLine } from './songCheck.js';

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
