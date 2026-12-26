// Links to a song on other listening platforms. The adapters here take an injected `fetch` so tests never touch the
// network. Only public data leaves this server (an ISRC, or a public title + artist), and NOTHING here may log or
// rethrow a URL or a fetch error's message: failures are a null (a miss) or a fixed-string Error with `.code`.
// The YouTube requests themselves live in youtubeSearch.js, which holds the key.
const { normalizeName } = require('./staging');
const youtube = require('./youtubeSearch');

// Case, diacritics and punctuation folded; parentheticals and a trailing " - ..." (a version suffix) dropped.
function normTitle(s) {
  return String(s == null ? '' : s)
    .normalize('NFKD').replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/ - .*$/, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
const normName = (s) => String(s == null ? '' : s).normalize('NFKD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const ISRC_RE = /^[A-Za-z0-9]{12}$/;

// Deezer finds a track by ISRC, which is exact. A body with `error` (or no link) is a miss.
async function deezerByIsrc(isrc, { fetch: f = fetch } = {}) {
  if (typeof isrc !== 'string' || !ISRC_RE.test(isrc)) return null;
  try {
    const r = await f(`https://api.deezer.com/track/isrc:${isrc}`);
    if (!r.ok) return null;
    const j = await r.json();
    return j && !j.error && typeof j.link === 'string' && /^https?:\/\//i.test(j.link) ? { url: j.link } : null;
  } catch { return null; }
}

// Apple's artist field can be a collaboration ("A & B", "A feat. B"). Split it into whole names and compare each one,
// so "Rise" is never found inside "Sunrise Avenue".
const stripThe = (n) => n.replace(/^the /, '');
const creditNames = (credit) => String(credit == null ? '' : credit)
  .split(/\s*(?:&|,|;|\/|\+|\bfeat\.?(?=\s)|\bfeaturing\b|\bwith\b|\band\b|\bx\b)\s*/i)
  .map((n) => stripThe(normName(n))).filter(Boolean);

// Apple's free search cannot take an ISRC and its results carry none, so a hit is only "same base title, same first
// artist". A different version of the song can pass, which is why the curator confirms every Apple match.
async function appleSearch({ title, artist } = {}, { fetch: f = fetch } = {}) {
  const wantTitle = normTitle(title);
  const wantArtist = stripThe(normName(artist));
  if (!wantTitle || !wantArtist) return null;
  try {
    const term = encodeURIComponent(`${artist} ${title}`);
    const r = await f(`https://itunes.apple.com/search?media=music&entity=song&limit=5&country=US&term=${term}`);
    if (!r.ok) return null;
    const j = await r.json();
    const hit = ((j && j.results) || []).find((x) => x && typeof x.trackViewUrl === 'string' && normTitle(x.trackName) === wantTitle
      && creditNames(x.artistName).includes(wantArtist));
    if (!hit) return null;
    const u = new URL(hit.trackViewUrl); u.searchParams.delete('uo');
    return { url: u.toString(), title: hit.trackName, artist: hit.artistName };
  } catch { return null; }
}

// ---- YouTube Music: the official track ----
// YouTube keeps an automatic "<artist> - Topic" channel of official audio tracks. A video is the song's official track
// when it is on the Topic channel of a credited artist and has the song's title. An empty key never matches anything.
const MUSIC_URL = 'https://music.youtube.com/watch?v=';
const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const TOPIC_RE = / - Topic$/;
const topicArtist = (channel) => (typeof channel === 'string' && TOPIC_RE.test(channel) ? channel.replace(TOPIC_RE, '').trim() || null : null);
const artistKey = (s) => stripThe(normName(s));
function officialMatch(video, song) {
  const artist = artistKey(topicArtist(video && video.channel));
  const title = normTitle(video && video.title);
  return artist !== '' && title !== '' && title === normTitle(song.title) && (song.artists || []).some((a) => artistKey(a) === artist);
}

// A title key that keeps brackets and a trailing " - ...": "Song (Live)" and "Song - Remastered" are NOT the same as "Song".
// Only case, accents and punctuation are folded. (normTitle, used by the search itself, drops those parts on purpose.)
const strictTitle = (s) => String(s == null ? '' : s)
  .normalize('NFKD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// Of the official tracks that match a song, one with its exact title wins over a version of it.
function bestOfficial(videos, song) {
  const matches = videos.filter((v) => officialMatch(v, song));
  const exact = strictTitle(song.title);
  return matches.find((v) => exact !== '' && strictTitle(v.title) === exact) || matches[0];
}

const upstream = () => { const e = new Error('Spotify did not answer'); e.code = 'UPSTREAM'; return e; };

// The ISRC of a Spotify track (client credentials). 429, 5xx and network failure throw UPSTREAM so a run can skip the
// song; anything else that is not a usable answer is null.
async function spotifyIsrc(spotifyId, { fetch: f = fetch, getToken } = {}) {
  let r;
  try {
    r = await f(`https://api.spotify.com/v1/tracks/${encodeURIComponent(spotifyId)}`, { headers: { Authorization: `Bearer ${await getToken()}` } });
  } catch { throw upstream(); }
  if (r.status === 429 || r.status >= 500) throw upstream();
  if (!r.ok) return null;
  try {
    const j = await r.json();
    const isrc = j && j.external_ids && j.external_ids.isrc;
    return typeof isrc === 'string' && ISRC_RE.test(isrc) ? isrc : null;
  } catch { return null; }
}

// ---- the run, the stored rows and the curator's review ----

const PLATFORMS = Object.freeze(['deezer', 'apple_music', 'tidal', 'youtube_music']);
const PUBLIC_ORDER = `CASE platform WHEN 'apple_music' THEN 1 WHEN 'youtube_music' THEN 2 WHEN 'deezer' THEN 3 WHEN 'tidal' THEN 4 ELSE 5 END`;
const DEFAULT_GAPS = Object.freeze({ spotify: 100, deezer: 120, apple: 3200, youtube: 200 }); // Apple's free search allows roughly 20 a minute
const sleep = (ms) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());
const coded = (code, message) => { const e = new Error(message); e.code = code; return e; };

// Spotify client-credentials token, cached until shortly before it expires. Errors are fixed strings.
function makeSpotifyToken({ fetch: f = fetch, env = process.env } = {}) {
  let tok = null; let until = 0;
  return async () => {
    if (tok && Date.now() < until) return tok;
    let j;
    try {
      const r = await f('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + Buffer.from(`${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`).toString('base64') },
        body: 'grant_type=client_credentials' });
      j = r.ok ? await r.json() : null;
    } catch { j = null; }
    if (!j || !j.access_token) throw upstream();
    tok = j.access_token; until = Date.now() + Math.max(0, (j.expires_in || 3600) - 60) * 1000;
    return tok;
  };
}
function defaultAdapters() {
  const getToken = makeSpotifyToken();
  return {
    spotifyIsrc: (id) => spotifyIsrc(id, { getToken }), deezerByIsrc: (isrc) => deezerByIsrc(isrc), appleSearch: (q) => appleSearch(q),
    youtubeVideos: (ids) => youtube.lookupVideos(ids), youtubeSearch: (q) => youtube.searchMusicVideos(q),
  };
}

const runs = new Map();   // runId -> { state, total, done, found, skipped, promise }
let activeRun = null;
let runSeq = 0;

// Songs the run looks at: included songs with a Spotify id that still lack a row for Deezer or Apple. `songIds` narrows it
// (tests always pass it). A song is looked at whether or not it is published yet, so its links are ready when it is.
async function candidateSongs(db, songIds) {
  const r = await db.query(
    `SELECT s.id, s.title, s.spotify_id, s.isrc,
            (SELECT a.name FROM song_artists sa JOIN artists a ON a.id = sa.artist_id WHERE sa.song_id = s.id ORDER BY sa.id LIMIT 1) AS artist,
            EXISTS (SELECT 1 FROM song_platform_links l WHERE l.song_id = s.id AND l.platform = 'deezer') AS has_deezer,
            EXISTS (SELECT 1 FROM song_platform_links l WHERE l.song_id = s.id AND l.platform = 'apple_music') AS has_apple
       FROM songs s
      WHERE s.status = 'included' AND s.spotify_id IS NOT NULL
        AND ($1::int[] IS NULL OR s.id = ANY($1::int[]))
        AND (NOT EXISTS (SELECT 1 FROM song_platform_links l WHERE l.song_id = s.id AND l.platform = 'deezer')
          OR NOT EXISTS (SELECT 1 FROM song_platform_links l WHERE l.song_id = s.id AND l.platform = 'apple_music'))
      ORDER BY s.id`, [Array.isArray(songIds) ? songIds : null]);
  return r.rows;
}

const insertLink = (db, id, platform, url, status, source, m = {}) => db.query(
  `INSERT INTO song_platform_links (song_id, platform, url, status, source, match_title, match_artist)
   VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (song_id, platform) DO NOTHING`,
  [id, platform, url, status, source, m.title || null, m.artist || null]);

// ---- the YouTube Music part of a run ----
const SONG_ARTISTS = `ARRAY(SELECT a.name FROM song_artists sa JOIN artists a ON a.id = sa.artist_id WHERE sa.song_id = s.id ORDER BY sa.id)`;
// YouTube's answers that end this part of a run, and what the run then reports.
const YOUTUBE_END = new Map([['NOT_SET', 'not_set'], ['QUOTA', 'quota'], ['CONFIG', 'error']]);
const DOWN_LIMIT = 3; // this many network failures in a row and YouTube is left for another day
const asMatch = (v) => ({ title: v.title, artist: topicArtist(v.channel) });

// A link from a video is saved only while the video is still on the song, so one removed since the run read the list
// gets none. The lock makes a removal at that very moment wait, and the trigger then takes the link with it.
const saveFromVideo = (db, songId, v, status, onConflict) => db.query(
  `INSERT INTO song_platform_links AS l (song_id, platform, url, status, source, match_title, match_artist)
   SELECT $1::int, 'youtube_music', $2::text, $3::text, 'youtube_video', $4::text, $5::text
     FROM youtube_videos v WHERE v.song_id = $1::int AND v.youtube_id = $6::text
    LIMIT 1 FOR SHARE OF v
   ON CONFLICT (song_id, platform) ${onConflict}`,
  [songId, MUSIC_URL + v.id, status, v.title, topicArtist(v.channel), v.id]);

// The curator's own video wins over a waiting or rejected suggestion, but not over one rejected for that very video,
// and never over a confirmed link.
const confirmFromVideo = (db, songId, v) => saveFromVideo(db, songId, v, 'confirmed',
  `DO UPDATE SET url = EXCLUDED.url, status = 'confirmed', source = 'youtube_video',
     match_title = EXCLUDED.match_title, match_artist = EXCLUDED.match_artist
   WHERE l.status <> 'confirmed' AND NOT (l.status = 'rejected' AND l.url = EXCLUDED.url)`);

// The song's own videos first, in the song page's order: an official track among them needs no search. One on a Topic
// channel that does not match (another spelling, or the wrong video) is left for the curator.
async function fromStoredVideos(db, run, adapters, songIds) {
  const songs = (await db.query(
    `SELECT s.id, s.title, ${SONG_ARTISTS} AS artists,
            ARRAY(SELECT v.youtube_id FROM youtube_videos v WHERE v.song_id = s.id
                   ORDER BY v.is_primary DESC, v.created_at DESC, v.id DESC) AS videos,
            (SELECT l.url FROM song_platform_links l
              WHERE l.song_id = s.id AND l.platform = 'youtube_music' AND l.status = 'rejected') AS rejected_url
       FROM songs s
      WHERE s.status = 'included' AND ($1::int[] IS NULL OR s.id = ANY($1::int[]))
        AND EXISTS (SELECT 1 FROM youtube_videos v WHERE v.song_id = s.id)
        AND NOT EXISTS (SELECT 1 FROM song_platform_links l
                         WHERE l.song_id = s.id AND l.platform = 'youtube_music' AND l.status = 'confirmed')
      ORDER BY s.id`, [songIds])).rows;
  if (!songs.length) return;
  const found = await adapters.youtubeVideos([...new Set(songs.flatMap((s) => s.videos).filter((v) => VIDEO_ID_RE.test(v)))]);
  for (const s of songs) {
    try {
      const topics = s.videos.map((id) => ({ id, ...found.get(id) })).filter((v) => topicArtist(v.channel));
      const match = bestOfficial(topics.filter((v) => MUSIC_URL + v.id !== s.rejected_url), s);
      if (match) run.found.youtube_confirmed += (await confirmFromVideo(db, s.id, match)).rowCount;
      else if (topics[0]) run.found.youtube_proposed += (await saveFromVideo(db, s.id, topics[0], 'proposed', 'DO NOTHING')).rowCount;
    } catch { run.skipped++; }
  }
}

// Then a search for songs with no YouTube Music link of any status. There is no daily limit here: it goes on until
// YouTube says the day's allowance is used up. A song is searched once; only an answered search marks it.
async function bySearch(db, run, adapters, gap, songIds) {
  const songs = (await db.query(
    `SELECT s.id, s.title, ${SONG_ARTISTS} AS artists FROM songs s
      WHERE s.status = 'included' AND ($1::int[] IS NULL OR s.id = ANY($1::int[]))
        AND s.youtube_music_searched_at IS NULL
        AND EXISTS (SELECT 1 FROM song_artists sa WHERE sa.song_id = s.id)
        AND NOT EXISTS (SELECT 1 FROM song_platform_links l WHERE l.song_id = s.id AND l.platform = 'youtube_music')
      ORDER BY s.published DESC NULLS LAST, s.id`, [songIds])).rows;
  let down = 0;
  for (const s of songs) {
    try {
      const results = await adapters.youtubeSearch(`${s.artists[0]} ${s.title}`);
      const hit = bestOfficial(results.filter((v) => VIDEO_ID_RE.test(v.youtube_id)), s);
      if (hit) {
        const r = await insertLink(db, s.id, 'youtube_music', MUSIC_URL + hit.youtube_id, 'proposed', 'search', asMatch(hit));
        run.found.youtube_proposed += r.rowCount;
      }
      await db.query('UPDATE songs SET youtube_music_searched_at = CURRENT_TIMESTAMP WHERE id = $1', [s.id]);
      down = 0;
    } catch (e) {
      if (YOUTUBE_END.has(e && e.code)) throw e;
      run.skipped++;
      if (++down >= DOWN_LIMIT) throw e;
    }
    await sleep(gap);
  }
}

// Older callers (and tests) pass no YouTube adapters: then this part does nothing. It never stops the rest of the run.
async function youtubeLinks(db, run, adapters, gap, songIds) {
  if (!adapters.youtubeVideos || !adapters.youtubeSearch) return;
  try {
    await fromStoredVideos(db, run, adapters, songIds);
    await bySearch(db, run, adapters, gap, songIds);
  } catch (e) {
    run.youtube = YOUTUBE_END.get(e && e.code) || 'error';
    if (run.youtube === 'error') console.error('platform links: YouTube part stopped:', (e && e.code) || 'error');
  }
}

async function execute(db, run, songs, adapters, gaps) {
  for (const s of songs) {
    try {
      let isrc = s.isrc;
      if (!s.has_deezer) {
        if (!isrc) {
          try {
            isrc = await adapters.spotifyIsrc(s.spotify_id);
            if (isrc) await db.query('UPDATE songs SET isrc = $2 WHERE id = $1 AND isrc IS NULL', [s.id, isrc]);
          } catch { run.skipped++; }
          await sleep(gaps.spotify);
        }
        if (isrc) {
          const d = await adapters.deezerByIsrc(isrc);
          if (d && d.url) { await insertLink(db, s.id, 'deezer', d.url, 'confirmed', 'isrc'); run.found.deezer++; }
          await sleep(gaps.deezer);
        }
      }
      if (!s.has_apple) {
        const a = await adapters.appleSearch({ title: s.title, artist: s.artist });
        if (a && a.url) { await insertLink(db, s.id, 'apple_music', a.url, 'proposed', 'search', a); run.found.apple_proposed++; }
        await sleep(gaps.apple);
      }
    } catch { run.skipped++; }   // one song's failure never stops the run; no message is kept
    run.done++;
  }
}

// Start the in-memory job. One run at a time (BUSY). Results are written as they are found, so a restart loses only the
// unfinished tail. Returns at once; poll getRun.
async function startRun(db, { adapters = defaultAdapters(), gaps = DEFAULT_GAPS, songIds = null } = {}) {
  if (activeRun) throw coded('BUSY', 'a run is already in progress');
  const id = String(++runSeq);
  const run = { state: 'running', phase: 'youtube', total: 0, done: 0, skipped: 0, youtube: null,
    found: { deezer: 0, apple_proposed: 0, youtube_confirmed: 0, youtube_proposed: 0 } };
  runs.set(id, run);
  if (runs.size > 10) runs.delete(runs.keys().next().value);
  activeRun = id;
  run.promise = (async () => {
    try {
      const pace = { ...DEFAULT_GAPS, ...gaps };
      // YouTube first: it takes a minute or so, the Apple searches much longer.
      await youtubeLinks(db, run, adapters, pace.youtube, Array.isArray(songIds) ? songIds : null);
      run.phase = 'links';
      const songs = await candidateSongs(db, songIds);
      run.total = songs.length;
      await execute(db, run, songs, adapters, pace);
      run.state = 'done';
    } catch (e) {
      run.state = 'failed';
      console.error('platform links run failed:', (e && e.code) || 'error');
    } finally { activeRun = null; }
  })();
  return { runId: id };
}
const getRun = (runId) => {
  const r = runs.get(String(runId));
  return r ? { state: r.state, phase: r.phase, total: r.total, done: r.done, found: { ...r.found }, skipped: r.skipped, youtube: r.youtube } : null;
};
const waitForRun = (runId) => { const r = runs.get(String(runId)); return r ? r.promise : Promise.resolve(); };

// The curator's decision on a link: confirm or reject a suggestion, or take a link off the song page. A removed link is
// stored as rejected, so a later run never adds it again. Each action applies to one status only.
const REVIEWS = new Map([
  ['confirm', { from: 'proposed', to: 'confirmed', only: 'only a proposed link can be reviewed' }],
  ['reject', { from: 'proposed', to: 'rejected', only: 'only a proposed link can be reviewed' }],
  ['remove', { from: 'confirmed', to: 'rejected', only: 'only a link on the song page can be removed' }],
]);
async function reviewLink(db, songId, platform, { action } = {}) {
  if (!PLATFORMS.includes(platform)) throw coded('BAD_INPUT', 'unknown platform');
  const review = REVIEWS.get(action);
  if (!review) throw coded('BAD_INPUT', 'action must be confirm, reject or remove');
  const r = await db.query(
    `UPDATE song_platform_links SET status = $4 WHERE song_id = $1 AND platform = $2 AND status = $3
     RETURNING song_id, platform, url, status, source, match_title, match_artist`, [songId, platform, review.from, review.to]);
  if (r.rows[0]) return r.rows[0];
  const ex = await db.query('SELECT 1 FROM song_platform_links WHERE song_id = $1 AND platform = $2', [songId, platform]);
  throw ex.rows.length ? coded('BAD_INPUT', review.only) : coded('NOT_FOUND', 'no such link');
}

const linksForSong = async (db, songId) => (await db.query(
  `SELECT platform, url, status, source, match_title, match_artist FROM song_platform_links WHERE song_id = $1 ORDER BY ${PUBLIC_ORDER}`, [songId])).rows;

// What the public song page may show: confirmed links only, in a fixed order.
const publicLinks = async (db, songId) => (await db.query(
  `SELECT platform, url FROM song_platform_links WHERE song_id = $1 AND status = 'confirmed' ORDER BY ${PUBLIC_ORDER}`, [songId])).rows;

const BULK = ['apple_music', 'youtube_music']; // platforms found by title + artist, so a match can be compared

// Proposed Apple Music and YouTube Music links on LIVE songs whose title and artist match what the platform returned exactly (the title with brackets
// and version suffixes counting, the artist folded with staging.normalizeName; a title that folds to nothing never matches). Only these may be confirmed in bulk; any other
// proposed link needs the curator's eye in Check links.
async function exactCandidates(db, titleLike = null) {
  const r = await db.query(
    `SELECT l.song_id, l.platform, s.title, l.match_title, l.match_artist,
            (SELECT a.name FROM song_artists sa JOIN artists a ON a.id = sa.artist_id WHERE sa.song_id = s.id ORDER BY sa.id LIMIT 1) AS artist
       FROM song_platform_links l JOIN songs s ON s.id = l.song_id
      WHERE l.status = 'proposed' AND l.platform = ANY($2::text[]) AND s.status = 'included' AND s.published
        AND ($1::text IS NULL OR s.title ILIKE $1)`, [titleLike, BULK]);
  const exact = [];
  let left = 0;
  for (const x of r.rows) {
    const t = strictTitle(x.title);
    const a = normalizeName(x.artist);
    const ok = t !== '' && a !== '' && strictTitle(x.match_title) === t && normalizeName(x.match_artist) === a;
    if (ok) exact.push(x); else left += 1;
  }
  return { exact, left };
}

// Confirm every exact match in one transaction. `status = 'proposed'` stays in the WHERE so a link the curator
// reviewed meanwhile is never overridden.
// `opts.titleLike` (an ILIKE pattern) is for tests only: it confines a run to fixture songs. The route never passes it.
async function confirmExact(db, opts = {}) {
  const { exact, left } = await exactCandidates(db, opts.titleLike || null);
  if (!exact.length) return { confirmed: 0, left };
  const r = await db.query(
    `UPDATE song_platform_links SET status = 'confirmed'
      WHERE status = 'proposed' AND (song_id, platform) IN (SELECT * FROM unnest($1::int[], $2::text[]))`,
    [exact.map((x) => x.song_id), exact.map((x) => x.platform)]);
  return { confirmed: r.rowCount, left: left + (exact.length - r.rowCount) };
}

async function counts(db, opts = {}) {
  const r = await db.query(`SELECT platform, status, COUNT(*)::int AS n FROM song_platform_links GROUP BY 1, 2`);
  const out = { proposed: 0, confirmed: Object.fromEntries(PLATFORMS.map((p) => [p, 0])), exactProposed: 0 };
  for (const x of r.rows) {
    if (x.status === 'proposed') out.proposed += x.n;
    if (x.status === 'confirmed' && x.platform in out.confirmed) out.confirmed[x.platform] += x.n;
  }
  out.exactProposed = (await exactCandidates(db, opts.titleLike || null)).exact.length;
  return out;
}

module.exports = { normTitle, topicArtist, officialMatch, deezerByIsrc, appleSearch, spotifyIsrc, makeSpotifyToken, startRun, getRun, waitForRun, reviewLink, confirmExact, linksForSong, publicLinks, counts, PLATFORMS };
