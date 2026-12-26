// YouTube candidate search for the workbench Video panel (sub-project D).
// Official YouTube Data API v3. `fetch` is injectable so tests never touch the network. Every YouTube request of the
// site is made here, including those behind the YouTube Music links and the check that videos can be watched.
// SECURITY: the request URL contains the API key, so nothing here may log or rethrow a URL,
// a fetch error's message, or its `.cause` — only the HTTP status and Google's `reason`.
const API = 'https://www.googleapis.com/youtube/v3';
const TIMEOUT_MS = 8000;
const MAX_RESULTS = 8;

function coded(code, message) { const e = new Error(message); e.code = code; return e; }

const NAMED = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'" };
function decodeEntities(s) {
  return String(s ?? '').replace(/&(?:#(\d+)|#x([0-9a-f]+)|[a-z]+);/gi, (m, dec, hex) => {
    if (dec || hex) {
      const cp = dec ? parseInt(dec, 10) : parseInt(hex, 16);
      return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
    }
    return NAMED[m.toLowerCase()] ?? m;
  });
}

// ISO-8601 duration -> "m:ss" / "h:mm:ss"; null when absent/unparseable (e.g. live streams: "P0D").
function formatDuration(iso) {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso || '');
  if (!m || (!m[1] && !m[2] && !m[3])) return null;
  const h = +(m[1] || 0), min = +(m[2] || 0), s = +(m[3] || 0);
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${String(min).padStart(2, '0')}:${ss}` : `${min}:${ss}`;
}

// First match wins: lyric -> live -> official -> other. `fan-made` is never guessed.
function guessType(title, channel) {
  const t = String(title || '').toLowerCase(), c = String(channel || '').toLowerCase();
  if (/\blyrics?\b/.test(t)) return 'lyric';
  if (/\blive\b|\bconcert\b/.test(t)) return 'live';
  if (/\bofficial\b/.test(t) || /- topic$/.test(c) || /vevo$/.test(c)) return 'official';
  return 'other';
}

async function callApi(fetchImpl, path, params) {
  let res;
  try {
    res = await fetchImpl(`${API}/${path}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw coded('UPSTREAM', 'could not reach YouTube'); // deliberately drops the error: its message/cause can hold the URL
  }
  let body = null;
  try { body = await res.json(); } catch { /* non-JSON error page */ }
  if (!res.ok) {
    const reason = body?.error?.errors?.[0]?.reason || body?.error?.status || 'unknown';
    console.warn(`youtube api ${path} failed: HTTP ${res.status} (${reason})`);
    // The documented answer for a used-up day is 403 quotaExceeded. A 429 is taken the same way: stop, come back
    // tomorrow. (403 rateLimitExceeded is Google's "wait and retry", so it stays UPSTREAM.)
    const quota = res.status === 429 || body?.error?.status === 'RESOURCE_EXHAUSTED'
      || reason === 'quotaExceeded' || reason === 'dailyLimitExceeded';
    // A rejected/disabled/restricted key is permanent until the curator fixes it, so it gets its own
    // code (CONFIG) instead of the "try again later" UPSTREAM. `reason` is Google's token, not the key.
    const config = ['keyInvalid', 'accessNotConfigured', 'ipRefererBlocked', 'forbidden', 'badRequest'].includes(reason)
      || (res.status === 400 && reason === 'unknown');
    throw coded(quota ? 'QUOTA' : config ? 'CONFIG' : 'UPSTREAM', `YouTube API error (HTTP ${res.status})`);
  }
  return body || {};
}

const isAgeRestricted = (v) => v?.contentDetails?.contentRating?.ytRating === 'ytAgeRestricted';

async function searchVideos(query, { fetchImpl = fetch, apiKey = process.env.YOUTUBE_API_KEY } = {}) {
  if (!apiKey) return { configured: false, candidates: [] };
  const s = await callApi(fetchImpl, 'search', {
    part: 'snippet', type: 'video', maxResults: String(MAX_RESULTS), q: query, key: apiKey,
  });
  const items = (s.items || []).filter(i => i.id && i.id.videoId);
  if (!items.length) return { configured: true, candidates: [] };
  const d = await callApi(fetchImpl, 'videos', {
    part: 'contentDetails,status', id: items.map(i => i.id.videoId).join(','), key: apiKey,
  });
  const byId = new Map((d.items || []).map(v => [v.id, v]));
  const candidates = items.map(i => {
    const id = i.id.videoId;
    const title = decodeEntities(i.snippet?.title);
    const channel = decodeEntities(i.snippet?.channelTitle);
    const det = byId.get(id);
    return {
      youtube_id: id,
      title,
      channel,
      thumbnail: i.snippet?.thumbnails?.medium?.url || `https://img.youtube.com/vi/${id}/mqdefault.jpg`,
      duration: det ? formatDuration(det.contentDetails?.duration) : null,
      embeddable: det && typeof det.status?.embeddable === 'boolean' ? det.status.embeddable : null,
      age_restricted: isAgeRestricted(det),
      suggested_type: guessType(title, channel),
    };
  });
  return { configured: true, candidates };
}

