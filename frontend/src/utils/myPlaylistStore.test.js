import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadIds, saveIds, STORAGE_KEY } from './myPlaylistStore.js';

test('loadIds returns [] when getItem throws', () => {
  const storage = { getItem() { throw new Error('denied'); } };
  assert.deepEqual(loadIds(storage), []);
});

test('loadIds returns [] when there is no storage at all', () => {
  assert.deepEqual(loadIds(null), []);
});

test('loadIds parses a stored value and ignores a corrupt one', () => {
  assert.deepEqual(loadIds({ getItem: () => '{"v":1,"ids":[3,1,2]}' }), [3, 1, 2]);
  assert.deepEqual(loadIds({ getItem: () => 'not json' }), []);
});

test('saveIds writes under the key and reports success', () => {
  const written = {};
  const ok = saveIds({ setItem: (k, v) => { written[k] = v; } }, [4, 5]);
  assert.equal(ok, true);
  assert.equal(written[STORAGE_KEY], '{"v":1,"ids":[4,5]}');
});

test('saveIds reports failure when setItem throws or there is no storage', () => {
  assert.equal(saveIds({ setItem() { throw new Error('quota'); } }, [1]), false);
  assert.equal(saveIds(null, [1]), false);
});
