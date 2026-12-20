import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_PLAYLIST, parseStored, serialize, addIds, removeId, reconcile, parseShared, sharePath } from './myPlaylist.js';

test('parseStored returns [] for null, garbage JSON, wrong version and non-arrays', () => {
  assert.deepEqual(parseStored(null), []);
  assert.deepEqual(parseStored('{nope'), []);
  assert.deepEqual(parseStored('{"v":2,"ids":[1,2]}'), []);
  assert.deepEqual(parseStored('{"v":1,"ids":"1,2"}'), []);
  assert.deepEqual(parseStored('[1,2]'), []);
  assert.deepEqual(parseStored('7'), []);
});

test('parseStored drops 1e3, -4, 0, 2.5, strings and duplicates and keeps order', () => {
  // The last id is written as raw JSON text: it is larger than the largest safe integer.
  const raw = '{"v":1,"ids":[5,"1e3",-4,0,2.5,"x",5,9,null,3,9007199254740993]}';
  assert.deepEqual(parseStored(raw), [5, 9, 3]);
});

test('parseStored truncates to 300', () => {
  const ids = Array.from({ length: 400 }, (_, i) => i + 1);
  const out = parseStored(JSON.stringify({ v: 1, ids }));
  assert.equal(out.length, MAX_PLAYLIST);
  assert.equal(out[299], 300);
});

test('serialize round-trips through parseStored', () => {
  assert.deepEqual(parseStored(serialize([4, 8, 15])), [4, 8, 15]);
});

test('addIds appends new ids in order and skips ones already there', () => {
  const r = addIds([1, 2], [2, 3, 4, 3]);
  assert.deepEqual(r, { list: [1, 2, 3, 4], added: 2, blocked: 0 });
});

test('addIds blocks ids past the limit and reports blocked', () => {
  assert.deepEqual(addIds([1, 2], [3, 4, 5], 3), { list: [1, 2, 3], added: 1, blocked: 2 });
});

test('addIds ignores invalid ids', () => {
  assert.deepEqual(addIds([], [1, 'x', -2, 1.5, 7]), { list: [1, 7], added: 2, blocked: 0 });
});

test('removeId and reconcile keep order', () => {
  assert.deepEqual(removeId([1, 2, 3], 2), [1, 3]);
  assert.deepEqual(removeId([1, 2, 3], 9), [1, 2, 3]);
  assert.deepEqual(reconcile([5, 1, 9, 3], [3, 5, 9]), [5, 9, 3]);
});

test('parseShared reads songs=12,40,7', () => {
  assert.deepEqual(parseShared('?songs=12,40,7'), [12, 40, 7]);
  assert.deepEqual(parseShared('?x=1&songs=3,4'), [3, 4]);
});

test('parseShared ignores junk entries and duplicates', () => {
  assert.deepEqual(parseShared('?songs=12,abc,1e3,-4,,12,7'), [12, 7]);
});

test('parseShared caps at 300', () => {
  const ids = Array.from({ length: 400 }, (_, i) => i + 1).join(',');
  assert.equal(parseShared(`?songs=${ids}`).length, 300);
});

test('parseShared returns null when absent or empty', () => {
  assert.equal(parseShared(''), null);
  assert.equal(parseShared('?songs='), null);
  assert.equal(parseShared('?songs=abc'), null);
  assert.equal(parseShared('?other=1'), null);
});

test('sharePath writes literal commas and round-trips through parseShared', () => {
  assert.equal(sharePath([12, 40, 7]), '/my-playlist?songs=12,40,7');
  assert.deepEqual(parseShared(sharePath([12, 40, 7]).slice('/my-playlist'.length)), [12, 40, 7]);
});
