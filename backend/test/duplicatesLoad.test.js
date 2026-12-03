const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { loadSongs } = require('../services/duplicates');

// Unique fixture sentinel for this file: ZZZDUP.
// loadSongs feeds the duplicate screen: every non-rejected song plus the flags the curator judges a duplicate by.

async function mk(title, status = 'pending', published = false) {
  return (await pool.query(
    `INSERT INTO songs (title, status, published, data_source) VALUES ($1,$2,$3,'manual') RETURNING id`,
    [title, status, published])).rows[0].id;
}
const byId = (rows, id) => rows.find((r) => r.id === id);

after(async () => {
  const ids = `(SELECT id FROM songs WHERE title LIKE 'ZZZDUP%')`;
  await pool.query(`DELETE FROM youtube_videos WHERE song_id IN ${ids}`);
  await pool.query(`DELETE FROM song_lyric_analysis WHERE song_id IN ${ids}`);
  await pool.query(`DELETE FROM song_lyrics WHERE song_id IN ${ids}`);
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZDUP%'`);
  await pool.end();
});

test('loadSongs skips rejected songs', async () => {
  const keep = await mk('ZZZDUP Keep', 'pending');
  const gone = await mk('ZZZDUP Gone', 'rejected');
  const rows = await loadSongs(pool);
  assert.ok(byId(rows, keep), 'a pending song is scanned');
  assert.equal(byId(rows, gone), undefined, 'a rejected song is not scanned');
});

test('loadSongs flags: lyrics, analysis, videos, status, published', async () => {
  const a = await mk('ZZZDUP Rich', 'included', true);
  await pool.query(`INSERT INTO song_lyrics (song_id, lyrics) VALUES ($1, 'ZZZDUP secret words')`, [a]);
  await pool.query(
    `INSERT INTO song_lyric_analysis (song_id, model_used, themes, topics, advocacy, tactics, moral_frames)
     VALUES ($1, 'zzzdup-model', '[]', '[]', '[]', '[]', '[]')`, [a]);
  // one primary per song is enforced by a unique index, so only the first video is primary
  await pool.query(
    `INSERT INTO youtube_videos (song_id, youtube_id, video_type, is_primary)
     VALUES ($1,'zzzdup00001','official',true),($1,'zzzdup00002','official',false)`, [a]);
  const b = await mk('ZZZDUP Bare', 'pending', false);

  const rows = await loadSongs(pool);
  const ra = byId(rows, a), rb = byId(rows, b);
  assert.equal(ra.has_lyrics, true);
  assert.equal(ra.has_analysis, true);
  assert.equal(ra.video_count, 2);
  assert.equal(ra.status, 'included');
  assert.equal(ra.published, true);
  assert.equal(rb.has_lyrics, false);
  assert.equal(rb.has_analysis, false);
  assert.strictEqual(rb.video_count, 0, 'no videos is the number 0, not null');
  assert.equal(rb.status, 'pending');
  assert.equal(rb.published, false);
  assert.equal(rb.has_spotify_id, false);
});

test('a song with no artist and no album still loads', async () => {
  const id = await mk('ZZZDUP Orphan');
  const row = byId(await loadSongs(pool), id);
  assert.ok(row, 'the song is returned');
  assert.ok(row.artists === null || row.artists === '', 'no artist is null or empty');
  assert.equal(row.album_name, null);
});

test('junk-flagged lyrics count as no lyrics', async () => {
  const id = await mk('ZZZDUP Junk', 'included', true);
  await pool.query(`INSERT INTO song_lyrics (song_id, lyrics, junk_kind) VALUES ($1, 'junk', 'error')`, [id]);
  assert.equal(byId(await loadSongs(pool), id).has_lyrics, false);
});

test('the payload never carries lyric text', async () => {
  const rows = await loadSongs(pool);
  assert.ok(!JSON.stringify(rows).includes('ZZZDUP secret words'), 'lyric text must not leave the database');
  assert.ok(rows.every((r) => !('lyrics' in r)), 'no row has a lyrics key');
});
