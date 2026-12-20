import test from 'node:test';
import assert from 'node:assert/strict';
import { pick } from './siteText.js';

test('an override wins; anything else gives the code text', () => {
  assert.equal(pick({ a: 'New wording' }, 'a', 'Old'), 'New wording');
  assert.equal(pick({}, 'a', 'Old'), 'Old');
  assert.equal(pick(null, 'a', 'Old'), 'Old');
  assert.equal(pick(undefined, 'a', 'Old'), 'Old');
  assert.equal(pick('nope', 'a', 'Old'), 'Old');
});

test('a blank or non-string override gives the code text', () => {
  for (const v of ['', '   ', null, 5, {}, ['x']]) assert.equal(pick({ a: v }, 'a', 'Old'), 'Old', JSON.stringify(v));
});

test('inherited object keys are never overrides', () => {
  assert.equal(pick({}, 'constructor', 'Old'), 'Old');
  assert.equal(pick({}, 'toString', 'Old'), 'Old');
  assert.equal(pick({}, '__proto__', 'Old'), 'Old');
});
