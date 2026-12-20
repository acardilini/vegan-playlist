import test from 'node:test';
import assert from 'node:assert/strict';
import { pageName, fullTitle } from './pageTitles.js';

test('static routes have their own title, with or without a trailing slash', () => {
  assert.equal(pageName('/'), 'Home');
  assert.equal(pageName('/about/reference'), 'Analysis reference');
  assert.equal(pageName('/explore/data/over-time/'), 'Data: Over time');
});

test('routes with an id get a generic name until the page knows the real one', () => {
  assert.equal(pageName('/song/12'), 'Song');
  assert.equal(pageName('/artist/7'), 'Artist');
  assert.equal(pageName('/explore/stories/who-gets-named'), 'Story');
  assert.equal(pageName('/admin/songs'), 'Admin');
});

test('an unknown path has no name (the page decides, or the site title stays)', () => {
  assert.equal(pageName('/nowhere'), null);
  assert.equal(pageName('/constructor'), null);
});

test('fullTitle puts the page first and the site last', () => {
  assert.equal(fullTitle('Song'), 'Song - The Vegan Playlist');
  assert.equal(fullTitle(null), 'The Vegan Playlist');
  assert.equal(fullTitle(''), 'The Vegan Playlist');
});
