const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const pool = require('../database/db');
const { createApp } = require('../app');

// Read-only: no fixtures, no sentinel needed.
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
after(async () => {
  await new Promise((r) => server.close(r));
  await pool.end();
});

test('song search clamps limit and page', async () => {
  const big = await get('/api/spotify/search?limit=100000');
  assert.strictEqual(big.status, 200);
  assert.strictEqual(big.json.pagination.limit, 100);
  assert.ok(big.json.songs.length <= 100);
  const junk = await get('/api/spotify/search?limit=abc&page=-5');
  assert.strictEqual(junk.status, 200);
  assert.strictEqual(junk.json.pagination.limit, 20);
  assert.strictEqual(junk.json.pagination.page, 1);
});

test('artist search clamps limit and page', async () => {
  const big = await get('/api/spotify/artists/search?limit=1e9');
  assert.strictEqual(big.status, 200);
  assert.strictEqual(big.json.pagination.limit, 100);
  const junk = await get('/api/spotify/artists/search?limit=abc&page=0');
  assert.strictEqual(junk.status, 200);
  assert.strictEqual(junk.json.pagination.limit, 20);
  assert.strictEqual(junk.json.pagination.page, 1);
});

test('playlist list clamps limit and page', async () => {
  const big = await get('/api/playlists?limit=100000&page=-1');
  assert.strictEqual(big.status, 200);
  assert.strictEqual(big.json.pagination.limit, 100);
  assert.strictEqual(big.json.pagination.page, 1);
});

test('a non-numeric id is a 400 with a plain message, not a database error', async () => {
  for (const p of ['/api/spotify/songs/abc', '/api/spotify/artists/abc', '/api/playlists/abc',
    '/api/youtube/songs/abc/videos', '/api/youtube/songs/abc/video/primary', '/api/spotify/songs/12abc', '/api/spotify/songs/-3']) {
    const r = await get(p);
    assert.strictEqual(r.status, 400, p);
    assert.ok(r.json && typeof r.json.error === 'string', p);
    assert.ok(!/invalid input|syntax|postgres|column|relation/i.test(JSON.stringify(r.json)), `${p} leaks a database message`);
  }
});

test('a valid id that does not exist is still a 404', async () => {
  assert.strictEqual((await get('/api/spotify/songs/99999999')).status, 404);
  assert.strictEqual((await get('/api/spotify/artists/99999999')).status, 404);
  assert.strictEqual((await get('/api/playlists/99999999')).status, 404);
});

test('no public route file puts error details in a response', () => {
  for (const f of ['spotify', 'playlists', 'youtube', 'submissions', 'analytics', 'analysis', 'content', 'stories']) {
    const src = fs.readFileSync(path.join(__dirname, '..', 'routes', `${f}.js`), 'utf8');
    assert.ok(!/details\s*:/.test(src), `routes/${f}.js still sends "details:"`);
  }
});
