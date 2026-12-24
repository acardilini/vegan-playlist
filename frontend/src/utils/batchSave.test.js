import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SAVE_BATCH, saveInBatches, stoppedMessage } from './batchSave.js';

const items = (n) => Array.from({ length: n }, (_, i) => ({ songId: i + 1 }));

test('483 ticked songs go in blocks the server accepts, and the answers are added up', async () => {
  const sent = [];
  const total = await saveInBatches(items(483), async (block) => {
    sent.push(block);
    return { saved: block.length - 1, skipped: [{ songId: block[0].songId, reason: 'not_live' }] };
  });
  assert.deepEqual(sent.map((b) => b.length), [300, 183]);
  assert.deepEqual(sent.flat(), items(483), 'every item is sent once, in order');
  assert.equal(total.saved, 481);
  assert.deepEqual(total.skipped.map((s) => s.songId), [1, 301]);
  assert.equal(total.failed, 0);
});

test('a refused block stops the run and reports what is still unsaved', async () => {
  let calls = 0;
  const total = await saveInBatches(items(700), async (block) => {
    calls += 1;
    if (calls === 2) throw new Error('save');
    return { saved: block.length, skipped: [] };
  });
  assert.equal(calls, 2, 'nothing is sent after a failure');
  assert.deepEqual(total, { saved: 300, skipped: [], failed: 400, answered: 1 });
});

test('the message says whether anything was saved before the failure', () => {
  assert.equal(stoppedMessage({ failed: 0, answered: 2 }), '');
  assert.equal(stoppedMessage({ failed: 483, answered: 0 }), 'Could not save. Nothing may have been saved; reload to check.');
  assert.equal(stoppedMessage({ failed: 400, answered: 1 }),
    'Saving stopped early: 400 may not have been saved. Check the list, then save again.');
});

test('a block is never bigger than either server limit', () => {
  for (const [file, name] of [['languageTiers.js', 'MAX_LANGUAGE_SAVES'], ['artistEnrichment.js', 'MAX_COUNTRY_SAVES']]) {
    const source = readFileSync(new URL(`../../../backend/services/${file}`, import.meta.url), 'utf8');
    const max = Number(source.match(new RegExp(`const ${name} = (\\d+);`))[1]);
    assert.ok(SAVE_BATCH <= max, `${name} is ${max}`);
  }
});
