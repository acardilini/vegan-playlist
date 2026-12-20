import test from 'node:test';
import assert from 'node:assert/strict';
import { sectionProgress, filterBlocks, savePayload, decisionLabel, DECISIONS } from './textReviewModel.js';

const block = (o) => ({ id: 'A-1', element: 'p', text: 'Hello', key: null, reviewed: false, decision: null, edit: null, stale: false, live: null, ...o });

test('sectionProgress counts reviewed, changes and what is left', () => {
  const s = { total: 4, reviewed: 1, changes: 2, blocks: [] };
  assert.deepEqual(sectionProgress(s), { total: 4, reviewed: 1, changes: 2, left: 3, done: false });
  assert.equal(sectionProgress({ total: 2, reviewed: 2, changes: 0 }).done, true);
  assert.equal(sectionProgress({ total: 0, reviewed: 0, changes: 0 }).done, false); // an empty section is not "done"
});

test('filterBlocks: all, todo (not reviewed, stale included) and changes', () => {
  const blocks = [
    block({ id: '1' }),
    block({ id: '2', reviewed: true, decision: 'ok' }),
    block({ id: '3', reviewed: true, decision: 'change', edit: 'New' }),
    block({ id: '4', reviewed: false, stale: true, decision: 'ok' }),
    block({ id: '5', reviewed: true, decision: 'cut' }),
    block({ id: '6', decision: 'change', edit: 'x', stale: true }),
  ];
  assert.deepEqual(filterBlocks(blocks, 'all').map((b) => b.id), ['1', '2', '3', '4', '5', '6']);
  assert.deepEqual(filterBlocks(blocks, 'todo').map((b) => b.id), ['1', '4', '6']);
  assert.deepEqual(filterBlocks(blocks, 'changes').map((b) => b.id), ['3', '5']);
  assert.deepEqual(filterBlocks(blocks, 'nonsense').map((b) => b.id), ['1', '2', '3', '4', '5', '6']);
  assert.deepEqual(filterBlocks(null, 'all'), []);
});

test('savePayload carries the saved state and applies a patch', () => {
  assert.deepEqual(savePayload(block({})), { reviewed: false, decision: null, edit: null });
  assert.deepEqual(savePayload(block({ reviewed: true, decision: 'ok' }), { reviewed: false }), { reviewed: false, decision: 'ok', edit: null });
  assert.deepEqual(savePayload(block({}), { decision: 'cut', reviewed: true }), { reviewed: true, decision: 'cut', edit: null });
});

test('savePayload keeps wording only for Change, trimmed', () => {
  assert.deepEqual(savePayload(block({}), { decision: 'change', edit: '  New wording ', reviewed: true }), { reviewed: true, decision: 'change', edit: 'New wording' });
  assert.deepEqual(savePayload(block({ decision: 'change', edit: 'Old' }), { decision: 'ok', reviewed: true }), { reviewed: true, decision: 'ok', edit: null });
});

test('decisionLabel uses a Map and ignores inherited keys', () => {
  assert.equal(decisionLabel('ok'), 'OK as it is');
  assert.equal(decisionLabel('change'), 'Change');
  assert.equal(decisionLabel('cut'), 'Cut');
  assert.equal(decisionLabel(null), 'Not decided');
  assert.equal(decisionLabel('constructor'), 'Not decided');
  assert.deepEqual(DECISIONS.map(([id]) => id), ['ok', 'change', 'cut']);
});
