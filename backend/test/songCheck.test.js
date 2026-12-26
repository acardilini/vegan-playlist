const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const artists = require('../services/artists');

// Fixture sentinel for this file: ZZZSCK (artists, songs, albums).
async function mkArtist(name, { bandcamp_url = null } = {}) {
  return (await pool.query(`INSERT INTO artists (name, data_source, bandcamp_url) VALUES ($1,'manual',$2) RETURNING id`, [name, bandcamp_url])).rows[0].id;
}
async function mkAlbum(name, date) {
  return (await pool.query(`INSERT INTO albums (name, release_date, data_source) VALUES ($1,$2,'manual') RETURNING id`, [name, date])).rows[0].id;
}
async function mkSong(artistId, title, { album = null, status = 'included', published = status === 'included' } = {}) {
  const id = (await pool.query(`INSERT INTO songs (title, status, published, album_id, data_source) VALUES ($1,$2,$3,$4,'manual') RETURNING id`,
    [title, status, published, album])).rows[0].id;
  await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [id, artistId]);
  return id;
}
async function clean() {
  await pool.query(`DELETE FROM song_artists WHERE song_id IN (SELECT id FROM songs WHERE title LIKE 'ZZZSCK%')`);
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZSCK%'`);
  await pool.query(`DELETE FROM albums WHERE name LIKE 'ZZZSCK%'`);
  await pool.query(`DELETE FROM artists WHERE name LIKE 'ZZZSCK%'`);
}
test('pre-clean leftovers from a crashed run', clean);
after(async () => { await clean(); await pool.end(); });

test('the artist read lists its published songs, oldest release first', async () => {
  const me = await mkArtist('ZZZSCK List');
  const blood = await mkAlbum('ZZZSCK Blood', '2019-03-01');
  const noCure = await mkAlbum('ZZZSCK No Cure', '2017-05-01');
  const likeAnimals = await mkSong(me, 'ZZZSCK Like Animals', { album: blood });
  const transaction = await mkSong(me, 'ZZZSCK Transaction', { album: noCure });
  const loose = await mkSong(me, 'ZZZSCK Loose');
  await mkSong(me, 'ZZZSCK Waiting', { status: 'pending' });
  await mkSong(me, 'ZZZSCK Turned Down', { status: 'rejected' });
  await mkSong(me, 'ZZZSCK Not Yet Shown', { published: false });
  assert.deepEqual((await artists.get(pool, me)).playlist_songs, [
    { id: transaction, title: 'ZZZSCK Transaction', release: 'ZZZSCK No Cure', year: 2017 },
    { id: likeAnimals, title: 'ZZZSCK Like Animals', release: 'ZZZSCK Blood', year: 2019 },
    { id: loose, title: 'ZZZSCK Loose', release: null, year: null },
  ]);
});
