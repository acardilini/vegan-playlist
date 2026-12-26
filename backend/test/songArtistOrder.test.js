const { test, before, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { createApp } = require('../app');

// Sentinel ZZZSEQ. A collaboration's artists come back in credited (link) order, the order page titles use.
const P = 'ZZZSEQ';
let server; let base; let song;

async function cleanup() {
  await pool.query(`DELETE FROM songs WHERE title LIKE $1`, [`${P}%`]);
  await pool.query(`DELETE FROM artists WHERE name LIKE $1`, [`${P}%`]);
}
const mkArtist = async (name) => (await pool.query(
  `INSERT INTO artists (name, data_source) VALUES ($1,'manual') RETURNING id`, [`${P} ${name}`])).rows[0].id;

before(async () => {
  await cleanup();
  const alpha = await mkArtist('Alpha'); // the lower artist id
  const zed = await mkArtist('Zed');
  song = (await pool.query(
    `INSERT INTO songs (title, status, published, data_source) VALUES ($1,'included',true,'manual') RETURNING id`,
    [`${P} Duet`])).rows[0].id;
  for (const id of [zed, alpha]) await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [song, id]);
  server = createApp({ limits: { general: { max: 100000 } } }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.close(); await cleanup(); await pool.end(); });

test('a song lists its artists in the order they were credited', async () => {
  const r = await fetch(`${base}/api/spotify/songs/${song}`);
  assert.equal(r.status, 200);
  assert.deepEqual((await r.json()).artists.map((x) => x.name), [`${P} Zed`, `${P} Alpha`]);
});
