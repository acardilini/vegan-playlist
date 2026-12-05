import test from 'node:test';
import assert from 'node:assert/strict';
import { backLabel, canGoBack } from './backNav.js';

test('a short string fromLabel becomes the back label', () => {
  assert.equal(backLabel({ fromLabel: 'Back to Words' }), 'Back to Words');
});

test('anything else gives null so the plain Back shows', () => {
  for (const s of [null, undefined, {}, 7, 'x', { fromLabel: '' }, { fromLabel: 5 }, { fromLabel: 'x'.repeat(41) }]) {
    assert.equal(backLabel(s), null, JSON.stringify(s));
  }
});

test('a direct visit has the default location key and cannot go back in-app', () => {
  assert.equal(canGoBack('default'), false);
  assert.equal(canGoBack('k9x2ab'), true);
});
