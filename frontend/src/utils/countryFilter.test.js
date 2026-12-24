import test from 'node:test';
import assert from 'node:assert/strict';
import { countryRows } from './countryFilter.js';

const options = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((value, i) => ({ value, count: 80 - i * 10 }));
const names = (r) => r.rows.map((x) => x.value);

test('the six biggest show first, with the rest behind "show more"', () => {
  const r = countryRows(options, [], false);
  assert.deepEqual(names(r), ['A', 'B', 'C', 'D', 'E', 'F']);
  assert.equal(r.hiddenCount, 2);
});

test('show all lists every country', () => {
  const r = countryRows(options, [], true);
  assert.equal(r.rows.length, 8);
  assert.equal(r.hiddenCount, 0);
});

test('a ticked country outside the top six stays visible', () => {
  const r = countryRows(options, ['H'], false);
  assert.deepEqual(names(r), ['A', 'B', 'C', 'D', 'E', 'F', 'H']);
  assert.equal(r.hiddenCount, 1);
});

test('a ticked country with no matching songs is listed with 0 so it can be unticked', () => {
  const r = countryRows(options, ['Z'], false);
  assert.deepEqual(r.rows.at(-1), { value: 'Z', count: 0 });
});

test('no options and nothing ticked is an empty list', () => {
  assert.deepEqual(countryRows(undefined, [], false), { rows: [], hiddenCount: 0 });
});
