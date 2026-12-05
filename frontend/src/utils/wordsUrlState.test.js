import test from 'node:test';
import assert from 'node:assert/strict';
import { parseWordsSearchParams, serializeWordsQuery, SORTS, PAGE } from './wordsUrlState.js';

const parse = (qs, valid = null) => parseWordsSearchParams(new URLSearchParams(qs), valid);

test('constants', () => {
  assert.deepEqual(SORTS, ['relevance', 'newest', 'oldest', 'title']);
  assert.equal(PAGE, 35);
});

test('an empty URL gives the defaults', () => {
  assert.deepEqual(parse(''), { selected: [], drawerOpen: false, drawerSort: 'relevance' });
});

test('a full URL is read', () => {
  assert.deepEqual(parse('w=cow,milk&drawer=1&sort=newest'), { selected: ['cow', 'milk'], drawerOpen: true, drawerSort: 'newest' });
});

test('tokens are trimmed, lower-cased, de-duplicated and empties dropped', () => {
  assert.deepEqual(parse('w=Cow,,cow,%20milk').selected, ['cow', 'milk']);
});

test('a bad sort falls back to relevance and only drawer=1 opens the drawer', () => {
  assert.equal(parse('sort=bogus').drawerSort, 'relevance');
  assert.equal(parse('drawer=true').drawerOpen, false);
});

test('unknown words are dropped once the valid set is known', () => {
  assert.deepEqual(parse('w=cow,ghost', new Set(['cow'])).selected, ['cow']);
  assert.deepEqual(parse('w=cow,ghost', null).selected, ['cow', 'ghost']);
});

test('serialize omits defaults and writes a literal comma', () => {
  assert.equal(serializeWordsQuery({ selected: [], drawerOpen: false, drawerSort: 'relevance' }), '');
  assert.equal(serializeWordsQuery({ selected: ['cow', 'milk'], drawerOpen: true, drawerSort: 'newest' }), 'w=cow,milk&drawer=1&sort=newest');
  assert.equal(serializeWordsQuery({ selected: ['cow'], drawerOpen: false, drawerSort: 'relevance' }), 'w=cow');
  assert.equal(serializeWordsQuery({ selected: ['ice cream'], drawerOpen: false, drawerSort: 'relevance' }), 'w=ice%20cream');
});

test('parse(serialize(x)) round-trips', () => {
  for (const s of [
    { selected: ['cow'], drawerOpen: false, drawerSort: 'relevance' },
    { selected: ['cow', 'ice cream'], drawerOpen: true, drawerSort: 'title' },
    { selected: [], drawerOpen: true, drawerSort: 'oldest' },
  ]) {
    assert.deepEqual(parse(serializeWordsQuery(s)), s);
  }
});
