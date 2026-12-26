// Analysis-service reads over the shared song_lyric_analysis / taxonomy data.
// Display-only: this service never writes analysis and never touches the lyrics table: it reads only
// song_lyric_flags (derived yes/no facts kept in step with the lyrics by a trigger, migration 032), see NOT_JUNK.
// Functions take `db` (pool or client) first, mirroring services/curation.js.
const taxonomy = require('../data/taxonomy.json');
const codebook = require('./metadataCodebook');
const audioAnalysis = require('./audioAnalysis');
const { curatorText } = require('./summaryOverlay');
const { unpackConstraint, countByCode } = require('./facetSql');

// The site shows each song's latest analysis pass (see LATEST_ANALYSIS below).

// Exactly one row per song: the newest pass (MAX analyzed_at). Drop-in replacement for
// `song_lyric_analysis` in any JOIN — join on song_id, no model filter. model_used DESC is a
// deterministic tiebreak when two passes share an analyzed_at. This is the ONLY place model
// selection happens; the site always shows a song's latest coding.
// Analysis built from junk must not show anywhere publicly (sub-project G). A pass is excluded when the song's
// lyrics are flagged junk (song_lyric_flags.junk_kind), OR when real lyrics later replaced flagged junk and the pass
// is older than that fix (song_lyric_flags.analysis_stale_since): it stays hidden until the analysis project writes a
// newer pass. A song whose lyrics were CLEARED (a blank row) is hidden too: an analysis without lyrics is the
// analysis of text that is gone. Row-level, so a newer pass is picked automatically.
const NOT_JUNK = (songCol, analyzedCol) =>
  `NOT EXISTS (SELECT 1 FROM song_lyric_flags jl WHERE jl.song_id = ${songCol}
     AND (jl.junk_kind IS NOT NULL OR jl.lyrics_blank
          OR jl.analysis_stale_since > COALESCE(${analyzedCol}, '-infinity'::timestamp)))`;

const LATEST_ANALYSIS = `(SELECT DISTINCT ON (song_id) *
   FROM song_lyric_analysis
   WHERE ${NOT_JUNK('song_lyric_analysis.song_id', 'song_lyric_analysis.analyzed_at')}
   ORDER BY song_id, analyzed_at DESC NULLS LAST, model_used DESC)`;

// "Has any analysis at all" — any row exists (a latest row therefore exists). Flagged-junk songs have none.
const hasAnalysisExists = (alias) =>
  `EXISTS (SELECT 1 FROM song_lyric_analysis la WHERE la.song_id = ${alias}.id AND ${NOT_JUNK(`${alias}.id`, 'la.analyzed_at')})`;

// "Real lyrics": a stored, non-blank text that is not flagged junk. The Explore map requires this AND a visible
// analysis, so only songs with real lyrics and a sound analysis are plotted.
const hasRealLyricsExists = (alias) =>
  `EXISTS (SELECT 1 FROM song_lyric_flags rl WHERE rl.song_id = ${alias}.id AND rl.lyrics_present AND rl.junk_kind IS NULL)`;

// "The latest pass carries at least one thematic code" (for the theme-tree caption count).
const hasCodesExists = (alias) =>
  `EXISTS (SELECT 1 FROM ${LATEST_ANALYSIS} la WHERE la.song_id = ${alias}.id AND (
     jsonb_array_length(COALESCE(la.themes,'[]'::jsonb)) > 0
     OR jsonb_array_length(COALESCE(la.topics,'[]'::jsonb)) > 0
     OR jsonb_array_length(COALESCE(la.advocacy,'[]'::jsonb)) > 0
     OR jsonb_array_length(COALESCE(la.moral_frames,'[]'::jsonb)) > 0))`;

// DB column -> taxonomy group key. topics=targets, advocacy=actions. The `tactics` column and
// taxonomy list are a mirror of advocacy/actions (one "Advocacy & Tactics" dimension, curator
// decision 2026-10-01), so nothing here reads them.
const EVIDENCE_DIMS = ['themes', 'topics', 'advocacy', 'moral_frames'];
const DIM_TO_TAXONOMY = { themes: 'themes', topics: 'targets', advocacy: 'actions', moral_frames: 'moral_frames' };

function titleCase(code) {
  return String(code).split('_').map(w => w ? w[0].toUpperCase() + w.slice(1) : w).join(' ');
}

