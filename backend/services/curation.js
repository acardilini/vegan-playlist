// Curation-workbench service. Functions take `db` (pool or client) first for testability.
// Mirrors services/staging.js conventions.
const { hasAnalysisExists, getSongAnalysis } = require('./analysis');
const junkLyrics = require('./junkLyrics');
const audioAnalysis = require('./audioAnalysis');
const summaries = require('./summaries');
const { getParentGenre } = require('../utils/genreMapping');
const { parentSql } = require('./genres');
const languageTiers = require('./languageTiers');
const PARK_REASONS = ['awaiting_community', 'needs_transcription', 'listened_unclear'];

async function getProcessing(db, songId) {
  const r = await db.query(
    `SELECT song_id, snooze_until, park_reason, lyrics_tried, processing_note
     FROM song_processing WHERE song_id=$1`, [songId]);
  return r.rows[0] || { song_id: songId, snooze_until: null, park_reason: null, lyrics_tried: [], processing_note: null };
}

async function setProcessing(db, songId, { snooze_until, park_reason, lyrics_tried, processing_note } = {}) {
  if ((await db.query('SELECT 1 FROM songs WHERE id=$1', [songId])).rows.length === 0) {
    const e = new Error('song not found'); e.code = 'NOT_FOUND'; throw e;
  }
  if (park_reason != null && park_reason !== '' && !PARK_REASONS.includes(park_reason)) {
    const e = new Error('invalid park_reason'); e.code = 'BAD_INPUT'; throw e;
  }
  // Ensure a row exists, then update only the fields actually provided — a
  // single-field save must never null the others.
  await db.query(
    `INSERT INTO song_processing (song_id, updated_at) VALUES ($1, CURRENT_TIMESTAMP)
     ON CONFLICT (song_id) DO NOTHING`, [songId]);
  const sets = [], params = [songId];
  const add = (col, val, cast = '') => { params.push(val); sets.push(`${col}=$${params.length}${cast}`); };
  if (snooze_until !== undefined) add('snooze_until', snooze_until || null);
  if (park_reason !== undefined) add('park_reason', park_reason || null);
  if (processing_note !== undefined) add('processing_note', processing_note ?? null);
  if (lyrics_tried !== undefined) add('lyrics_tried', JSON.stringify(Array.isArray(lyrics_tried) ? lyrics_tried : []), '::jsonb');
  if (sets.length) {
    await db.query(`UPDATE song_processing SET ${sets.join(', ')}, updated_at=CURRENT_TIMESTAMP WHERE song_id=$1`, params);
  }
  const r = await db.query(
    `SELECT song_id, snooze_until, park_reason, lyrics_tried, processing_note
     FROM song_processing WHERE song_id=$1`, [songId]);
  return r.rows[0];
}

const ARTWORK_SQL = `(al.images IS NOT NULL AND al.images::text NOT IN ('null','[]',''))`;
const LYRIC_PARK_REASONS_SQL = `('awaiting_community','needs_transcription','listened_unclear')`;
const HAS_LYRICS_SQL = `EXISTS (SELECT 1 FROM song_lyrics sl
              WHERE sl.song_id=s.id AND sl.lyrics IS NOT NULL AND btrim(sl.lyrics) <> '' AND sl.junk_kind IS NULL)`;
// A song is "shelved" while it carries a lyric park reason AND still has no lyrics. Once lyrics
// exist it re-enters normal processing even if the reason was never cleared.
// COALESCE: a song with no song_processing row has park_reason NULL, and NOT(NULL) would drop it.
const SHELVED_SQL = `(COALESCE(sp.park_reason IN ${LYRIC_PARK_REASONS_SQL}, false) AND NOT ${HAS_LYRICS_SQL})`;
// Genre has two sources: the song's own `genre` and, failing that, its first artist's first genre (the same
// fallback the public filter uses - services/genres.js EFFECTIVE_GENRE_JOIN). Keep the two in step.
const SONG_GENRE_SQL = `NULLIF(btrim(s.genre), '')`;
const ARTIST_GENRE_SQL = `(SELECT (a2.genres)[1] FROM song_artists sa2 JOIN artists a2 ON a2.id = sa2.artist_id
              WHERE sa2.song_id = s.id AND array_length(a2.genres, 1) > 0 ORDER BY sa2.id LIMIT 1)`;
// The audio analysis project's genre for a song (its latest usable row: audio_status OK with a subgenre). The web
// app only READS song_audio_analysis; an inferred genre reaches `songs` only when the curator chooses it.
const AUDIO_ROW_SQL = `FROM song_audio_analysis saa
              WHERE saa.song_id = s.id AND saa.audio_status = 'OK' AND saa.inferred_subgenre IS NOT NULL
              ORDER BY saa.analyzed_at DESC NULLS LAST, saa.model_used LIMIT 1`;
const AUDIO_SUBGENRE_SQL = `(SELECT saa.inferred_subgenre ${AUDIO_ROW_SQL})`;
const AUDIO_CONFIDENCE_SQL = `(SELECT saa.genre_confidence ${AUDIO_ROW_SQL})`;
// The genre the site shows for the song (own, else its artist's) - the filter's effective genre.
const EFFECTIVE_GENRE_SQL = `LOWER(TRIM(COALESCE(${SONG_GENRE_SQL}, ${ARTIST_GENRE_SQL})))`;
const EXISTING_PARENT_SQL = parentSql(EFFECTIVE_GENRE_SQL);
const AUDIO_PARENT_SQL = parentSql(AUDIO_SUBGENRE_SQL);

// genre_source stamped when the curator chooses an audio-inferred genre, from the model that inferred it.
// An unrecognised model is refused rather than guessed.
function audioSourceFor(model) {
  const m = String(model || '').toLowerCase();
  if (m.includes('gemini')) return 'audio_gemini';
  if (m.includes('local') || m.includes('mir')) return 'audio_local_mir';
  return null;
}
// The analysis project's detected languages for a song: its latest lyric-analysis row that has any, else its OK audio
// transcript. The web app only READS these (song_lyric_analysis, song_audio_transcripts); a language reaches
// `songs.language` only when the curator chooses it (chooseLanguage). Ordered primary-first, as the analysis wrote them.
const ANALYSIS_LANGS_SQL = `(SELECT sla.detected_languages FROM song_lyric_analysis sla
              WHERE sla.song_id = s.id AND cardinality(sla.detected_languages) > 0
              ORDER BY sla.analyzed_at DESC NULLS LAST LIMIT 1)`;
const TRANSCRIPT_LANGS_SQL = `(SELECT sat.detected_languages FROM song_audio_transcripts sat
              WHERE sat.song_id = s.id AND sat.status = 'OK' AND cardinality(sat.detected_languages) > 0 LIMIT 1)`;
const SUGGESTED_LANGS_SQL = `COALESCE(${ANALYSIS_LANGS_SQL}, ${TRANSCRIPT_LANGS_SQL})`;
// An AI draft transcript (spoken-word / advocate-speech tracks with no lyrics). LOCAL / ADMIN ONLY, like song_lyrics:
// only this file may reference song_audio_transcripts (backend/test/lyrics_privacy.test.js).
// A draft is an OK or UNINTELLIGIBLE transcript with text (an UNINTELLIGIBLE one is mostly "[inaudible]" but the curator
// decides what to do with it, so it is listed and flagged rather than hidden).
const DRAFT_STATUSES_SQL = `('OK','UNINTELLIGIBLE')`;
// The curator can reject a draft (songs.transcript_rejected_at, migration 027; the analysis table is never written). A
// rejected draft stays hidden until the analysis writes a NEWER transcript (transcribed_at after the rejection).
const DRAFT_LIVE_SQL = `(s.transcript_rejected_at IS NULL OR sat.transcribed_at > s.transcript_rejected_at)`;
const HAS_DRAFT_SQL = `EXISTS (SELECT 1 FROM song_audio_transcripts sat
              WHERE sat.song_id = s.id AND sat.status IN ${DRAFT_STATUSES_SQL} AND btrim(sat.transcript) <> '' AND ${DRAFT_LIVE_SQL})`;
