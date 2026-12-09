import test from 'node:test';
import assert from 'node:assert/strict';
import { isNavActive } from './navActive.js';

test('home is active only on the home page', () => {
  assert.equal(isNavActive('/', '/'), true);
  assert.equal(isNavActive('/explore', '/'), false);
  assert.equal(isNavActive('/artists', '/'), false);
});

test('Explore is active on the landing page and on every page under it', () => {
  assert.equal(isNavActive('/explore', '/explore'), true);
  assert.equal(isNavActive('/explore/', '/explore'), true);
  assert.equal(isNavActive('/explore/data/over-time', '/explore'), true);
  assert.equal(isNavActive('/explore/stories/from-shouts-to-growls', '/explore'), true);
});

test('Explore is not active on look-alike or unrelated paths', () => {
  assert.equal(isNavActive('/explorer', '/explore'), false);
  assert.equal(isNavActive('/artist/1', '/explore'), false);
  assert.equal(isNavActive('/', '/explore'), false);
});

test('Artists is active on its own page, not on a single artist page', () => {
  assert.equal(isNavActive('/artists', '/artists'), true);
  assert.equal(isNavActive('/artist/1', '/artists'), false);
});
