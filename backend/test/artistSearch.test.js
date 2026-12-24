const { test, before, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { createApp } = require('../app');

// Sentinel ZZZARL (artists, songs and albums are named with it; cleanup is by that prefix).
// Release years 1851-1859 are before any real record, so year assertions only ever see these fixtures.
const P = 'ZZZARL';
let server; let base; let wide; let narrow;

async function mkArtist(name, country, genres) {
  return (await pool.query(
    `INSERT INTO artists (name, country, genres, data_source) VALUES ($1,$2,$3,'manual') RETURNING id`,
    [`${P} ${name}`, country, genres])).rows[0].id;
}
async function mkSong(artistId, title, year, { status = 'included', published = true } = {}) {
  const album = (await pool.query(
    `INSERT INTO albums (name, release_date, data_source) VALUES ($1,$2,'manual') RETURNING id`,
    [`${P} ${title}`, `${year}-06-01`])).rows[0].id;
  const song = (await pool.query(
    `INSERT INTO songs (title, status, published, album_id, data_source) VALUES ($1,$2,$3,$4,'manual') RETURNING id`,
    [`${P} ${title}`, status, published, album])).rows[0].id;
  await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [song, artistId]);
}
async function cleanup() {
  const ids = (await pool.query(`SELECT id FROM songs WHERE title LIKE $1`, [`${P}%`])).rows.map((r) => r.id);
  if (ids.length) {
    await pool.query(`DELETE FROM song_artists WHERE song_id = ANY($1)`, [ids]);
    await pool.query(`DELETE FROM songs WHERE id = ANY($1)`, [ids]);
  }
  await pool.query(`DELETE FROM albums WHERE name LIKE $1`, [`${P}%`]);
  await pool.query(`DELETE FROM artists WHERE name LIKE $1`, [`${P}%`]);
}
const get = async (path) => {
  const r = await fetch(base + path);
  let json = null; try { json = await r.json(); } catch { /* none */ }
  return { status: r.status, json };
};
const names = (r) => r.json.artists.map((a) => a.name.replace(`${P} `, '')).sort();
const search = (qs) => get(`/api/spotify/artists/search?q=${P}&${qs}`);

before(async () => {
  await cleanup();
  wide = await mkArtist('Wide', 'Iceland', ['ZZZArl Core', 'zzzarl punk']);
  narrow = await mkArtist('Narrow', 'Malta', ['zzzarl folk']);
  await mkArtist('Hidden', 'Iceland', ['zzzarl core']); // no live song
  await mkSong(wide, 'early', 1851);
  await mkSong(wide, 'late', 1859);
  await mkSong(narrow, 'only', 1855);
  await mkSong(narrow, 'draft', 1851, { published: false });
  const app = createApp({ limits: { general: { max: 100000 } } });
  server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await cleanup();
  await new Promise((r) => server.close(r));
  await pool.end();
});

test('each row carries the artist country', async () => {
  const r = await search('sort_by=name');
  assert.deepStrictEqual(r.json.artists.map((a) => a.country), ['Malta', 'Iceland']);
});

test('countries keeps only artists from a ticked country', async () => {
  assert.deepStrictEqual(names(await search('countries=Iceland')), ['Wide']);
  assert.deepStrictEqual(names(await search('countries=Iceland&countries=Malta')), ['Narrow', 'Wide']);
  assert.strictEqual((await search('countries=Iceland')).json.pagination.total, 1);
});

test('genres matches any ticked genre, whatever its case', async () => {
  assert.deepStrictEqual(names(await search('genres=zzzarl%20core')), ['Wide']);
  assert.deepStrictEqual(names(await search('genres=zzzarl%20core&genres=zzzarl%20folk')), ['Narrow', 'Wide']);
});

test('a long list of ticked genres still filters (a whole genre family)', async () => {
  const many = Array.from({ length: 40 }, (_, i) => `genres=zzzarl%20none%20${i}`).join('&');
  assert.deepStrictEqual(names(await search(`${many}&genres=zzzarl%20core`)), ['Wide']);
});

test('active years: the span from first to last live release must overlap the chosen years', async () => {
  assert.deepStrictEqual(names(await search('year_from=1856')), ['Wide']);
  assert.deepStrictEqual(names(await search('year_to=1854')), ['Wide']); // Narrow's unpublished 1851 does not count
  assert.deepStrictEqual(names(await search('year_from=1852&year_to=1853')), ['Wide']); // between two releases
  assert.deepStrictEqual(names(await search('year_from=1860')), []);
  assert.deepStrictEqual(names(await search('year_to=1850')), []);
});

test('a year that is not a year is ignored', async () => {
  const r = await search('year_from=abc&year_to=18');
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(names(r), ['Narrow', 'Wide']);
  assert.deepStrictEqual(r.json.filters_applied.year_range, { from: null, to: null });
});

test('filter options list countries, a genre tree and the year range of live artists', async () => {
  const { json } = await get('/api/spotify/artist-filter-options');
  assert.strictEqual(json.countries.find((c) => c.value === 'Iceland').count >= 1, true);
  assert.strictEqual(json.countries.every((c) => c.value !== 'International'), true);
  assert.strictEqual(json.year_range.min_year, 1851);
  assert.strictEqual(Number.isInteger(json.no_country), true);
  assert.strictEqual(Number.isInteger(json.genre_tree.uncovered_count), true);
  const subs = json.genre_tree.parents.flatMap((p) => p.subgenres);
  assert.strictEqual(subs.find((s) => s.value === 'zzzarl core').count, 1); // the hidden artist is not counted
});
