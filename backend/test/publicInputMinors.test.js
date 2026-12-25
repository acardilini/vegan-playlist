const { test, before, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { createApp } = require('../app');

// Read-only: no fixtures, no sentinel needed. Two input-handling minors left from the 2026-12-06 security review: a bad
// number in the query string must give a normal answer, never a 500.
let server; let base;
const get = async (p) => {
  const r = await fetch(base + p);
  let json = null; try { json = await r.json(); } catch { /* none */ }
  return { status: r.status, json };
};
before(async () => {
  const app = createApp({ limits: { general: { max: 100000 } } });
  server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { await new Promise((r) => server.close(r)); await pool.end(); });

test('featured songs: a negative, zero or junk limit gives the default, not an error', async () => {
  for (const q of ['-1', '0', 'abc']) {
    const r = await get(`/api/spotify/songs/featured?limit=${q}`);
    assert.strictEqual(r.status, 200, `limit=${q}`);
    assert.ok(Array.isArray(r.json) && r.json.length <= 4, `limit=${q}`);
  }
});

test('featured songs: the home page can ask for 8, and no more than 8 are ever served', async () => {
  const eight = await get('/api/spotify/songs/featured?limit=8');
  assert.strictEqual(eight.status, 200);
  assert.strictEqual(eight.json.length, 8);
  assert.strictEqual(new Set(eight.json.map((s) => s.id)).size, 8);
  const huge = await get('/api/spotify/songs/featured?limit=9999');
  assert.strictEqual(huge.status, 200);
  assert.strictEqual(huge.json.length, 8);
});

test('artist search: a junk min_songs gives the default, not an error', async () => {
  for (const q of ['abc', '-3', '1e99', '']) {
    const r = await get(`/api/spotify/artists/search?min_songs=${q}`);
    assert.strictEqual(r.status, 200, `min_songs=${q}`);
  }
});
