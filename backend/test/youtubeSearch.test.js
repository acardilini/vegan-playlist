const { test, after, mock } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const yt = require('../services/youtubeSearch');

// Unique fixture sentinel for this file: ZZZYT. No test touches the network: fetch is injected.
const KEY = 'ZZZYT-SECRET-KEY-123';

after(async () => {
  await pool.query(`DELETE FROM youtube_videos WHERE song_id IN (SELECT id FROM songs WHERE title LIKE 'ZZZYT%')`);
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZYT%'`);
  await pool.query(`DELETE FROM artists WHERE name LIKE 'ZZZYT%'`);
  await pool.end();
});

// A fake fetch: routes by URL path, records the calls, returns Response-like objects.
function fakeFetch({ search, videos, status = 200, throws = null }) {
  const calls = [];
  const fn = async (url) => {
    calls.push(String(url));
    if (throws) throw throws;
    const body = String(url).includes('/search?') ? search : videos;
    return { ok: status >= 200 && status < 300, status, json: async () => body };
  };
  fn.calls = calls;
  return fn;
}
const hit = (id, title, channel = 'Some Channel') => ({
  id: { videoId: id }, snippet: { title, channelTitle: channel, thumbnails: { medium: { url: `https://i.ytimg.com/vi/${id}/mq.jpg` } } },
});
const detail = (id, duration, embeddable = true) => ({ id, contentDetails: { duration }, status: { embeddable } });

test('guessType: precedence lyric > live > official > other, case-insensitive', () => {
  assert.equal(yt.guessType('Song (Official Lyric Video)', 'X'), 'lyric');
  assert.equal(yt.guessType('Song LYRICS', 'X'), 'lyric');
  assert.equal(yt.guessType('Song - Live at Wembley', 'X'), 'live');
  assert.equal(yt.guessType('Song (Official Video)', 'X'), 'official');
  assert.equal(yt.guessType('Song', 'Artist - Topic'), 'official');
  assert.equal(yt.guessType('Song', 'ArtistVEVO'), 'official');
  assert.equal(yt.guessType('Song cover by a fan', 'Fan'), 'other');
  assert.equal(yt.guessType('', ''), 'other');
  assert.equal(yt.guessType(undefined, undefined), 'other');
});

test('guessType: "live" must be a whole word ("Alive" is not live)', () => {
  assert.equal(yt.guessType('Alive and Well', 'X'), 'other');
});

test('decodeEntities handles named, decimal and hex entities and leaves unknowns alone', () => {
  assert.equal(yt.decodeEntities('Guns N&#39; Roses &amp; Co &quot;hi&quot;'), `Guns N' Roses & Co "hi"`);
  assert.equal(yt.decodeEntities('caf&#xe9;'), 'café');
  assert.equal(yt.decodeEntities('a &unknown; b'), 'a &unknown; b');
  assert.equal(yt.decodeEntities('&#99999999999;'), '&#99999999999;');
  assert.equal(yt.decodeEntities(undefined), '');
});

test('formatDuration', () => {
  assert.equal(yt.formatDuration('PT3M34S'), '3:34');
  assert.equal(yt.formatDuration('PT1H2M3S'), '1:02:03');
  assert.equal(yt.formatDuration('PT45S'), '0:45');
  assert.equal(yt.formatDuration('PT10M'), '10:00');
  assert.equal(yt.formatDuration('P0D'), null);   // live streams
  assert.equal(yt.formatDuration(undefined), null);
});

test('searchVideos with no key returns configured:false and never calls fetch', async () => {
  const f = fakeFetch({});
  const r = await yt.searchVideos('anything', { fetchImpl: f, apiKey: '' });
  assert.deepEqual(r, { configured: false, candidates: [] });
  assert.equal(f.calls.length, 0);
});

