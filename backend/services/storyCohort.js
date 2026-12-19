// The live songs behind Data Story 1 ("Who do we hear from?"): one read of every published song's latest lyric coding
// and latest OK audio row, plus the pure count / share / median functions that the story's tokens and charts share, so
// the prose and the pictures cannot disagree. Read-only; no free text of any kind is read, only codes, titles and
// numbers. A group with fewer than MIN_N songs on the basis a figure needs is never quoted: the function answers null.
const analysis = require('./analysis');
const audioAnalysis = require('./audioAnalysis');
const metadata = require('./metadataCodebook');
const acoustic = require('./acousticCodebook');
const genres = require('./genres');
const { getParentGenre } = require('../utils/genreMapping');

const MIN_N = 10;

// basis: which songs a dimension is read for. 'lyric' = a publicly visible coding pass, 'sound' = an OK audio row.
const COHORT_DIMS = new Map([
  ['perspective', { basis: 'lyric', codes: (s) => (s.persp ? [s.persp] : []) }],
  ['lyrical_tone', { basis: 'lyric', codes: (s) => (s.tone ? [s.tone] : []) }],
  ['emotions', { basis: 'lyric', codes: (s) => s.emo }],
  ['advocacy', { basis: 'lyric', codes: (s) => s.adv }],
  ['vocal_style', { basis: 'sound', codes: (s) => s.vocals }],
]);

function dimOf(dim) {
  const d = COHORT_DIMS.get(dim);
  if (!d) throw new Error(`Unknown cohort dimension "${dim}"`);
  return d;
}

const uniq = (list) => [...new Set(list)];

// Taxonomy codes of the jsonb [{code, evidence}] advocacy column, listed order, deduped. Codes only: evidence is never read.
function advocacyCodes(rows) {
  const known = analysis.SUBDIM.advocacy;
  return uniq((Array.isArray(rows) ? rows : []).map((r) => r && r.code).filter((c) => typeof c === 'string' && known.has(c)));
}

async function loadCohort(db, { songIds } = {}) {
  const params = [];
  let only = '';
  if (Array.isArray(songIds)) { params.push(songIds); only = 'AND s.id = ANY($1::int[])'; }
  const r = await db.query(
    `SELECT s.id, s.title,
            (SELECT string_agg(a.name, ', ' ORDER BY sa.id)
               FROM song_artists sa JOIN artists a ON a.id = sa.artist_id WHERE sa.song_id = s.id) AS artists,
            EXTRACT(YEAR FROM al.release_date)::int AS year,
            ${genres.EFFECTIVE_GENRE_SUBQUERY} AS catalogue_genre,
            sau.inferred_parent_genre AS audio_genre,
            sla.song_id IS NOT NULL AS has_lyric,
            sla.perspective, sla.lyrical_tone, sla.emotions, sla.advocacy,
            sau.song_id IS NOT NULL AS has_audio,
            sau.vocal_style, sau.tempo_bpm, sau.tempo_stability
       FROM songs s
       LEFT JOIN albums al ON al.id = s.album_id
       LEFT JOIN ${analysis.LATEST_ANALYSIS} sla ON sla.song_id = s.id
       LEFT JOIN ${audioAnalysis.LATEST_AUDIO} sau ON sau.song_id = s.id
      WHERE s.status = 'included' AND s.published = true ${only}
      ORDER BY s.id`, params);

  const labels = { perspective: {}, lyrical_tone: {}, emotions: {}, advocacy: {}, vocal_style: {} };
  const songs = r.rows.map((row) => {
    const [persp = null] = metadata.cleanSelection('perspective', row.perspective);
    const [tone = null] = metadata.cleanSelection('lyrical_tone', row.lyrical_tone);
    const emo = uniq(metadata.cleanSelection('emotions', row.emotions));
    const adv = advocacyCodes(row.advocacy);
    const vocals = uniq(acoustic.cleanSelection('vocal_style', row.vocal_style));
    if (persp) labels.perspective[persp] = metadata.codeLabel('perspective', persp);
    if (tone) labels.lyrical_tone[tone] = metadata.codeLabel('lyrical_tone', tone);
    for (const c of emo) labels.emotions[c] = metadata.codeLabel('emotions', c);
    for (const c of adv) labels.advocacy[c] = analysis.label('advocacy', c);
    for (const c of vocals) labels.vocal_style[c] = acoustic.codeLabel('vocal_style', c);
    const beatless = row.tempo_stability === 'UNMETERED' || row.tempo_bpm == null;
    return {
      id: row.id,
      title: row.title,
      artists: row.artists || '',
      year: row.year,
      genre: getParentGenre(row.catalogue_genre) || getParentGenre(row.audio_genre) || null,
      persp, tone, emo, adv, vocals,
      bpm: beatless ? null : Number(row.tempo_bpm),
      hasLyric: row.has_lyric === true,
      hasAudio: row.has_audio === true,
    };
  });
  return { songs, labels };
}

const basisSongs = (cohort, basis) => cohort.songs.filter((s) => (basis === 'lyric' ? s.hasLyric : s.hasAudio));

// The basis songs of `dim` that carry `code`.
function inGroup(cohort, dim, code, basis) {
  const d = dimOf(dim);
  return basisSongs(cohort, basis || d.basis).filter((s) => d.codes(s).includes(code));
}

const nTotal = (cohort, dim) => basisSongs(cohort, dimOf(dim).basis).length;
const nCode = (cohort, dim, code) => inGroup(cohort, dim, code).length;

function share(cohort, dim, code) {
  const total = nTotal(cohort, dim);
  return total === 0 ? null : nCode(cohort, dim, code) / total;
}

// Of the songs in group (groupDim = groupCode), the share that carry targetCode in targetDim. The denominator is the
// group's songs that have the TARGET's data (lyric or sound), and under MIN_N of them nothing is quoted.
function shareIn(cohort, groupDim, groupCode, targetDim, targetCode) {
  const target = dimOf(targetDim);
  const group = inGroup(cohort, groupDim, groupCode).filter((s) => (target.basis === 'lyric' ? s.hasLyric : s.hasAudio));
  if (group.length < MIN_N) return null;
  return group.filter((s) => target.codes(s).includes(targetCode)).length / group.length;
}

// Integer median of the songs' tempos (round half up); null under MIN_N songs with a measured tempo.
function medianBpm(songs) {
  const v = songs.map((s) => s.bpm).filter((b) => Number.isFinite(b)).sort((a, b) => a - b);
  if (v.length < MIN_N) return null;
  const mid = v.length >> 1;
  const m = v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
  return Math.floor(m + 0.5);
}

const medianIn = (cohort, groupDim, groupCode) => medianBpm(inGroup(cohort, groupDim, groupCode));

module.exports = {
  MIN_N, COHORT_DIMS, loadCohort, basisSongs, inGroup, nTotal, nCode, share, shareIn, medianBpm, medianIn,
};
