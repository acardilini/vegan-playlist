const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');

const PW = 'ZZZTXQ-test-pw';
process.env.ADMIN_PASSWORD = PW;
const pool = require('../database/db');
const adminRouter = require('../routes/admin');

// Fixture sentinel for this file: ZZZTXQ. The routes use the REAL inventory, so this file only reads, and the one write
// is refused before it reaches the database (an unknown id).
let server, base;
const H = { 'X-Admin-Password': PW, 'Content-Type': 'application/json' };
const call = (method, p, body, headers = H) => fetch(base + p, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });

before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/admin', adminRouter);
  await new Promise((r) => { server = app.listen(0, '127.0.0.1', r); });
  base = `http://127.0.0.1:${server.address().port}/api/admin`;
});
after(async () => { await new Promise((r) => server.close(r)); await pool.end(); });

test('the text review routes require the admin header', async () => {
  for (const [m, p, b] of [['GET', '/text-review'], ['PUT', '/text-review/HOME-1', { reviewed: true, decision: 'ok' }]]) {
    assert.strictEqual((await call(m, p, b, { 'Content-Type': 'application/json' })).status, 401, `${m} ${p}`);
    assert.strictEqual((await call(m, p, b, { 'X-Admin-Password': 'nope', 'Content-Type': 'application/json' })).status, 401, `${m} ${p} wrong`);
  }
});

test('the list answers sections with counts and blocks', async () => {
  const r = await call('GET', '/text-review');
  assert.strictEqual(r.status, 200);
  const d = await r.json();
  assert.ok(d.sections.length > 20);
  const s = d.sections[0];
  for (const k of ['id', 'title', 'source', 'route', 'total', 'reviewed', 'changes', 'blocks']) assert.ok(k in s, k);
  for (const k of ['id', 'element', 'text', 'key', 'reviewed', 'decision', 'edit', 'stale', 'live']) assert.ok(k in s.blocks[0], k);
});

test('a bad id or body gets a fixed answer and writes nothing', async () => {
  const nf = await call('PUT', '/text-review/ZZZTXQ-NOPE', { reviewed: true, decision: 'ok' });
  assert.strictEqual(nf.status, 404);
  assert.deepStrictEqual(Object.keys(await nf.json()).sort(), ['error', 'message']);
  const weird = await call('PUT', `/text-review/${encodeURIComponent('a b;drop')}`, { reviewed: true, decision: 'ok' });
  assert.strictEqual(weird.status, 400);
  const bad = await call('PUT', '/text-review/HOME-1', { reviewed: true, decision: 'maybe' });
  assert.strictEqual(bad.status, 400);
  assert.ok(!JSON.stringify(await bad.json()).includes('violates'));
  assert.strictEqual(Number((await pool.query(`SELECT count(*) FROM text_review WHERE text_id = 'HOME-1'`)).rows[0].count), 0);
});

test('no public route names the review table', () => {
  const dir = path.join(__dirname, '..', 'routes');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js') && x !== 'admin.js')) {
    assert.ok(!/text_review/.test(fs.readFileSync(path.join(dir, f), 'utf8')), f);
  }
});
