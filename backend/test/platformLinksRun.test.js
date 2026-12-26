const { test, before, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const pl = require('../services/platformLinks');

// Fixture sentinel for this file: ZZZPLK (song titles, the artist name and the fake spotify ids). Fixture songs are
// included but never published; deleting a song cascades its link rows.

const GAPS = { spotify: 0, deezer: 0, apple: 0 };
let n = 0;
async function mkSong(title, { isrc = null } = {}) {
  const sp = `zzzplk${Date.now().toString(36)}${n++}`;
  const id = (await pool.query(
    `INSERT INTO songs (title, status, published, data_source, spotify_id, isrc) VALUES ($1,'included',false,'manual',$2,$3) RETURNING id`, [title, sp, isrc])).rows[0].id;
  await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [id, ARTIST]);
  return id;
}
const rows = async (id) => (await pool.query(`SELECT platform, url, status, source, match_title, match_artist FROM song_platform_links WHERE song_id=$1 ORDER BY platform`, [id])).rows;
const isrcOf = async (id) => (await pool.query('SELECT isrc FROM songs WHERE id=$1', [id])).rows[0].isrc;
const finish = async (ids, adapters) => {
  const { runId } = await pl.startRun(pool, { songIds: ids, adapters, gaps: GAPS });
  await pl.waitForRun(runId);
  return pl.getRun(runId);
};
const fake = (o = {}) => {
  const calls = { spotify: 0, deezer: 0, apple: 0 };
  return {
    calls,
    spotifyIsrc: async () => { calls.spotify++; if (o.spotify instanceof Error) throw o.spotify; return o.spotify === undefined ? 'GBF076620670' : o.spotify; },
    deezerByIsrc: async () => { calls.deezer++; return o.deezer === undefined ? { url: 'https://www.deezer.com/track/1' } : o.deezer; },
    appleSearch: async ({ title }) => { calls.apple++; return o.apple === undefined ? { url: 'https://music.apple.com/us/album/x/1?i=1', title: `${title} (Apple)`, artist: 'Apple Band' } : o.apple; },
  };
};

let ARTIST;
async function clean() {
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZPLK%'`);
  await pool.query(`DELETE FROM artists WHERE name LIKE 'ZZZPLK%'`);
}
before(async () => {
  await clean();
  ARTIST = (await pool.query(`INSERT INTO artists (name, data_source) VALUES ('ZZZPLK Band','manual') RETURNING id`)).rows[0].id;
});
after(async () => { await clean(); await pool.end(); });

test('a Deezer hit is saved confirmed from the ISRC, an Apple hit proposed with what Apple called it, and the ISRC is stored', async () => {
  const s = await mkSong('ZZZPLK one');
  const f = fake();
  const run = await finish([s], f);
  assert.equal(run.state, 'done');
  assert.deepEqual(run.found, { deezer: 1, apple_proposed: 1, youtube_confirmed: 0, youtube_proposed: 0 });
  const r = await rows(s);
  assert.deepEqual(r.map((x) => [x.platform, x.status, x.source]), [['apple_music', 'proposed', 'search'], ['deezer', 'confirmed', 'isrc']]);
  assert.equal(r[0].match_title, 'ZZZPLK one (Apple)');
  assert.equal(r[0].match_artist, 'Apple Band');
  assert.equal(await isrcOf(s), 'GBF076620670');
});

test('a confirmed or rejected row is never replaced, and its adapter is not called', async () => {
  const s = await mkSong('ZZZPLK two', { isrc: 'GBF076620670' });
  await pool.query(`INSERT INTO song_platform_links (song_id, platform, url, status, source) VALUES ($1,'deezer','https://www.deezer.com/track/keep','confirmed','isrc'), ($1,'apple_music','https://music.apple.com/x/rejected','rejected','search')`, [s]);
  const f = fake();
  await finish([s], f);
  assert.deepEqual(f.calls, { spotify: 0, deezer: 0, apple: 0 }, 'nothing to look up, and a stored ISRC is not fetched again');
  const r = await rows(s);
  assert.deepEqual(r.map((x) => [x.platform, x.url, x.status]), [['apple_music', 'https://music.apple.com/x/rejected', 'rejected'], ['deezer', 'https://www.deezer.com/track/keep', 'confirmed']]);
});

