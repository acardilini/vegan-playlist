import test from 'node:test';
import assert from 'node:assert/strict';
import { activeSlide } from './carousel.js';

// The phone row at 390px: 8 cards, 334px from one card to the next, 2306px of scrolling.
const row = { maxScroll: 2306, step: 334, count: 8 };
const at = (scrollLeft) => activeSlide({ ...row, scrollLeft });

test('the dot follows the nearest card', () => {
  assert.equal(at(0), 0);
  assert.equal(at(160), 0);
  assert.equal(at(175), 1);
  assert.equal(at(334), 1);
  assert.equal(at(2004), 6);
});

test('the end of the row lights the last dot, although the last card never reaches the snap start', () => {
  assert.equal(at(2306), 7);
  assert.equal(at(2305.5), 7);
});

test('rubber banding past either end stays inside the dots', () => {
  assert.equal(at(-60), 0);
  assert.equal(at(2400), 7);
});

test('a row that cannot scroll, or cannot be measured, shows the first dot', () => {
  assert.equal(activeSlide({ scrollLeft: 0, maxScroll: 0, step: 334, count: 8 }), 0);
  assert.equal(activeSlide({ scrollLeft: 50, maxScroll: 500, step: 0, count: 8 }), 0);
  assert.equal(activeSlide({ scrollLeft: 50, maxScroll: 500, step: NaN, count: 8 }), 0);
  assert.equal(activeSlide({ scrollLeft: 50, maxScroll: 500, step: 334, count: 0 }), 0);
});
