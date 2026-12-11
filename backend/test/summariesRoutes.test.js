const { test, after } = require('node:test');
const assert = require('node:assert');

// Throwaway values set before the app is built; the real password and secret are never read here.
const PW = 'throwaway-summaries-test-password';
process.env.ADMIN_PASSWORD = PW;
process.env.ADMIN_SESSION_SECRET = 'throwaway-summaries-test-secret-dddddddddddddd';

const pool = require('../database/db');
const { createApp } = require('../app');

// Unique fixture sentinel for this file: ZZZSUMD.
after(async () => {
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZSUMD%'`);
  await pool.end();
});

async function serve() {
  const app = createApp({ admin: true });
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => server.close(r)) };
}
async function mkSong() {
  const id = (await pool.query(
    `INSERT INTO songs (title, status, published, data_source) VALUES ('ZZZSUMD Route','included',true,'manual') RETURNING id`)).rows[0].id;
  await pool.query(
    `INSERT INTO song_lyric_analysis (song_id, model_used, analyzed_at, lyrical_tone, themes, topics, advocacy, tactics, moral_frames, lyric_summary)
     VALUES ($1,'zzzsumd','2026-11-01 10:00:00','angry','[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'AI lyrics.')`, [id]);
  return id;
}
const put = (base, id, body, headers = { 'X-Admin-Password': PW }) => fetch(`${base}/api/admin/workbench/${id}/summary`, {
  method: 'PUT', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body),
});

test('the summary route needs the admin sign-in', async () => {
  const s = await serve();
  try {
    const id = await mkSong();
    assert.strictEqual((await put(s.base, id, { side: 'lyrics', action: 'save', text: 'x' }, {})).status, 401);
    assert.strictEqual((await put(s.base, id, { side: 'lyrics', action: 'save', text: 'x' }, { 'X-Admin-Password': 'nope' })).status, 401);
  } finally { await s.close(); }
});

test('a signed-in save returns the reassembled workbench; bad input is 400 and an unknown song 404', async () => {
  const s = await serve();
  try {
    const id = await mkSong();
    const ok = await put(s.base, id, { side: 'lyrics', action: 'save', text: 'Mine.' });
    assert.strictEqual(ok.status, 200);
    const body = await ok.json();
    assert.strictEqual(body.success, true);
    assert.strictEqual(body.workbench.summaries.lyrics.decision, 'edited');
    assert.strictEqual((await put(s.base, id, { side: 'lyrics', action: 'save', text: 'x'.repeat(301) })).status, 400);
    assert.strictEqual((await put(s.base, 999999999, { side: 'lyrics', action: 'save', text: 'x' })).status, 404);
  } finally { await s.close(); }
});
