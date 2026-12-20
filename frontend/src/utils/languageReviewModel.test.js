import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TIERS, tierFrom, tierLabel, initialState, toggle, tickAll, tickedCount, savePayload, skippedMessage, confidenceLabel, languagesText, listenHref,
} from './languageReviewModel.js';

const row = (id, tier, extra = {}) => ({ id, title: `Song ${id}`, artist: 'A', languages: ['English'], source: 'analysis', confidence: 'HIGH', tier, ...extra });

test('the tabs are english, other and low in order', () => {
  assert.deepEqual(TIERS.map(([id]) => id), ['english', 'other', 'low']);
  assert.equal(tierFrom('other'), 'other');
  assert.equal(tierFrom('constructor'), 'english');
  assert.equal(tierFrom(null), 'english');
});

test('english and other rows start ticked, low rows do not', () => {
  const s = initialState([row(1, 'english'), row(2, 'other'), row(3, 'low')]);
  assert.deepEqual(s, { 1: true, 2: true, 3: false });
  assert.equal(tickedCount(s), 2);
});

test('toggle flips one id and leaves the others', () => {
  const s = toggle({ 1: true, 2: true }, 1);
  assert.deepEqual(s, { 1: false, 2: true });
  assert.deepEqual(toggle({ 1: true }, 99), { 1: true });
});

test('tickAll ticks or unticks every listed row', () => {
  const rows = [row(1, 'low'), row(2, 'low')];
  assert.deepEqual(tickAll({ 1: false, 2: false }, rows, true), { 1: true, 2: true });
  assert.deepEqual(tickAll({ 1: true, 2: true }, rows, false), { 1: false, 2: false });
});

test('the save payload lists only ticked ids, sorted, and carries no language', () => {
  const p = savePayload({ 3: true, 1: true, 2: false });
  assert.deepEqual(p, { items: [{ songId: 1 }, { songId: 3 }] });
});

test('the result message says how many were saved and why others were not', () => {
  const m = skippedMessage({ saved: 3, skipped: [{ songId: 1, reason: 'has_language' }] });
  assert.match(m, /Saved 3 songs/);
  assert.match(m, /1 not saved/);
  assert.match(m, /already had a language \(1\)/);
  assert.equal(skippedMessage({ saved: 1, skipped: [] }), 'Saved 1 song.');
  assert.equal(skippedMessage({ saved: 0, skipped: [] }), 'Nothing to save.');
  assert.match(skippedMessage({ saved: 0, skipped: [{ reason: 'odd' }] }), /odd \(1\)/);
});

test('tierLabel reads own keys only', () => {
  assert.equal(tierLabel('english'), 'English');
  assert.equal(tierLabel('other'), 'Other languages');
  assert.equal(tierLabel('low'), 'Low confidence');
  assert.notEqual(typeof tierLabel('constructor'), 'function');
  assert.equal(tierLabel('constructor'), '');
});

test('confidence and language text are plain words', () => {
  assert.equal(confidenceLabel('HIGH'), 'High');
  assert.equal(confidenceLabel(null), 'None');
  assert.equal(languagesText(['English', 'Spanish']), 'English, Spanish');
  assert.equal(languagesText(null), '');
});

test('listenHref links only a well-formed video id', () => {
  assert.equal(listenHref({ youtube_id: 'dQw4w9WgXcQ' }), 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(listenHref({ youtube_id: 'short' }), null);
  assert.equal(listenHref({ youtube_id: 'x" onmouseover="' }), null);
  assert.equal(listenHref({ youtube_id: null }), null);
  assert.equal(listenHref(null), null);
});
