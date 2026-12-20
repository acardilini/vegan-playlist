import test from 'node:test';
import assert from 'node:assert/strict';
import { nudgeFor } from './suggestNudge.js';

test('the footer link is short and opens the Suggest page', () => {
  const n = nudgeFor('footer');
  assert.ok(n);
  assert.equal(n.to, '/suggest');
  assert.ok(n.link.length > 0 && n.link.length <= 30);
});

test('copy is plain: no exclamation marks and no emoji', () => {
  const n = nudgeFor('footer');
  assert.ok(!/[!]/.test(n.link));
  assert.ok(!/\p{Extended_Pictographic}/u.test(n.link));
});

test('only the footer has one: other pages, and inherited object keys, give null', () => {
  for (const c of ['explore', 'stories', 'about', 'constructor', 'toString', '', undefined]) assert.equal(nudgeFor(c), null, String(c));
});
