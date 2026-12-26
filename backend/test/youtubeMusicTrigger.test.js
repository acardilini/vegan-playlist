const { test, before, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');

// Migration 037: a YouTube Music link made from a song's own video goes when that video goes, whichever code removes it.
// Fixture sentinel for this file: ZZZMUS. Fixture songs are included but never published.

const MU = (v) => `https://music.youtube.com/watch?v=${v}`;
const A = 'zzzmusAAAAA';
const B = 'zzzmusBBBBB';

async function clean() {
  await pool.query(`DELETE FROM youtube_videos WHERE song_id IN (SELECT id FROM songs WHERE title LIKE 'ZZZMUS%')`);
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZMUS%'`); // cascades the link rows
}
before(clean);
after(async () => { await clean(); await pool.end(); });

const mkSong = async (title) => (await pool.query(
  `INSERT INTO songs (title, status, published, data_source) VALUES ($1,'included',false,'manual') RETURNING id`, [title])).rows[0].id;
const addVideo = async (song, youtubeId, primary = false) => (await pool.query(
  `INSERT INTO youtube_videos (song_id, youtube_id, is_primary) VALUES ($1,$2,$3) RETURNING id`, [song, youtubeId, primary])).rows[0].id;
const addLink = (song, platform, url, source) => pool.query(
  `INSERT INTO song_platform_links (song_id, platform, url, status, source) VALUES ($1,$2,$3,'confirmed',$4)`, [song, platform, url, source]);
const links = async (song) => (await pool.query(
  `SELECT platform, source FROM song_platform_links WHERE song_id=$1 ORDER BY platform`, [song])).rows.map((r) => [r.platform, r.source]);

test('removing the video removes the link made from it, and nothing else', async () => {
  const song = await mkSong('ZZZMUS one');
  const rowA = await addVideo(song, A, true);
  await addVideo(song, B);
  await addLink(song, 'youtube_music', MU(A), 'youtube_video');
  await addLink(song, 'deezer', 'https://www.deezer.com/track/1', 'isrc');
  await pool.query('DELETE FROM youtube_videos WHERE id=$1', [rowA]);
  assert.deepEqual(await links(song), [['deezer', 'isrc']]);
});

test('changing the video id removes it too', async () => {
  const song = await mkSong('ZZZMUS two');
  const rowA = await addVideo(song, A, true);
  await addLink(song, 'youtube_music', MU(A), 'youtube_video');
  await pool.query('UPDATE youtube_videos SET youtube_id=$2 WHERE id=$1', [rowA, B]);
  assert.deepEqual(await links(song), []);
});

test('a second row of the same video keeps the link; a link found by search stays', async () => {
  const song = await mkSong('ZZZMUS three');
  const first = await addVideo(song, A, true);
  const second = await addVideo(song, A);
  await addLink(song, 'youtube_music', MU(A), 'youtube_video');
  await pool.query('DELETE FROM youtube_videos WHERE id=$1', [first]);
  assert.deepEqual(await links(song), [['youtube_music', 'youtube_video']]);

  await pool.query(`UPDATE song_platform_links SET source='search' WHERE song_id=$1`, [song]);
  await pool.query('DELETE FROM youtube_videos WHERE id=$1', [second]);
  assert.deepEqual(await links(song), [['youtube_music', 'search']]);
});

test('making another video primary, or saving the same id again, leaves the link alone', async () => {
  const song = await mkSong('ZZZMUS four');
  const rowA = await addVideo(song, A, true);
  await addLink(song, 'youtube_music', MU(A), 'youtube_video');
  await pool.query('UPDATE youtube_videos SET is_primary=false WHERE id=$1', [rowA]);
  await pool.query('UPDATE youtube_videos SET youtube_id=youtube_id WHERE id=$1', [rowA]);
  assert.deepEqual(await links(song), [['youtube_music', 'youtube_video']]);
});

const markSearched = (song) => pool.query('UPDATE songs SET youtube_music_searched_at = CURRENT_TIMESTAMP WHERE id=$1', [song]);
const searched = async (song) => (await pool.query('SELECT youtube_music_searched_at IS NOT NULL AS s FROM songs WHERE id=$1', [song])).rows[0].s;

test('a song whose link goes with its video is searched again; one whose link was rejected is not', async () => {
  const linked = await mkSong('ZZZMUS five');
  const row = await addVideo(linked, A, true);
  await addLink(linked, 'youtube_music', MU(A), 'youtube_video');
  await markSearched(linked);
  await pool.query('DELETE FROM youtube_videos WHERE id=$1', [row]);
  assert.equal(await searched(linked), false);

  const rejected = await mkSong('ZZZMUS six');
  const other = await addVideo(rejected, A, true);
  await addLink(rejected, 'youtube_music', MU(A), 'youtube_video');
  await pool.query(`UPDATE song_platform_links SET status='rejected' WHERE song_id=$1`, [rejected]);
  await markSearched(rejected);
  await pool.query('DELETE FROM youtube_videos WHERE id=$1', [other]);
  assert.equal(await searched(rejected), true);
  assert.deepEqual(await links(rejected), []);
});

test('deleting a whole song that has a linked video still works', async () => {
  const song = await mkSong('ZZZMUS seven');
  await addVideo(song, A, true);
  await addLink(song, 'youtube_music', MU(A), 'youtube_video');
  await pool.query('DELETE FROM songs WHERE id=$1', [song]);
  assert.deepEqual(await links(song), []);
});