// Tier of a transcript row (alias given): UNINTELLIGIBLE when its status says so, else its confidence. Rank and the
// midpoint used to place an unscored row (the older spoken-word rows have no confidence_score) inside its own tier.
const TRANSCRIPT_TIERS = Object.freeze(['HIGH', 'MEDIUM', 'LOW', 'UNINTELLIGIBLE']);
const TRANSCRIPT_SORTS = Object.freeze(['best', 'worst']);
const tierSql = (a) => `CASE WHEN ${a}.status = 'UNINTELLIGIBLE' THEN 'UNINTELLIGIBLE' ELSE ${a}.confidence END`;
const tierRankSql = (t) => `CASE ${t} WHEN 'HIGH' THEN 3 WHEN 'MEDIUM' THEN 2 WHEN 'LOW' THEN 1 ELSE 0 END`;
const tierMidSql = (t) => `CASE ${t} WHEN 'HIGH' THEN 90 WHEN 'MEDIUM' THEN 67 WHEN 'LOW' THEN 35 ELSE 10 END`;
// The newest usable transcript row of a song, joined only for the Check transcripts queue. Scalars only: never the text or notes.
const TRANSCRIPT_JOIN_SQL = `LEFT JOIN LATERAL (
      SELECT ${tierSql('sat')} AS tr_tier, sat.confidence AS tr_confidence, sat.confidence_score AS tr_score,
             sat.estimated_word_accuracy_pct AS tr_accuracy, sat.audio_clarity AS tr_clarity, sat.inaudible_segments AS tr_inaudible
        FROM song_audio_transcripts sat
       WHERE sat.song_id = s.id AND sat.status IN ${DRAFT_STATUSES_SQL} AND btrim(sat.transcript) <> '' AND ${DRAFT_LIVE_SQL}
       ORDER BY sat.transcribed_at DESC NULLS LAST LIMIT 1) tr ON true`;
const QUEUE_NAMES = ['to-process','to-transcribe','lyrics-on-hold','remind-later','needs-lyrics','check-transcripts',
  'needs-cover','needs-album','needs-released','needs-language','language-suggested','needs-genre','genre-from-artist','genre-from-audio','genre-conflicts',
  'needs-video','no-video','broken-video','junk-lyrics','needs-analysis','needs-sample-approval','check-links','polish-summaries','to-finalise','live','all','featured'];

function queueWhere(queue) {
  switch (queue) {
    case 'to-process':
      return `s.status='pending'
              AND NOT ${SHELVED_SQL}
              AND (sp.snooze_until IS NULL OR sp.snooze_until <= CURRENT_DATE)`;
    case 'to-transcribe':
      return `s.status IN ('pending','included') AND sp.park_reason='needs_transcription'
              AND NOT ${HAS_LYRICS_SQL}`;
    case 'lyrics-on-hold':
      return `s.status IN ('pending','included')
              AND sp.park_reason IN ('awaiting_community','listened_unclear')
              AND NOT ${HAS_LYRICS_SQL}`;
    case 'remind-later':
      return `sp.snooze_until IS NOT NULL AND sp.snooze_until > CURRENT_DATE`;
    case 'needs-lyrics':
      return `s.status='included' AND NOT ${HAS_LYRICS_SQL} AND sp.park_reason IS NULL`;
    // Songs the analysis project transcribed from the audio (no lyrics exist): the curator checks the draft, then saves it
    // as the song's lyrics. A subset of Needs lyrics (and To transcribe), listed apart so the checkable ones can be worked through.
    case 'check-transcripts':
      return `s.status='included' AND NOT ${HAS_LYRICS_SQL} AND ${HAS_DRAFT_SQL}`;
    // A platform link the run found by title + artist (Apple Music) waits here until the curator confirms or rejects it.
    case 'check-links':
      return `s.status='included' AND EXISTS (SELECT 1 FROM song_platform_links spl WHERE spl.song_id = s.id AND spl.status = 'proposed')`;
    case 'needs-cover':
      return `s.status='included' AND NOT ${ARTWORK_SQL}`;
    // Gap-filling lists, not publishing gates: songs stay live while they sit here. An empty
    // language list means "not yet checked".
    case 'needs-album':
      return `s.status='included' AND (s.album_id IS NULL OR btrim(al.name) = '')`;
    case 'needs-released':
      return `s.status='included' AND al.release_date IS NULL`;
    case 'needs-language':
      return `s.status='included' AND (s.language IS NULL OR cardinality(s.language) = 0)`;
    // The subset of Needs language where the analysis project has detected a language to confirm.
    case 'language-suggested':
      return `s.status='included' AND (s.language IS NULL OR cardinality(s.language) = 0)
              AND ${SUGGESTED_LANGS_SQL} IS NOT NULL`;
    // Needs genre = no genre anywhere (the song has none and neither has its artist). Genre from artist is the
    // review list for songs that are covered only by inheritance.
    case 'needs-genre':
      return `s.status='included' AND ${SONG_GENRE_SQL} IS NULL AND ${ARTIST_GENRE_SQL} IS NULL`;
    case 'genre-from-artist':
      return `s.status='included' AND ${SONG_GENRE_SQL} IS NULL AND ${ARTIST_GENRE_SQL} IS NOT NULL`;
    // Audio genre review (the audio project never writes `songs`; the curator chooses). Genre from audio = no genre
    // anywhere but an audio-inferred one exists. Genre conflicts = the audio parent differs from the parent of the
    // genre the site shows (not 'other'); a song the curator has already decided (any genre_source) is not listed.
    case 'genre-from-audio':
      return `s.status='included' AND ${SONG_GENRE_SQL} IS NULL AND ${ARTIST_GENRE_SQL} IS NULL
              AND ${AUDIO_SUBGENRE_SQL} IS NOT NULL`;
    case 'genre-conflicts':
      return `s.status='included' AND s.genre_source IS NULL AND ${AUDIO_SUBGENRE_SQL} IS NOT NULL
              AND ${EFFECTIVE_GENRE_SQL} IS NOT NULL
              AND ${EXISTING_PARENT_SQL} <> 'other' AND ${EXISTING_PARENT_SQL} <> ${AUDIO_PARENT_SQL}`;
    case 'needs-video':
      return `s.status='included' AND s.no_video_display IS NULL
              AND NOT EXISTS (SELECT 1 FROM youtube_videos yv WHERE yv.song_id=s.id)`;
    case 'no-video':
      return `s.status='included' AND s.no_video_display IS NOT NULL
              AND NOT EXISTS (SELECT 1 FROM youtube_videos yv WHERE yv.song_id=s.id)`;
    // The audio analysis could not reach the song's video (the link is dead): delete it and add a working one in the workbench.
    case 'broken-video':
      return `s.status='included' AND ${audioAnalysis.BROKEN_VIDEO_SQL('s')}`;
    case 'junk-lyrics':
      return `EXISTS (SELECT 1 FROM song_lyrics jl WHERE jl.song_id=s.id AND jl.junk_kind IS NOT NULL AND btrim(jl.lyrics) <> '')`;
    case 'needs-analysis':
      return `s.status='included'
              AND ${HAS_LYRICS_SQL}
              AND NOT ${hasAnalysisExists('s')}`;
    // Audio samples (the analysis project lists sound-effect / sampled-speech moments, some of them graphic) stay off the
    // site until the curator approves them per song. This lists live-eligible songs that have real samples and no decision yet.
    case 'needs-sample-approval':
      return `s.status='included' AND ${audioAnalysis.SAMPLES_PENDING_SQL('s')}`;
    // The AI "In short" summaries the curator has not yet rewritten or accepted (live songs only; see services/summaries.js).
    case 'polish-summaries':
      return summaries.queueWhere('s');
    case 'to-finalise':
      return `s.status='included' AND s.published=false`;
    case 'live':
      return `s.status='included' AND s.published=true`;
    case 'all':
      return `TRUE`;
    case 'featured':
      return `s.featured=true`;
    default: { const e = new Error('unknown queue'); e.code = 'BAD_QUEUE'; throw e; }
  }
}