test('searchVideos maps candidates in API order, decodes titles, keeps a video missing from the details', async () => {
  const f = fakeFetch({
    search: { items: [hit('aaaaaaaaaaa', 'Guns N&#39; Roses - Song (Official Video)', 'GunsNRosesVEVO'), hit('bbbbbbbbbbb', 'Song lyrics'), hit('ccccccccccc', 'Song live')] },
    videos: { items: [detail('aaaaaaaaaaa', 'PT3M34S'), detail('bbbbbbbbbbb', 'PT4M', false)] },   // ccc… missing
  });
  const r = await yt.searchVideos('guns song', { fetchImpl: f, apiKey: KEY });
  assert.equal(r.configured, true);
  assert.deepEqual(r.candidates.map(c => c.youtube_id), ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc']);
  assert.equal(r.candidates[0].title, `Guns N' Roses - Song (Official Video)`);
  assert.equal(r.candidates[0].duration, '3:34');
  assert.equal(r.candidates[0].embeddable, true);
  assert.equal(r.candidates[0].suggested_type, 'official');
  assert.equal(r.candidates[1].embeddable, false);
  assert.equal(r.candidates[1].suggested_type, 'lyric');
  assert.equal(r.candidates[2].duration, null);
  assert.equal(r.candidates[2].embeddable, null);
  assert.equal(r.candidates[2].suggested_type, 'live');
  assert.match(r.candidates[0].thumbnail, /^https:\/\//);
  assert.equal(f.calls.length, 2, 'one search + one details call');
});

test('searchVideos with zero hits makes no details call', async () => {
  const f = fakeFetch({ search: { items: [] }, videos: { items: [] } });
  const r = await yt.searchVideos('nothing', { fetchImpl: f, apiKey: KEY });
  assert.deepEqual(r, { configured: true, candidates: [] });
  assert.equal(f.calls.length, 1);
});

test('a quota error maps to code QUOTA; the key is in neither the error nor any log line', async () => {
  const warn = mock.method(console, 'warn', () => {});
  const err = mock.method(console, 'error', () => {});
  try {
    const f = fakeFetch({ status: 403, search: { error: { message: `quota key=${KEY}`, errors: [{ reason: 'quotaExceeded' }] } } });
    await assert.rejects(() => yt.searchVideos('q', { fetchImpl: f, apiKey: KEY }), (e) => {
      assert.equal(e.code, 'QUOTA');
      assert.ok(!String(e.message).includes(KEY) && !String(e.stack).includes(KEY));
      return true;
    });
    const logged = JSON.stringify([...warn.mock.calls, ...err.mock.calls]);
    assert.ok(!logged.includes(KEY), 'key must not be logged');
  } finally { warn.mock.restore(); err.mock.restore(); }
});

test('a non-quota HTTP error maps to UPSTREAM', async () => {
  const warn = mock.method(console, 'warn', () => {});
  try {
    const f = fakeFetch({ status: 500, search: { error: { errors: [{ reason: 'backendError' }] } } });
    await assert.rejects(() => yt.searchVideos('q', { fetchImpl: f, apiKey: KEY }), (e) => e.code === 'UPSTREAM');
  } finally { warn.mock.restore(); }
});

test('a fetch that throws (network/timeout) maps to UPSTREAM and the thrown message/cause never reaches the caller', async () => {
  const f = fakeFetch({ throws: Object.assign(new Error(`failed https://x/search?key=${KEY}`), { cause: new Error(KEY) }) });
  await assert.rejects(() => yt.searchVideos('q', { fetchImpl: f, apiKey: KEY }), (e) => {
    assert.equal(e.code, 'UPSTREAM');
    assert.ok(!String(e.message).includes(KEY) && !String(e.stack).includes(KEY) && e.cause === undefined);
    return true;
  });
});

async function mkSong(title, artist) {
  const s = (await pool.query(`INSERT INTO songs (title, status, data_source) VALUES ($1,'pending','manual') RETURNING id`, [title])).rows[0];
  const a = (await pool.query(`INSERT INTO artists (name, data_source) VALUES ($1,'manual') RETURNING id`, [artist])).rows[0];
  await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [s.id, a.id]);
  return s.id;
}

test('findCandidatesForSong builds "<artists> <title>" and flags videos the song already has', async () => {
  const id = await mkSong('ZZZYT Find Song', 'ZZZYT Find Artist');
  await pool.query(`INSERT INTO youtube_videos (song_id, youtube_id, video_type, is_primary) VALUES ($1,'aaaaaaaaaaa','official',true)`, [id]);
  const f = fakeFetch({
    search: { items: [hit('aaaaaaaaaaa', 'Have it'), hit('bbbbbbbbbbb', 'New one')] },
    videos: { items: [detail('aaaaaaaaaaa', 'PT3M'), detail('bbbbbbbbbbb', 'PT3M')] },
  });
  const r = await yt.findCandidatesForSong(pool, id, { fetchImpl: f, apiKey: KEY });
  assert.equal(r.query, 'ZZZYT Find Artist ZZZYT Find Song');
  assert.ok(f.calls[0].includes(encodeURIComponent('ZZZYT Find Artist ZZZYT Find Song')) || f.calls[0].includes('ZZZYT+Find+Artist'));
  assert.deepEqual(r.candidates.map(c => [c.youtube_id, c.already_added]), [['aaaaaaaaaaa', true], ['bbbbbbbbbbb', false]]);
});

test('findCandidatesForSong on an unknown song throws NOT_FOUND before any network call', async () => {
  const f = fakeFetch({});
  await assert.rejects(() => yt.findCandidatesForSong(pool, 999999999, { fetchImpl: f, apiKey: KEY }), (e) => e.code === 'NOT_FOUND');
  assert.equal(f.calls.length, 0);
});

test('findCandidatesForSong with no key reports configured:false (and still no network call)', async () => {
  const id = await mkSong('ZZZYT NoKey Song', 'ZZZYT NoKey Artist');
  const f = fakeFetch({});
  const r = await yt.findCandidatesForSong(pool, id, { fetchImpl: f, apiKey: '' });
  assert.equal(r.configured, false);
  assert.deepEqual(r.candidates, []);
  assert.equal(f.calls.length, 0);
});

test('findCandidatesForSong uses the FIRST-listed artist only: a collaboration joined into one query finds nothing', async () => {
  // insert order, not alphabetical order, decides who is first ("ZZZYT Zed" before "ZZZYT Alpha")
  const s = (await pool.query(`INSERT INTO songs (title, status, data_source) VALUES ('ZZZYT Multi Song','pending','manual') RETURNING id`)).rows[0];
  for (const name of ['ZZZYT Zed Artist', 'ZZZYT Alpha Artist']) {
    const a = (await pool.query(`INSERT INTO artists (name, data_source) VALUES ($1,'manual') RETURNING id`, [name])).rows[0];
    await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [s.id, a.id]);
  }
  const f = fakeFetch({ search: { items: [] }, videos: { items: [] } });
  const r = await yt.findCandidatesForSong(pool, s.id, { fetchImpl: f, apiKey: KEY });
  assert.equal(r.query, 'ZZZYT Zed Artist ZZZYT Multi Song');
});

