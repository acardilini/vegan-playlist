// The Explore > Data payload: every live song with only the fields the charts use, in ONE response
// (the pattern of explore.mapPayload), so filters and charts update client-side with no round trips.
// Read-only. Lyric fields come only through analysis.LATEST_ANALYSIS (junk/stale gates), sound fields only
// through audioAnalysis.LATEST_AUDIO, scalar codes are gated by the codebook. Nothing here may touch lyric
// or transcript text, audio samples, or say where a genre came from.
const analysis = require('./analysis');
const audioAnalysis = require('./audioAnalysis');
const codebook = require('./metadataCodebook');
const acoustic = require('./acousticCodebook');
const genres = require('./genres');
const { getParentGenre } = require('../utils/genreMapping');
const datasetGroups = require('./datasetGroups');

const CACHE_MS = 60 * 1000;
const RETRY_MS = 10 * 1000; // after a failed rebuild, serve the last good copy this long before trying again

function titleCase(s) {
  return String(s).replace(/(^|[ -])([a-z])/g, (m, sep, c) => sep + c.toUpperCase());
}

// Valid taxonomy codes of a jsonb [{code, evidence}] column, in listed order, deduped. Codes only:
// the evidence string is never read here. `column` is the DB column (themes / advocacy / moral_frames).
function validCodes(rows, column) {
  const known = analysis.SUBDIM[column];
  const out = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    const code = row && row.code;
    if (code && known.has(code) && !out.includes(code)) out.push(code);
  }
  return out;
}

// A code list with repeats removed, first occurrence kept (cleanSelection does not dedupe).
function uniq(arr) { return [...new Set(arr)]; }

// Headline counts and the year range of the songs in the payload ([null, null] when none is dated).
function buildMeta(songs) {
  const years = songs.map(s => s.y).filter(y => y != null);
  return {
    total: songs.length,
    audio: songs.filter(s => s.ha).length,
    lyric: songs.filter(s => s.hl).length,
    both: songs.filter(s => s.ha && s.hl).length,
    years: years.length ? [Math.min(...years), Math.max(...years)] : [null, null],
  };
}

