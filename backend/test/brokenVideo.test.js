const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const curation = require('../services/curation');

// Unique fixture sentinel for this file: ZZZBRV.
// The Broken video queue: included songs whose audio analysis could not reach the video (UNAVAILABLE, and no OK row from any
// model), that still have a video, and none added after the failed analysis. Adding a replacement link clears the song.

async function mkSong(title, { status = 'included', published = true } = {}) {
  return (await pool.query(
    `INSERT INTO songs (title, status, published, data_source) VALUES ($1,$2,$3,'manual') RETURNING id`,
    [title, status, published])).rows[0].id;
}

async function addAudio(songId, { status = 'UNAVAILABLE', model = 'zzzbrv-audio', at = '2026-11-01 10:00:00' } = {}) {
  await pool.query(
    `INSERT INTO song_audio_analysis (song_id, model_used, audio_status, analyzed_at) VALUES ($1,$2,$3,$4)`,
    [songId, model, status, at]);
}

let n = 0;
async function addVideo(songId, createdAt, primary = true) {
  const yid = `zzzbrv${String(++n).padStart(5, '0')}`;   // 11 chars, matches the table's id check
  await pool.query(
    `INSERT INTO youtube_videos (song_id, youtube_id, video_type, is_primary, created_at) VALUES ($1,$2,'official',$4,$3)`,
    [songId, yid, createdAt, primary]);
  return yid;
}

const queueIds = async (queue) =>
  (await curation.listCurationQueue(pool, { queue })).rows.map((r) => r.id);

test('a live song whose audio was UNAVAILABLE and whose video predates the failure is in Broken video', async () => {
  const id = await mkSong('ZZZBRV Broken');
  await addVideo(id, '2026-10-01 09:00:00');
  await addAudio(id);

  assert.ok(curation.QUEUE_NAMES.includes('broken-video'));
  assert.ok((await queueIds('broken-video')).includes(id));
  const counts = await curation.queueCounts(pool);
  assert.equal(typeof counts['broken-video'], 'number', 'the rail has a count');
  assert.ok(counts['broken-video'] >= 1);
});

test('adding a replacement video after the failed analysis clears the song; deleting every video sends it to Needs video instead', async () => {
  const id = await mkSong('ZZZBRV Replaced');
  await addVideo(id, '2026-10-01 09:00:00');
  await addAudio(id);
  assert.ok((await queueIds('broken-video')).includes(id), 'listed before the fix');

  await addVideo(id, '2026-11-10 09:00:00', false);   // one primary per song: the replacement is an extra link
  assert.ok(!(await queueIds('broken-video')).includes(id), 'a newer link clears it');

  const bare = await mkSong('ZZZBRV Bare');
  await addVideo(bare, '2026-10-01 09:00:00');
  await addAudio(bare);
  await pool.query('DELETE FROM youtube_videos WHERE song_id=$1', [bare]);
  assert.ok(!(await queueIds('broken-video')).includes(bare), 'no video left: not here');
  assert.ok((await queueIds('needs-video')).includes(bare), '...it is a Needs video song now');
});

test('a song that has an OK analysis from any model is not broken', async () => {
  const id = await mkSong('ZZZBRV OkElsewhere');
  await addVideo(id, '2026-10-01 09:00:00');
  await addAudio(id, { status: 'UNAVAILABLE', model: 'zzzbrv-a' });
  await addAudio(id, { status: 'OK', model: 'zzzbrv-b' });
  assert.ok(!(await queueIds('broken-video')).includes(id));
});

test('other failure kinds, no audio row and non-included songs are never listed', async () => {
  const tooLong = await mkSong('ZZZBRV TooLong');
  await addVideo(tooLong, '2026-10-01 09:00:00');
  await addAudio(tooLong, { status: 'TOO_LONG' });
  const err = await mkSong('ZZZBRV Error');
  await addVideo(err, '2026-10-01 09:00:00');
  await addAudio(err, { status: 'ERROR' });
  const none = await mkSong('ZZZBRV NoAudio');
  await addVideo(none, '2026-10-01 09:00:00');
  const pending = await mkSong('ZZZBRV Pending', { status: 'pending', published: false });
  await addVideo(pending, '2026-10-01 09:00:00');
  await addAudio(pending);

  const ids = await queueIds('broken-video');
  for (const id of [tooLong, err, none, pending]) assert.ok(!ids.includes(id), `song ${id} is not queued`);
});

test('an included song awaiting publish is listed (the queue is not limited to live songs)', async () => {
  const id = await mkSong('ZZZBRV Unpublished', { published: false });
  await addVideo(id, '2026-10-01 09:00:00');
  await addAudio(id);
  assert.ok((await queueIds('broken-video')).includes(id));
});

