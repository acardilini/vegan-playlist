// A link can name a whole genre family without its sub-genres (?parent_genres=punk, the Data pages' "Browse these
// songs"). A family named that way means everything inside it; once any of its genres is listed, the listed ones decide.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { createApp } = require('../app');

// Sentinel ZZZGLK (artists and songs are named with it; cleanup is by that prefix). No albums, so no release years.
const P = 'ZZZGLK';
let server; let base;

async function mkArtist(name, genres) {
  return (await pool.query(
    `INSERT INTO artists (name, genres, data_source) VALUES ($1,$2,'manual') RETURNING id`,
    [`${P} ${name}`, genres])).rows[0].id;
}
async function mkSong(artistId, title, genre) {
  const id = (await pool.query(
    `INSERT INTO songs (title, genre, status, published, data_source) VALUES ($1,$2,'included',true,'manual') RETURNING id`,
    [`${P} ${title}`, genre])).rows[0].id;
  await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [id, artistId]);
}
async function cleanup() {
  const ids = (await pool.query(`SELECT id FROM songs WHERE title LIKE $1`, [`${P}%`])).rows.map((r) => r.id);
  if (ids.length) {
    await pool.query(`DELETE FROM song_artists WHERE song_id = ANY($1)`, [ids]);
    await pool.query(`DELETE FROM songs WHERE id = ANY($1)`, [ids]);
  }
  await pool.query(`DELETE FROM artists WHERE name LIKE $1`, [`${P}%`]);
}
const get = async (path) => (await fetch(base + path)).json();
const short = (list, key) => list.map((x) => x[key].replace(`${P} `, '')).sort();
const songs = async (qs) => short((await get(`/api/spotify/search?q=${P}&limit=50&${qs}`)).songs, 'title');
const artists = async (qs) => short((await get(`/api/spotify/artists/search?q=${P}&${qs}`)).artists, 'name');

before(async () => {
  await cleanup();
  const punks = await mkArtist('punks', ['anarcho-punk']);
  const metal = await mkArtist('metal band', ['death metal']);
  const plain = await mkArtist('untagged', []);
  await mkSong(punks, 'own hardcore punk', 'hardcore punk');
  await mkSong(punks, 'own pop punk', 'Pop Punk');
  await mkSong(punks, 'from the artist', null);
  await mkSong(metal, 'death metal', 'death metal');
  await mkSong(plain, 'no genre', null);
  await mkSong(plain, 'unlisted genre', 'zzzglk unlisted');
  const app = createApp({ limits: { general: { max: 100000 } } });
  server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await cleanup();
  await new Promise((r) => server.close(r));
  await pool.end();
});

const PUNK = ['from the artist', 'own hardcore punk', 'own pop punk'];

test('a family named alone keeps every song filed under it, whatever its case or where the genre comes from', async () => {
  assert.deepStrictEqual(await songs('parent_genres=punk'), PUNK);
  // The page offers Add all / Open all only when the server says a filter was applied.
  assert.deepStrictEqual((await get(`/api/spotify/search?parent_genres=punk`)).filters_applied.parent_genres, ['punk']);
});

test('a family named alone and a genre of another family add up', async () => {
  assert.deepStrictEqual(await songs('parent_genres=punk&genres=death%20metal'), ['death metal', ...PUNK].sort());
});

test('once a genre inside the family is listed, the listed genres decide', async () => {
  assert.deepStrictEqual(await songs('parent_genres=punk&genres=pop%20punk'), ['own pop punk']);
});

test('the "other" family is every unlisted genre but not "no genre", and an unknown family matches nothing', async () => {
  assert.deepStrictEqual(await songs('parent_genres=other'), ['unlisted genre']);
  assert.deepStrictEqual(await songs('parent_genres=zzz%20nothing'), []);
});

test('the export matches the search, and the genre counts still list the other families', async () => {
  const all = await get(`/api/spotify/search/export?q=${P}&parent_genres=punk`);
  assert.strictEqual(all.total, PUNK.length);
  const facets = await get(`/api/spotify/browse-facets?q=${P}&parent_genres=punk`);
  assert.strictEqual(facets.genre_tree.parents.find((p) => p.value === 'metal').count, 1);
});

test('the Artists list treats a family the same way', async () => {
  assert.deepStrictEqual(await artists('parent_genres=punk'), ['punks']);
  assert.deepStrictEqual(await artists('parent_genres=punk&genres=death%20metal'), ['metal band', 'punks']);
  assert.deepStrictEqual(await artists('parent_genres=punk&genres=zzz%20nothing'), ['punks']);
  assert.deepStrictEqual(await artists('parent_genres=other'), []);
});