// Build id->label maps once per taxonomy group.
const LABELS = {};
for (const [dim, group] of Object.entries(DIM_TO_TAXONOMY)) {
  const list = taxonomy[group] || [];
  LABELS[dim] = new Map(list.map(item => [item.id, item.label]));
}

function label(dimension, code) {
  const m = LABELS[dimension];
  return (m && m.get(code)) || titleCase(code);
}

// Per-DB-column code -> {sub_dimension, group} maps.
const SUBDIM = {};
for (const [dbCol, taxKey] of Object.entries(DIM_TO_TAXONOMY)) {
  SUBDIM[dbCol] = new Map((taxonomy[taxKey] || []).map(i => [i.id, { sub_dimension: i.sub_dimension, group: i.group }]));
}

// How the site presents the dimensions, in page order. Every category is three levels: category, group, term. The
// taxonomy's sub-dimension level between category and group is never shown (four levels was too deep), and its one
// `targets` dimension ("Targets & Species") is shown as two categories, Species and Industries & Ideologies. Only
// the presentation differs: the columns, the code and group ids and the `targets` filter parameter are unchanged, so
// an analysis re-export of taxonomy.json cannot undo it and old links keep working.
const CATEGORIES = [
  { key: 'themes', column: 'themes', filterKey: 'themes' },
  {
    key: 'species', column: 'topics', filterKey: 'targets', label: 'Species',
    description: 'Which animals the song is about.',
  },
  {
    key: 'industries', column: 'topics', filterKey: 'targets', label: 'Industries & Ideologies',
    description: 'The industries that use animals, and the ideas, people and harms around them.',
  },
  { key: 'actions', column: 'advocacy', filterKey: 'actions' },
  { key: 'moral_frames', column: 'moral_frames', filterKey: 'moral_frames' },
];

// The two animal sub-dimensions are Species; every other one (including any added later) is Industries & Ideologies.
const SPECIES_SUBDIMS = new Set(['farmed_domesticated', 'wild_marine']);
const targetCategory = (subId) => (SPECIES_SUBDIMS.has(subId) ? 'species' : 'industries');

// A category's heading and one-line description: its own, or the taxonomy's.
function categoryText(cat) {
  const h = taxonomy.hierarchy[DIM_TO_TAXONOMY[cat.column]] || {};
  return { label: cat.label || h.label, description: cat.description || h.description || '' };
}

// A column's groups in taxonomy order, optionally only those one target category shows.
function groupList(dbCol, categoryKey) {
  const h = taxonomy.hierarchy[DIM_TO_TAXONOMY[dbCol]];
  return Object.entries(h.sub_dimensions)
    .filter(([subId]) => !categoryKey || targetCategory(subId) === categoryKey)
    .flatMap(([, sub]) => Object.entries(sub.groups).map(([code, label]) => ({ code, label })));
}

// The groups one category lists: all of its column's, or for the two target categories just its own.
const categoryGroups = (cat) => groupList(cat.column, cat.filterKey === 'targets' ? cat.key : undefined);

// Per-DB-column code -> definition map (for chip tooltips).
const DEFS = {};
for (const [dbCol, taxKey] of Object.entries(DIM_TO_TAXONOMY)) {
  DEFS[dbCol] = new Map((taxonomy[taxKey] || []).map(i => [i.id, i.definition || '']));
}

// Only codebook-known codes reach the page — the same gate facetTree/filters use, so the
// song page and the browse filters never disagree. Drops unknowns, typos and blank codes.
function mapDim(dimension, arr) {
  return (Array.isArray(arr) ? arr : [])
    .filter(row => row && row.code && SUBDIM[dimension].has(row.code))
    .map(row => {
      const sd = SUBDIM[dimension].get(row.code) || {};
      return {
        code: row.code, label: label(dimension, row.code), evidence: row.evidence,
        definition: (DEFS[dimension].get(row.code)) || '',
        sub_dimension: sd.sub_dimension || null,
        group: sd.group || null,
        group_label: (groupList(dimension).find(g => g.code === sd.group) || {}).label || null,
        // Targets only: which of the two categories the page lists it under.
        ...(dimension === 'topics' ? { category: targetCategory(sd.sub_dimension) } : {}),
      };
    });
}

