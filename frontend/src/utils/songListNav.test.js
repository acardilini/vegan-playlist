import test from 'node:test';
import assert from 'node:assert/strict';
import { listState, readList, neighbours, MAX_LIST } from './songListNav.js';

test('listState keeps order, drops repeats and non-ids, and needs at least two songs', () => {
  assert.deepEqual(listState([3, 1, 3, 2]), { songList: [3, 1, 2] });
  assert.deepEqual(listState(['4', 5, 'x', -1, 0, 1.5, null, {}]), { songList: [4, 5] });
  assert.deepEqual(listState([7]), {});
  assert.deepEqual(listState([]), {});
  assert.deepEqual(listState(null), {});
  assert.deepEqual(listState('1,2'), {});
});

test('listState caps the list', () => {
  const ids = Array.from({ length: MAX_LIST + 50 }, (_, i) => i + 1);
  assert.equal(listState(ids).songList.length, MAX_LIST);
});

test('readList revalidates what history hands back', () => {
  assert.deepEqual(readList({ songList: [1, 2, 3] }), [1, 2, 3]);
  assert.equal(readList({ songList: [1] }), null);
  assert.equal(readList({ songList: [1, '2'] }), null);
  assert.equal(readList({ songList: [1, -2] }), null);
  assert.equal(readList({ songList: 'abc' }), null);
  assert.equal(readList({ songList: Array.from({ length: MAX_LIST + 1 }, (_, i) => i + 1) }), null);
  assert.equal(readList({}), null);
  assert.equal(readList(null), null);
  assert.equal(readList('x'), null);
});

test('neighbours finds the previous and next ids and the position', () => {
  const list = [10, 20, 30];
  assert.deepEqual(neighbours(list, '10'), { prev: null, next: 20, position: 1, total: 3 });
  assert.deepEqual(neighbours(list, '20'), { prev: 10, next: 30, position: 2, total: 3 });
  assert.deepEqual(neighbours(list, '30'), { prev: 20, next: null, position: 3, total: 3 });
});

test('neighbours is null for a song outside the list or a bad route value', () => {
  assert.equal(neighbours([10, 20], '99'), null);
  assert.equal(neighbours([10, 20], 'abc'), null);
  assert.equal(neighbours([10, 20], '1e1'), null);
  assert.equal(neighbours(null, '10'), null);
  assert.equal(neighbours([10, 20], undefined), null);
});
