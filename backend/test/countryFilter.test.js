const { test, before, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { createApp } = require('../app');

// Sentinel ZZZCFL (songs and artists are named with it; cleanup is by both, so no fixture can be left behind).
const P = 'ZZZCFL';
let server; let base; const ids = {};

async function mkArtist(name, country) {
  return (await pool.query(`INSERT INTO artists (name, country, data_source) VALUES ($1,$2,'manual') RETURNING id`, [`${P} ${name}`, country])).rows[0].id;
}
async function mkSong(key, artists, published = true) {
  ids[key] = (await pool.query(
    `INSERT INTO songs (title, status, published, data_source) VALUES ($1,'included',$2,'manual') RETURNING id`,
    [`${P} ${key}`, published])).rows[0].id;
  for (const a of artists) await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [ids[key], a]);
}
async function cleanup() {
  await pool.query(`DELETE FROM songs WHERE title LIKE '${P}%' OR id IN (
    SELECT sa.song_id FROM song_artists sa JOIN artists a ON a.id = sa.artist_id WHERE a.name LIKE '${P}%')`);
  await pool.query(`DELETE FROM artists WHERE name LIKE '${P}%'`);
}
const get = async (path) => (await fetch(base + path)).json();
const found = async (query) => (await get(`/api/spotify/search?q=${P}&${query}`)).songs.map((s) => s.id).sort((x, y) => x - y);
const sorted = (...keys) => keys.map((k) => ids[k]).sort((x, y) => x - y);

before(async () => {
  await cleanup();
  const ice = await mkArtist('Ice', 'Iceland');
  const fiji = await mkArtist('Fiji', 'Fiji');
  const nowhere = await mkArtist('Nowhere', null);
  const intl = await mkArtist('Everywhere', 'International');
  await mkSong('one', [ice]);
  await mkSong('both', [ice, fiji]);
  await mkSong('none', [nowhere]);
  await mkSong('intl', [intl]);
  await mkSong('hidden', [ice], false);
  const app = createApp({ limits: { general: { max: 100000 } } });
  server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await cleanup();
  await new Promise((r) => server.close(r));
  await pool.end();
});

test('search returns the live songs with any artist from a chosen country', async () => {
  assert.deepStrictEqual(await found('countries=Iceland'), sorted('one', 'both'));
  assert.deepStrictEqual(await found('countries=Fiji'), sorted('both'));
  assert.deepStrictEqual(await found('countries=Iceland&countries=Fiji'), sorted('one', 'both'));
});

test('the export matches the search', async () => {
  const e = await get(`/api/spotify/search/export?q=${P}&countries=Fiji`);
  assert.strictEqual(e.total, 1);
  assert.deepStrictEqual(e.songs.map((s) => s.id), sorted('both'));
});

test('the counts list real countries only, and say how many songs have none', async () => {
  const f = await get(`/api/spotify/browse-facets?q=${P}`);
  assert.deepStrictEqual(f.countries, [{ value: 'Iceland', count: 2 }, { value: 'Fiji', count: 1 }]);
  assert.strictEqual(f.no_country, 2);
});

test('choosing a country does not hide the other countries', async () => {
  const f = await get(`/api/spotify/browse-facets?q=${P}&countries=Fiji`);
  assert.deepStrictEqual(f.countries, [{ value: 'Iceland', count: 2 }, { value: 'Fiji', count: 1 }]);
});
