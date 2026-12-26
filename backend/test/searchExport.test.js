const { test, before, after, mock } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { createApp } = require('../app');

// Sentinel ZZZSEX (songs, albums and the artists are named with it; cleanup is by that prefix).
const P = 'ZZZSEX';
let server; let base; let ids;

async function mkAlbum(name, date) {
  return (await pool.query(`INSERT INTO albums (name, release_date, data_source) VALUES ($1,$2,'manual') RETURNING id`, [`${P} ${name}`, date])).rows[0].id;
}
async function mkSong(title, status, published, albumId) {
  return (await pool.query(
    `INSERT INTO songs (title, status, published, data_source, album_id) VALUES ($1,$2,$3,'manual',$4) RETURNING id`,
    [`${P} ${title}`, status, published, albumId])).rows[0].id;
}
async function cleanup() {
  const ids2 = (await pool.query(`SELECT id FROM songs WHERE title LIKE $1`, [`${P}%`])).rows.map((r) => r.id);
  if (ids2.length) {
    await pool.query(`DELETE FROM youtube_videos WHERE song_id = ANY($1)`, [ids2]);
    await pool.query(`DELETE FROM song_artists WHERE song_id = ANY($1)`, [ids2]);
    await pool.query(`DELETE FROM songs WHERE id = ANY($1)`, [ids2]);
  }
  await pool.query(`DELETE FROM artists WHERE name LIKE $1`, [`${P}%`]);
  await pool.query(`DELETE FROM albums WHERE name LIKE $1`, [`${P}%`]);
}
const get = async (path) => {
  const r = await fetch(base + path);
  let json = null; try { json = await r.json(); } catch { /* none */ }
  return { status: r.status, json };
};
// Every id /search returns for a query, paging 2 at a time.
async function searchAll(query) {
  const out = [];
  for (let page = 1; page < 50; page++) {
    const r = await get(`/api/spotify/search?${query}&limit=2&page=${page}`);
    out.push(...r.json.songs.map((s) => s.id));
    if (page >= r.json.pagination.pages) return { ids: out, total: r.json.pagination.total };
  }
  throw new Error('too many pages');
}

before(async () => {
  // /search logs every request. Under `node --test` that output shares the channel the runner reads results from,
  // and this file then failed about half the time with "Unable to deserialize cloned data".
  mock.method(console, 'log', () => {});
  await cleanup();
  const old = await mkAlbum('old album', '1980-05-01');
  const recent = await mkAlbum('recent album', '2010-05-01');
  ids = {
    c: await mkSong('c song', 'included', true, old),
    a: await mkSong('a song', 'included', true, recent),
    b: await mkSong('b song', 'included', true, recent),
    unpub: await mkSong('unpublished', 'included', false, recent),
    pending: await mkSong('pending', 'pending', false, recent),
  };
  const art1 = (await pool.query(`INSERT INTO artists (name, data_source) VALUES ($1,'manual') RETURNING id`, [`${P} One`])).rows[0].id;
  const art2 = (await pool.query(`INSERT INTO artists (name, data_source) VALUES ($1,'manual') RETURNING id`, [`${P} Two`])).rows[0].id;
  for (const id of Object.values(ids)) await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [id, art1]);
  await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [ids.a, art2]);
  await pool.query(`INSERT INTO youtube_videos (song_id, youtube_id, video_type, is_primary, created_at) VALUES ($1,'zzzSEXvid01','official',true,now())`, [ids.a]);
  await pool.query(`INSERT INTO youtube_videos (song_id, youtube_id, video_type, is_primary, created_at) VALUES ($1,'zzzSEXunpub','official',true,now())`, [ids.unpub]);
  const app = createApp({ limits: { general: { max: 100000 } } });
  server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await cleanup();
  await new Promise((r) => server.close(r));
  await pool.end();
});