function mapQueueRow(r) {
  const kinds = [];
  if (r.spotify_url && !r.spotify_dormant) kinds.push('spotify');
  if (r.bandcamp_url) kinds.push('bandcamp');
  if (r.soundcloud_url) kinds.push('soundcloud');
  if (r.has_youtube) kinds.push('youtube');
  const has_play_link = kinds.length > 0;
  const missing = [];
  if (!r.has_lyrics) missing.push('lyrics');
  if (!r.has_art) missing.push('cover');
  if (!r.has_youtube && !r.no_video_display) missing.push('video');
  if (!has_play_link) missing.push('play link');
  return {
    id: r.id, title: r.title, artists: r.artists, status: r.status, published: r.published,
    featured: r.featured,
    language: r.language, has_art: r.has_art, has_lyrics: r.has_lyrics, has_youtube: r.has_youtube,
    has_play_link, play_link_kinds: kinds, snooze_until: r.snooze_until, park_reason: r.park_reason, missing,
    origin: r.origin, no_video_display: r.no_video_display,
    genre: r.song_genre || r.artist_genre || null,
    // The stored source when there is one ('manual', 'audio_*'); a legacy song genre has none and reads 'song'.
    genre_source: r.song_genre ? (r.song_genre_source || 'song') : (r.artist_genre ? 'artist' : null),
    audio_subgenre: r.audio_subgenre || null, audio_confidence: r.audio_confidence || null,
    language_suggestion: r.language_suggestion || null,
    // Only the Check transcripts queue joins a transcript row: its confidence scalars, never its text or notes.
    ...(r.tr_tier !== undefined && {
      transcript: {
        tier: r.tr_tier, confidence: r.tr_confidence, confidence_score: r.tr_score,
        estimated_word_accuracy_pct: r.tr_accuracy, audio_clarity: r.tr_clarity, inaudible_segments: r.tr_inaudible,
      },
    }),
  };
}

// pair = 'existingParent>audioParent' narrows the genre-conflicts queue to one kind of disagreement.
// sort ('best' | 'worst') and tier narrow/order the Check transcripts queue by transcription confidence: tier first, then
// score, an unscored row at its tier's midpoint, ties by id so paging is stable. Either on another queue is BAD_QUEUE.
async function listCurationQueue(db, { queue, q = '', limit = null, offset = 0, pair = null, sort = null, tier = null } = {}) {
  const isTr = queue === 'check-transcripts';
  if ((sort != null && (!isTr || !TRANSCRIPT_SORTS.includes(sort))) || (tier != null && (!isTr || !TRANSCRIPT_TIERS.includes(tier)))) {
    const e = new Error('bad sort or tier'); e.code = 'BAD_QUEUE'; throw e;
  }
  let where = queueWhere(queue);
  const params = [];
  if (isTr && tier) { params.push(tier); where += ` AND tr.tr_tier = $${params.length}`; }
  if (pair) {
    const m = queue === 'genre-conflicts' && /^([a-z-]+)>([a-z-]+)$/.exec(String(pair));
    if (!m) { const e = new Error('bad pair'); e.code = 'BAD_QUEUE'; throw e; }
    params.push(m[1], m[2]);
    where += ` AND ${EXISTING_PARENT_SQL} = $1 AND ${AUDIO_PARENT_SQL} = $2`;
  }
  let searchClause = '';
  if (q && q.trim()) {
    params.push(`%${q.trim()}%`);
    searchClause = ` AND (s.title ILIKE $${params.length} OR EXISTS (
      SELECT 1 FROM song_artists sa2 JOIN artists a2 ON a2.id=sa2.artist_id
      WHERE sa2.song_id=s.id AND a2.name ILIKE $${params.length}))`;
  }
  let sql = `
    SELECT s.id, s.title, s.status, s.published, s.featured, s.language, s.no_video_display, s.spotify_dormant,
           ${SONG_GENRE_SQL} AS song_genre, s.genre_source AS song_genre_source, ${ARTIST_GENRE_SQL} AS artist_genre,
           ${AUDIO_SUBGENRE_SQL} AS audio_subgenre, ${AUDIO_CONFIDENCE_SQL} AS audio_confidence,
           ${SUGGESTED_LANGS_SQL} AS language_suggestion,
           ${isTr ? 'tr.tr_tier, tr.tr_confidence, tr.tr_score, tr.tr_accuracy, tr.tr_clarity, tr.tr_inaudible,' : ''}
           s.spotify_url, s.bandcamp_url, s.soundcloud_url,
           ${ARTWORK_SQL} AS has_art,
           COALESCE(string_agg(DISTINCT a.name, ', '), '') AS artists,
           EXISTS (SELECT 1 FROM youtube_videos yv WHERE yv.song_id=s.id) AS has_youtube,
           ${HAS_LYRICS_SQL} AS has_lyrics,
           sp.snooze_until, sp.park_reason,
           -- Where the row came from, for a tag in the list. A submission is recognised by its note (no-Spotify-match
           -- path) or by an APPROVED submission pointing at the song (Spotify-matched path); a pull by the note the
           -- import-only playlist diff writes; a band-check addition by its 'added via band check' note. Staging "Add candidates" shares playlist_added_by but not the note.
           CASE WHEN s.status_notes LIKE 'community submission #%'
                  OR EXISTS (SELECT 1 FROM song_submissions ss WHERE ss.existing_song_id=s.id AND ss.status='approved' AND s.created_at >= ss.created_at)
                THEN 'submission'
                WHEN s.status_notes LIKE 'added via band check%' THEN 'bandcheck'
                WHEN s.status_notes LIKE 'added via playlist cross-check%' THEN 'crosscheck'
                WHEN s.playlist_added_by='playlist-diff' AND s.status_notes LIKE 'on Spotify playlist%'
                THEN 'spotify' END AS origin
    FROM songs s
    LEFT JOIN albums al ON al.id=s.album_id
    LEFT JOIN song_processing sp ON sp.song_id=s.id
    LEFT JOIN song_artists sa ON sa.song_id=s.id
    LEFT JOIN artists a ON a.id=sa.artist_id
    ${isTr ? TRANSCRIPT_JOIN_SQL : ''}
    WHERE (${where})${searchClause}
    GROUP BY s.id, al.images, sp.snooze_until, sp.park_reason${isTr ? ', tr.tr_tier, tr.tr_confidence, tr.tr_score, tr.tr_accuracy, tr.tr_clarity, tr.tr_inaudible' : ''}
    ORDER BY ${isTr && sort ? `${tierRankSql('tr.tr_tier')} ${sort === 'best' ? 'DESC' : 'ASC'}, COALESCE(tr.tr_score, ${tierMidSql('tr.tr_tier')}) ${sort === 'best' ? 'DESC' : 'ASC'}, s.id` : 's.id'}`;
  if (limit) { params.push(limit); sql += ` LIMIT $${params.length}`; params.push(offset); sql += ` OFFSET $${params.length}`; }
  const rows = (await db.query(sql, params)).rows.map(mapQueueRow);
  return { queue, total: rows.length, rows };
}