async function getSongAnalysis(db, songId) {
  const r = await db.query(
    `SELECT sla.themes, sla.topics, sla.advocacy, sla.moral_frames, sla.lyric_summary,
            sla.perspective, sla.lyrical_tone, sla.clarity, sla.focus_amount,
            sla.target_audience, sla.emotions
     FROM ${LATEST_ANALYSIS} sla
     WHERE sla.song_id = $1`,
    [songId]);
  // No lyric analysis (or one hidden as junk-derived) is not the end: the song's audio analysis is
  // independent of its lyrics, so the page can still have a Sound section to show.
  const a = r.rows[0] || {};

  // Compact attributes card: the six single-valued components. cleanSelection drops null,
  // suppressed and off-codebook values — the same gate the filters use, so the page can only
  // ever show a value you could also filter by.
  const attributes = [];
  for (const c of codebook.COMPONENTS) {
    if (c.multi) continue;
    const [v] = codebook.cleanSelection(c.key, a[c.column]);
    if (!v) continue;
    attributes.push({
      key: c.key,
      label: c.heading,
      value: codebook.codeLabel(c.key, v),
      definition: codebook.codeDefinition(c.key, v),
      component_description: codebook.componentDescription(c.key),
    });
  }
  const emotions = codebook.cleanSelection('emotions', a.emotions)
    .map(e => codebook.codeLabel('emotions', e));

  const dims = {
    themes: mapDim('themes', a.themes),
    targets: mapDim('topics', a.topics),
    actions: mapDim('advocacy', a.advocacy),
    moral_frames: mapDim('moral_frames', a.moral_frames),
  };

  // The audio analysis (the song's latest OK audio row): its own block, with its own gates (codebook-known
  // codes only; sample data only once the curator has approved it). Null when the song has none.
  const audio = await audioAnalysis.getSongAudio(db, songId);

  // Nothing displayable (e.g. a lyrics-less pass with empty codes and empty scalars, and no audio) -> null,
  // so the route 404s and the page shows no empty "Lyrical analysis" heading.
  const hasContent = attributes.length > 0 || emotions.length > 0 || !!audio ||
    Object.values(dims).some(d => d.length > 0) || !!(a.lyric_summary && a.lyric_summary.trim());
  if (!hasContent) return null;

  return {
    perspective: a.perspective ?? null, clarity: a.clarity ?? null,
    focus_amount: a.focus_amount ?? null, lyrical_tone: a.lyrical_tone ?? null,
    target_audience: a.target_audience ?? null,
    // The curator's wording (song_summaries) replaces the AI summary, but only when this lyric analysis is visible (a
    // row exists): an overlay never makes a hidden side appear, and it never counts as content on its own (hasContent).
    emotions, summary: (r.rows[0] && (await curatorText(db, songId)).lyrics) || a.lyric_summary || null,
    ...dims,
    attributes,
    audio,
    dimension_descriptions: DIM_DESCRIPTIONS,
  };
}

// DB column -> the key each dimension has in the song analysis payload (targets stay one list there).
const PUBLIC_DIMS = { themes: 'themes', topics: 'targets', advocacy: 'actions', moral_frames: 'moral_frames' };

// Public dimension name -> the curator's one-line description (taxonomy.json hierarchy).
// Read at call time by getSongAnalysis, which is declared above — safe at module scope.
const DIM_DESCRIPTIONS = Object.fromEntries(
  Object.entries(PUBLIC_DIMS).map(([col, pub]) => {
    const h = (taxonomy.hierarchy || {})[DIM_TO_TAXONOMY[col]] || {};
    return [pub, h.description || ''];
  })
);

// Parameter base: constraint.where/params must be built with startIndex: 1 — this function no
// longer prepends a model param.
// The distinct (song_id, code) pairs of each coded column's latest analyses, over the live songs a constraint allows.
async function facetRows(db, constraint = null) {
  const { joinSql: extraJoin, whereSql: extraWhere, params: extraParams } = unpackConstraint(constraint);
  const byColumn = new Map(); // species and industries read the same column: query it once
  for (const col of new Set(CATEGORIES.map(c => c.column))) {
    // ${col} comes from the controlled CATEGORIES list — never user input.
    byColumn.set(col, (await db.query(
      `SELECT DISTINCT s.id AS song_id, elem->>'code' AS code
       FROM songs s${extraJoin}
       JOIN ${LATEST_ANALYSIS} sa ON sa.song_id = s.id
       CROSS JOIN LATERAL jsonb_array_elements(sa.${col}) AS elem
       WHERE s.status = 'included' AND s.published = true${extraWhere}`,
      [...extraParams])).rows);
  }
  return byColumn;
}