test('a Spotify failure skips Deezer for that song, counts it, and the run still finishes', async () => {
  const bad = await mkSong('ZZZPLK three a');
  const good = await mkSong('ZZZPLK three b');
  let first = true;
  const f = fake();
  f.spotifyIsrc = async () => { if (first) { first = false; const e = new Error('Spotify did not answer'); e.code = 'UPSTREAM'; throw e; } return 'GBF076620670'; };
  const run = await finish([bad, good], f);
  assert.equal(run.state, 'done');
  assert.equal(run.skipped, 1);
  assert.deepEqual((await rows(bad)).map((x) => x.platform), ['apple_music'], 'Apple does not need an ISRC');
  assert.deepEqual((await rows(good)).map((x) => x.platform), ['apple_music', 'deezer']);
});

test('no ISRC means no Deezer call but Apple still runs; a Deezer miss still tries Apple', async () => {
  const noIsrc = await mkSong('ZZZPLK four a');
  const f1 = fake({ spotify: null });
  await finish([noIsrc], f1);
  assert.equal(f1.calls.deezer, 0);
  assert.deepEqual((await rows(noIsrc)).map((x) => x.platform), ['apple_music']);

  const miss = await mkSong('ZZZPLK four b');
  const f2 = fake({ deezer: null });
  await finish([miss], f2);
  assert.equal(f2.calls.apple, 1);
  assert.deepEqual((await rows(miss)).map((x) => x.platform), ['apple_music']);
});

test('an Apple miss saves nothing, and a second run is BUSY while one is active', async () => {
  const s = await mkSong('ZZZPLK five');
  let release;
  const gate = new Promise((r) => { release = r; });
  const f = fake({ apple: null });
  const slow = f.deezerByIsrc;
  f.deezerByIsrc = async (...a) => { await gate; return slow(...a); };
  const { runId } = await pl.startRun(pool, { songIds: [s], adapters: f, gaps: GAPS });
  await assert.rejects(pl.startRun(pool, { songIds: [s], adapters: f, gaps: GAPS }), { code: 'BUSY' });
  assert.equal(pl.getRun(runId).state, 'running');
  release();
  await pl.waitForRun(runId);
  assert.deepEqual((await rows(s)).map((x) => x.platform), ['deezer']);
  const again = await pl.startRun(pool, { songIds: [s], adapters: fake(), gaps: GAPS });
  await pl.waitForRun(again.runId);
});

test('reviewLink confirms or rejects only a proposed link', async () => {
  const s = await mkSong('ZZZPLK six');
  await pool.query(`INSERT INTO song_platform_links (song_id, platform, url, status, source, match_title) VALUES ($1,'apple_music','https://music.apple.com/x/1','proposed','search','t')`, [s]);
  const done = await pl.reviewLink(pool, s, 'apple_music', { action: 'confirm' });
  assert.equal(done.status, 'confirmed');
  await assert.rejects(pl.reviewLink(pool, s, 'apple_music', { action: 'reject' }), { code: 'BAD_INPUT' });
  await assert.rejects(pl.reviewLink(pool, s, 'deezer', { action: 'confirm' }), { code: 'NOT_FOUND' });
  await assert.rejects(pl.reviewLink(pool, s, 'apple_music', { action: 'maybe' }), { code: 'BAD_INPUT' });
  await assert.rejects(pl.reviewLink(pool, s, 'spotify', { action: 'confirm' }), { code: 'BAD_INPUT' });

  const t = await mkSong('ZZZPLK six b');
  await pool.query(`INSERT INTO song_platform_links (song_id, platform, url, status, source) VALUES ($1,'apple_music','https://music.apple.com/x/2','proposed','search')`, [t]);
  assert.equal((await pl.reviewLink(pool, t, 'apple_music', { action: 'reject' })).status, 'rejected');
});