// The workbench entry point: query = "<first artist> <title>", and each candidate is flagged when
// the song already has that video. Only the FIRST-listed artist (lowest song_artists.id — the import
// keeps Spotify's primary-artist-first order) is used: joining every artist of a collaboration into
// one query made YouTube return nothing at all (found in the live smoke, 2026-10-01).
async function findCandidatesForSong(db, songId, opts = {}) {
  const song = (await db.query(`
    SELECT s.title, (array_agg(a.name ORDER BY sa.id))[1] AS artist
    FROM songs s
    LEFT JOIN song_artists sa ON sa.song_id = s.id
    LEFT JOIN artists a ON a.id = sa.artist_id
    WHERE s.id = $1
    GROUP BY s.id`, [songId])).rows[0];
  if (!song) throw coded('NOT_FOUND', 'song not found');
  const query = `${song.artist || ''} ${song.title}`.trim();
  const result = await searchVideos(query, opts);
  const have = new Set((await db.query('SELECT youtube_id FROM youtube_videos WHERE song_id=$1', [songId]))
    .rows.map(r => r.youtube_id));
  return {
    configured: result.configured,
    query,
    candidates: result.candidates.map(c => ({ ...c, already_added: have.has(c.youtube_id) })),
  };
}

// ---- official tracks, for the YouTube Music links (services/platformLinks.js) ----
function needKey(apiKey) { if (!apiKey) throw coded('NOT_SET', 'no YouTube API key'); }

// A single hiccup must not cost the whole step, so a request that could not be read is made once more. An answer
// about the allowance or the key is final.
async function askTwice(ask, retryMs) {
  try { return await ask(); } catch (e) {
    if (e.code !== 'UPSTREAM') throw e;
    await new Promise((r) => setTimeout(r, retryMs));
    return ask();
  }
}

// Title and channel name of each video, 50 ids a request (1 quota unit each). Ids YouTube does not return are absent.
async function lookupVideos(ids, { fetchImpl = fetch, apiKey = process.env.YOUTUBE_API_KEY, retryMs = 1000 } = {}) {
  needKey(apiKey);
  const found = new Map();
  for (let i = 0; i < ids.length; i += 50) {
    const d = await askTwice(() => callApi(fetchImpl, 'videos', { part: 'snippet', id: ids.slice(i, i + 50).join(','), key: apiKey }), retryMs);
    for (const v of d.items || []) {
      found.set(v.id, { title: decodeEntities(v.snippet?.title), channel: decodeEntities(v.snippet?.channelTitle) });
    }
  }
  return found;
}

// Why visitors cannot watch a video on the site, or null. A video YouTube does not return is removed or private.
function watchProblem(v) {
  if (!v) return 'gone';
  if (isAgeRestricted(v)) return 'age_restricted';
  return v.status?.embeddable === false ? 'no_embed' : null;
}

// Every id mapped to its problem, 50 ids a request (1 quota unit each).
async function checkWatchable(ids, { fetchImpl = fetch, apiKey = process.env.YOUTUBE_API_KEY, retryMs = 1000 } = {}) {
  needKey(apiKey);
  const found = new Map();
  for (let i = 0; i < ids.length; i += 50) {
    const batch = ids.slice(i, i + 50);
    const d = await askTwice(async () => {
      const body = await callApi(fetchImpl, 'videos', { part: 'contentDetails,status', id: batch.join(','), key: apiKey });
      // A reply that lists nothing at all would mark every video as gone.
      if (!Array.isArray(body.items)) throw coded('UPSTREAM', 'YouTube sent no list of videos');
      return body;
    }, retryMs);
    const byId = new Map(d.items.map(v => [v.id, v]));
    for (const id of batch) found.set(id, watchProblem(byId.get(id)));
  }
  return found;
}

// Up to 10 videos in YouTube's Music category for a query (100 quota units, so about 99 a day).
async function searchMusicVideos(query, { fetchImpl = fetch, apiKey = process.env.YOUTUBE_API_KEY } = {}) {
  needKey(apiKey);
  const s = await callApi(fetchImpl, 'search', {
    part: 'snippet', type: 'video', videoCategoryId: '10', maxResults: '10', q: query, key: apiKey,
  });
  return (s.items || []).filter(i => i.id && i.id.videoId).map(i => ({
    youtube_id: i.id.videoId,
    title: decodeEntities(i.snippet?.title),
    channel: decodeEntities(i.snippet?.channelTitle),
  }));
}

module.exports = { guessType, formatDuration, decodeEntities, searchVideos, findCandidatesForSong, lookupVideos, searchMusicVideos, checkWatchable };
