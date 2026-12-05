const { test, before, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { createApp } = require('../app');

// Sentinel ZZZSEC: every fixture row is named with it, and cleanup deletes by that prefix.
const PASSWORD = 'throwaway-test-password-zzzsec';
let server; let base; let savedPw;

async function call(method, path, { headers = {}, body } = {}) {
  const r = await fetch(base + path, {
    method,
    headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try { json = await r.json(); } catch { /* not JSON */ }
  return { status: r.status, json };
}
const cleanup = () => pool.query(`DELETE FROM playlists WHERE name LIKE 'ZZZSEC%'`);

before(async () => {
  savedPw = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_PASSWORD = PASSWORD;
  await cleanup();
  const app = createApp({ limits: { general: { max: 100000 } } });
  server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await cleanup();
  await new Promise((r) => server.close(r));
  if (savedPw === undefined) delete process.env.ADMIN_PASSWORD; else process.env.ADMIN_PASSWORD = savedPw;
  await pool.end();
});

test('the public playlist write routes are gone', async () => {
  for (const [method, path, body] of [
    ['POST', '/api/playlists', { name: 'ZZZSEC public create' }],
    ['POST', '/api/playlists/1/songs', { song_id: 1 }],
    ['PUT', '/api/playlists/1', { name: 'ZZZSEC x' }],
    ['DELETE', '/api/playlists/1'],
    ['DELETE', '/api/playlists/1/songs/1'],
  ]) {
    const r = await call(method, path, { body });
    assert.strictEqual(r.status, 404, `${method} ${path}`);
  }
  const { rows } = await pool.query(`SELECT 1 FROM playlists WHERE name LIKE 'ZZZSEC%'`);
  assert.strictEqual(rows.length, 0, 'the removed create route did not insert anything');
});

test('the public youtube write route, the missing-videos queue and the Spotify proxy are gone', async () => {
  assert.strictEqual((await call('POST', '/api/youtube/songs/1/videos', { body: { youtube_url: 'dQw4w9WgXcQ' } })).status, 404);
  const mv = await call('GET', '/api/youtube/songs/missing-videos');
  assert.ok(mv.status === 404 || mv.status === 400, `missing-videos is not served (got ${mv.status})`);
  assert.ok(!(mv.json && 'songs' in mv.json), 'not the old queue shape');
  assert.strictEqual((await call('GET', '/api/spotify/playlist/37i9dQZF1DXcBWIGoYBM5M')).status, 404);
});

test('the read routes still work', async () => {
  assert.strictEqual((await call('GET', '/api/playlists')).status, 200);
  const list = await call('GET', '/api/playlists');
  assert.ok(Array.isArray(list.json.playlists) || Array.isArray(list.json), 'a playlist list comes back');
  assert.strictEqual((await call('GET', '/api/youtube/songs/1/videos')).status, 200);
});

test('admin playlist delete needs the admin password and reports 404 for an unknown id', async () => {
  const id = (await pool.query(`INSERT INTO playlists (name, creator) VALUES ('ZZZSEC admin delete', 'ZZZSEC') RETURNING id`)).rows[0].id;
  const noAuth = await call('DELETE', `/api/admin/playlists/${id}`);
  assert.strictEqual(noAuth.status, 401);
  assert.strictEqual((await pool.query('SELECT 1 FROM playlists WHERE id = $1', [id])).rows.length, 1, 'still there');

  const wrong = await call('DELETE', `/api/admin/playlists/${id}`, { headers: { 'X-Admin-Password': 'nope' } });
  assert.strictEqual(wrong.status, 401);

  const ok = await call('DELETE', `/api/admin/playlists/${id}`, { headers: { 'X-Admin-Password': PASSWORD } });
  assert.strictEqual(ok.status, 200);
  assert.ok(ok.json.message);
  assert.strictEqual((await pool.query('SELECT 1 FROM playlists WHERE id = $1', [id])).rows.length, 0, 'gone');

  const again = await call('DELETE', `/api/admin/playlists/${id}`, { headers: { 'X-Admin-Password': PASSWORD } });
  assert.strictEqual(again.status, 404);
  const bad = await call('DELETE', '/api/admin/playlists/abc', { headers: { 'X-Admin-Password': PASSWORD } });
  assert.strictEqual(bad.status, 400);
});