test('publicLinks serves confirmed rows only, in a fixed order; linksForSong shows every status', async () => {
  const s = await mkSong('ZZZPLK seven');
  await pool.query(`INSERT INTO song_platform_links (song_id, platform, url, status, source) VALUES
    ($1,'deezer','https://www.deezer.com/track/9','confirmed','isrc'),
    ($1,'tidal','https://tidal.com/track/9','confirmed','search'),
    ($1,'apple_music','https://music.apple.com/x/9','proposed','search'),
    ($1,'youtube_music','https://music.youtube.com/watch?v=zzzplkorder','proposed','search')`, [s]);
  assert.deepEqual(await pl.publicLinks(pool, s), [{ platform: 'deezer', url: 'https://www.deezer.com/track/9' }, { platform: 'tidal', url: 'https://tidal.com/track/9' }]);
  await pl.reviewLink(pool, s, 'youtube_music', { action: 'confirm' });
  await pool.query(`UPDATE song_platform_links SET status='confirmed' WHERE song_id=$1 AND platform='apple_music'`, [s]);
  assert.deepEqual((await pl.publicLinks(pool, s)).map((x) => x.platform), ['apple_music', 'youtube_music', 'deezer', 'tidal']);
  assert.equal((await pl.linksForSong(pool, s)).length, 4);
});

test('counts reports the proposed links and the confirmed ones per platform', async () => {
  const c = await pl.counts(pool);
  assert.ok(Number.isInteger(c.proposed));
  assert.deepEqual(Object.keys(c.confirmed).sort(), ['apple_music', 'deezer', 'tidal', 'youtube_music']);
});

// ---- YouTube Music ----
const MU = (v) => `https://music.youtube.com/watch?v=${v}`;
const vid = () => `zzzplk${String(n++).padStart(5, '0')}`; // 11 characters, like a YouTube id
const topic = (artist = 'ZZZPLK Band') => `${artist} - Topic`;
const addVideo = async (song, youtubeId, primary = false) => (await pool.query(
  'INSERT INTO youtube_videos (song_id, youtube_id, is_primary) VALUES ($1,$2,$3) RETURNING id', [song, youtubeId, primary])).rows[0].id;
const yt = async (id) => (await rows(id)).find((r) => r.platform === 'youtube_music');
const searchedAt = async (id) => (await pool.query('SELECT youtube_music_searched_at AS at FROM songs WHERE id=$1', [id])).rows[0].at;
const fail = (code) => Object.assign(new Error('youtube'), { code });
function fakeYt({ videos = {}, results = () => [], error = null } = {}) {
  const f = fake();
  f.calls.videos = 0; f.calls.queries = [];
  f.youtubeVideos = async (ids) => { f.calls.videos++; if (error) throw error; return new Map(ids.filter((i) => videos[i]).map((i) => [i, videos[i]])); };
  f.youtubeSearch = async (q) => { f.calls.queries.push(q); if (error) throw error; return results(q); };
  return f;
}

test('officialMatch: a Topic channel, a credited artist and the same title', () => {
  const song = { title: 'Meat Is Murder (Remastered)', artists: ['FA!R', 'The Guests'] };
  assert.ok(pl.officialMatch({ title: 'Meat Is Murder', channel: 'Guests - Topic' }, song), 'the second artist counts');
  assert.ok(!pl.officialMatch({ title: 'Meat Is Murder', channel: 'Guests' }, song));
  assert.ok(!pl.officialMatch({ title: 'Meat Is Murder', channel: 'Other - Topic' }, song));
  assert.ok(!pl.officialMatch({ title: 'Meat Is Killing', channel: 'Guests - Topic' }, song));
  assert.ok(!pl.officialMatch({ title: '()', channel: 'X - Topic' }, { title: '()', artists: ['X'] }), 'an empty title never matches');
  assert.ok(!pl.officialMatch({ title: 'Song', channel: '!!! - Topic' }, { title: 'Song', artists: ['???'] }), 'an empty artist never matches');
  assert.ok(!pl.officialMatch({ title: 'Война', channel: 'Кино - Topic' }, { title: 'Война', artists: ['Алиса'] }));
  assert.equal(pl.topicArtist('Guests - Topic'), 'Guests');
  assert.equal(pl.topicArtist('Guests'), null);
  assert.equal(pl.topicArtist(undefined), null);
});

