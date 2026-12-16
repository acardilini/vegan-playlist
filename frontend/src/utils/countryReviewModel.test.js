import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TIERS, tierFrom, initialState, chooseCountry, toggle, tickedCount, savePayload, countrySearchUrl, sourceLabel, skippedMessage,
} from './countryReviewModel.js';

const row = (id, proposed, extra = {}) => ({ id, name: `Band ${id}`, live_songs: 1, proposed, source: 'MusicBrainz', confidence: 'EXACT_ID', flagged: false, ...extra });

test('the tabs are the five tiers in order with their labels', () => {
  assert.deepEqual(TIERS, [['exact', 'Exact'], ['likely', 'Likely'], ['guess', 'Guess'], ['conflict', 'Conflict'], ['none', 'None']]);
});

test('tierFrom falls back to exact for anything that is not a tier', () => {
  assert.equal(tierFrom('guess'), 'guess');
  assert.equal(tierFrom('none'), 'none');
  assert.equal(tierFrom('bogus'), 'exact');
  assert.equal(tierFrom(null), 'exact');
  assert.equal(tierFrom(undefined), 'exact');
  assert.equal(tierFrom('__proto__'), 'exact');
});

test('initialState ticks only exact rows that have a proposed country', () => {
  const rows = [row(1, 'Germany'), row(2, null)];
  assert.deepEqual(initialState(rows, 'exact'), { 1: { ticked: true, country: 'Germany' }, 2: { ticked: false, country: '' } });
  for (const tier of ['likely', 'guess', 'conflict', 'none']) {
    assert.deepEqual(initialState(rows, tier), { 1: { ticked: false, country: 'Germany' }, 2: { ticked: false, country: '' } }, tier);
  }
});

test('chooseCountry ticks the row on a pick and unticks it on an empty pick', () => {
  let s = initialState([row(1, null), row(2, 'Germany')], 'guess');
  s = chooseCountry(s, 1, 'France');
  assert.deepEqual(s[1], { ticked: true, country: 'France' });
  s = chooseCountry(s, 1, '');
  assert.deepEqual(s[1], { ticked: false, country: '' });
  const before = s;
  assert.equal(chooseCountry(s, 99, 'France'), before);
  assert.deepEqual(s[2], { ticked: false, country: 'Germany' }, 'other rows are untouched');
});

test('toggle flips a row but never ticks one with no country', () => {
  let s = initialState([row(1, 'Germany'), row(2, null)], 'exact');
  s = toggle(s, 1);
  assert.equal(s[1].ticked, false);
  s = toggle(s, 1);
  assert.equal(s[1].ticked, true);
  s = toggle(s, 2);
  assert.equal(s[2].ticked, false);
});

test('tickedCount counts ticked rows', () => {
  assert.equal(tickedCount(initialState([row(1, 'Germany'), row(2, 'France'), row(3, null)], 'exact')), 2);
  assert.equal(tickedCount({}), 0);
});

test('savePayload lists ticked rows that still have a country, in id order', () => {
  let s = initialState([row(30, 'Spain'), row(4, 'Germany'), row(12, 'France'), row(7, 'Italy')], 'exact');
  s = toggle(s, 12);
  s = { ...s, 7: { ticked: true, country: '' } };
  assert.deepEqual(savePayload(s), { items: [{ artistId: 4, country: 'Germany' }, { artistId: 30, country: 'Spain' }] });
  assert.deepEqual(savePayload({}), { items: [] });
});

test('countrySearchUrl builds a Google search that is safe to open', () => {
  assert.equal(countrySearchUrl('Vegan Reich'), 'https://www.google.com/search?q=Vegan%20Reich%20band%20country');
  const q = countrySearchUrl('AC/DC & "Friends" #1').split('?q=')[1];
  for (const ch of ['&', '#', '"', ' ']) assert.ok(!q.includes(ch), ch);
  assert.equal(decodeURIComponent(q), 'AC/DC & "Friends" #1 band country');
});

test('sourceLabel joins the source and its confidence', () => {
  assert.equal(sourceLabel({ source: 'MusicBrainz', confidence: 'EXACT_ID' }), 'MusicBrainz · exact');
  assert.equal(sourceLabel({ source: 'Wikidata', confidence: 'HIGH' }), 'Wikidata · high');
  assert.equal(sourceLabel({ source: 'Gemini Web Search', confidence: 'MEDIUM' }), 'Gemini Web Search · medium');
  assert.equal(sourceLabel({ source: 'Bandcamp', confidence: null }), 'Bandcamp');
  assert.equal(sourceLabel({ source: null, confidence: null }), 'none');
});

test('skippedMessage reports what was saved and why the rest were not', () => {
  assert.equal(skippedMessage({ saved: 233, skipped: [] }), 'Saved 233 countries.');
  assert.equal(skippedMessage({ saved: 1, skipped: [] }), 'Saved 1 country.');
  assert.equal(skippedMessage({ saved: 233, skipped: [{ artistId: 1, reason: 'has_country' }, { artistId: 2, reason: 'bad_name' }] }),
    'Saved 233 countries. 2 not saved: already had a country (1), not on the list (1).');
  assert.equal(skippedMessage({ saved: 0, skipped: [{ artistId: 1, reason: 'not_found' }] }), 'Saved 0 countries. 1 not saved: not found (1).');
  assert.equal(skippedMessage({ saved: 2, skipped: [{ artistId: 1, reason: 'not_live' }, { artistId: 2, reason: 'no_country' }, { artistId: 3, reason: 'no_country' }] }),
    'Saved 2 countries. 3 not saved: not live (1), no country chosen (2).');
  assert.equal(skippedMessage({ saved: 0, skipped: [] }), 'Nothing to save.');
  assert.equal(skippedMessage({ saved: 0, skipped: [{ artistId: 1, reason: 'mystery' }] }), 'Saved 0 countries. 1 not saved: mystery (1).');
});
