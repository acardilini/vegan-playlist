const { test, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const express = require('express');
const compression = require('compression');
const pool = require('../database/db');
const { createBandwidthBudget, budgetFromEnv, BUSY_HTML } = require('../middleware/bandwidthBudget');

after(() => pool.end());

const T0 = Date.UTC(2026, 11, 23, 10, 0, 0); // 10:00 UTC, so 14 hours (50,400 s) to the next UTC midnight
const MB = 1048576;

async function listen(app) {
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  return { port: server.address().port, base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => server.close(r)) };
}
// The raw response bytes (no decompression), so a test can compare with what the budget counted.
function rawGet(port, path, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path, method, headers: { 'Accept-Encoding': 'gzip' } }, (res) => {
      const chunks = [];
      res.on('data', (d) => chunks.push(d));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.end();
  });
}
// A small app: the budget, then compression (as in createApp), then fixture routes. No database is touched.
function testApp(budget) {
  const app = express();
  app.use(budget.middleware);
  app.use(compression());
  app.get('/api/test', (req, res) => res.json({ ok: true }));
  app.get('/api/anything', (req, res) => res.json({ data: 'x'.repeat(200) }));
  app.get('/assets/a.js', (req, res) => res.type('js').send('x'.repeat(200)));
  app.get('/song/1', (req, res) => res.type('html').send('<p>' + 'x'.repeat(200) + '</p>'));
  app.get('/big', (req, res) => res.type('text/plain').send('hello world '.repeat(400)));
  return app;
}
function make(options) {
  const lines = [];
  const clock = { t: T0 };
  const budget = createBandwidthBudget({ now: () => clock.t, log: (l) => lines.push(l), ...options });
  return { budget, lines, clock };
}

test('it counts the bytes actually sent, after compression', async () => {
  const { budget } = make({ limitBytes: 100 * MB, mode: 'enforce' });
  const s = await listen(testApp(budget));
  try {
    const r = await rawGet(s.port, '/big');
    assert.strictEqual(r.headers['content-encoding'], 'gzip');
    assert.ok(r.body.length < 4800, 'compressed is smaller than the 4,800-byte body');
    assert.strictEqual(budget.usedToday(), r.body.length);
  } finally { await s.close(); }
});

test('enforce at the limit: a page gets the busy page, API and assets get a JSON 503, all with Retry-After and no-store', async () => {
  const { budget } = make({ limitBytes: 100, mode: 'enforce' });
  const s = await listen(testApp(budget));
  try {
    assert.strictEqual((await rawGet(s.port, '/song/1')).status, 200); // 200+ bytes counted, now over 100
    const page = await rawGet(s.port, '/song/1');
    assert.strictEqual(page.status, 503);
    assert.ok(page.headers['content-type'].includes('text/html'));
    assert.ok(page.body.toString().includes('very busy'));
    assert.strictEqual(page.headers['retry-after'], '50400');
    assert.strictEqual(page.headers['cache-control'], 'no-store');
    assert.strictEqual((await rawGet(s.port, '/song/1', 'HEAD')).status, 503);
    for (const p of ['/api/anything', '/assets/a.js']) {
      const r = await rawGet(s.port, p);
      assert.strictEqual(r.status, 503, p);
      assert.ok(r.headers['content-type'].includes('application/json'), p);
      assert.deepStrictEqual(JSON.parse(r.body.toString()), { error: 'Busy' }, p);
      assert.strictEqual(r.headers['retry-after'], '50400', p);
      assert.strictEqual(r.headers['cache-control'], 'no-store', p);
    }
  } finally { await s.close(); }
});

