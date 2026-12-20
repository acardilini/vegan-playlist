import test from 'node:test';
import assert from 'node:assert/strict';
import { nudgeFor } from './suggestNudge.js';

test('each context has a lead, a link label and a Suggest address', () => {
  for (const c of ['footer', 'explore', 'stories']) {
    const n = nudgeFor(c);
    assert.ok(n, c);
    assert.ok(n.lead.length > 0 && n.link.length > 0, c);
    assert.ok(n.to.startsWith('/suggest'), c);
  }
});

test('the footer link opens the new-song form', () => {
  assert.equal(nudgeFor('footer').to, '/suggest?kind=new_song');
});

test('copy is plain: no exclamation marks and no emoji', () => {
  for (const c of ['footer', 'explore', 'stories']) {
    const n = nudgeFor(c);
    assert.ok(!/[!]/.test(n.lead + n.link), c);
    assert.ok(!/\p{Extended_Pictographic}/u.test(n.lead + n.link), c);
  }
});

test('an unknown context gives null, including inherited object keys', () => {
  assert.equal(nudgeFor('constructor'), null);
  assert.equal(nudgeFor('toString'), null);
  assert.equal(nudgeFor('about'), null); // About already carries its own Get involved button
  assert.equal(nudgeFor(''), null);
  assert.equal(nudgeFor(undefined), null);
});