async function queueCounts(db) {
  const keys = QUEUE_NAMES;
  const out = {};
  for (const queue of keys) {
    const r = await db.query(`
      SELECT COUNT(*)::int AS n FROM songs s
      LEFT JOIN albums al ON al.id=s.album_id
      LEFT JOIN song_processing sp ON sp.song_id=s.id
      WHERE (${queueWhere(queue)})`);
    out[queue] = r.rows[0].n;
  }
  // inbox = pending community submissions (sub-project C; catalogue matches are included, badged in the UI)
  out.inbox = (await db.query(`SELECT COUNT(*)::int AS n FROM song_submissions WHERE status='pending'`)).rows[0].n;
  // reports = pulled visitor suggestions that are not new songs (corrections, broken links, vegan-stance notes)
  out.reports = (await require('./suggestionReports').reportCounts(db)).pending;
  return out;
}

async function catalogueStats(db) {
  const r = await db.query(`
    SELECT
      COUNT(*)::int                                                     AS total,
      COUNT(*) FILTER (WHERE status='included' AND published=true)::int  AS live,
      COUNT(*) FILTER (WHERE status='included' AND published=false)::int AS to_finalise,
      COUNT(*) FILTER (WHERE status='pending')::int                      AS pending,
      COUNT(*) FILTER (WHERE status='rejected')::int                     AS rejected
    FROM songs`);
  const x = r.rows[0];
  return { total: x.total, live: x.live, toFinalise: x.to_finalise, pending: x.pending, rejected: x.rejected };
}

// Distinct languages across the WHOLE catalogue (any status) — feeds the workbench
// chip suggestions. The public /filter-options equivalent sees published songs only,
// and the curator edits unpublished songs.
async function listLanguages(db) {
  const r = await db.query(`
    SELECT lang AS value, COUNT(*)::int AS count
    FROM songs s, unnest(s.language) AS lang
    GROUP BY lang
    ORDER BY count DESC, value ASC`);
  return r.rows;
}

async function recentlyEdited(db, limit = 10) {
  const parsed = parseInt(limit, 10);
  // isNaN (not `parsed || 10`) so an explicit limit=0 clamps to 1, not the default 10.
  const n = isNaN(parsed) ? 10 : Math.min(Math.max(1, parsed), 50);
  return (await db.query(`
    SELECT s.id, s.title, s.status, s.published, s.updated_at,
           COALESCE(string_agg(DISTINCT a.name, ', '), '') AS artists
    FROM songs s
    LEFT JOIN song_artists sa ON sa.song_id=s.id
    LEFT JOIN artists a ON a.id=sa.artist_id
    GROUP BY s.id
    ORDER BY s.updated_at DESC NULLS LAST, s.id DESC
    LIMIT $1`, [n])).rows;
}

function hasArt(images) {
  return !!(images && !['null', '[]', ''].includes(String(images).trim()));
}

// Same set of languages, ignoring case and order.
function sameLanguages(a, b) {
  const key = (v) => [...new Set((v || []).map((x) => String(x).trim().toLowerCase()))].sort().join('|');
  return key(a) === key(b);
}

// The analysis project's detected-language options for a song (read-only; the curator picks one with chooseLanguage).
// Lyric analysis first, then the audio transcript. `differs` flags a suggestion that disagrees with a language the
// curator has already set.
async function languageSuggestions(db, id, manual) {
  const out = [];
  const a = (await db.query(
    `SELECT model_used, detected_languages, language_confidence FROM song_lyric_analysis
      WHERE song_id=$1 AND cardinality(detected_languages) > 0 ORDER BY analyzed_at DESC NULLS LAST LIMIT 1`, [id])).rows[0];
  if (a) out.push({ source: 'analysis', languages: a.detected_languages, confidence: a.language_confidence, model_used: a.model_used });
  const t = (await db.query(
    `SELECT model_used, detected_languages, confidence FROM song_audio_transcripts
      WHERE song_id=$1 AND status='OK' AND cardinality(detected_languages) > 0`, [id])).rows[0];
  if (t) out.push({ source: 'transcript', languages: t.detected_languages, confidence: t.confidence, model_used: t.model_used });
  const has = Array.isArray(manual) && manual.length > 0;
  return out.map((o) => ({ ...o, differs: has && !sameLanguages(manual, o.languages) }));
}

// The AI draft transcript, offered only while the song has no real lyrics. The curator edits it and saves it through
// saveLyrics; nothing here ever writes song_lyrics. ADMIN ONLY: getWorkbench is behind the admin password.
async function draftTranscript(db, id) {
  const r = (await db.query(
    `SELECT sat.model_used, sat.youtube_id_used, sat.transcript, sat.detected_languages, sat.word_count, sat.confidence,
            sat.transcribed_at, sat.status, ${tierSql('sat')} AS tier, sat.confidence_score, sat.estimated_word_accuracy_pct,
            sat.audio_clarity, sat.inaudible_segments, sat.confidence_notes
       FROM songs s JOIN song_audio_transcripts sat ON sat.song_id = s.id
      WHERE s.id=$1 AND sat.status IN ${DRAFT_STATUSES_SQL} AND btrim(sat.transcript) <> '' AND ${DRAFT_LIVE_SQL} AND NOT ${HAS_LYRICS_SQL}
      ORDER BY sat.transcribed_at DESC NULLS LAST LIMIT 1`, [id])).rows[0];
  return r ? {
    model_used: r.model_used, youtube_id: r.youtube_id_used, transcript: r.transcript, languages: r.detected_languages || [],
    word_count: r.word_count, confidence: r.confidence, transcribed_at: r.transcribed_at,
    status: r.status, tier: r.tier, confidence_score: r.confidence_score, estimated_word_accuracy_pct: r.estimated_word_accuracy_pct,
    audio_clarity: r.audio_clarity, inaudible_segments: r.inaudible_segments, confidence_notes: r.confidence_notes,
  } : null;
}

