import test from 'node:test';
import assert from 'node:assert/strict';
import { scrollKey, saveScroll, loadScroll } from './wordsScroll.js';

function fakeStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, v); } };
}
const throwing = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };

test('the key is the path plus the query', () => {
  assert.equal(scrollKey('/explore/words', '?w=cow'), 'explore_words_scroll:/explore/words?w=cow');
});

test('a saved position round-trips', () => {
  const s = fakeStorage();
  saveScroll(s, 'k', { top: 1200, limit: 70 });
  assert.deepEqual(loadScroll(s, 'k'), { top: 1200, limit: 70 });
});

test('missing, malformed or out-of-range values load as null', () => {
  const s = fakeStorage();
  assert.equal(loadScroll(s, 'nope'), null);
  s.setItem('bad', '{oops');
  assert.equal(loadScroll(s, 'bad'), null);
  for (const v of [{ top: -1, limit: 35 }, { top: 'x', limit: 35 }, { top: 10, limit: 34 }, { top: 10, limit: 5001 }, { top: NaN, limit: 35 }]) {
    s.setItem('r', JSON.stringify(v));
    assert.equal(loadScroll(s, 'r'), null, JSON.stringify(v));
  }
});

test('a storage that throws never throws out of save or load', () => {
  assert.doesNotThrow(() => saveScroll(throwing, 'k', { top: 1, limit: 35 }));
  assert.equal(loadScroll(throwing, 'k'), null);
});