test('a stored official track is saved confirmed, taking the second video when the first is not official', async () => {
  const s = await mkSong('ZZZPLK yt stored');
  const [first, second] = [vid(), vid()];
  await addVideo(s, first, true);
  await addVideo(s, second);
  const f = fakeYt({ videos: { [first]: { title: 'ZZZPLK yt stored', channel: 'A Fan' }, [second]: { title: 'ZZZPLK yt stored', channel: topic() } } });
  const run = await finish([s], f);
  assert.deepEqual(await yt(s), { platform: 'youtube_music', url: MU(second), status: 'confirmed', source: 'youtube_video', match_title: 'ZZZPLK yt stored', match_artist: 'ZZZPLK Band' });
  assert.equal(run.found.youtube_confirmed, 1);
  assert.equal(run.youtube, null);
  assert.deepEqual(f.calls.queries, []);
});

test('an official track under another name is only proposed', async () => {
  const s = await mkSong('ZZZPLK yt doubtful');
  const v = vid();
  await addVideo(s, v, true);
  const run = await finish([s], fakeYt({ videos: { [v]: { title: 'Hook Line', channel: 'Someone Else - Topic' } } }));
  const row = await yt(s);
  assert.deepEqual([row.url, row.status, row.source, row.match_title, row.match_artist], [MU(v), 'proposed', 'youtube_video', 'Hook Line', 'Someone Else']);
  assert.equal(run.found.youtube_proposed, 1);
});

test('search proposes a match once, and a miss is not searched again', async () => {
  const hit = await mkSong('ZZZPLK yt hit');
  const miss = await mkSong('ZZZPLK yt miss');
  const v = vid();
  const results = (q) => (q.includes('yt hit')
    ? [{ youtube_id: vid(), title: 'ZZZPLK yt hit', channel: 'A Fan' }, { youtube_id: v, title: 'ZZZPLK yt hit', channel: topic() }]
    : [{ youtube_id: vid(), title: 'ZZZPLK yt miss', channel: 'A Fan' }]);
  const f = fakeYt({ results });
  const run = await finish([hit, miss], f);
  assert.deepEqual(f.calls.queries, ['ZZZPLK Band ZZZPLK yt hit', 'ZZZPLK Band ZZZPLK yt miss']);
  const row = await yt(hit);
  assert.deepEqual([row.url, row.status, row.source], [MU(v), 'proposed', 'search']);
  assert.equal(await yt(miss), undefined);
  assert.ok((await searchedAt(hit)) && (await searchedAt(miss)));
  assert.equal(run.found.youtube_proposed, 1);
  const again = fakeYt({ results });
  await finish([hit, miss], again);
  assert.deepEqual(again.calls.queries, []);
});

test('a song with no Spotify id is looked at', async () => {
  const s = (await pool.query(`INSERT INTO songs (title, status, published, data_source) VALUES ('ZZZPLK yt nospotify','included',false,'manual') RETURNING id`)).rows[0].id;
  await pool.query('INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)', [s, ARTIST]);
  const f = fakeYt({ results: () => [{ youtube_id: vid(), title: 'ZZZPLK yt nospotify', channel: topic() }] });
  await finish([s], f);
  assert.equal((await yt(s)).status, 'proposed');
  assert.equal(f.calls.spotify, 0);
});

test('a used-up allowance stops YouTube without marking songs, and Deezer and Apple still run', async () => {
  const a = await mkSong('ZZZPLK yt quota a');
  const b = await mkSong('ZZZPLK yt quota b');
  const f = fakeYt({ error: fail('QUOTA') });
  const run = await finish([a, b], f);
  assert.equal(run.state, 'done');
  assert.equal(run.youtube, 'quota');
  assert.equal(f.calls.queries.length, 1, 'it stops at the first refusal');
  assert.equal(await searchedAt(a), null);
  assert.equal(await searchedAt(b), null);
  assert.deepEqual((await rows(a)).map((r) => r.platform), ['apple_music', 'deezer']);

  const noKey = await mkSong('ZZZPLK yt nokey');
  assert.equal((await finish([noKey], fakeYt({ error: fail('NOT_SET') }))).youtube, 'not_set');
});