test('findCandidatesForSong for a song with no artist searches by title alone', async () => {
  const s = (await pool.query(`INSERT INTO songs (title, status, data_source) VALUES ('ZZZYT Orphan Song','pending','manual') RETURNING id`)).rows[0];
  const f = fakeFetch({ search: { items: [] }, videos: { items: [] } });
  const r = await yt.findCandidatesForSong(pool, s.id, { fetchImpl: f, apiKey: KEY });
  assert.equal(r.query, 'ZZZYT Orphan Song');
});

// --- review fixes (final whole-branch review) ---

test('a bad/disabled key maps to CONFIG, not UPSTREAM, so the curator is told to fix the key', async () => {
  const warn = mock.method(console, 'warn', () => {});
  try {
    for (const [status, reason] of [[400, 'keyInvalid'], [403, 'accessNotConfigured'], [403, 'ipRefererBlocked'], [403, 'forbidden'], [400, 'badRequest']]) {
      const f = fakeFetch({ status, search: { error: { errors: [{ reason }], message: `secret ${KEY}` } } });
      await assert.rejects(() => yt.searchVideos('q', { fetchImpl: f, apiKey: KEY }), (e) => {
        assert.equal(e.code, 'CONFIG', `${status} ${reason}`);
        assert.ok(!String(e.message).includes(KEY));
        return true;
      });
    }
  } finally { warn.mock.restore(); }
});

