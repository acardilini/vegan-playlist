import test from 'node:test';
import assert from 'node:assert/strict';
import { dotDiff, sameKeys } from './dotFlight.js';

function dot(id, occ, x, y, extra = {}) {
  return { key: `${id}:${occ}`, id, laneKey: 'a', x, y, r: 3, colourIndex: 0, ...extra };
}

test('sameKeys: a resize keeps the key set; a regrouping does not', () => {
  assert.equal(sameKeys([dot(1, 0, 1, 1), dot(2, 0, 2, 2)], [dot(2, 0, 9, 9), dot(1, 0, 8, 8)]), true);
  assert.equal(sameKeys([dot(1, 0, 1, 1)], [dot(1, 0, 1, 1), dot(1, 1, 2, 2)]), false);
  assert.equal(sameKeys([dot(1, 0, 1, 1)], [dot(2, 0, 1, 1)]), false);
  assert.equal(sameKeys(null, [dot(1, 0, 1, 1)]), false);
  assert.equal(sameKeys([], []), true);
});

test('first render (before = null) has nothing entering or leaving', () => {
  const out = dotDiff(null, [dot(1, 0, 1, 2)]);
  assert.equal(out.enter.size, 0);
  assert.deepEqual(out.leaving, []);
});

test('a key present in both is in neither list', () => {
  const out = dotDiff([dot(1, 0, 1, 2)], [dot(1, 0, 5, 6)]);
  assert.equal(out.enter.size, 0);
  assert.deepEqual(out.leaving, []);
});

test('a new :1 dot enters from its song :0 position in before', () => {
  const out = dotDiff([dot(7, 0, 10, 20)], [dot(7, 0, 30, 40), dot(7, 1, 50, 60)]);
  assert.deepEqual([...out.enter.keys()], ['7:1']);
  assert.deepEqual(out.enter.get('7:1'), { fromX: 10, fromY: 20 });
  assert.deepEqual(out.leaving, []);
});

test('a new :0 dot with no earlier dot of that song enters with null', () => {
  const out = dotDiff([dot(1, 0, 1, 2)], [dot(1, 0, 1, 2), dot(7, 0, 9, 9)]);
  assert.equal(out.enter.get('7:0'), null);
  assert.equal(out.enter.size, 1);
});

test('a vanished :1 dot leaves toward its song :0 dot in after', () => {
  const before = [dot(7, 0, 10, 20), dot(7, 1, 11, 21, { laneKey: 'b', colourIndex: 2, r: 4 })];
  const after = [dot(7, 0, 30, 40)];
  const out = dotDiff(before, after);
  assert.equal(out.enter.size, 0);
  assert.deepEqual(out.leaving, [
    { key: '7:1', id: 7, laneKey: 'b', colourIndex: 2, x: 11, y: 21, toX: 30, toY: 40, r: 4 },
  ]);
});

test('a vanished dot whose song is gone leaves in place', () => {
  const out = dotDiff([dot(3, 0, 5, 6), dot(4, 0, 7, 8)], [dot(4, 0, 7, 8)]);
  assert.equal(out.leaving.length, 1);
  assert.equal(out.leaving[0].key, '3:0');
  assert.equal(out.leaving[0].toX, 5);
  assert.equal(out.leaving[0].toY, 6);
});

test('the same input gives deep-equal output', () => {
  const before = [dot(1, 0, 1, 2), dot(2, 0, 3, 4), dot(2, 1, 5, 6)];
  const after = [dot(2, 0, 3, 4), dot(1, 0, 1, 2), dot(1, 1, 7, 8)];
  assert.deepEqual(dotDiff(before, after), dotDiff(before, after));
});

test('a leaving dot keeps the extra fields it carried', () => {
  const before = [{ key: '5:0', id: 5, laneKey: 'a', colourIndex: 1, x: 1, y: 2, r: 3, highlighted: true, colourClass: 'x' }];
  const out = dotDiff(before, []);
  assert.deepEqual(out.leaving, [
    { key: '5:0', id: 5, laneKey: 'a', colourIndex: 1, x: 1, y: 2, r: 3, highlighted: true, colourClass: 'x', toX: 1, toY: 2 },
  ]);
});