function facetTreeFrom(byColumn) {
  const out = {};
  for (const cat of CATEGORIES) {
    const col = cat.column;
    const rows = byColumn.get(col);

    // Distinct-song sets at code / group / category level.
    const mine = categoryGroups(cat);
    const groupIds = new Set(mine.map(g => g.code));
    const codeSongs = new Map(), groupSongs = new Map(), dimSongs = new Set();
    const bump = (m, k, songId) => { let s = m.get(k); if (!s) { s = new Set(); m.set(k, s); } s.add(songId); };
    for (const { song_id, code } of rows) {
      const sd = SUBDIM[col].get(code);
      if (!sd || !groupIds.has(sd.group)) continue; // unknown code, or the other target category's
      bump(codeSongs, code, song_id);
      bump(groupSongs, sd.group, song_id);
      dimSongs.add(song_id);
    }

    const codesOf = taxonomy[DIM_TO_TAXONOMY[col]] || [];
    const groups = [];
    for (const { code: groupId, label: groupLabel } of mine) {
      const terms = codesOf.filter(i => i.group === groupId);
      const codes = terms
        .map(i => ({ code: i.id, label: i.label, definition: i.definition || '', count: (codeSongs.get(i.id) || new Set()).size }))
        .filter(c => c.count > 0);
      if (codes.length === 0) continue;
      // `single`: the word list holds one term here (not just one with songs), so the filter shows one tick box.
      groups.push({ id: groupId, label: groupLabel, count: (groupSongs.get(groupId) || new Set()).size, codes, single: terms.length === 1 });
    }
    out[cat.key] = { ...categoryText(cat), filter_key: cat.filterKey, count: dimSongs.size, groups };
  }
  return out;
}

async function facetTree(db, constraint = null) {
  return facetTreeFrom(await facetRows(db, constraint));
}

// Per-component option counts for the sidebar. `constraints` is keyed by component:
// { [componentKey]: { joinSql, where: string[], params: any[] } } — each built with that
// component excluded, so a group's own selection never shrinks its own options.
// Lives here (not in metadataCodebook) so that module stays DB-free.
// Parameter base: each constraint's where/params is built with startIndex: 1; no model param
// is appended.
// The (song_id, code) pairs of one lyric component, over the live songs a constraint allows.
function scalarSql(c, constraint) {
  const { joinSql: extraJoin, whereSql: extraWhere, params } = unpackConstraint(constraint);
  // c.column comes from the COMPONENTS whitelist — never user input.
  const sql = c.multi
    ? `SELECT DISTINCT s.id AS song_id, e.code AS code
       FROM songs s${extraJoin}
       JOIN ${LATEST_ANALYSIS} scf ON scf.song_id = s.id
       CROSS JOIN LATERAL unnest(scf.${c.column}) AS e(code)
       WHERE s.status = 'included' AND s.published = true${extraWhere}`
    : `SELECT DISTINCT s.id AS song_id, scf.${c.column} AS code
       FROM songs s${extraJoin}
       JOIN ${LATEST_ANALYSIS} scf ON scf.song_id = s.id
       WHERE s.status = 'included' AND s.published = true${extraWhere}`;
  return { sql, params: [...params] };
}

// countsByKey: component key -> Map(code -> songs)
function scalarFacetsFrom(countsByKey) {
  const out = {};
  for (const c of codebook.COMPONENTS) {
    const counts = countsByKey[c.key];
    out[c.key] = {
      key: c.key,
      heading: c.heading,
      multi: c.multi,
      description: codebook.componentDescription(c.key),
      options: codebook.optionsFor(c.key).map(o => ({ ...o, definition: codebook.codeDefinition(c.key, o.code), count: counts.get(o.code) || 0 })),
    };
  }
  return out;
}

async function scalarFacets(db, constraints = {}) {
  const counts = {};
  for (const c of codebook.COMPONENTS) {
    const { sql, params } = scalarSql(c, constraints[c.key]);
    counts[c.key] = await countByCode(db, sql, params);
  }
  return scalarFacetsFrom(counts);
}

// (The Sound filter group's option counts and the tempo range now live in services/audioAnalysis.js.)

