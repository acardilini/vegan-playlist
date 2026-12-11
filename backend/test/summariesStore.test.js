const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { PUBLIC_TABLES } = require('../database/dataBoundary');

// Unique fixture sentinel for this file: ZZZSUMA. Deleting a song cascades its summary rows.

async function mkSong(title) {
  return (await pool.query(
    `INSERT INTO songs (title, status, published, data_source) VALUES ($1,'included',true,'manual') RETURNING id`,
    [title])).rows[0].id;
}
const put = (id, side, text) =>
  pool.query('INSERT INTO song_summaries (song_id, side, text) VALUES ($1,$2,$3)', [id, side, text]);

after(async () => {
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZSUMA%'`);
  await pool.end();
});

test('the table rejects a bad side, a blank text and a 301-character text, and accepts 300 characters and NULL', async () => {
  const id = await mkSong('ZZZSUMA Constraints');
  await assert.rejects(() => put(id, 'other', 'x'), (e) => e.code === '23514');
  await assert.rejects(() => put(id, 'lyrics', '   '), (e) => e.code === '23514');
  await assert.rejects(() => put(id, 'lyrics', 'x'.repeat(301)), (e) => e.code === '23514');
  await put(id, 'lyrics', 'x'.repeat(300));
  await put(id, 'sound', null);
  const n = (await pool.query('SELECT count(*)::int n FROM song_summaries WHERE song_id=$1', [id])).rows[0].n;
  assert.equal(n, 2);
  await assert.rejects(() => put(id, 'lyrics', 'again'), (e) => e.code === '23505', 'one row per song and side');
});

test('deleting a song removes its summary rows', async () => {
  const id = await mkSong('ZZZSUMA Cascade');
  await put(id, 'lyrics', 'Mine.');
  await pool.query('DELETE FROM songs WHERE id=$1', [id]);
  const n = (await pool.query('SELECT count(*)::int n FROM song_summaries WHERE song_id=$1', [id])).rows[0].n;
  assert.equal(n, 0);
});

test('song_summaries is classified as a public table', () => {
  assert.ok(PUBLIC_TABLES.includes('song_summaries'));
});
