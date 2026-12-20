import test from 'node:test';
import assert from 'node:assert/strict';
import { EXPLORE_OPTIONS, optionForPath, hasMapState } from './exploreOptions.js';

test('the five options come in the agreed order with the right routes', () => {
  assert.deepEqual(EXPLORE_OPTIONS.map(o => [o.key, o.to]), [
    ['world', '/explore/world'],
    ['map', '/explore/map'],
    ['data', '/explore/data'],
    ['words', '/explore/words'],
    ['stories', '/explore/stories'],
  ]);
});

test('the song map is called Song map and the world map stays World map', () => {
  assert.equal(EXPLORE_OPTIONS.find(o => o.key === 'map').title, 'Song map');
  assert.equal(EXPLORE_OPTIONS.find(o => o.key === 'world').title, 'World map');
});

test('every option is live now, and the world map is called World map', () => {
  assert.deepEqual(EXPLORE_OPTIONS.filter(o => o.soon), []);
  assert.equal(EXPLORE_OPTIONS.find(o => o.key === 'world').title, 'World map');
});

test('every option has a title and a hint', () => {
  for (const o of EXPLORE_OPTIONS) {
    assert.ok(o.title.length > 0, `${o.key} title`);
    assert.ok(o.hint.length > 0, `${o.key} hint`);
  }
});

test('optionForPath finds the option a path belongs to, including sub-pages and a trailing slash', () => {
  assert.equal(optionForPath('/explore/map').key, 'map');
  assert.equal(optionForPath('/explore/stories/from-shouts-to-growls').key, 'stories');
  assert.equal(optionForPath('/explore/data/over-time').key, 'data');
  assert.equal(optionForPath('/explore/words/').key, 'words');
  assert.equal(optionForPath('/explore/world').key, 'world');
});

test('optionForPath gives null for the landing page, non-Explore paths and look-alikes', () => {
  assert.equal(optionForPath('/explore'), null);
  assert.equal(optionForPath('/explore/'), null);
  assert.equal(optionForPath('/artists'), null);
  assert.equal(optionForPath('/explore/mapping'), null);
  assert.equal(optionForPath('/explore/worldly'), null);
});

test('hasMapState is true when there is any query parameter, with or without the question mark', () => {
  assert.equal(hasMapState('?space=thematic&colour=genre'), true);
  assert.equal(hasMapState('view=1,2,3'), true);
  assert.equal(hasMapState('?dim=3d'), true);
});

test('hasMapState is false for an empty query', () => {
  assert.equal(hasMapState(''), false);
  assert.equal(hasMapState('?'), false);
  assert.equal(hasMapState(undefined), false);
});