const FACET_TO_COLUMN = { themes: 'themes', targets: 'topics', actions: 'advocacy', moral_frames: 'moral_frames' };

// Reverse maps (built once): per facet dimension, group id -> [code ids] and sub-dimension id -> [code ids].
const FACET_GROUP_CODES = {};
const FACET_SUBDIM_CODES = {};
for (const dimKey of Object.keys(FACET_TO_COLUMN)) {
  const list = taxonomy[dimKey] || [];
  const g = new Map(), s = new Map();
  for (const it of list) {
    if (it.group) { if (!g.has(it.group)) g.set(it.group, []); g.get(it.group).push(it.id); }
    if (it.sub_dimension) { if (!s.has(it.sub_dimension)) s.set(it.sub_dimension, []); s.get(it.sub_dimension).push(it.id); }
  }
  FACET_GROUP_CODES[dimKey] = g;
  FACET_SUBDIM_CODES[dimKey] = s;
}

function splitDimId(v) {
  const i = String(v).indexOf(':');
  return i < 0 ? [null, null] : [v.slice(0, i), v.slice(i + 1)];
}

// AND-of-terms builder. codes: exact terms; groups/subdims: OR-over-their-codes terms.
function facetSelectionClauses(sel, startIndex) {
  const clauses = [], params = [];
  let idx = startIndex;
  const asArr = (v) => v == null ? [] : (Array.isArray(v) ? v : [v]);
  const pushTerm = (column, codeList) => {
    const ors = [];
    for (const code of codeList) {
      if (!code) continue;
      ors.push(`sa.${column} @> $${idx}::jsonb`);
      params.push(JSON.stringify([{ code }]));
      idx++;
    }
    if (ors.length === 1) clauses.push(ors[0]);
    else if (ors.length > 1) clauses.push('(' + ors.join(' OR ') + ')');
  };

  // individual code terms (each exact, ANDed)
  for (const [dimKey, column] of Object.entries(FACET_TO_COLUMN)) {
    for (const code of asArr(sel.codes && sel.codes[dimKey])) pushTerm(column, [code]);
  }
  // group terms (each OR over its codes)
  for (const gv of asArr(sel.groups)) {
    const [dimKey, id] = splitDimId(gv);
    const column = FACET_TO_COLUMN[dimKey];
    const codes = column && FACET_GROUP_CODES[dimKey] && FACET_GROUP_CODES[dimKey].get(id);
    if (codes && codes.length) pushTerm(column, codes);
  }
  // sub-dimension terms (each OR over its codes)
  for (const sv of asArr(sel.subdims)) {
    const [dimKey, id] = splitDimId(sv);
    const column = FACET_TO_COLUMN[dimKey];
    const codes = column && FACET_SUBDIM_CODES[dimKey] && FACET_SUBDIM_CODES[dimKey].get(id);
    if (codes && codes.length) pushTerm(column, codes);
  }
  return { clauses, params, needsJoin: clauses.length > 0 };
}

function facetFilterConditions(selections, startIndex) {
  return facetSelectionClauses({ codes: selections }, startIndex);
}

async function themeCounts(db, limit = 15) {
  const r = await db.query(
    `SELECT elem->>'code' AS theme, COUNT(DISTINCT s.id)::int AS song_count
     FROM songs s
     JOIN ${LATEST_ANALYSIS} sa ON sa.song_id = s.id
     CROSS JOIN LATERAL jsonb_array_elements(sa.themes) AS elem
     WHERE s.status = 'included' AND s.published = true
     GROUP BY elem->>'code'
     ORDER BY song_count DESC
     LIMIT $1`,
    [limit]);
  return r.rows.map(row => ({ theme: row.theme, label: label('themes', row.theme), song_count: row.song_count }));
}

module.exports = { LATEST_ANALYSIS, hasAnalysisExists, hasRealLyricsExists,
  hasCodesExists, EVIDENCE_DIMS, DIM_TO_TAXONOMY,
  taxonomy, label, getSongAnalysis, SUBDIM, PUBLIC_DIMS, facetTree, facetRows, facetTreeFrom,
  scalarFacets, scalarSql, scalarFacetsFrom, facetFilterConditions, facetSelectionClauses, themeCounts,
  CATEGORIES, categoryGroups, categoryText, targetCategory, groupList };
