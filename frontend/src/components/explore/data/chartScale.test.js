import test from 'node:test';
import assert from 'node:assert/strict';
import { tickIndices } from './chartScale.js';

test('tickIndices shows every label when there is room', () => {
  assert.deepEqual(tickIndices(6, 150, 30, [0, 5]), [0, 1, 2, 3, 4, 5]);
});

test('tickIndices keeps the labels that must show and thins the rest so none collide', () => {
  assert.deepEqual(tickIndices(6, 80, 30, [0, 5]), [0, 2, 5]);
  assert.deepEqual(tickIndices(10, 224, 30, [3]), [0, 3, 5, 7, 9]);
});

test('tickIndices handles one label, none, and a wanted index outside the range', () => {
  assert.deepEqual(tickIndices(1, 100, 30), [0]);
  assert.deepEqual(tickIndices(0, 100, 30), []);
  assert.deepEqual(tickIndices(3, 100, 30, [-1, 9]), [0, 1, 2]);
});
