const { test, beforeEach } = require('node:test');
const assert = require('node:assert');
const dataset = require('../services/dataset');

// Fixture prefix ZZZDSC is reserved for this file; no rows are created: the build is a stub and the db is never touched.
const db = {};
const quiet = () => {};
beforeEach(() => dataset._clearCache());

function stubBuild(results) {
  const calls = { n: 0 };
  const build = async () => {
    calls.n += 1;
    await new Promise(r => setImmediate(r));
    const next = results[Math.min(calls.n, results.length) - 1];
    if (next instanceof Error) throw next;
    return next;
  };
  return { build, calls };
}

test('two simultaneous cold calls share one build', async () => {
  const { build, calls } = stubBuild([{ v: 1 }]);
  const [a, b] = await Promise.all([
    dataset.getDataset(db, { build, log: quiet }), dataset.getDataset(db, { build, log: quiet })]);
  assert.strictEqual(a, b);
  assert.equal(calls.n, 1);
});

test('a fresh copy is served without rebuilding for 60 s, then rebuilds', async () => {
  const { build, calls } = stubBuild([{ v: 1 }, { v: 2 }]);
  let t = 1_000_000;
  const opts = { build, log: quiet, now: () => t };
  const first = await dataset.getDataset(db, opts);
  t += 59_000;
  assert.strictEqual(await dataset.getDataset(db, opts), first);
  assert.equal(calls.n, 1);
  t += 2_000;
  assert.deepEqual(await dataset.getDataset(db, opts), { v: 2 });
  assert.equal(calls.n, 2);
});

test('a failed rebuild serves the last good payload and retries after 10 s', async () => {
  const { build, calls } = stubBuild([{ v: 1 }, new Error('boom'), { v: 3 }]);
  let t = 1_000_000;
  const logged = [];
  const opts = { build, log: m => logged.push(m), now: () => t };
  const first = await dataset.getDataset(db, opts);
  t += 61_000;
  assert.strictEqual(await dataset.getDataset(db, opts), first, 'stale copy served on failure');
  assert.equal(calls.n, 2);
  assert.equal(logged.length, 1);
  t += 5_000;
  assert.strictEqual(await dataset.getDataset(db, opts), first, 'still inside the 10 s retry delay');
  assert.equal(calls.n, 2);
  t += 6_000;
  assert.deepEqual(await dataset.getDataset(db, opts), { v: 3 });
  assert.equal(calls.n, 3);
});

test('a cold failure rejects and the next call retries', async () => {
  const { build, calls } = stubBuild([new Error('boom'), { v: 1 }]);
  await assert.rejects(dataset.getDataset(db, { build, log: quiet }), /boom/);
  assert.deepEqual(await dataset.getDataset(db, { build, log: quiet }), { v: 1 });
  assert.equal(calls.n, 2);
});
