// The Explore > Words payload: the curated lyric vocabulary as words on type "islands", plus the live songs
// that carry each word, in ONE response (the pattern of dataset.js) so narrowing by word costs no round trip.
// Read-only. Only the two analysis-owned word tables and public song metadata are read; no lyric text, no
// provenance fields. The analysis project rewrites those tables whenever it runs, so assembly is defensive:
// anything the two tables disagree about is dropped (and logged), never thrown.
//
// Size: about 0.3 MB today. If the payload passes ~1 MB, move the summaries (and `ws`) to a per-page fetch.
const fs = require('fs');
const path = require('path');
const analysis = require('./analysis');
const audioAnalysis = require('./audioAnalysis');
const genres = require('./genres');
const { getParentGenre } = require('../utils/genreMapping');

const CACHE_MS = 60 * 1000;
const RETRY_MS = 10 * 1000;
const LEXICON_PATH = path.join(__dirname, '..', 'data', 'word_cloud_lexicon.json');

let lexiconCache = null;

// Only `version` and `types` are served; the pipeline-only keys of the file are never read out.
function loadLexicon() {
  if (!lexiconCache) {
    const raw = JSON.parse(fs.readFileSync(LEXICON_PATH, 'utf8'));
    lexiconCache = {
      version: String(raw.version),
      types: (raw.types || []).map(t => ({ key: t.key, label: t.label, color: t.color })),
    };
  }
  return lexiconCache;
}

const WORDS_SQL = `SELECT word, type_key, tx, ty, syns, lexicon_version
                     FROM word_cloud_words
                    ORDER BY word`;

const SONGS_SQL = `SELECT s.id,
                          s.title,
                          (SELECT STRING_AGG(a.name, ', ' ORDER BY sa.id)
                             FROM song_artists sa JOIN artists a ON a.id = sa.artist_id
                            WHERE sa.song_id = s.id) AS artist_name,
                          EXTRACT(YEAR FROM al.release_date)::int AS release_year,
                          s.language,
                          ${genres.EFFECTIVE_GENRE_SUBQUERY} AS catalogue_genre,
                          sau.inferred_parent_genre AS audio_genre,
                          CASE WHEN sla.song_id IS NULL THEN NULL ELSE COALESCE(ssl.text, sla.lyric_summary) END AS lyric_summary,
                          CASE WHEN sau.song_id IS NULL THEN NULL ELSE COALESCE(ssn.text, sau.sonic_summary) END AS sonic_summary,
                          swc.words,
                          swc.word_counts,
                          swc.source_kind,
                          swc.lexicon_version
                     FROM song_word_cloud swc
                     JOIN songs s ON s.id = swc.song_id
                     LEFT JOIN albums al ON al.id = s.album_id
                     LEFT JOIN ${analysis.LATEST_ANALYSIS} sla ON sla.song_id = s.id
                     LEFT JOIN ${audioAnalysis.LATEST_AUDIO} sau ON sau.song_id = s.id
                     LEFT JOIN song_summaries ssl ON ssl.song_id = s.id AND ssl.side = 'lyrics'
                     LEFT JOIN song_summaries ssn ON ssn.song_id = s.id AND ssn.side = 'sound'
                    WHERE s.status = 'included' AND s.published = true
                    ORDER BY release_year DESC NULLS LAST, s.id`;

const round4 = (x) => Math.round(Number(x) * 1e4) / 1e4;

// One song's [word, count] entries: the listed words, each counted once; a missing or non-numeric count is 1.
function songEntries(row, known) {
  const counts = row.word_counts && typeof row.word_counts === 'object' ? row.word_counts : {};
  const listed = Array.isArray(row.words) ? row.words : Object.keys(counts);
  const seen = new Set();
  const out = [];
  for (const w of listed) {
    if (typeof w !== 'string' || seen.has(w) || !known.has(w)) continue;
    seen.add(w);
    const c = Number(counts[w]);
    out.push([w, c > 0 ? c : 1]);
  }
  return out;
}