async function getWorkbench(db, id) {
  const s = (await db.query(`
    SELECT s.*, al.name AS album_name, al.data_source AS album_source, al.images AS album_images, to_char(al.release_date, 'YYYY-MM-DD') AS album_release_date
    FROM songs s LEFT JOIN albums al ON al.id=s.album_id WHERE s.id=$1`, [id])).rows[0];
  if (!s) { const e = new Error('song not found'); e.code = 'NOT_FOUND'; throw e; }

  const artists = (await db.query(
    `SELECT a.id, a.name, a.website_url FROM song_artists sa JOIN artists a ON a.id=sa.artist_id
     WHERE sa.song_id=$1 ORDER BY a.name`, [id])).rows;
  const artistGenre = (await db.query(
    `SELECT (a.genres)[1] AS genre, a.name FROM song_artists sa JOIN artists a ON a.id=sa.artist_id
     WHERE sa.song_id=$1 AND array_length(a.genres, 1) > 0 ORDER BY sa.id LIMIT 1`, [id])).rows[0] || null;
  // Audio-inferred genre options (read-only: the curator picks one with chooseGenre). `parent` is derived here
  // from the shared hierarchy, never taken from the row.
  const audioGenres = (await db.query(
    `SELECT model_used, inferred_subgenre, inferred_secondary_genre, genre_confidence, genre_rationale, sonic_summary
       FROM song_audio_analysis
      WHERE song_id=$1 AND audio_status='OK' AND inferred_subgenre IS NOT NULL
      ORDER BY analyzed_at DESC NULLS LAST, model_used`, [id])).rows.map((r) => ({
    model_used: r.model_used, source: audioSourceFor(r.model_used),
    subgenre: r.inferred_subgenre, parent: getParentGenre(r.inferred_subgenre),
    secondary: r.inferred_secondary_genre, confidence: r.genre_confidence,
    rationale: r.genre_rationale, summary: r.sonic_summary,
  }));
  const videos = (await db.query(
    `SELECT yv.id, yv.youtube_id, yv.video_title, yv.video_type, yv.is_primary,
            (yv.id = s.audio_video_id OR (s.audio_video_id IS NULL AND yv.is_primary)) AS is_audio_source
     FROM youtube_videos yv JOIN songs s ON s.id = yv.song_id
     WHERE yv.song_id=$1 ORDER BY yv.is_primary DESC, yv.id`, [id])).rows;
  const lyricsRow = (await db.query(
    `SELECT lyrics, source_url, translation, junk_kind FROM song_lyrics WHERE song_id=$1`, [id])).rows[0] || null;
  const processing = await getProcessing(db, id);
  const analysed = (await db.query(
    `SELECT 1 FROM song_lyric_analysis WHERE song_id=$1`,
    [id])).rows.length > 0;
  const analysisObj = analysed ? await getSongAnalysis(db, id) : null;
  // The curator's view of the song's audio analysis: samples shown regardless of the approval gate (that is
  // the point of reviewing them), plus the run's status and model. Null when the song has no audio row at all.
  const audio = await audioAnalysis.getAdminAudio(db, id);

  const cover = hasArt(s.album_images);
  const play_link = !!((s.spotify_url && !s.spotify_dormant) || s.bandcamp_url || s.soundcloud_url || videos.length > 0);
  return {
    id: s.id, title: s.title, status: s.status, published: s.published, featured: s.featured, language: s.language, no_video_display: s.no_video_display,
    spotify_dormant: s.spotify_dormant,
    genre: (s.genre && s.genre.trim()) || null, parent_genre: s.parent_genre || null,
    genre_source: (s.genre && s.genre.trim()) ? (s.genre_source || 'song') : null,
    artist_genre: artistGenre ? { value: artistGenre.genre, artist: artistGenre.name } : null,
    audio_genres: audioGenres,
    spotify_id: s.spotify_id, spotify_url: s.spotify_url, bandcamp_url: s.bandcamp_url, soundcloud_url: s.soundcloud_url,
    lyrics_status: s.lyrics_status, lyrics_url: s.lyrics_url, lyrics_source: s.lyrics_source,
    lyrics_highlights: s.lyrics_highlights, status_notes: s.status_notes,
    album: { name: s.album_name, images: s.album_images, release_date: s.album_release_date, source: s.album_source },
    artists, videos,
    lyrics: (lyricsRow && lyricsRow.lyrics) ? lyricsRow.lyrics : null,
    lyrics_source_url: lyricsRow ? lyricsRow.source_url : null,
    translation: lyricsRow ? lyricsRow.translation : null,
    junk_kind: lyricsRow ? lyricsRow.junk_kind : null,
    processing, analysed, analysis: analysisObj, audio,
    summaries: await summaries.adminView(db, id),
    language_suggestions: await languageSuggestions(db, id, s.language),
    draft_transcript: await draftTranscript(db, id),
    completeness: { lyrics: !!(lyricsRow && lyricsRow.lyrics && lyricsRow.lyrics.trim() && !lyricsRow.junk_kind), cover, video: videos.length > 0, play_link, analysis: analysed },
  };
}

const LYRICS_STATUSES = ['found', 'not_found', 'not_searched'];

async function assertSong(db, id) {
  if ((await db.query('SELECT 1 FROM songs WHERE id=$1', [id])).rows.length === 0) {
    const e = new Error('song not found'); e.code = 'NOT_FOUND'; throw e;
  }
}
function assertHttp(v, label) {
  if (v != null && v !== '' && !/^https?:\/\//i.test(v)) {
    const e = new Error(`${label} must be an http(s) URL`); e.code = 'BAD_INPUT'; throw e;
  }
}

// language is text[] since migration 009. Accepts an array (the workbench chip
// editor), a legacy semicolon string, or ''/null to clear. Trims, drops blanks,
// dedupes case-insensitively while keeping the curator's chosen casing + order.
function normLanguages(v) {
  if (v === undefined) return undefined;
  if (v === null || v === '') return null;
  const arr = Array.isArray(v) ? v : String(v).split(';');
  const out = [];
  for (const raw of arr) {
    const s = String(raw).trim();
    if (!s) continue;
    if (out.some((k) => k.toLowerCase() === s.toLowerCase())) continue;
    out.push(s);
  }
  return out.length ? out : null;
}

// The song's own genre. '' / null clears it (the song then falls back to its artist's genre). A named genre is
// lower-cased like the public filter reads it, and parent_genre is derived: a parent genre is its own parent,
// a known sub-genre maps up, anything else files under 'other' (the same rule the public tree uses).
function normGenre(v) {
  if (v === undefined) return undefined;
  const g = v == null ? '' : String(v).trim().toLowerCase();
  if (g.length > 100) { const e = new Error('genre is too long'); e.code = 'BAD_INPUT'; throw e; }
  if (!g) return { genre: null, parent_genre: null };
  return { genre: g, parent_genre: getParentGenre(g) };
}

async function saveDetails(db, id, { title, language, status_notes, genre } = {}) {
  await assertSong(db, id);
  const sets = [], params = [id];
  const add = (col, val) => { if (val !== undefined) { params.push(val === '' ? null : val); sets.push(`${col}=$${params.length}`); } };
  add('title', title); add('language', normLanguages(language)); add('status_notes', status_notes);
  const g = normGenre(genre);
  // A curator write owns the genre: stamp it 'manual' (replacing any audio-inferred source); clearing it clears the source.
  if (g) { add('genre', g.genre); add('parent_genre', g.parent_genre); add('genre_source', g.genre ? 'manual' : null); }
  if (sets.length) await db.query(`UPDATE songs SET ${sets.join(', ')}, updated_at=CURRENT_TIMESTAMP WHERE id=$1`, params);
  return getWorkbench(db, id);
}