test('quota and a plain 5xx are still QUOTA / UPSTREAM (CONFIG must not swallow them)', async () => {
  const warn = mock.method(console, 'warn', () => {});
  try {
    await assert.rejects(() => yt.searchVideos('q', { fetchImpl: fakeFetch({ status: 403, search: { error: { errors: [{ reason: 'quotaExceeded' }] } } }), apiKey: KEY }), (e) => e.code === 'QUOTA');
    await assert.rejects(() => yt.searchVideos('q', { fetchImpl: fakeFetch({ status: 503, search: { error: { errors: [{ reason: 'backendError' }] } } }), apiKey: KEY }), (e) => e.code === 'UPSTREAM');
  } finally { warn.mock.restore(); }
});

test('a 429 or RESOURCE_EXHAUSTED is a used-up allowance too; a documented "wait and retry" is not', async () => {
  const warn = mock.method(console, 'warn', () => {});
  const code = async (status, body) => {
    try { await yt.searchMusicVideos('q', { fetchImpl: fakeFetch({ status, search: body }), apiKey: KEY }); }
    catch (e) { return e.code; }
    return null;
  };
  try {
    assert.equal(await code(429, { error: { status: 'RESOURCE_EXHAUSTED', errors: [{ reason: 'rateLimitExceeded' }] } }), 'QUOTA');
    assert.equal(await code(429, null), 'QUOTA');
    assert.equal(await code(403, { error: { status: 'RESOURCE_EXHAUSTED' } }), 'QUOTA');
    assert.equal(await code(403, { error: { errors: [{ reason: 'rateLimitExceeded' }] } }), 'UPSTREAM');
  } finally { warn.mock.restore(); }
});

// ---- the two requests behind the YouTube Music links ----

test('lookupVideos asks 50 at a time, decodes titles and leaves out ids YouTube does not return', async () => {
  const ids = Array.from({ length: 120 }, (_, i) => `v${String(i).padStart(10, '0')}`);
  const asked = [];
  const fetchImpl = async (url) => {
    const u = new URL(url);
    asked.push(u);
    const items = u.searchParams.get('id').split(',').filter((id) => id !== ids[3])
      .map((id) => ({ id, snippet: { title: 'Don&#39;t', channelTitle: 'Guns &amp; Co - Topic' } }));
    return { ok: true, status: 200, json: async () => ({ items }) };
  };
  const found = await yt.lookupVideos(ids, { fetchImpl, apiKey: KEY });
  assert.deepEqual(asked.map((u) => u.searchParams.get('id').split(',').length), [50, 50, 20]);
  assert.equal(asked[0].searchParams.get('part'), 'snippet');
  assert.deepEqual(found.get(ids[0]), { title: "Don't", channel: 'Guns & Co - Topic' });
  assert.equal(found.has(ids[3]), false);
  assert.equal(found.size, 119);
  assert.equal((await yt.lookupVideos([], { fetchImpl, apiKey: KEY })).size, 0);
  assert.equal(asked.length, 3, 'nothing asked for an empty list');
});

test('lookupVideos asks once more after a hiccup, but not after an answer about the allowance', async () => {
  const warn = mock.method(console, 'warn', () => {});
  const ok = { status: 200, body: { items: [{ id: 'aaaaaaaaaaa', snippet: { title: 't', channelTitle: 'c' } }] } };
  const run = async (...answers) => {
    let calls = 0;
    const fetchImpl = async () => {
      const a = answers[Math.min(calls++, answers.length - 1)];
      if (a === 'down') throw new Error('network');
      return { ok: a.status === 200, status: a.status, json: async () => a.body };
    };
    try { return { calls: calls, size: (await yt.lookupVideos(['aaaaaaaaaaa'], { fetchImpl, apiKey: KEY, retryMs: 0 })).size, asked: calls }; }
    catch (e) { return { code: e.code, asked: calls }; }
  };
  try {
    assert.deepEqual([(await run('down', ok)).size, (await run('down', ok)).asked], [1, 2]);
    assert.equal((await run({ status: 503, body: null }, ok)).size, 1);
    assert.deepEqual(await run('down'), { code: 'UPSTREAM', asked: 2 });
    assert.deepEqual(await run({ status: 403, body: { error: { errors: [{ reason: 'quotaExceeded' }] } } }, ok), { code: 'QUOTA', asked: 1 });
  } finally { warn.mock.restore(); }
});

