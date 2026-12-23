import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPoints, clearPointsCache } from './pointsCache.js';

function stubFetch(responses) {
  const calls = [];
  globalThis.fetch = async url => {
    calls.push(url);
    const next = responses.shift();
    return { ok: next.ok, status: next.ok ? 200 : 500, json: async () => next.body };
  };
  return calls;
}

test('going to a song and back to the map does not fetch the map points again', async () => {
  clearPointsCache();
  const calls = stubFetch([{ ok: true, body: { songs: [1] } }]);
  const first = await loadPoints();
  const again = await loadPoints();
  assert.equal(first, again);
  assert.equal(calls.length, 1);
  assert.equal(calls[0], '/api/analysis/explore/points');
});

test('concurrent callers share one request', async () => {
  clearPointsCache();
  const calls = stubFetch([{ ok: true, body: { songs: [] } }]);
  await Promise.all([loadPoints(), loadPoints()]);
  assert.equal(calls.length, 1);
});

test('an error is not cached, and the next call asks again', async () => {
  clearPointsCache();
  const calls = stubFetch([{ ok: false }, { ok: true, body: { songs: [2] } }]);
  await assert.rejects(loadPoints());
  assert.deepEqual(await loadPoints(), { songs: [2] });
  assert.equal(calls.length, 2);
});

test('the cache expires after five minutes', async () => {
  clearPointsCache();
  const calls = stubFetch([{ ok: true, body: { n: 1 } }, { ok: true, body: { n: 2 } }]);
  const realNow = Date.now;
  try {
    await loadPoints();
    Date.now = () => realNow() + 5 * 60 * 1000 + 1;
    assert.deepEqual(await loadPoints(), { n: 2 });
    assert.equal(calls.length, 2);
  } finally {
    Date.now = realNow;
  }
});
