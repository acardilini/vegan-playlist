const { test } = require('node:test');
const assert = require('node:assert');
const { tierOf, TIERS, MAX_LANGUAGE_SAVES } = require('../services/languageTiers');

test('a single confident English detection is the english tier', () => {
  assert.strictEqual(tierOf({ languages: ['English'], confidence: 'HIGH', source: 'analysis' }), 'english');
  assert.strictEqual(tierOf({ languages: ['english'], confidence: 'HIGH', source: 'analysis' }), 'english');
});

test('another language, or more than one, is the other tier when confidence is HIGH', () => {
  assert.strictEqual(tierOf({ languages: ['Spanish'], confidence: 'HIGH', source: 'analysis' }), 'other');
  assert.strictEqual(tierOf({ languages: ['English', 'Spanish'], confidence: 'HIGH', source: 'analysis' }), 'other');
});

test('anything short of HIGH confidence is low, including no confidence at all', () => {
  assert.strictEqual(tierOf({ languages: ['English'], confidence: 'LOW', source: 'analysis' }), 'low');
  assert.strictEqual(tierOf({ languages: ['English'], confidence: 'MEDIUM', source: 'analysis' }), 'low');
  assert.strictEqual(tierOf({ languages: ['English'], confidence: null, source: 'analysis' }), 'low');
});

test('a transcript-only suggestion and an empty list are always low', () => {
  assert.strictEqual(tierOf({ languages: ['English'], confidence: 'HIGH', source: 'transcript' }), 'low');
  assert.strictEqual(tierOf({ languages: [], confidence: 'HIGH', source: 'analysis' }), 'low');
  assert.strictEqual(tierOf({ languages: null, confidence: 'HIGH', source: 'analysis' }), 'low');
});

test('the tier list and the save cap are the documented ones', () => {
  assert.deepStrictEqual(TIERS, ['english', 'other', 'low']);
  assert.strictEqual(MAX_LANGUAGE_SAVES, 300);
});
