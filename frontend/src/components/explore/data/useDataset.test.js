import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDataset, clearDatasetCache } from './useDataset.js';

function stubFetch(responses) {
  const calls = [];
  globalThis.fetch = async url => {
    calls.push(url);
    const next = responses.shift();
    return { ok: next.ok, status: next.ok ? 200 : 500, json: async () => next.body };
  };
  return calls;
}

test('one request serves concurrent and later callers', async () => {
  clearDatasetCache();
  const calls = stubFetch([{ ok: true, body: { songs: [1] } }]);
  const [a, b] = await Promise.all([loadDataset(), loadDataset()]);
  assert.equal(a, b);
  assert.equal(await loadDataset(), a);
  assert.equal(calls.length, 1);
});

test('an error is not cached', async () => {
  clearDatasetCache();
  const calls = stubFetch([{ ok: false }, { ok: true, body: { songs: [] } }]);
  await assert.rejects(loadDataset());
  const data = await loadDataset();
  assert.deepEqual(data, { songs: [] });
  assert.equal(calls.length, 2);
});

test('the cache expires after five minutes', async () => {
  clearDatasetCache();
  const calls = stubFetch([{ ok: true, body: { n: 1 } }, { ok: true, body: { n: 2 } }]);
  const realNow = Date.now;
  try {
    await loadDataset();
    Date.now = () => realNow() + 5 * 60 * 1000 + 1;
    const again = await loadDataset();
    assert.deepEqual(again, { n: 2 });
    assert.equal(calls.length, 2);
  } finally {
    Date.now = realNow;
    clearDatasetCache();
  }
});

test('a fresh cache answers without a request (the hook effect relies on this instead of returning early)', async () => {
  clearDatasetCache();
  const calls = stubFetch([{ ok: true, body: { n: 1 } }]);
  const first = await loadDataset();
  const again = await loadDataset();
  assert.equal(again, first);
  assert.equal(calls.length, 1);
  clearDatasetCache();
});