test('three network failures in a row end the YouTube part', async () => {
  const ids = [];
  for (const k of ['a', 'b', 'c', 'd']) ids.push(await mkSong(`ZZZPLK yt down ${k}`));
  const f = fakeYt({ error: fail('UPSTREAM') });
  const run = await finish(ids, f);
  assert.equal(f.calls.queries.length, 3);
  assert.equal(run.youtube, 'error');
  assert.equal(await searchedAt(ids[0]), null);
  assert.equal((await rows(ids[3])).length, 2, 'Deezer and Apple still ran');
});

test('the curator video replaces a waiting or rejected suggestion, never the rejected video or a confirmed link', async () => {
  const setUp = async (title, status, sameVideo) => {
    const s = await mkSong(title);
    const mine = vid();
    await addVideo(s, mine, true);
    const old = MU(sameVideo ? mine : vid());
    await pool.query(`INSERT INTO song_platform_links (song_id, platform, url, status, source) VALUES ($1,'youtube_music',$2,$3,'search')`, [s, old, status]);
    return { s, mine, old, title };
  };
  const cases = [await setUp('ZZZPLK yt over proposed', 'proposed', false), await setUp('ZZZPLK yt over rejected', 'rejected', false),
    await setUp('ZZZPLK yt same rejected', 'rejected', true), await setUp('ZZZPLK yt over confirmed', 'confirmed', false)];
  const videos = Object.fromEntries(cases.map((c) => [c.mine, { title: c.title, channel: topic() }]));
  await finish(cases.map((c) => c.s), fakeYt({ videos }));
  const got = await Promise.all(cases.map(async (c) => { const r = await yt(c.s); return [r.status, r.url === MU(c.mine) ? 'mine' : 'old']; }));
  assert.deepEqual(got, [['confirmed', 'mine'], ['confirmed', 'mine'], ['rejected', 'mine'], ['confirmed', 'old']]);
});

test('after the video is replaced, the next run links the new one', async () => {
  const s = await mkSong('ZZZPLK yt replaced');
  const [wrong, right] = [vid(), vid()];
  const videos = { [wrong]: { title: 'ZZZPLK yt replaced', channel: topic() }, [right]: { title: 'ZZZPLK yt replaced', channel: topic() } };
  const row = await addVideo(s, wrong, true);
  await finish([s], fakeYt({ videos }));
  assert.equal((await yt(s)).url, MU(wrong));
  await pool.query('DELETE FROM youtube_videos WHERE id=$1', [row]);
  assert.equal(await yt(s), undefined);
  await addVideo(s, right, true);
  await finish([s], fakeYt({ videos }));
  assert.equal((await yt(s)).url, MU(right));
});

test('the song with the exact title wins over a version of it; a version alone still counts', async () => {
  const both = await mkSong('ZZZPLK yt exact');
  const alone = await mkSong('ZZZPLK yt onlylive');
  const [live, studio, only] = [vid(), vid(), vid()];
  await addVideo(both, live, true);
  await addVideo(both, studio);
  await addVideo(alone, only, true);
  await finish([both, alone], fakeYt({ videos: {
    [live]: { title: 'ZZZPLK yt exact (Live)', channel: topic() },
    [studio]: { title: 'ZZZPLK yt exact', channel: topic() },
    [only]: { title: 'ZZZPLK yt onlylive (Live)', channel: topic() },
  } }));
  assert.equal((await yt(both)).url, MU(studio));
  assert.equal((await yt(alone)).url, MU(only));
});

