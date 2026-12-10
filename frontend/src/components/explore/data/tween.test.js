import test from 'node:test';
import assert from 'node:assert/strict';
import { easeInOutCubic, lerp, lerpArray, fitLength, prefersReducedMotion } from './tween.js';

test('easeInOutCubic runs 0 to 1, is 0.5 at the middle and never goes backwards', () => {
  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(1), 1);
  assert.equal(easeInOutCubic(0.5), 0.5);
  let prev = -1;
  for (let i = 0; i <= 10; i += 1) {
    const v = easeInOutCubic(i / 10);
    assert.ok(v >= prev);
    prev = v;
  }
});

test('lerp interpolates linearly', () => {
  assert.equal(lerp(0, 10, 0.25), 2.5);
});

test('lerpArray takes the length of the end array; a missing start value uses the end value', () => {
  assert.deepEqual(lerpArray([0, 0], [10, 20, 30], 0.5), [5, 10, 30]);
  assert.deepEqual(lerpArray([0, 0, 0], [10], 1), [10]);
  assert.deepEqual(lerpArray([], [], 0.5), []);
});

test('prefersReducedMotion reads matchMedia and is false when it is missing', () => {
  assert.equal(prefersReducedMotion({ matchMedia: () => ({ matches: true }) }), true);
  assert.equal(prefersReducedMotion({ matchMedia: () => ({ matches: false }) }), false);
  assert.equal(prefersReducedMotion({}), false);
  assert.equal(prefersReducedMotion(undefined), false);
});

test('fitLength keeps the shown array when the lengths match and otherwise takes the target length', () => {
  const shown = [1, 2, 3];
  assert.equal(fitLength(shown, [9, 9, 9]), shown);
  assert.deepEqual(fitLength([1, 2, 3], [9, 9]), [1, 2]);
  assert.deepEqual(fitLength([1, 2], [9, 8, 7]), [1, 2, 7]);
  assert.deepEqual(fitLength([], []), []);
});