test('the busy page is small and self-contained: no script, no external address', () => {
  assert.ok(Buffer.byteLength(BUSY_HTML) < 2048);
  assert.ok(!/<script/i.test(BUSY_HTML));
  assert.ok(!/https?:\/\//i.test(BUSY_HTML));
  assert.ok(BUSY_HTML.includes('The Vegan Playlist is resting'));
  assert.ok(BUSY_HTML.includes('It is very busy today. Please try again in a few hours.'));
});

test('log mode never refuses and says once that it would refuse', async () => {
  const { budget, lines } = make({ limitBytes: 100, mode: 'log' });
  const s = await listen(testApp(budget));
  try {
    for (let i = 0; i < 4; i += 1) assert.strictEqual((await rawGet(s.port, '/song/1')).status, 200);
    const full = lines.filter((l) => l.includes('100%'));
    assert.strictEqual(full.length, 1);
    assert.ok(full[0].includes('would refuse from now'), full[0]);
  } finally { await s.close(); }
});

test('/api/test (the health check) is never refused and never counted', async () => {
  const { budget } = make({ limitBytes: 100, mode: 'enforce' });
  const s = await listen(testApp(budget));
  try {
    for (let i = 0; i < 5; i += 1) assert.strictEqual((await rawGet(s.port, '/api/test')).status, 200);
    assert.strictEqual(budget.usedToday(), 0);
    await rawGet(s.port, '/song/1'); // now over the limit
    assert.strictEqual((await rawGet(s.port, '/song/1')).status, 503);
    assert.strictEqual((await rawGet(s.port, '/api/test')).status, 200);
    assert.strictEqual((await rawGet(s.port, '/api/test/')).status, 200); // a trailing slash is the same route
  } finally { await s.close(); }
});

test('the count resets at UTC midnight and service resumes', async () => {
  const { budget, clock } = make({ limitBytes: 100, mode: 'enforce' });
  const s = await listen(testApp(budget));
  try {
    await rawGet(s.port, '/song/1');
    assert.strictEqual((await rawGet(s.port, '/song/1')).status, 503);
    clock.t = Date.UTC(2026, 11, 24, 0, 0, 1);
    assert.strictEqual(budget.usedToday(), 0);
    assert.strictEqual((await rawGet(s.port, '/song/1')).status, 200);
  } finally { await s.close(); }
});

test('the 50%, 80% and 100% lines are each logged once a day and never hold a path or an address', async () => {
  const { budget, lines, clock } = make({ limitBytes: 1000, mode: 'log' });
  const s = await listen(testApp(budget));
  try {
    for (let i = 0; i < 12; i += 1) await rawGet(s.port, '/song/1?token=secret-abc'); // 12 x ~230 bytes crosses all three
    for (const pct of ['50%', '80%', '100%']) assert.strictEqual(lines.filter((l) => l.includes(pct)).length, 1, pct);
    for (const l of lines) {
      assert.ok(l.startsWith('bandwidth budget:'), l);
      for (const leak of ['song', 'secret', 'token', '127.0.0.1']) assert.ok(!l.includes(leak), `${l} holds ${leak}`);
    }
    clock.t = Date.UTC(2026, 11, 24, 1, 0, 0); // a new day logs them again
    for (let i = 0; i < 12; i += 1) await rawGet(s.port, '/song/1');
    assert.strictEqual(lines.filter((l) => l.includes('100%')).length, 2);
  } finally { await s.close(); }
});

test('budgetFromEnv: off unless BANDWIDTH_BUDGET_MB is a positive whole number; enforce only for the exact word', () => {
  for (const v of [undefined, '', '0', '-5', 'abc', '2.5', ' 2', '2 ', '1e3']) assert.strictEqual(budgetFromEnv({ BANDWIDTH_BUDGET_MB: v }), null, JSON.stringify(v));
  assert.strictEqual(budgetFromEnv({}), null);
  assert.deepStrictEqual(budgetFromEnv({ BANDWIDTH_BUDGET_MB: '2048' }), { limitBytes: 2048 * MB, mode: 'log' });
  assert.deepStrictEqual(budgetFromEnv({ BANDWIDTH_BUDGET_MB: '2048', BANDWIDTH_BUDGET_MODE: 'enforce' }), { limitBytes: 2048 * MB, mode: 'enforce' });
  for (const m of ['ENFORCE', 'enforce ', 'Enforce', 'log', '']) {
    assert.strictEqual(budgetFromEnv({ BANDWIDTH_BUDGET_MB: '5', BANDWIDTH_BUDGET_MODE: m }).mode, 'log', JSON.stringify(m));
  }
});

test('createApp wiring: the budget refuses pages once spent, never the health check, and null means no budget', async () => {
  const { createApp } = require('../app');
  const spent = await listen(createApp({ admin: false, budget: { limitBytes: 1, mode: 'enforce' } }));
  try {
    assert.strictEqual((await rawGet(spent.port, '/api/test')).status, 200);
    assert.strictEqual((await rawGet(spent.port, '/some-page')).status, 404); // counted: over the 1-byte limit now
    assert.strictEqual((await rawGet(spent.port, '/some-page')).status, 503);
    assert.strictEqual((await rawGet(spent.port, '/api/test')).status, 200);
  } finally { await spent.close(); }
  const none = await listen(createApp({ admin: false, budget: null }));
  try {
    for (let i = 0; i < 3; i += 1) assert.strictEqual((await rawGet(none.port, '/some-page')).status, 404);
  } finally { await none.close(); }
});
