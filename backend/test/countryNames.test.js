const { test } = require('node:test');
const assert = require('node:assert');
const { COUNTRY_NAMES, isCountryName } = require('../utils/countryNames');

test('COUNTRY_NAMES holds the standard English region names', () => {
  for (const n of ['United States', 'United Kingdom', 'Czechia', 'New Zealand', 'Germany']) {
    assert.ok(COUNTRY_NAMES.includes(n), n);
  }
  for (const n of ['USA', 'GBR', 'Unknown Region', 'ZZ']) assert.ok(!COUNTRY_NAMES.includes(n), n);
});

test('COUNTRY_NAMES is sorted with no duplicates', () => {
  assert.deepEqual([...COUNTRY_NAMES], [...COUNTRY_NAMES].sort((a, b) => a.localeCompare(b)));
  assert.equal(new Set(COUNTRY_NAMES).size, COUNTRY_NAMES.length);
});

test('isCountryName is an exact, case-sensitive match on a string in the list', () => {
  assert.equal(isCountryName('Germany'), true);
  assert.equal(isCountryName('germany'), false);
  assert.equal(isCountryName(''), false);
  assert.equal(isCountryName(null), false);
  assert.equal(isCountryName(5), false);
});