test('a search takes the exact title over a version listed first', async () => {
  const s = await mkSong('ZZZPLK yt searchexact');
  const [live, studio] = [vid(), vid()];
  await finish([s], fakeYt({ results: () => [
    { youtube_id: live, title: 'ZZZPLK yt searchexact (Live)', channel: topic() },
    { youtube_id: studio, title: 'ZZZPLK yt searchexact', channel: topic() },
  ] }));
  assert.equal((await yt(s)).url, MU(studio));
});

test('after a rejected first match, another official video on the song is used', async () => {
  const s = await mkSong('ZZZPLK yt secondbest');
  const [refused, other] = [vid(), vid()];
  await addVideo(s, refused, true);
  await addVideo(s, other);
  await pool.query(`INSERT INTO song_platform_links (song_id, platform, url, status, source) VALUES ($1,'youtube_music',$2,'rejected','youtube_video')`, [s, MU(refused)]);
  await finish([s], fakeYt({ videos: { [refused]: { title: 'ZZZPLK yt secondbest', channel: topic() }, [other]: { title: 'ZZZPLK yt secondbest', channel: topic() } } }));
  const row = await yt(s);
  assert.deepEqual([row.status, row.url], ['confirmed', MU(other)]);
});

test('a video removed while the run reads YouTube gets no link', async () => {
  const matching = await mkSong('ZZZPLK yt gone');
  const doubtful = await mkSong('ZZZPLK yt gonedoubtful');
  const [a, b] = [vid(), vid()];
  await addVideo(matching, a, true);
  await addVideo(doubtful, b, true);
  const f = fakeYt({ videos: { [a]: { title: 'ZZZPLK yt gone', channel: topic() }, [b]: { title: 'Another Name', channel: topic() } } });
  const read = f.youtubeVideos;
  f.youtubeVideos = async (ids) => { const got = await read(ids); await pool.query('DELETE FROM youtube_videos WHERE song_id = ANY($1::int[])', [[matching, doubtful]]); return got; };
  const run = await finish([matching, doubtful], f);
  assert.equal(await yt(matching), undefined);
  assert.equal(await yt(doubtful), undefined);
  assert.deepEqual([run.found.youtube_confirmed, run.found.youtube_proposed, run.skipped], [0, 0, 0]);
});

test('a link on the song page can be removed, and no later run adds it again', async () => {
  const s = await mkSong('ZZZPLK yt removed');
  const v = vid();
  await addVideo(s, v, true);
  const videos = { [v]: { title: 'ZZZPLK yt removed', channel: topic() } };
  await finish([s], fakeYt({ videos }));
  for (const platform of ['youtube_music', 'deezer']) assert.equal((await pl.reviewLink(pool, s, platform, { action: 'remove' })).status, 'rejected');
  assert.deepEqual(await pl.publicLinks(pool, s), []);
  await assert.rejects(pl.reviewLink(pool, s, 'youtube_music', { action: 'remove' }), { code: 'BAD_INPUT' });
  await assert.rejects(pl.reviewLink(pool, s, 'apple_music', { action: 'remove' }), { code: 'BAD_INPUT' }, 'a waiting suggestion is rejected, not removed');
  await assert.rejects(pl.reviewLink(pool, s, 'tidal', { action: 'remove' }), { code: 'NOT_FOUND' });
  await finish([s], fakeYt({ videos }));
  assert.deepEqual((await rows(s)).map((r) => [r.platform, r.status]), [['apple_music', 'proposed'], ['deezer', 'rejected'], ['youtube_music', 'rejected']]);
});

test('the run says which part it is on', async () => {
  const s = await mkSong('ZZZPLK yt phase');
  await addVideo(s, vid(), true);
  let release;
  const gate = new Promise((r) => { release = r; });
  const f = fakeYt();
  const read = f.youtubeVideos;
  f.youtubeVideos = async (ids) => { await gate; return read(ids); };
  const { runId } = await pl.startRun(pool, { songIds: [s], adapters: f, gaps: GAPS });
  assert.equal(pl.getRun(runId).phase, 'youtube');
  release();
  await pl.waitForRun(runId);
  assert.equal(pl.getRun(runId).phase, 'links');
});
