const { test } = require('node:test');
const assert = require('node:assert');
const { COUNTRY_NAMES, isCountryName, INTERNATIONAL, COUNTRY_CHOICES, isCountryChoice } = require('../utils/countryNames');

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

test('International is a saveable choice listed first, but never a country name', () => {
  assert.equal(INTERNATIONAL, 'International');
  assert.equal(COUNTRY_CHOICES[0], 'International');
  assert.deepEqual(COUNTRY_CHOICES.slice(1), [...COUNTRY_NAMES]);
  assert.equal(isCountryName('International'), false, 'a map must never treat it as a country');
  assert.equal(isCountryChoice('International'), true);
  assert.equal(isCountryChoice('Germany'), true);
  for (const bad of ['international', 'INTERNATIONAL', ' International', 'Multiple', '', null, 5]) assert.equal(isCountryChoice(bad), false, String(bad));
});