// Choose where the song's genre comes from. The server reads the genre itself; the client only names the source:
//   artist - copy the artist's genre (stamped spotify_artist)
//   audio  - copy the audio-inferred genre of `model` (stamped from the model: audio_gemini / audio_local_mir)
//   keep   - confirm what the site already shows: a song genre is stamped manual (untouched); an inherited artist
//            genre is written to the song (spotify_artist). Either way the song stops being a conflict.
// parent_genre is always derived from the shared hierarchy, as for any curator save.
async function chooseGenre(db, id, { source, model } = {}) {
  await assertSong(db, id);
  const bad = (msg) => { const e = new Error(msg); e.code = 'BAD_INPUT'; throw e; };
  const artistGenre = async () => (await db.query(`SELECT ${ARTIST_GENRE_SQL} AS g FROM songs s WHERE s.id=$1`, [id])).rows[0].g;
  const write = (genre, stamp) => {
    const g = normGenre(genre);
    return db.query(
      `UPDATE songs SET genre=$2, parent_genre=$3, genre_source=$4, updated_at=CURRENT_TIMESTAMP WHERE id=$1`,
      [id, g.genre, g.parent_genre, stamp]);
  };
  if (source === 'artist') {
    const g = await artistGenre();
    if (!g) bad("this song's artist has no genre");
    await write(g, 'spotify_artist');
  } else if (source === 'audio') {
    const row = (await db.query(
      `SELECT inferred_subgenre FROM song_audio_analysis
        WHERE song_id=$1 AND model_used=$2 AND audio_status='OK' AND inferred_subgenre IS NOT NULL`,
      [id, String(model || '')])).rows[0];
    if (!row) bad('no usable audio genre for that model');
    const stamp = audioSourceFor(model);
    if (!stamp) bad('unrecognised audio model');
    await write(row.inferred_subgenre, stamp);
  } else if (source === 'keep') {
    const own = (await db.query(`SELECT ${SONG_GENRE_SQL} AS g FROM songs s WHERE s.id=$1`, [id])).rows[0].g;
    if (own) {
      await db.query(`UPDATE songs SET genre_source='manual', updated_at=CURRENT_TIMESTAMP WHERE id=$1`, [id]);
    } else {
      const g = await artistGenre();
      if (!g) bad('this song has no genre to keep');
      await write(g, 'spotify_artist');
    }
  } else {
    bad('source must be artist, audio or keep');
  }
  return getWorkbench(db, id);
}

// Take the song's language from the analysis project's detection. The client only names the source ('analysis' = the
// lyric analysis, 'transcript' = the audio transcript); the server reads the languages itself and replaces
// songs.language. Nothing else on the song changes.
async function chooseLanguage(db, id, { source } = {}) {
  await assertSong(db, id);
  const pick = (await languageSuggestions(db, id, null)).find((o) => o.source === source);
  if (!pick) {
    const e = new Error(['analysis', 'transcript'].includes(source) ? 'no detected language from that source' : 'source must be analysis or transcript');
    e.code = 'BAD_INPUT'; throw e;
  }
  await db.query(`UPDATE songs SET language=$2, updated_at=CURRENT_TIMESTAMP WHERE id=$1`, [id, normLanguages(pick.languages)]);
  return getWorkbench(db, id);
}

// ---- Language review: bulk confirmation of detected languages for live songs that have none ----
// One row per live song with an empty language and a detected-language suggestion (lyric analysis first, else the OK audio
// transcript, the same order as languageSuggestions). Only names, languages, source and confidence leave the database;
// never lyric or transcript text. The tier is languageTiers.tierOf.
const REVIEW_BASE = `
  FROM songs s
  LEFT JOIN LATERAL (SELECT sla.detected_languages AS langs, sla.language_confidence AS conf FROM song_lyric_analysis sla
        WHERE sla.song_id = s.id AND cardinality(sla.detected_languages) > 0
        ORDER BY sla.analyzed_at DESC NULLS LAST LIMIT 1) an ON TRUE
  LEFT JOIN LATERAL (SELECT sat.detected_languages AS langs, sat.confidence AS conf FROM song_audio_transcripts sat
        WHERE sat.song_id = s.id AND sat.status = 'OK' AND cardinality(sat.detected_languages) > 0 LIMIT 1) tr ON TRUE
 WHERE s.status = 'included' AND s.published AND (s.language IS NULL OR cardinality(s.language) = 0)`;

async function languageReviewRows(db, { tier } = {}) {
  const want = languageTiers.TIERS.includes(tier) ? tier : 'english';
  const r = await db.query(
    `SELECT s.id, s.title,
            (SELECT a.name FROM song_artists sa JOIN artists a ON a.id = sa.artist_id WHERE sa.song_id = s.id ORDER BY sa.id LIMIT 1) AS artist,
            (SELECT yv.youtube_id FROM youtube_videos yv WHERE yv.song_id = s.id
              ORDER BY (yv.id = s.audio_video_id) DESC NULLS LAST, yv.is_primary DESC, yv.id LIMIT 1) AS youtube_id,
            COALESCE(an.langs, tr.langs) AS languages,
            CASE WHEN an.langs IS NOT NULL THEN 'analysis' ELSE 'transcript' END AS source,
            CASE WHEN an.langs IS NOT NULL THEN an.conf ELSE tr.conf END AS confidence
     ${REVIEW_BASE} AND COALESCE(an.langs, tr.langs) IS NOT NULL
     ORDER BY s.title, s.id`);
  return r.rows
    .map((x) => ({ id: x.id, title: x.title, artist: x.artist, languages: x.languages, youtube_id: x.youtube_id, source: x.source, confidence: x.confidence,
      tier: languageTiers.tierOf({ languages: x.languages, confidence: x.confidence, source: x.source }) }))
    .filter((x) => x.tier === want);
}

async function languageReviewCounts(db) {
  const counts = { english: 0, other: 0, low: 0, none: 0 };
  for (const t of languageTiers.TIERS) counts[t] = (await languageReviewRows(db, { tier: t })).length;
  counts.none = Number((await db.query(`SELECT count(*)::int AS n ${REVIEW_BASE} AND COALESCE(an.langs, tr.langs) IS NULL`)).rows[0].n);
  return counts;
}

// Save the first suggestion for each named song. The client names only song ids; the server re-reads the suggestion and
// writes it through normLanguages, exactly what chooseLanguage writes. One transaction per song with the row locked, so a
// second or racing save writes nothing.
async function saveOneLanguage(db, item) {
  const id = item && typeof item === 'object' ? item.songId : undefined;
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0 || id > 2147483647) return { reason: 'not_found' };
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const s = (await client.query(`SELECT id, status, published, language FROM songs WHERE id = $1 FOR UPDATE`, [id])).rows[0];
    if (!s) { await client.query('ROLLBACK'); return { reason: 'not_found' }; }
    if (s.status !== 'included' || !s.published) { await client.query('ROLLBACK'); return { reason: 'not_live' }; }
    if (Array.isArray(s.language) && s.language.length > 0) { await client.query('ROLLBACK'); return { reason: 'has_language' }; }
    const pick = (await languageSuggestions(client, id, null))[0];
    if (!pick) { await client.query('ROLLBACK'); return { reason: 'no_suggestion' }; }
    await client.query(`UPDATE songs SET language=$2, updated_at=CURRENT_TIMESTAMP WHERE id=$1`, [id, normLanguages(pick.languages)]);
    await client.query('COMMIT');
    return { saved: true };
  } catch (e) {
    try { await client.query('ROLLBACK'); } catch { /* report the original error */ }
    throw e;
  } finally {
    client.release();
  }
}

async function saveLanguageChoices(db, items) {
  if (!Array.isArray(items) || items.length > languageTiers.MAX_LANGUAGE_SAVES) {
    const e = new Error(`send an array of at most ${languageTiers.MAX_LANGUAGE_SAVES} songs`); e.code = 'BAD_INPUT'; throw e;
  }
  let saved = 0;
  const skipped = [];
  for (const item of items) {
    const r = await saveOneLanguage(db, item);
    if (r.saved) saved += 1;
    else skipped.push({ songId: item && typeof item === 'object' ? item.songId : null, reason: r.reason });
  }
  return { saved, skipped };
}

// Reject (true) or restore (false) the song's AI draft transcript. A missing or non-boolean value is refused: it must be said
// out loud. Rejecting stamps the song, so the draft leaves the Check transcripts rail and the workbench; the song stays in
// Needs lyrics. A newer transcript from the analysis project is a new draft and shows again.
async function setDraftRejected(db, id, { rejected } = {}) {
  await assertSong(db, id);
  if (rejected !== true && rejected !== false) {
    const e = new Error('rejected must be true or false'); e.code = 'BAD_INPUT'; throw e;
  }
  await db.query(`UPDATE songs SET transcript_rejected_at = ${rejected ? 'CURRENT_TIMESTAMP' : 'NULL'}, updated_at=CURRENT_TIMESTAMP WHERE id=$1`, [id]);
  return getWorkbench(db, id);
}