test('searchMusicVideos searches music videos only', async () => {
  const f = fakeFetch({ search: { items: [hit('aaaaaaaaaaa', 'Don&#39;t', 'A &amp; B - Topic'), { id: {} }] } });
  const got = await yt.searchMusicVideos('a band don t', { fetchImpl: f, apiKey: KEY });
  assert.deepEqual(got, [{ youtube_id: 'aaaaaaaaaaa', title: "Don't", channel: 'A & B - Topic' }]);
  const u = new URL(f.calls[0]);
  assert.deepEqual(['type', 'videoCategoryId', 'maxResults', 'q'].map((k) => u.searchParams.get(k)), ['video', '10', '10', 'a band don t']);
  assert.equal(f.calls.length, 1);
});

test('both report a used-up allowance and a missing key, without the key in the message', async () => {
  const warn = mock.method(console, 'warn', () => {});
  try {
    const asks = [(o) => yt.lookupVideos(['aaaaaaaaaaa'], o), (o) => yt.searchMusicVideos('q', o)];
    for (const ask of asks) {
      const body = { error: { message: `quota key=${KEY}`, errors: [{ reason: 'quotaExceeded' }] } };
      const full = fakeFetch({ status: 403, search: body, videos: body });
      await assert.rejects(() => ask({ fetchImpl: full, apiKey: KEY }),
        (e) => e.code === 'QUOTA' && !String(e.message).includes(KEY));
      const none = fakeFetch({});
      await assert.rejects(() => ask({ fetchImpl: none, apiKey: '' }), { code: 'NOT_SET' });
      assert.equal(none.calls.length, 0);
    }
    assert.ok(!JSON.stringify(warn.mock.calls).includes(KEY));
  } finally { warn.mock.restore(); }
});

const watched = (id, { age = false, embeddable = true } = {}) => ({ id, contentDetails: age ? { contentRating: { ytRating: 'ytAgeRestricted' } } : {}, status: { embeddable } });

test('checkWatchable says why a video cannot be watched: age restricted, embedding off, or gone', async () => {
  const f = fakeFetch({ videos: { items: [watched('aaaaaaaaaaa'), watched('bbbbbbbbbbb', { age: true }), watched('ccccccccccc', { embeddable: false }), watched('ddddddddddd', { age: true, embeddable: false })] } });
  const r = await yt.checkWatchable(['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc', 'ddddddddddd', 'eeeeeeeeeee'], { fetchImpl: f, apiKey: KEY });
  assert.deepEqual([...r], [['aaaaaaaaaaa', null], ['bbbbbbbbbbb', 'age_restricted'], ['ccccccccccc', 'no_embed'], ['ddddddddddd', 'age_restricted'], ['eeeeeeeeeee', 'gone']]);
  assert.equal(f.calls.length, 1);
});

test('checkWatchable asks 50 ids a request', async () => {
  const ids = Array.from({ length: 120 }, (_, i) => 'v' + String(i).padStart(10, '0'));
  const f = fakeFetch({ videos: { items: [] } });
  await yt.checkWatchable(ids, { fetchImpl: f, apiKey: KEY });
  assert.equal(f.calls.length, 3);
});

test('an answer without a list of videos is a failure, never "every video is gone"', async () => {
  const f = fakeFetch({ videos: {} });
  await assert.rejects(() => yt.checkWatchable(['aaaaaaaaaaa'], { fetchImpl: f, apiKey: KEY, retryMs: 0 }), (e) => e.code === 'UPSTREAM');
});

test('checkWatchable with no key asks nothing', async () => {
  const f = fakeFetch({});
  await assert.rejects(() => yt.checkWatchable(['aaaaaaaaaaa'], { fetchImpl: f, apiKey: '' }), (e) => e.code === 'NOT_SET');
  assert.equal(f.calls.length, 0);
});

test('search results say which videos are age restricted', async () => {
  const f = fakeFetch({ search: { items: [hit('aaaaaaaaaaa', 'One'), hit('bbbbbbbbbbb', 'Two')] }, videos: { items: [watched('aaaaaaaaaaa', { age: true }), watched('bbbbbbbbbbb')] } });
  const r = await yt.searchVideos('q', { fetchImpl: f, apiKey: KEY });
  assert.deepEqual(r.candidates.map((c) => c.age_restricted), [true, false]);
});
