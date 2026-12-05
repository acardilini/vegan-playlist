const { test, before, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { createApp } = require('../app');
const curation = require('../services/curation');

// Sentinel ZZZLIV (songs, albums and the artist are named with it; cleanup is by that prefix).
const P = 'ZZZLIV';
let server; let base; let live; let unpub; let pending; let artistId;

async function mkSong(title, status, published) {
  return (await pool.query(
    `INSERT INTO songs (title, status, published, data_source) VALUES ($1,$2,$3,'manual') RETURNING id`,
    [`${P} ${title}`, status, published])).rows[0].id;
}
async function mkAnalysis(songId) {
  await pool.query(
    `INSERT INTO song_lyric_analysis (song_id, model_used, analyzed_at, lyrical_tone, themes, topics, advocacy, tactics, moral_frames, lyric_summary)
     VALUES ($1, 'ZZZ-model', now(), 'angry', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, $2)`, [songId, `${P} summary`]);
}
async function cleanup() {
  const ids = (await pool.query(`SELECT id FROM songs WHERE title LIKE $1`, [`${P}%`])).rows.map((r) => r.id);
  if (ids.length) {
    await pool.query(`DELETE FROM song_lyric_analysis WHERE song_id = ANY($1)`, [ids]);
    await pool.query(`DELETE FROM song_artists WHERE song_id = ANY($1)`, [ids]);
    await pool.query(`DELETE FROM songs WHERE id = ANY($1)`, [ids]);
  }
  await pool.query(`DELETE FROM artists WHERE name LIKE $1`, [`${P}%`]);
}
const get = async (path) => {
  const r = await fetch(base + path);
  let json = null; try { json = await r.json(); } catch { /* none */ }
  return { status: r.status, json };
};

before(async () => {
  await cleanup();
  live = await mkSong('live', 'included', true);
  unpub = await mkSong('unpublished', 'included', false);
  pending = await mkSong('pending', 'pending', false);
  for (const id of [live, unpub, pending]) await mkAnalysis(id);
  artistId = (await pool.query(`INSERT INTO artists (name, data_source) VALUES ($1,'manual') RETURNING id`, [`${P} Artist`])).rows[0].id;
  await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [live, artistId]);
  const app = createApp({ limits: { general: { max: 100000 } } });
  server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await cleanup();
  await new Promise((r) => server.close(r));
  await pool.end();
});

test('isLive is true only for an included, published song', async () => {
  const { isLive } = require('../services/liveSongs');
  assert.strictEqual(await isLive(pool, live), true);
  assert.strictEqual(await isLive(pool, unpub), false);
  assert.strictEqual(await isLive(pool, pending), false);
  for (const bad of [null, undefined, 0, 'x', -4, 99999999]) assert.strictEqual(await isLive(pool, bad), false, String(bad));
});

test('the song analysis route serves live songs only', async () => {
  const ok = await get(`/api/analysis/song/${live}`);
  assert.strictEqual(ok.status, 200);
  assert.ok('summary' in ok.json, 'has a summary key');
  assert.strictEqual((await get(`/api/analysis/song/${unpub}`)).status, 404);
  assert.strictEqual((await get(`/api/analysis/song/${pending}`)).status, 404);
  assert.strictEqual((await get('/api/analysis/song/abc')).status, 400);
});

test('the similar-songs route serves live songs only', async () => {
  const ok = await get(`/api/analysis/songs/${live}/similar`);
  assert.strictEqual(ok.status, 200);
  assert.ok(Array.isArray(ok.json.tabs), 'has a tabs array');
  assert.strictEqual((await get(`/api/analysis/songs/${unpub}/similar`)).status, 404);
  assert.strictEqual((await get(`/api/analysis/songs/${pending}/similar`)).status, 404);
  assert.strictEqual((await get('/api/analysis/songs/abc/similar')).status, 400);
});

test('the admin workbench still reads the analysis of an unpublished song', async () => {
  const w = await curation.getWorkbench(pool, unpub);
  assert.ok(w.analysis && typeof w.analysis === 'object', 'the curator can see it');
});
