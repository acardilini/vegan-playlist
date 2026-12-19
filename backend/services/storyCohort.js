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
  ['targets', { basis: 'lyric', codes: (s) => [...(s.ani || []), ...(s.ind || [])] }],
  ['moral_frames', { basis: 'lyric', codes: (s) => s.frames || [] }],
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

// ---- Named animals and industries (the taxonomy's `targets`, stored in the `topics` column) -----------------------------
// Animals: farmed_domesticated / wild_marine. Industries: exploitative_industries. A systemic actor or anything else is
// neither and is ignored. The story's own four-plus-four worlds are separate from the Data lenses' groupings.
const ANIMAL_SUBS = new Set(['farmed_domesticated', 'wild_marine']);
const ANIMAL_WORLDS = [
  { key: 'farmed', title: 'Farmed Animals' },
  { key: 'companions', title: 'Companion Animals' },
  { key: 'wild_land', title: 'Wild Land' },
  { key: 'ocean', title: 'Ocean & Marine' },
];
const INDUSTRY_WORLDS = [
  { key: 'agriculture', title: 'Farming & Slaughter' },
  { key: 'entertainment', title: 'Hunting, Zoos & Entertainment' },
  { key: 'testing', title: 'Testing & Labs' },
  { key: 'materials', title: 'Fur, Leather & Wool' },
];

function TARGET_KIND(code) {
  const t = analysis.SUBDIM.topics.get(code);
  if (!t) return null;
  if (ANIMAL_SUBS.has(t.sub_dimension)) return 'animal';
  if (t.sub_dimension === 'exploitative_industries') return 'industry';
  return null;
}

function WORLD_OF(code) {
  const kind = TARGET_KIND(code);
  if (!kind) return null;
  const t = analysis.SUBDIM.topics.get(code);
  if (kind === 'industry') return INDUSTRY_WORLDS.some((w) => w.key === t.group) ? t.group : null;
  if (t.group === 'companions') return 'companions';
  if (t.group === 'marine_fish' || t.group === 'marine_mammals') return 'ocean';
  if (t.sub_dimension === 'wild_marine') return 'wild_land';
  return 'farmed';
}

function targetCodes(kind) {
  if (kind !== 'animal' && kind !== 'industry') throw new Error(`Unknown target kind "${kind}"`);
  return [...analysis.SUBDIM.topics.keys()].filter((c) => TARGET_KIND(c) === kind);
}

// Valid codes of one kind from the jsonb [{code, evidence}] topics column. Codes only: evidence is never read.
function targetCodesOf(rows, kind) {
  return uniq((Array.isArray(rows) ? rows : []).map((r) => r && r.code).filter((c) => typeof c === 'string' && TARGET_KIND(c) === kind));
}
function frameCodes(rows) {
  const known = analysis.SUBDIM.moral_frames;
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
            sla.perspective, sla.lyrical_tone, sla.emotions, sla.advocacy, sla.topics, sla.moral_frames,
            sau.song_id IS NOT NULL AS has_audio,
            sau.vocal_style, sau.tempo_bpm, sau.tempo_stability
       FROM songs s
       LEFT JOIN albums al ON al.id = s.album_id
       LEFT JOIN ${analysis.LATEST_ANALYSIS} sla ON sla.song_id = s.id
       LEFT JOIN ${audioAnalysis.LATEST_AUDIO} sau ON sau.song_id = s.id
      WHERE s.status = 'included' AND s.published = true ${only}
      ORDER BY s.id`, params);

  const labels = { perspective: {}, lyrical_tone: {}, emotions: {}, advocacy: {}, targets: {}, moral_frames: {}, vocal_style: {} };
  const songs = r.rows.map((row) => {
    const [persp = null] = metadata.cleanSelection('perspective', row.perspective);
    const [tone = null] = metadata.cleanSelection('lyrical_tone', row.lyrical_tone);
    const emo = uniq(metadata.cleanSelection('emotions', row.emotions));
    const adv = advocacyCodes(row.advocacy);
    const ani = targetCodesOf(row.topics, 'animal');
    const ind = targetCodesOf(row.topics, 'industry');
    const frames = frameCodes(row.moral_frames);
    const focus = ani.length && ind.length ? 'both' : ani.length ? 'animal_only' : ind.length ? 'industry_only' : null;
    const vocals = uniq(acoustic.cleanSelection('vocal_style', row.vocal_style));
    if (persp) labels.perspective[persp] = metadata.codeLabel('perspective', persp);
    if (tone) labels.lyrical_tone[tone] = metadata.codeLabel('lyrical_tone', tone);
    for (const c of emo) labels.emotions[c] = metadata.codeLabel('emotions', c);
    for (const c of adv) labels.advocacy[c] = analysis.label('advocacy', c);
    for (const c of [...ani, ...ind]) labels.targets[c] = analysis.label('topics', c);
    for (const c of frames) labels.moral_frames[c] = analysis.label('moral_frames', c);
    for (const c of vocals) labels.vocal_style[c] = acoustic.codeLabel('vocal_style', c);
    const beatless = row.tempo_stability === 'UNMETERED' || row.tempo_bpm == null;
    return {
      id: row.id,
      title: row.title,
      artists: row.artists || '',
      year: row.year,
      genre: getParentGenre(row.catalogue_genre) || getParentGenre(row.audio_genre) || null,
      persp, tone, emo, adv, frames, ani, ind, focus, vocals,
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

// ---- Focus groups, worlds and pairs ---------------------------------------------------------------------------------
const FOCUS_GROUPS = ['animal_only', 'both', 'industry_only'];

// Songs of a focus group on a basis ('lyric' default, 'sound' = those with an OK audio row too).
function focusSongs(cohort, group, basis = 'lyric') {
  if (!FOCUS_GROUPS.includes(group)) throw new Error(`Unknown focus group "${group}"`);
  return basisSongs(cohort, basis).filter((s) => s.focus === group);
}

// Share of lyric-coded songs naming at least one code of `world`; null with no lyric songs or an unknown world.
function worldShare(cohort, world) {
  const known = ANIMAL_WORLDS.some((w) => w.key === world) || INDUSTRY_WORLDS.some((w) => w.key === world);
  const lyric = basisSongs(cohort, 'lyric');
  if (!known || lyric.length === 0) return null;
  const naming = lyric.filter((s) => [...(s.ani || []), ...(s.ind || [])].some((c) => WORLD_OF(c) === world));
  return naming.length / lyric.length;
}

const pairCount = (cohort, animalCode, industryCode) => basisSongs(cohort, 'lyric')
  .filter((s) => (s.ani || []).includes(animalCode) && (s.ind || []).includes(industryCode)).length;

// Of a focus group's songs that have the dimension's data, the share carrying `code`; null under MIN_N songs.
function shareInFocus(cohort, group, dim, code) {
  const d = dimOf(dim);
  const songs = focusSongs(cohort, group, d.basis);
  if (songs.length < MIN_N) return null;
  return songs.filter((s) => d.codes(s).includes(code)).length / songs.length;
}

module.exports = {
  MIN_N, COHORT_DIMS, loadCohort, basisSongs, inGroup, nTotal, nCode, share, shareIn, medianBpm, medianIn,
  ANIMAL_WORLDS, INDUSTRY_WORLDS, TARGET_KIND, WORLD_OF, targetCodes, FOCUS_GROUPS, focusSongs, worldShare, pairCount, shareInFocus,
};
