const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { heavyMax, HEAVY_PATHS } = require('../middleware/limits');

const make = (opts) => require('../app').createApp(opts);
async function serve(app) {
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => server.close(r)) };
}
const statuses = async (base, path, n) => {
  const out = [];
  for (let i = 0; i < n; i += 1) out.push((await fetch(base + path)).status);
  return out;
};

after(() => pool.end());

test('heavyMax: 20 by default, 0 turns it off, a positive whole number is used', () => {
  for (const v of [undefined, '', 'abc', '-3', '2.5', '7 ', ' 7']) assert.strictEqual(heavyMax({ HEAVY_LIMIT_PER_MIN: v }), 20, JSON.stringify(v));
  assert.strictEqual(heavyMax({}), 20);
  assert.strictEqual(heavyMax({ HEAVY_LIMIT_PER_MIN: '0' }), 0);
  assert.strictEqual(heavyMax({ HEAVY_LIMIT_PER_MIN: '7' }), 7);
});

test('the heavy paths are exactly the six measured payloads', () => {
  assert.deepStrictEqual([...HEAVY_PATHS].sort(), [
    '/api/analysis/explore/points',
    '/api/analytics/dataset',
    '/api/analytics/words',
    '/api/analytics/world',
    '/api/spotify/search/export',
    '/api/stories/:slug',
  ]);
});

test('past the heavy limit a heavy path is a 429 with the standard message; the limiter runs before the router', async () => {
  const s = await serve(make({ admin: false, limits: { heavy: { max: 2 } } }));
  try {
    // a story that does not exist still counts (no table is touched)
    assert.deepStrictEqual(await statuses(s.base, '/api/stories/zzz-no-such-story', 3), [404, 404, 429]);
    const r = await fetch(s.base + '/api/stories/zzz-no-such-story');
    assert.strictEqual(r.status, 429);
    assert.deepStrictEqual(await r.json(), { error: 'Too many requests, please try again later' });
  } finally { await s.close(); }
});

test('light routes and the health check are never counted by the heavy limit', async () => {
  const s = await serve(make({ admin: false, limits: { heavy: { max: 2 } } }));
  try {
    assert.ok((await statuses(s.base, '/api/stories', 5)).every((c) => c === 200), 'the story index is light');
    assert.ok((await statuses(s.base, '/api/test', 5)).every((c) => c === 200), '/api/test is the health check');
  } finally { await s.close(); }
});

test('HEAVY_LIMIT_PER_MIN=0 mounts no heavy limiter at all', async () => {
  const before = process.env.HEAVY_LIMIT_PER_MIN;
  process.env.HEAVY_LIMIT_PER_MIN = '0';
  const s = await serve(make({ admin: false }));
  try {
    assert.ok((await statuses(s.base, '/api/stories/zzz-no-such-story', 30)).every((c) => c === 404));
  } finally {
    await s.close();
    if (before === undefined) delete process.env.HEAVY_LIMIT_PER_MIN; else process.env.HEAVY_LIMIT_PER_MIN = before;
  }
});

test('HEAVY_LIMIT_PER_MIN sets the limit when no test override is given', async () => {
  const before = process.env.HEAVY_LIMIT_PER_MIN;
  process.env.HEAVY_LIMIT_PER_MIN = '3';
  const s = await serve(make({ admin: false }));
  try {
    assert.deepStrictEqual(await statuses(s.base, '/api/stories/zzz-no-such-story', 4), [404, 404, 404, 429]);
  } finally {
    await s.close();
    if (before === undefined) delete process.env.HEAVY_LIMIT_PER_MIN; else process.env.HEAVY_LIMIT_PER_MIN = before;
  }
});

test('the curator\'s own server (admin on) has no heavy limit, whatever HEAVY_LIMIT_PER_MIN says', async () => {
  const saved = process.env.HEAVY_LIMIT_PER_MIN;
  process.env.HEAVY_LIMIT_PER_MIN = '1';
  const s = await serve(make({ admin: true }));
  try {
    const got = await statuses(s.base, '/api/stories/zzz-no-such-story', 4);
    assert.ok(got.every((c) => c !== 429), `no request should be limited: ${got}`);
  } finally {
    if (saved === undefined) delete process.env.HEAVY_LIMIT_PER_MIN; else process.env.HEAVY_LIMIT_PER_MIN = saved;
    await s.close();
  }
});
