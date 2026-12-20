import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldMoveFocus } from './focusPolicy.js';

const at = (pathname, search = '', hash = '') => ({ pathname, search, hash });

test('the first render never moves focus', () => {
  assert.equal(shouldMoveFocus(null, at('/')), false);
});

test('a new path moves focus to the page', () => {
  assert.equal(shouldMoveFocus(at('/a'), at('/b')), true);
  assert.equal(shouldMoveFocus(at('/song/1'), at('/song/2')), true);
});

test('a query-only change (filters, map state) never moves focus', () => {
  assert.equal(shouldMoveFocus(at('/search', '?q=a'), at('/search', '?q=b')), false);
  assert.equal(shouldMoveFocus(at('/explore/map', ''), at('/explore/map', '?space=audio&view=1,2,3')), false);
});

test('a hash-only change or the same location never moves focus', () => {
  assert.equal(shouldMoveFocus(at('/about/reference'), at('/about/reference', '', '#moods')), false);
  assert.equal(shouldMoveFocus(at('/x', '?a=1', '#h'), at('/x', '?a=1', '#h')), false);
});
