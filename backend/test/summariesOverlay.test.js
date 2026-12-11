const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const overlay = require('../services/summaryOverlay');

// Unique fixture sentinel for this file: ZZZSUMB. Deleting a song cascades its summary and analysis rows.

async function mkSong(title) {
  return (await pool.query(
    `INSERT INTO songs (title, status, published, data_source) VALUES ($1,'included',true,'manual') RETURNING id`,
    [title])).rows[0].id;
}
const put = (id, side, text) =>
  pool.query('INSERT INTO song_summaries (song_id, side, text) VALUES ($1,$2,$3)', [id, side, text]);

after(async () => {
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZSUMB%'`);
  await pool.end();
});

test('curatorText is null for both sides when the song has no rows', async () => {
  const id = await mkSong('ZZZSUMB None');
  assert.deepStrictEqual(await overlay.curatorText(pool, id), { lyrics: null, sound: null });
});

test('curatorText returns the text of each side and ignores an accepted (NULL-text) row', async () => {
  const id = await mkSong('ZZZSUMB Sides');
  await put(id, 'lyrics', '  Mine on the lyrics.  ');
  await put(id, 'sound', null);
  assert.deepStrictEqual(await overlay.curatorText(pool, id), { lyrics: 'Mine on the lyrics.', sound: null });
});

test('curatorText does not mix songs', async () => {
  const a = await mkSong('ZZZSUMB A');
  const b = await mkSong('ZZZSUMB B');
  await put(a, 'sound', 'Only A.');
  assert.strictEqual((await overlay.curatorText(pool, b)).sound, null);
  assert.strictEqual((await overlay.curatorText(pool, a)).sound, 'Only A.');
});
