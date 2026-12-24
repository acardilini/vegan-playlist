import test from 'node:test';
import assert from 'node:assert/strict';
import { nudgeFor } from './suggestNudge.js';
import { prefillFromSearch } from './suggestForm.js';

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

test('on a song or artist page the footer link opens the form about that song or artist', () => {
  assert.equal(nudgeFor('footer', '/song/12').to, '/suggest?song=12');
  assert.equal(nudgeFor('footer', '/artist/339').to, '/suggest?artist=339');
  assert.equal(nudgeFor('footer', '/song/12/').to, '/suggest?song=12');
  const search = nudgeFor('footer', '/artist/339').to.replace('/suggest', '');
  assert.deepEqual(prefillFromSearch(search).target, { type: 'artist', id: 339 }, 'the form understands the address');
});

test('every other page, and an id that is not a positive whole number, opens the plain form', () => {
  const plain = ['/', '/artists', '/suggest', '/admin/artist/12', '/song/abc', '/song/0', '/song/12abc', '/song/12/more', '/song/99999999999999999999', ''];
  for (const p of plain) assert.equal(nudgeFor('footer', p).to, '/suggest', p);
  assert.equal(nudgeFor('footer', '/song/12').to, '/suggest?song=12');
  assert.equal(nudgeFor('footer').to, '/suggest', 'one page never changes the link for the next');
});
