const { test, before, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { createApp } = require('../app');

// Sentinel ZZZSBI (songs and the artist are named with it; cleanup is by that prefix).
const P = 'ZZZSBI';
let server; let base; let a; let b; let unpub; let pending;

async function mkSong(title, status, published) {
  return (await pool.query(
    `INSERT INTO songs (title, status, published, data_source) VALUES ($1,$2,$3,'manual') RETURNING id`,
    [`${P} ${title}`, status, published])).rows[0].id;
}
async function mkVideo(songId, youtubeId, primary, createdAt) {
  await pool.query(
    `INSERT INTO youtube_videos (song_id, youtube_id, video_type, is_primary, created_at) VALUES ($1,$2,'official',$3,$4)`,
    [songId, youtubeId, primary, createdAt]);
}
async function cleanup() {
  const ids = (await pool.query(`SELECT id FROM songs WHERE title LIKE $1`, [`${P}%`])).rows.map((r) => r.id);
  if (ids.length) {
    await pool.query(`DELETE FROM youtube_videos WHERE song_id = ANY($1)`, [ids]);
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
  a = await mkSong('A live', 'included', true);
  b = await mkSong('B live no video', 'included', true);
  unpub = await mkSong('unpublished', 'included', false);
  pending = await mkSong('pending', 'pending', false);
  const art1 = (await pool.query(`INSERT INTO artists (name, data_source) VALUES ($1,'manual') RETURNING id`, [`${P} Artist One`])).rows[0].id;
  const art2 = (await pool.query(`INSERT INTO artists (name, data_source) VALUES ($1,'manual') RETURNING id`, [`${P} Artist Two`])).rows[0].id;
  for (const id of [a, b, unpub, pending]) await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [id, art1]);
  await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [a, art2]);
  await mkVideo(a, 'zzzSBIold01', false, '2024-01-01');
  await mkVideo(a, 'zzzSBIprim1', true, '2023-01-01'); // primary wins even though older
  await mkVideo(unpub, 'zzzSBIunpub', true, '2024-01-01');
  const app = createApp({ limits: { general: { max: 100000 } } });
  server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await cleanup();
  await new Promise((r) => server.close(r));
  await pool.end();
});

test('returns live songs in the order asked', async () => {
  const r = await get(`/api/spotify/songs/by-ids?ids=${b},${a}`);
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(r.json.songs.map((s) => s.id), [b, a]);
  assert.deepStrictEqual(Object.keys(r.json.songs[0]).sort(), ['artists', 'id', 'title', 'youtube_id']);
  assert.deepStrictEqual(r.json.songs[1].artists, [`${P} Artist One`, `${P} Artist Two`]);
});

test('omits unpublished, pending and unknown ids', async () => {
  const r = await get(`/api/spotify/songs/by-ids?ids=${unpub},${a},${pending},99999999`);
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(r.json.songs.map((s) => s.id), [a]);
});

test('picks the primary video, null when there is none', async () => {
  const r = await get(`/api/spotify/songs/by-ids?ids=${a},${b}`);
  assert.strictEqual(r.json.songs[0].youtube_id, 'zzzSBIprim1');
  assert.strictEqual(r.json.songs[1].youtube_id, null);
});

test('collapses duplicate ids to the first place', async () => {
  const r = await get(`/api/spotify/songs/by-ids?ids=${a},${b},${a}`);
  assert.deepStrictEqual(r.json.songs.map((s) => s.id), [a, b]);
});

test('rejects empty, non-digit, 1e3, negative, too many and a repeated ids parameter with 400', async () => {
  const many = Array.from({ length: 301 }, (_, i) => i + 1).join(',');
  for (const q of ['', 'ids=', 'ids=abc', 'ids=1e3', 'ids=-4', 'ids=1,,2', `ids=${many}`, `ids=${a}&ids=${b}`, 'ids=0']) {
    const r = await get(`/api/spotify/songs/by-ids?${q}`);
    assert.strictEqual(r.status, 400, q.slice(0, 30));
    assert.deepStrictEqual(r.json, { error: 'Bad request' });
  }
});

test('an id too big for the database is simply not found, not an error', async () => {
  const r = await get(`/api/spotify/songs/by-ids?ids=9007199254740991,${a}`);
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(r.json.songs.map((s) => s.id), [a]);
});

test('300 ids are accepted', async () => {
  const ids = Array.from({ length: 300 }, (_, i) => i + 1).join(',');
  const r = await get(`/api/spotify/songs/by-ids?ids=${ids}`);
  assert.strictEqual(r.status, 200);
});

test('the route does not shadow /songs/:id and carries no details field', async () => {
  const r = await get(`/api/spotify/songs/${a}`);
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.json.id, a);
  const bad = await get('/api/spotify/songs/by-ids?ids=x');
  assert.ok(!('details' in bad.json));
});