async function buildDataset(db) {
  const r = await db.query(
    `SELECT s.id,
            s.title,
            (SELECT ARRAY_AGG(a.name ORDER BY sa.id)
               FROM song_artists sa JOIN artists a ON a.id = sa.artist_id
              WHERE sa.song_id = s.id) AS artists,
            EXTRACT(YEAR FROM al.release_date)::int AS year,
            ${genres.EFFECTIVE_GENRE_SUBQUERY} AS catalogue_genre,
            sau.song_id IS NOT NULL AS has_audio,
            sau.inferred_parent_genre AS audio_genre,
            sla.song_id IS NOT NULL AS has_lyric,
            sla.lyrical_tone,
            sla.themes, sla.advocacy, sla.moral_frames, sla.emotions, sla.target_audience,
            sau.vocal_style, sau.tempo_bpm, sau.tempo_stability, sau.loudness_lufs,
            sau.sonic_intensity, sau.production_texture, sau.musical_mood,
            sla.perspective, sla.topics
       FROM songs s
       LEFT JOIN albums al ON al.id = s.album_id
       LEFT JOIN ${analysis.LATEST_ANALYSIS} sla ON sla.song_id = s.id
       LEFT JOIN ${audioAnalysis.LATEST_AUDIO} sau ON sau.song_id = s.id
      WHERE s.status = 'included' AND s.published = true
      ORDER BY s.id`);

  const themes = datasetGroups.themeGroups(analysis.taxonomy);
  const toneLabels = {};
  const genreLabels = {};
  const labels = { aud: {}, frm: {}, act: {}, emo: {}, avoc: {}, thm: {}, persp: {}, tgt: {}, amood: {}, aint: {}, atex: {} };
  const songs = r.rows.map(row => {
    const g = getParentGenre(row.catalogue_genre) || getParentGenre(row.audio_genre) || null;
    const [tone] = codebook.cleanSelection('lyrical_tone', row.lyrical_tone);
    if (g) genreLabels[g] = titleCase(g);
    if (tone) toneLabels[tone] = codebook.codeLabel('lyrical_tone', tone);

    // Every field is the song's full code list after gating (listed order, repeats removed); aud stays the first code.
    const thm = validCodes(row.themes, 'themes');
    const frm = validCodes(row.moral_frames, 'moral_frames');
    const act = validCodes(row.advocacy, 'advocacy');
    const emo = uniq(codebook.cleanSelection('emotions', row.emotions));
    const [aud = null] = codebook.cleanSelection('target_audience', row.target_audience);
    const avoc = uniq(acoustic.cleanSelection('vocal_style', row.vocal_style));
    const tgt = validCodes(row.topics, 'topics');
    const [persp = null] = codebook.cleanSelection('perspective', row.perspective);
    const [aint = null] = acoustic.cleanSelection('sonic_intensity', row.sonic_intensity);
    const [atex = null] = acoustic.cleanSelection('production_texture', row.production_texture);
    const amood = uniq(acoustic.cleanSelection('musical_mood', row.musical_mood));
    for (const c of thm) labels.thm[c] = analysis.label('themes', c);
    for (const c of tgt) labels.tgt[c] = analysis.label('topics', c);
    if (persp) labels.persp[persp] = codebook.codeLabel('perspective', persp);
    if (aint) labels.aint[aint] = acoustic.codeLabel('sonic_intensity', aint);
    if (atex) labels.atex[atex] = acoustic.codeLabel('production_texture', atex);
    for (const c of amood) labels.amood[c] = acoustic.codeLabel('musical_mood', c);
    for (const c of frm) labels.frm[c] = analysis.label('moral_frames', c);
    for (const c of act) labels.act[c] = analysis.label('advocacy', c);
    for (const c of emo) labels.emo[c] = codebook.codeLabel('emotions', c);
    if (aud) labels.aud[aud] = codebook.codeLabel('target_audience', aud);
    for (const c of avoc) labels.avoc[c] = acoustic.codeLabel('vocal_style', c);

    return {
      id: row.id,
      t: row.title,
      a: (row.artists || []).join(', '),
      y: row.year,
      g,
      ha: row.has_audio,
      hl: row.has_lyric,
      // Measures of the OK audio row; an unmetered song has no tempo to speak of.
      bpm: row.tempo_bpm != null && row.tempo_stability !== 'UNMETERED' ? Math.round(Number(row.tempo_bpm)) : null,
      lufs: row.loudness_lufs != null ? Math.round(Number(row.loudness_lufs) * 100) / 100 : null,
      aint, atex, amood,
      persp,
      tone: tone || null,
      aud, frm, act, emo, avoc, thm, tgt,
    };
  });

  return {
    songs,
    meta: buildMeta(songs),
    labels: {
      genres: genreLabels, tone: toneLabels, ...labels,
      // Static lens groupings from the taxonomy (not from the songs): which bubble group a target sits in, and which
      // taxonomy family a theme belongs to.
      target_groups: datasetGroups.targetGroups(analysis.taxonomy),
      target_group_names: { ...datasetGroups.ANIMAL_GROUPS, ...datasetGroups.INDUSTRY_GROUPS },
      thm_group: themes.groups,
      thm_group_names: themes.names,
    },
    coverage: {
      live: songs.length,
      dated: songs.filter(s => s.y != null).length,
      genre: songs.filter(s => s.g).length,
      audio: songs.filter(s => s.ha).length,
      lyric: songs.filter(s => s.hl).length,
    },
  };
}

let cached = null;
let cacheUntil = 0;
let inflight = null;

// 60 s cache with one shared in-flight build and stale-if-error: a failed rebuild keeps serving the last good payload
// (retrying after 10 s); only a cold failure rejects. `now`, `log` and `build` are injectable for the tests.
async function getDataset(db, { now = Date.now, log = console.warn, build = buildDataset } = {}) {
  if (cached && now() < cacheUntil) return cached;
  if (inflight) return inflight;
  inflight = (async () => {
    const t = now();
    try {
      cached = await build(db);
      cacheUntil = t + CACHE_MS;
      return cached;
    } catch (err) {
      if (cached) {
        log(`dataset: rebuild failed (${err.code || err.name}), serving the last good payload`);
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

module.exports = { buildDataset, buildMeta, getDataset, _clearCache };
