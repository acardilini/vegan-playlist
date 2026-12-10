import test from 'node:test';
import assert from 'node:assert/strict';
import { startDraft, resolveDraft } from './eraDraftModel.js';

test('a preview shows its era while the URL still holds the value it started from', () => {
  const d = startDraft(null, 5, null);
  assert.deepEqual(d, { era: 5, from: null });
  assert.deepEqual(resolveDraft(d, null), { draft: d, era: 5 });
});

test('once the URL reaches the draft it settles, so a later return to the old value wins', () => {
  const d = startDraft(null, 5, null);
  const settled = resolveDraft(d, 5);
  assert.deepEqual(settled, { draft: { era: 5, from: 5 }, era: 5 });
  // The user resets the URL (e.g. the Over Time pill): the URL is the source of truth again.
  assert.deepEqual(resolveDraft(settled.draft, null), { draft: null, era: null });
});

test('any other URL change drops the draft; no draft means the URL value', () => {
  const d = startDraft(null, 5, 2);
  assert.deepEqual(resolveDraft(d, 7), { draft: null, era: 7 });
  assert.deepEqual(resolveDraft(null, 3), { draft: null, era: 3 });
});

test('resolve keeps the same draft object when nothing changes; start reuses an identical draft', () => {
  const d = startDraft(null, 4, 1);
  assert.equal(resolveDraft(d, 1).draft, d);
  const settled = resolveDraft(d, 4).draft;
  assert.equal(resolveDraft(settled, 4).draft, settled);
  assert.equal(startDraft(d, 4, 1), d);
  assert.deepEqual(startDraft(settled, 6, 4), { era: 6, from: 4 });
});
