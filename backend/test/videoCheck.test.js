const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const videoCheck = require('../services/videoCheck');

// Unique fixture sentinel for this file: ZZZVWC. No test touches the network (fetch is injected), and every call is
// confined to fixtures: by youtube id, or by the test-only titleLike.
const KEY = 'ZZZVWC-KEY';
let n = 0;

async function mkSong(title, status = 'included') {
  return (await pool.query(`INSERT INTO songs (title, status, data_source) VALUES ($1,$2,'manual') RETURNING id`, [title, status])).rows[0].id;
}
async function addVideo(songId, yid = `zzzvwc${String(++n).padStart(5, '0')}`) {
  await pool.query(`INSERT INTO youtube_videos (song_id, youtube_id, video_type, is_primary) VALUES ($1,$2,'official',false)`, [songId, yid]);
  return yid;
}
const stored = async (yid) => (await pool.query(
  'SELECT watch_problem, watch_checked_at FROM youtube_videos WHERE youtube_id=$1 ORDER BY id', [yid])).rows;
// YouTube knows only the ids in `items`.
const youtube = (items, asked = []) => async (url) => {
  asked.push(new URL(url).searchParams.get('id'));
  return { ok: true, status: 200, json: async () => ({ items }) };
};
const restricted = (id) => ({ id, contentDetails: { contentRating: { ytRating: 'ytAgeRestricted' } }, status: { embeddable: true } });
const fine = (id) => ({ id, contentDetails: {}, status: { embeddable: true } });

test('a check records what YouTube said, on every song that uses the video', async () => {
  const one = await mkSong('ZZZVWC One');
  const two = await mkSong('ZZZVWC Two');
  const shared = await addVideo(one);
  await addVideo(two, shared);
  const ok = await addVideo(two);
  const gone = await addVideo(two);

  const r = await videoCheck.checkVideos(pool, { youtubeIds: [shared, ok, gone], fetchImpl: youtube([restricted(shared), fine(ok)]), apiKey: KEY });
  assert.deepEqual(r, { checked: 3, blocked: 2 });
  assert.deepEqual((await stored(shared)).map((v) => v.watch_problem), ['age_restricted', 'age_restricted']);
  assert.equal((await stored(ok))[0].watch_problem, null);
  assert.ok((await stored(ok))[0].watch_checked_at, 'a video that plays is marked as checked');
  assert.equal((await stored(gone))[0].watch_problem, 'gone');
});

test('a video that plays again loses its mark', async () => {
  const song = await mkSong('ZZZVWC Again');
  const yid = await addVideo(song);
  await videoCheck.checkVideos(pool, { youtubeIds: [yid], fetchImpl: youtube([restricted(yid)]), apiKey: KEY });
  await videoCheck.checkVideos(pool, { youtubeIds: [yid], fetchImpl: youtube([fine(yid)]), apiKey: KEY });
  assert.equal((await stored(yid))[0].watch_problem, null);
});

test('a full check covers the videos of included songs only', async () => {
  const inc = await addVideo(await mkSong('ZZZVWC Full inc'));
  const pend = await addVideo(await mkSong('ZZZVWC Full pend', 'pending'));
  const asked = [];
  const r = await videoCheck.checkVideos(pool, { titleLike: 'ZZZVWC Full%', fetchImpl: youtube([], asked), apiKey: KEY });
  assert.deepEqual(r, { checked: 1, blocked: 1 });
  assert.deepEqual(asked, [inc]);
  assert.equal((await stored(pend))[0].watch_checked_at, null);
});

test('when YouTube cannot be asked, nothing is marked', async () => {
  const yid = await addVideo(await mkSong('ZZZVWC Fail'));
  const down = async () => ({ ok: false, status: 403, json: async () => ({ error: { errors: [{ reason: 'quotaExceeded' }] } }) });
  await assert.rejects(() => videoCheck.checkVideos(pool, { youtubeIds: [yid], fetchImpl: down, apiKey: KEY }), (e) => e.code === 'QUOTA');
  assert.equal((await stored(yid))[0].watch_checked_at, null);
});

test('the check made when a video is added never fails the add', async () => {
  const yid = await addVideo(await mkSong('ZZZVWC Quiet'));
  await videoCheck.checkAdded(pool, [yid], { fetchImpl: async () => { throw new Error('offline'); }, apiKey: KEY, retryMs: 0 });
  assert.equal((await stored(yid))[0].watch_checked_at, null);
  await videoCheck.checkAdded(pool, [yid], { fetchImpl: youtube([restricted(yid)]), apiKey: KEY });
  assert.equal((await stored(yid))[0].watch_problem, 'age_restricted');
  await videoCheck.checkAdded(pool, [], { fetchImpl: async () => { throw new Error('must not be asked'); }, apiKey: KEY });
});

after(async () => {
  await pool.query(`DELETE FROM youtube_videos WHERE song_id IN (SELECT id FROM songs WHERE title LIKE 'ZZZVWC%')`);
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZVWC%'`);
  await pool.end();
});