// Counts of genre-conflicts by (genre the site shows -> audio genre) parent pair, biggest first, so the curator
// can work through one kind of disagreement at a time.
async function genreConflictPairs(db) {
  const r = await db.query(`
    SELECT ${EXISTING_PARENT_SQL} AS "from", ${AUDIO_PARENT_SQL} AS "to", COUNT(*)::int AS count
      FROM songs s WHERE (${queueWhere('genre-conflicts')})
     GROUP BY 1, 2 ORDER BY count DESC, "from", "to"`);
  return r.rows;
}

const NO_VIDEO_DISPLAYS = ['hide', 'cover'];

// "No video available": the curator has looked and there is none. Only valid while the song has no
// videos; display null clears the mark. The song page reads it (hide the section / show the cover).
async function setNoVideo(db, id, { display } = {}) {
  await assertSong(db, id);
  if (display != null && !NO_VIDEO_DISPLAYS.includes(display)) {
    const e = new Error('display must be hide, cover or null'); e.code = 'BAD_INPUT'; throw e;
  }
  if (display != null && (await db.query('SELECT 1 FROM youtube_videos WHERE song_id=$1 LIMIT 1', [id])).rows.length) {
    const e = new Error('song already has a video'); e.code = 'BAD_INPUT'; throw e;
  }
  await db.query('UPDATE songs SET no_video_display=$2, updated_at=CURRENT_TIMESTAMP WHERE id=$1', [id, display ?? null]);
  return getWorkbench(db, id);
}

// The curator's per-song decision on audio samples: true = show them on the song page, false = reviewed and kept
// hidden, null = back to unreviewed (so the song returns to Needs sample approval). Anything else is rejected, and
// a missing value is NOT treated as "unreview": clearing a decision has to be said out loud.
async function setAudioSamples(db, id, { show } = {}) {
  await assertSong(db, id);
  if (show !== true && show !== false && show !== null) {
    const e = new Error('show must be true, false or null'); e.code = 'BAD_INPUT'; throw e;
  }
  await db.query('UPDATE songs SET show_audio_samples=$2, updated_at=CURRENT_TIMESTAMP WHERE id=$1', [id, show]);
  return getWorkbench(db, id);
}

// The curator's decision on one side of the AI "In short" summaries (lyrics | sound): save their own wording, keep the AI
// text as it is, or revert to undecided. The AI text is read server-side; the client only names a side, an action and text.
async function setSummary(db, id, body = {}) {
  await assertSong(db, id);
  await summaries.write(db, id, body);
  return getWorkbench(db, id);
}

// The curator names the source of one audio sample (type + timestamp exactly as the analysis wrote them), kept in the
// web-owned song_sample_sources (the analysis table is never written). A blank source clears; clearing skips the
// "sample exists" check so a saved source orphaned by an analysis re-run can still be removed.
const MAX_SAMPLE_SOURCE = 200;
async function setSampleSource(db, id, { type, timestamp, source } = {}) {
  await assertSong(db, id);
  const bad = (msg) => { const e = new Error(msg); e.code = 'BAD_INPUT'; return e; };
  if (typeof type !== 'string' || !type || typeof timestamp !== 'string' || !timestamp) throw bad('type and timestamp are required');
  if (typeof source !== 'string') throw bad('source must be a string');
  const name = source.trim();
  if (!name) {
    await db.query('DELETE FROM song_sample_sources WHERE song_id=$1 AND sample_type=$2 AND timestamp=$3', [id, type, timestamp]);
    return getWorkbench(db, id);
  }
  if (name.length > MAX_SAMPLE_SOURCE) throw bad(`source must be at most ${MAX_SAMPLE_SOURCE} characters`);
  const admin = await audioAnalysis.getAdminAudio(db, id);
  const items = (admin && admin.samples && admin.samples.items) || [];
  if (!items.some((i) => i.type === type && i.timestamp === timestamp)) throw bad('no such sample on this song');
  await db.query(
    `INSERT INTO song_sample_sources (song_id, sample_type, timestamp, source) VALUES ($1,$2,$3,$4)
     ON CONFLICT (song_id, sample_type, timestamp) DO UPDATE SET source = EXCLUDED.source, updated_at = CURRENT_TIMESTAMP`,
    [id, type, timestamp, name]);
  return getWorkbench(db, id);
}

async function saveLyrics(db, id, { lyrics, source_url, translation, lyrics_status, lyrics_url, lyrics_source } = {}) {
  await assertSong(db, id);
  if (lyrics_status != null && !LYRICS_STATUSES.includes(lyrics_status)) {
    const e = new Error('invalid lyrics_status'); e.code = 'BAD_INPUT'; throw e;
  }
  // NULL param = "not provided" → COALESCE keeps the stored value; an empty
  // string is an explicit clear. Never overwrite source_url/translation just
  // because a lyrics-text save omitted them.
  // Was the stored text blank (a cleared row) before this save? Real text over it must not revive the old analysis.
  const priorBlank = lyrics !== undefined
    && !!(await db.query(`SELECT 1 FROM song_lyrics WHERE song_id=$1 AND btrim(lyrics) = ''`, [id])).rows.length;
  const srcParam = source_url === undefined ? null : source_url;
  const transParam = translation === undefined ? null : translation;
  if (lyrics !== undefined) {
    if (lyrics == null || lyrics === '') {
      // Clearing the lyrics text keeps the row so source_url + translation
      // survive (curator decision 2026-07-20); only blank the lyrics column.
      // song_lyrics.lyrics is TEXT NOT NULL (migration 001) and this task makes
      // no schema change, so the "no lyrics" sentinel is '' rather than NULL —
      // every has-lyrics check below and in getWorkbench() treats '' the same
      // as NULL (IS NOT NULL AND btrim(...) <> '' / a truthiness check), so the
      // externally-visible "has lyrics" semantics are unaffected.
      await db.query(
        `UPDATE song_lyrics SET lyrics='',
           source_url  = COALESCE($2, source_url),
           translation = COALESCE($3, translation)
         WHERE song_id=$1`, [id, srcParam, transParam]);
    } else {
      await db.query(`
        INSERT INTO song_lyrics (song_id, lyrics, source_url, translation)
        VALUES ($1,$2,$3,$4)
        ON CONFLICT (song_id) DO UPDATE SET
          lyrics=EXCLUDED.lyrics,
          source_url  = COALESCE($3, song_lyrics.source_url),
          translation = COALESCE($4, song_lyrics.translation)`,
        [id, lyrics, srcParam, transParam]);
    }
  } else if (translation !== undefined || source_url !== undefined) {
    await db.query(`
      UPDATE song_lyrics SET
        translation = COALESCE($2, translation),
        source_url  = COALESCE($3, source_url)
      WHERE song_id=$1`,
      [id, transParam, srcParam]);
  }
  if (lyrics !== undefined) await junkLyrics.recheck(db, id, { wasBlank: priorBlank });
  const hasNewLyrics = typeof lyrics === 'string' && lyrics.trim() !== '';
  let priorPark = null;
  if (hasNewLyrics) {
    priorPark = (await db.query(`SELECT park_reason FROM song_processing WHERE song_id=$1`, [id])).rows[0]?.park_reason || null;
  }
  const sets = [], params = [id];
  const add = (col, val) => { if (val !== undefined) { params.push(val === '' ? null : val); sets.push(`${col}=$${params.length}`); } };
  // Adding real lyrics means they were found; an explicit status from the caller wins.
  add('lyrics_status', hasNewLyrics && lyrics_status === undefined ? 'found' : lyrics_status);
  add('lyrics_url', lyrics_url);
  // Transcribed-by-ear songs get a plain label, but only when the caller named no source.
  const autoSource = hasNewLyrics && priorPark === 'needs_transcription' && lyrics_source === undefined
    ? 'Transcribed by curator' : lyrics_source;
  add('lyrics_source', autoSource);
  if (sets.length) await db.query(`UPDATE songs SET ${sets.join(', ')}, updated_at=CURRENT_TIMESTAMP WHERE id=$1`, params);
  if (hasNewLyrics && priorPark) {
    await db.query(`UPDATE song_processing SET park_reason=NULL, updated_at=CURRENT_TIMESTAMP WHERE song_id=$1`, [id]);
  }
  return getWorkbench(db, id);
}

