const { test } = require('node:test');
const assert = require('node:assert');
const { tierOf, TIERS } = require('../services/artistEnrichment');

// Fixture sentinel for this file: ZZZCTQ (artist names and song titles; used from Task 2 on).

test('TIERS lists the five tiers in tab order', () => {
  assert.deepEqual(TIERS, ['exact', 'likely', 'guess', 'conflict', 'none']);
});

test('tierOf classifies a proposal', () => {
  const t = (o) => tierOf({ proposed: 'Germany', source: 'MusicBrainz', confidence: 'EXACT_ID', wrongId: false, shared: false, ...o });
  assert.equal(t({}), 'exact');
  assert.equal(t({ source: 'Wikidata' }), 'exact');
  assert.equal(t({ shared: true }), 'likely');
  assert.equal(t({ wrongId: true }), 'likely');
  assert.equal(t({ source: 'Wikidata', shared: true }), 'likely');
  assert.equal(t({ confidence: 'HIGH' }), 'likely');
  assert.equal(t({ confidence: 'MEDIUM' }), 'likely');
  assert.equal(t({ source: 'Wikidata', confidence: 'MEDIUM' }), 'likely');
  assert.equal(t({ source: 'Bandcamp', confidence: 'MEDIUM' }), 'likely');
  assert.equal(t({ source: 'Bandcamp', confidence: 'EXACT_ID' }), 'likely');
  assert.equal(t({ source: 'Gemini Web Search', confidence: 'MEDIUM' }), 'guess');
  assert.equal(t({ source: 'Gemini Web Search', confidence: 'EXACT_ID' }), 'guess');
  assert.equal(t({ confidence: 'CONFLICT' }), 'conflict');
  assert.equal(t({ source: 'Gemini Web Search', confidence: 'CONFLICT' }), 'conflict');
  assert.equal(t({ proposed: null }), 'none');
  assert.equal(t({ proposed: null, confidence: 'CONFLICT' }), 'none');
  assert.equal(t({ source: 'Some Blog', confidence: 'EXACT_ID' }), 'none');
  assert.equal(t({ source: null }), 'none');
  assert.equal(t({ confidence: null }), 'likely');
  assert.equal(t({ confidence: undefined }), 'likely');
});