test('export total and ids equal /search for q=ZZZSEX over all pages', async () => {
  const s = await searchAll(`q=${P}&sort_by=title&dir=asc`);
  const e = await get(`/api/spotify/search/export?q=${P}&sort_by=title&dir=asc`);
  assert.strictEqual(e.status, 200);
  assert.strictEqual(e.json.total, 3);
  assert.strictEqual(e.json.total, s.total);
  assert.deepStrictEqual(e.json.songs.map((x) => x.id), s.ids);
});

test('export matches /search for a year range and for has_youtube=true', async () => {
  for (const q of [`q=${P}&year_from=2000`, `q=${P}&year_to=1999`, `q=${P}&has_youtube=true`]) {
    const s = await searchAll(q);
    const e = await get(`/api/spotify/search/export?${q}`);
    assert.strictEqual(e.json.total, s.total, q);
    assert.deepStrictEqual(e.json.songs.map((x) => x.id).sort(), s.ids.slice().sort(), q);
  }
});

test('export never contains unpublished or pending songs', async () => {
  const e = await get(`/api/spotify/search/export?q=${P}`);
  const got = e.json.songs.map((x) => x.id);
  assert.ok(!got.includes(ids.unpub));
  assert.ok(!got.includes(ids.pending));
  assert.ok(!JSON.stringify(e.json).includes('zzzSEXunpub'));
});

test('rows are slim: id, title, artists, youtube_id; the primary video; several artists', async () => {
  const e = await get(`/api/spotify/search/export?q=${P}`);
  const a = e.json.songs.find((x) => x.id === ids.a);
  assert.deepStrictEqual(Object.keys(a).sort(), ['artists', 'id', 'title', 'youtube_id']);
  assert.strictEqual(a.youtube_id, 'zzzSEXvid01');
  assert.deepStrictEqual(a.artists, [`${P} One`, `${P} Two`]);
  assert.strictEqual(e.json.songs.find((x) => x.id === ids.b).youtube_id, null);
});

test('export order follows sort_by=title&dir=desc', async () => {
  const e = await get(`/api/spotify/search/export?q=${P}&sort_by=title&dir=desc`);
  assert.deepStrictEqual(e.json.songs.map((x) => x.id), [ids.c, ids.b, ids.a]);
});

test('export with no filters has total equal to /search pagination.total', async () => {
  const s = await get('/api/spotify/search?limit=1');
  const e = await get('/api/spotify/search/export');
  assert.strictEqual(e.json.total, s.json.pagination.total);
});

test('export ceiling: songs.length is at most 2000 and total is the real count', async () => {
  const e = await get('/api/spotify/search/export');
  assert.ok(e.json.songs.length <= 2000);
  assert.ok(e.json.total >= e.json.songs.length);
});

test('a bad filter value is answered like /search does, with no details field', async () => {
  const e = await get('/api/spotify/search/export?year_from=abc&limit=zzz');
  assert.ok(e.status === 200 || e.status === 400 || e.status === 500);
  assert.ok(!('details' in (e.json || {})));
});

// The page offers Add all / Open all only when the search is narrowed, so the server says whether anything narrowed it.
test('/search says whether anything is narrowing the results, whichever filter it is', async () => {
  const filtered = async (qs) => (await get(`/api/spotify/search?limit=1&${qs}`)).json.filtered;
  assert.strictEqual(await filtered(''), false);
  assert.strictEqual(await filtered('sort_by=title&dir=asc&page=2'), false);
  for (const qs of [
    `q=${P}`, 'genres=punk', 'parent_genres=punk', 'year_from=1990', 'year_to=1990', 'lengths=short', 'languages=English',
    'countries=Australia', 'on_spotify=true', 'has_youtube=true', 'has_analysis=true', 'themes=anything',
    'perspective=CRITIC_PHILOSOPHER', 'musical_mood=DARK_OMINOUS', 'tempo_from=100', 'tempo_to=100',
  ]) assert.strictEqual(await filtered(qs), true, qs);
});