async function setFeatured(db, id, featured) {
  await assertSong(db, id);
  const r = await db.query(
    `UPDATE songs SET featured=$2, updated_at=CURRENT_TIMESTAMP WHERE id=$1
     RETURNING id, title, featured`, [id, !!featured]);
  return r.rows[0];
}

async function saveHighlights(db, id, { lyrics_highlights } = {}) {
  await assertSong(db, id);
  await db.query(`UPDATE songs SET lyrics_highlights=$2, updated_at=CURRENT_TIMESTAMP WHERE id=$1`,
    [id, lyrics_highlights || null]);
  return getWorkbench(db, id);
}

async function saveLinks(db, id, { spotify_url, bandcamp_url, soundcloud_url, spotify_dormant } = {}) {
  await assertSong(db, id);
  if (spotify_dormant !== undefined && typeof spotify_dormant !== 'boolean') {
    const e = new Error('spotify_dormant must be true or false'); e.code = 'BAD_INPUT'; throw e;
  }
  assertHttp(spotify_url, 'spotify_url'); assertHttp(bandcamp_url, 'bandcamp_url'); assertHttp(soundcloud_url, 'soundcloud_url');
  const sets = [], params = [id];
  const add = (col, val) => { if (val !== undefined) { params.push(val === '' ? null : val); sets.push(`${col}=$${params.length}`); } };
  add('spotify_url', spotify_url); add('bandcamp_url', bandcamp_url); add('soundcloud_url', soundcloud_url);
  if (spotify_dormant !== undefined) { params.push(spotify_dormant); sets.push(`spotify_dormant=$${params.length}`); }
  if (sets.length) await db.query(`UPDATE songs SET ${sets.join(', ')}, updated_at=CURRENT_TIMESTAMP WHERE id=$1`, params);
  return getWorkbench(db, id);
}

async function setCover(db, id, { cover_url } = {}) {
  await assertSong(db, id);
  if (!cover_url || !/^https?:\/\//i.test(cover_url)) {
    const e = new Error('cover_url must be an http(s) URL'); e.code = 'BAD_INPUT'; throw e;
  }
  const images = JSON.stringify([{ url: cover_url }]);
  const song = (await db.query('SELECT album_id, title FROM songs WHERE id=$1', [id])).rows[0];
  if (song.album_id) {
    await db.query('UPDATE albums SET images=$2 WHERE id=$1', [song.album_id, images]);
  } else {
    const album = (await db.query(
      `INSERT INTO albums (name, images, data_source) VALUES ($1, $2, 'manual') RETURNING id`,
      [song.title || 'Untitled', images])).rows[0];
    await db.query('UPDATE songs SET album_id=$2, updated_at=CURRENT_TIMESTAMP WHERE id=$1', [id, album.id]);
  }
  return getWorkbench(db, id);
}

// Album name and release date for a song with no Spotify album. Only manual albums are written:
// a Spotify-owned album is refused, so Spotify data is never overwritten. An omitted field is left
// alone; '' clears the date. A song with no album gets a manual one (named for the song, as setCover does).
async function saveAlbum(db, id, { name, release_date } = {}) {
  await assertSong(db, id);
  if (name !== undefined && !String(name).trim()) {
    const e = new Error('album name cannot be blank'); e.code = 'BAD_INPUT'; throw e;
  }
  let date;
  if (release_date !== undefined) {
    date = release_date === null || release_date === '' ? null : String(release_date).trim();
    if (date !== null) {
      const d = new Date(`${date}T00:00:00Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== date) {
        const e = new Error('release_date must be a real date as YYYY-MM-DD'); e.code = 'BAD_INPUT'; throw e;
      }
    }
  }
  const song = (await db.query(
    `SELECT s.album_id, s.title, al.data_source FROM songs s LEFT JOIN albums al ON al.id=s.album_id WHERE s.id=$1`, [id])).rows[0];
  if (song.album_id) {
    if (song.data_source !== 'manual') {
      const e = new Error('this album comes from Spotify and cannot be edited'); e.code = 'BAD_INPUT'; throw e;
    }
    const sets = [], params = [song.album_id];
    if (name !== undefined) { params.push(String(name).trim()); sets.push(`name=$${params.length}`); }
    if (date !== undefined) { params.push(date); sets.push(`release_date=$${params.length}`); }
    if (sets.length) await db.query(`UPDATE albums SET ${sets.join(', ')} WHERE id=$1`, params);
  } else {
    const made = (await db.query(
      `INSERT INTO albums (name, release_date, data_source) VALUES ($1, $2, 'manual') RETURNING id`,
      [name !== undefined ? String(name).trim() : (song.title || 'Untitled'), date === undefined ? null : date])).rows[0];
    await db.query('UPDATE songs SET album_id=$2, updated_at=CURRENT_TIMESTAMP WHERE id=$1', [id, made.id]);
  }
  return getWorkbench(db, id);
}

async function quickCapture(db, { title, artist } = {}) {
  const t = (title || '').trim();
  const a = (artist || '').trim();
  if (!t || !a) { const e = new Error('title and artist are required'); e.code = 'BAD_INPUT'; throw e; }
  const song = (await db.query(
    `INSERT INTO songs (title, status, published, data_source, created_at)
     VALUES ($1, 'pending', false, 'manual', CURRENT_TIMESTAMP) RETURNING id`, [t])).rows[0];
  let art = (await db.query(
    `SELECT id FROM artists WHERE LOWER(name)=LOWER($1) ORDER BY (data_source='manual') DESC, id LIMIT 1`, [a])).rows[0];
  if (!art) {
    art = (await db.query(
      `INSERT INTO artists (name, data_source, created_at) VALUES ($1,'manual',CURRENT_TIMESTAMP) RETURNING id`, [a])).rows[0];
  }
  await db.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [song.id, art.id]);
  return { id: song.id };
}

module.exports = { PARK_REASONS, QUEUE_NAMES, LYRICS_STATUSES, HAS_LYRICS_SQL, TRANSCRIPT_TIERS,
  getProcessing, setProcessing, listCurationQueue, queueCounts, catalogueStats, recentlyEdited, getWorkbench, hasArt,
  saveDetails, saveLyrics, saveHighlights, saveLinks, saveAlbum, setCover, setNoVideo, setAudioSamples, setDraftRejected, setSampleSource, setSummary, quickCapture, setFeatured, listLanguages,
  chooseGenre, chooseLanguage, genreConflictPairs, audioSourceFor,
  languageReviewRows, languageReviewCounts, saveLanguageChoices };