// Pure: turns the two tables' rows into the payload. `inFlux` is true when the tables carry different lexicon
// versions (a rebuild is between its two writes), so callers can prefer the last good payload.
function assemblePayload({ wordRows, songRows, lexicon }, { log = console.warn } = {}) {
  const typeKeys = new Set(lexicon.types.map(t => t.key));

  const unknownTypes = new Set();
  const known = new Map(); // word -> row, only words of a type the lexicon file knows
  for (const r of wordRows) {
    if (!typeKeys.has(r.type_key)) { unknownTypes.add(String(r.type_key)); continue; }
    known.set(r.word, r);
  }
  if (unknownTypes.size) {
    log(`words: dropped words of unknown type(s) ${[...unknownTypes].join(', ')} (is the lexicon mirror stale?)`);
  }

  const versions = new Set();
  for (const r of wordRows) if (r.lexicon_version != null) versions.add(String(r.lexicon_version));
  for (const r of songRows) if (r.lexicon_version != null) versions.add(String(r.lexicon_version));
  const inFlux = versions.size > 1;
  if (!inFlux && versions.size === 1 && !versions.has(lexicon.version)) {
    log(`words: the database lexicon version ${[...versions][0]} differs from the mirrored file ${lexicon.version}`);
  }

  const songs = [];
  const live = new Map(); // word -> number of live songs carrying it
  for (const row of songRows) {
    const entries = songEntries(row, known);
    if (!entries.length) continue;
    for (const [w] of entries) live.set(w, (live.get(w) || 0) + 1);
    songs.push({ row, entries });
  }

  const ordered = [...known.values()]
    .filter(r => live.has(r.word))
    .sort((a, b) => (live.get(b.word) - live.get(a.word)) || (a.word < b.word ? -1 : a.word > b.word ? 1 : 0));
  const idOf = new Map(ordered.map((r, i) => [r.word, i]));

  const wordsOut = ordered.map((r, i) => ({
    id: i,
    w: r.word,
    type: r.type_key,
    n: live.get(r.word),
    syns: (Array.isArray(r.syns) ? r.syns : []).filter(s => idOf.has(s)),
    tx: round4(r.tx),
    ty: round4(r.ty),
  }));

  const songsOut = songs.map(({ row, entries }) => {
    const lang = Array.isArray(row.language)
      ? row.language.map(l => String(l).trim()).find(l => l && l.toLowerCase() !== 'english')
      : null;
    return {
      id: row.id,
      t: row.title,
      a: row.artist_name || '',
      y: row.release_year == null ? null : row.release_year,
      g: getParentGenre(row.catalogue_genre) || getParentGenre(row.audio_genre) || null,
      tr: row.source_kind === 'translated',
      lang: lang || null,
      s: (row.lyric_summary || '').trim() || (row.sonic_summary || '').trim(),
      ws: entries
        .map(([w, c]) => [idOf.get(w), c, w])
        .sort((a, b) => (b[1] - a[1]) || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0))
        .map(([id, c]) => [id, c]),
    };
  });

  return {
    payload: {
      meta: { totalSongs: songsOut.length, totalWords: wordsOut.length, lexiconVersion: lexicon.version },
      types: lexicon.types,
      words: wordsOut,
      songs: songsOut,
    },
    inFlux,
  };
}

// Both reads in one read-only snapshot, so a rebuild landing between them cannot give a torn view.
async function buildWordsPayload(db, { lexicon = loadLexicon(), log = console.warn } = {}) {
  const client = await db.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const wordRows = (await client.query(WORDS_SQL)).rows;
    const songRows = (await client.query(SONGS_SQL)).rows;
    await client.query('COMMIT');
    return assemblePayload({ wordRows, songRows, lexicon }, { log });
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch { /* the original error is the one that matters */ }
    throw err;
  } finally {
    client.release();
  }
}

let cached = null;
let cacheUntil = 0;
let inflight = null;

// 60 s cache, stale-if-error: a failed or in-flux rebuild keeps serving the last good payload (retry after 10 s);
// only a cold failure rejects.
async function getWordsPayload(db, { now = Date.now, log = console.warn } = {}) {
  if (cached && now() < cacheUntil) return cached;
  if (inflight) return inflight;
  inflight = (async () => {
    const t = now();
    try {
      const { payload, inFlux } = await buildWordsPayload(db, { log });
      if (inFlux) {
        if (cached) {
          log('words: lexicon versions differ between the two tables (a rebuild in flight?); keeping the last good payload');
          cacheUntil = t + RETRY_MS;
          return cached;
        }
        cached = payload;
        cacheUntil = t + RETRY_MS;
        return payload;
      }
      cached = payload;
      cacheUntil = t + CACHE_MS;
      return payload;
    } catch (err) {
      if (cached) {
        log(`words: rebuild failed, serving the last good payload: ${err.message}`);
        cacheUntil = t + RETRY_MS;
        return cached;
      }
      throw err;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

function _clearCache() { cached = null; cacheUntil = 0; inflight = null; }

module.exports = { loadLexicon, assemblePayload, buildWordsPayload, getWordsPayload, _clearCache };
