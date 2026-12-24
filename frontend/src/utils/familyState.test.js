import { test } from 'node:test';
import assert from 'node:assert/strict';
import { familyState, familiesAfterToggle } from './familyState.js';

const punk = { value: 'punk', subgenres: [{ value: 'punk' }, { value: 'ska punk' }] };

test('nothing ticked in the family shows an empty box', () => {
  assert.equal(familyState(punk, [], []), 'none');
  assert.equal(familyState(punk, ['grindcore'], ['metal']), 'none');
});

test('one genre inside the family shows the dash', () => {
  assert.equal(familyState(punk, ['ska punk'], []), 'some');
});

test('the whole family ticked shows a tick', () => {
  assert.equal(familyState(punk, ['punk', 'ska punk'], ['punk']), 'all');
  // A link can name the family alone, with none of its genres listed.
  assert.equal(familyState(punk, [], ['punk']), 'all');
});

test('a ticked family with one genre unticked since shows the dash', () => {
  assert.equal(familyState(punk, ['ska punk'], ['punk']), 'some');
});

test('every genre ticked one at a time is still not the family box', () => {
  assert.equal(familyState(punk, ['punk', 'ska punk'], []), 'some');
});

const tree = { parents: [punk, { value: 'metal', subgenres: [{ value: 'grindcore' }] }] };

test('ticking one genre under a family named alone narrows to it, so the family comes off', () => {
  assert.deepEqual(familiesAfterToggle(['punk', 'metal'], ['grindcore'], 'ska punk', true, tree), ['metal']);
});

test('a family already narrowed stays listed as more is ticked or unticked', () => {
  assert.deepEqual(familiesAfterToggle(['punk'], ['punk'], 'ska punk', true, tree), ['punk']);
  assert.deepEqual(familiesAfterToggle(['punk'], ['punk', 'ska punk'], 'ska punk', false, tree), ['punk']);
});

test('unticking the last genre of a family takes the family off, rather than leaving it named alone', () => {
  assert.deepEqual(familiesAfterToggle(['punk'], ['ska punk'], 'ska punk', false, tree), []);
});

test('a genre the tree does not list leaves the families as they are', () => {
  assert.deepEqual(familiesAfterToggle(['punk'], [], 'polka', true, tree), ['punk']);
  assert.deepEqual(familiesAfterToggle(['punk'], [], 'ska punk', true, undefined), ['punk']);
});