// The analysis project writes no date on a failed row, so a date comparison can never clear a song. It does record which
// video it tried.
test('with no date on the failed row, a song clears once the video tried is not the one the analysis would hear', async () => {
  const fail = (songId, tried) => pool.query(
    `INSERT INTO song_audio_analysis (song_id, model_used, audio_status, youtube_id_used) VALUES ($1,'zzzbrv-audio','UNAVAILABLE',$2)`,
    [songId, tried]);
  const listed = async (id) => (await queueIds('broken-video')).includes(id);

  const replaced = await mkSong('ZZZBRV Undated');
  const old = await addVideo(replaced, '2026-10-01 09:00:00');
  await fail(replaced, old);
  assert.ok(await listed(replaced), 'the video tried is still the primary');
  await pool.query('UPDATE youtube_videos SET is_primary=false WHERE song_id=$1', [replaced]);
  await addVideo(replaced, '2026-11-10 09:00:00');
  assert.ok(!(await listed(replaced)), 'a new primary clears it');

  const chosen = await mkSong('ZZZBRV Chosen');
  const main = await addVideo(chosen, '2026-10-01 09:00:00');
  const second = await addVideo(chosen, '2026-10-01 09:00:00', false);
  await fail(chosen, main);
  assert.ok(await listed(chosen), 'an extra link alone changes nothing the analysis hears');
  await pool.query('UPDATE songs SET audio_video_id = (SELECT id FROM youtube_videos WHERE song_id=$1 AND youtube_id=$2) WHERE id=$1', [chosen, second]);
  assert.ok(!(await listed(chosen)), 'choosing another video for audio clears it');
});

after(async () => {
  await pool.query(`DELETE FROM song_audio_analysis WHERE song_id IN (SELECT id FROM songs WHERE title LIKE 'ZZZBRV%')`);
  await pool.query(`DELETE FROM youtube_videos WHERE song_id IN (SELECT id FROM songs WHERE title LIKE 'ZZZBRV%')`);
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZBRV%'`);
  await pool.end();
});

// ---- videos visitors cannot watch (services/videoCheck.js records what YouTube said) ----
const block = (youtubeId, problem = 'age_restricted') => pool.query('UPDATE youtube_videos SET watch_problem=$2 WHERE youtube_id=$1', [youtubeId, problem]);
const row = async (id) => (await curation.listCurationQueue(pool, { queue: 'broken-video' })).rows.find((r) => r.id === id);

test('a song none of whose videos can be watched is listed, even when its audio analysis succeeded', async () => {
  const id = await mkSong('ZZZBRV Restricted');
  const a = await addVideo(id, '2026-10-01 09:00:00');
  await addAudio(id, { status: 'OK' });
  assert.equal(await row(id), undefined, 'not listed while the video plays');
  await block(a);
  const r = await row(id);
  assert.ok(r, 'listed once it cannot be watched');
  assert.equal(r.video_problem, 'age_restricted');
  assert.equal(r.video_works, false);
});

test('one video that works keeps a song off the list', async () => {
  const id = await mkSong('ZZZBRV Alternative');
  const a = await addVideo(id, '2026-10-01 09:00:00');
  await block(a);
  assert.ok(await row(id));
  await addVideo(id, '2026-10-01 09:00:00', false);
  assert.equal(await row(id), undefined, 'the other link works (or has not been checked yet)');
});

test('a song listed for its audio that also has a blocked video says so, and whether another works', async () => {
  const id = await mkSong('ZZZBRV AudioAndBlocked');
  const a = await addVideo(id, '2026-10-01 09:00:00');
  await addVideo(id, '2026-10-01 09:00:00', false);
  await addAudio(id);
  await block(a, 'gone');
  const r = await row(id);
  assert.equal(r.video_problem, 'gone');
  assert.equal(r.video_works, true);
});

test('a blocked video does not list a song that is not included, and other queues carry no video flag', async () => {
  const pending = await mkSong('ZZZBRV PendingBlocked', { status: 'pending', published: false });
  await block(await addVideo(pending, '2026-10-01 09:00:00'));
  assert.equal(await row(pending), undefined);
  const r = (await curation.listCurationQueue(pool, { queue: 'all', q: 'ZZZBRV Restricted' })).rows[0];
  assert.equal('video_problem' in r, false);
});

test('the song page in the admin says which video is blocked', async () => {
  const id = await mkSong('ZZZBRV Workbench');
  await block(await addVideo(id, '2026-10-01 09:00:00'), 'no_embed');
  assert.equal((await curation.getWorkbench(pool, id)).videos[0].watch_problem, 'no_embed');
});
