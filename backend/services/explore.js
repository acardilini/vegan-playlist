// Explore-service reads over song_coordinates / song_embeddings.
// Read-only: this service never writes. Functions take `db` (pool or client) first,
// mirroring services/analysis.js.
const analysis = require('./analysis');
const genres = require('./genres');
const acoustic = require('./acousticCodebook');
const audioAnalysis = require('./audioAnalysis');
const codebook = require('./metadataCodebook');
const { getParentGenre } = require('../utils/genreMapping');
const { buildTieredLabels } = require('./exploreRegions');

// Friendly names for the projected spaces. `audio` is shown as "Sound" — the site's word
// for the acoustic dimensions everywhere else. Unknown spaces title-case rather than
// vanish, so a space the pipeline adds appears without a code change.
const SPACE_LABELS = {
  thematic: 'Thematic',
  audio: 'Sound',
  holistic: 'Holistic',
};

// Discovery stays data-driven; this is the one named exception. The curator's smoke
// (2026-08-02) dropped `semantic` from the map — three spaces that mean something beat
// four where one is redundant. Un-hiding it is deleting a word from this set; the label
// needs no entry above because titleCase already yields "Semantic".
const HIDDEN_SPACES = new Set(['semantic']);

function titleCase(key) {
  return String(key).toLowerCase().split('_')
    .map(w => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(' ');
}

function spaceLabel(key) {
  return SPACE_LABELS[key] || titleCase(key);
}

// What each projection was built from. Curator's wording, 2026-08-02 smoke — the three
// spaces do mean distinct things and the page should say so. Discovery is data-driven, so a
// space with no entry here serves null and the page simply shows no line, exactly as labels
// fall back to titleCase.
const SPACE_DESCRIPTIONS = {
  thematic: 'Positioned by an analysis of the lyrics.',
  audio: "Positioned by an analysis of the song's acoustic properties.",
  holistic: 'Positioned by an analysis of both the lyrics and the sound.',
};

function spaceDescription(key) {
  return SPACE_DESCRIPTIONS[key] || null;
}

// Which 2D coordinate sets exist right now. Column names come from the catalogue, never
// from user input, and are re-checked against a strict pattern before being spliced into
// SQL as identifiers.
const SPACE_COLUMN = /^[a-z][a-z0-9_]*_2d$/;

// The 3D sibling of a space's 2D column, or null when the catalogue has none (that space is then
// 2D-only). The key is re-checked against the same strict identifier pattern before it can be
// spliced into SQL.
function column3dFor(key, allColumns) {
  if (!/^[a-z][a-z0-9_]*$/.test(key)) return null;
  const c = `${key}_3d`;
  return allColumns.includes(c) ? c : null;
}

async function discoverSpaces(db) {
  const r = await db.query(
    `SELECT column_name FROM information_schema.columns
      WHERE table_name = 'song_coordinates'
      ORDER BY ordinal_position`);
  const all = r.rows.map(x => x.column_name);
  return all
    .filter(c => SPACE_COLUMN.test(c))
    .map(c => {
      const key = c.slice(0, -3);
      return {
        key, column: c, column3d: column3dFor(key, all),
        label: spaceLabel(key), description: spaceDescription(key),
      };
    })
    .filter(s => !HIDDEN_SPACES.has(s.key));
}

// Centres a cloud on its bounding-box midpoint and scales ALL axes by the same factor so it
// fits [-1, 1]^3 with ~15% breathing room (R = largest half-span x 1.15). A uniform scale keeps
// the cloud's proportions; per-axis scaling would stretch it. Nulls pass through. A cloud with
// no extent (empty, one point, all identical) collapses to the origin rather than dividing by
// zero. Rounded to 4 dp to keep the payload small.
function normaliseCloud(points) {
  const present = points.filter(Boolean);
  if (present.length === 0) return points.map(() => null);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const p of present) {
    for (let i = 0; i < 3; i++) {
      if (p[i] < min[i]) min[i] = p[i];
      if (p[i] > max[i]) max[i] = p[i];
    }
  }
  const half = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2;
  const R = half * 1.15;
  const round = v => Math.round(v * 1e4) / 1e4;
  return points.map(p => {
    if (!p) return null;
    if (R === 0) return [0, 0, 0];
    return [0, 1, 2].map(i => round((p[i] - (min[i] + max[i]) / 2) / R));
  });
}

// One row per live, mapped song. Artists come from a scalar subquery rather than an
// aggregate so the statement needs no GROUP BY. Coordinate columns are spliced from the
// discovered (catalogue-sourced, pattern-checked) list.
// A song may appear on the map / in lyric-based similarity only with real lyrics AND a visible analysis
// (flagged-junk, cleared-lyrics and stale-analysis songs are all excluded by these two helpers).
const ELIGIBLE = (alias) => `${analysis.hasRealLyricsExists(alias)} AND ${analysis.hasAnalysisExists(alias)}`;

async function mapRows(db, spaces) {
  const coordCols = spaces
    .flatMap(s => (s.column3d ? [s.column, s.column3d] : [s.column]))
    .map(c => `sc.${c}`).join(',\n           ');
  const r = await db.query(
    `SELECT s.id,
            s.title,
            EXTRACT(YEAR FROM al.release_date)::int AS year,
            al.images->0->>'url' AS art,
            (SELECT ARRAY_AGG(a.name ORDER BY sa.id)
               FROM song_artists sa JOIN artists a ON a.id = sa.artist_id
              WHERE sa.song_id = s.id) AS artists,
            ${genres.EFFECTIVE_GENRE_EXPR} AS genre,
            sau.sonic_intensity, sau.production_texture, sau.dynamic_arc,
            sla.focus_amount,
            sla.themes, sla.topics, sla.advocacy, sla.moral_frames,
            ${coordCols}
       FROM songs s
       JOIN song_coordinates sc ON sc.song_id = s.id
       LEFT JOIN albums al ON al.id = s.album_id
       ${genres.EFFECTIVE_GENRE_JOIN}
       LEFT JOIN ${analysis.LATEST_ANALYSIS} sla ON sla.song_id = s.id
       LEFT JOIN ${audioAnalysis.LATEST_AUDIO} sau ON sau.song_id = s.id
      WHERE s.status = 'included' AND s.published = true
        AND ${ELIGIBLE('s')}
      ORDER BY s.id`);
  return r.rows;
}

// One bucket for every "we have no finding here" case: a null, a missing analysis row, or
// one of the suppressed absence codes. Drawn as neutral grey and always listed last, consistent
// with the 2026-07-22 decision to hide absence codes rather than give them a colour.
const NOT_CODED = 'NOT_CODED';
const NOT_CODED_LABEL = 'Not coded';

// Genre carries more parent values than the palette has colour slots — 11 on the live map
// against the validated categorical slots (7). GENRE_TOP_N sets how many genres get their OWN
// colour; the rest share slot 4 as one "Other genres" group but are still listed and still
// individually spotlightable. It does not control how many genres the reader can see.
const GENRE_TOP_N = 3;
const OTHER_GENRES = 'OTHER_GENRES';
const OTHER_GENRES_LABEL = 'Other genres';

// The curated, low-cardinality colour-by menu: the audio dimensions that pick ONE code per song
// and fit the palette (`acoustic.COLOUR_KEYS`), one scalar component, and parent genre. Deliberately NOT all seven scalar components —
// `lyrical_tone` has 16 codes and a legend that long stops being a key.
// The lyric-analysis categories of the browse filter, each coloured by GROUP (the filter's headings). Species and
// Industries & ideologies are the two halves of the `topics` column (`category`). `tactics` is a mirror of advocacy
// and is deliberately not read, so the map agrees with the browse sidebar.
const THEME_DIMENSIONS = [
  { key: 'themes', label: 'Themes', col: 'themes' },
  { key: 'species', label: 'Species', col: 'topics', category: 'species' },
  { key: 'industries', label: 'Industries & ideologies', col: 'topics', category: 'industries' },
  { key: 'actions', label: 'Actions & advocacy', col: 'advocacy' },
  { key: 'moral_frames', label: 'Moral frames', col: 'moral_frames' },
];
// Each column once: cluster labels count a song's codes per column, not per colour-by view.
const THEME_COLUMNS = [...new Set(THEME_DIMENSIONS.map(d => d.col))];

// A legend has seven colour slots; a category with more groups folds its smallest into "Other".
const PALETTE_SLOTS = 7;
const OTHER_GROUPS = 'OTHER_GROUPS';

const COLOUR_DIMENSIONS = [
  ...acoustic.COLOUR_KEYS.map(key => ({
    key, label: acoustic.DIMENSIONS.find(d => d.key === key).heading, source: 'acoustic',
  })),
  { key: 'focus_amount', label: 'Focus', source: 'scalar' },
  { key: 'genre', label: 'Genre', source: 'genre' },
  ...THEME_DIMENSIONS.map(d => ({ ...d, source: 'theme' })),
];

// Usage help shown under a theme legend (not a definition): the legend counts colour buckets,
// but a spotlight matches every song that touches the picked group.
const THEME_NOTE = 'Each song is coloured by the group it has the most codes in (a tie '
  + 'goes to the one fewer songs touch). Picking one lights every song that touches it, so more '
  + 'dots can light than the count shows.';

// Distinct codebook-known codes the song carries per group (the same codebook gate every public
// read uses; unknown codes, blanks and non-arrays are ignored). With `category` (a half of the
// targets list) only that half's codes count.
function themeGroupCounts(col, codes, category) {
  const out = new Map();
  if (!Array.isArray(codes)) return out;
  const seen = new Set();
  for (const row of codes) {
    const code = row && row.code;
    if (!code || seen.has(code)) continue;
    const sd = analysis.SUBDIM[col] && analysis.SUBDIM[col].get(code);
    if (!sd || !sd.group) continue;
    if (category && analysis.targetCategory(sd.sub_dimension) !== category) continue;
    seen.add(code);
    out.set(sd.group, (out.get(sd.group) || 0) + 1);
  }
  return out;
}

// Codes carry no weights, so "most codes" is the only strength signal: the group with the
// highest count; no finding is NOT_CODED. A tie goes to the group FEWER songs touch
// (`rarity`: group id -> song count), so the biggest group does not swallow every tie and
// the map shows more of the rarer ones; then taxonomy `order`, then alphabetical, so the result
// is always deterministic. Only the tied maximum competes.
function themeBucket(counts, rarity = new Map(), order = []) {
  let top = 0;
  const tied = [];
  for (const [sub, n] of counts) {
    if (n > top) { top = n; tied.length = 0; tied.push(sub); }
    else if (n === top) tied.push(sub);
  }
  if (tied.length === 0) return NOT_CODED;
  const rank = (sub) => rarity.has(sub) ? rarity.get(sub) : Infinity;
  const pos = (sub) => { const i = order.indexOf(sub); return i < 0 ? Infinity : i; };
  tied.sort((a, b) => {
    if (rank(a) !== rank(b)) return rank(a) < rank(b) ? -1 : 1;
    if (pos(a) !== pos(b)) return pos(a) < pos(b) ? -1 : 1;
    return a < b ? -1 : a > b ? 1 : 0;
  });
  return tied[0];
}

// Gives every row its theme colour bucket per dimension, using how many of the served songs touch
// each group. Done once per payload, before any legend is built, so the legend and the
// colour assignment read the same buckets.
function annotateThemeBuckets(rows) {
  for (const d of THEME_DIMENSIONS) {
    const counted = rows.map(r => themeGroupCounts(d.col, r[d.col], d.category));
    const rarity = new Map();
    for (const c of counted) {
      for (const sub of c.keys()) rarity.set(sub, (rarity.get(sub) || 0) + 1);
    }
    const order = analysis.groupList(d.col, d.category).map(g => g.code);
    rows.forEach((r, i) => {
      if (!r.themeBucket) r.themeBucket = {};
      r.themeBucket[d.key] = themeBucket(counted[i], rarity, order);
    });
  }
}

const DIMENSION_BY_KEY = Object.fromEntries(COLOUR_DIMENSIONS.map(d => [d.key, d]));

// The colour bucket for one song under one dimension.
function codeFor(dimensionKey, row) {
  const dim = DIMENSION_BY_KEY[dimensionKey];
  if (!dim) return NOT_CODED;
  if (dim.source === 'genre') {
    return getParentGenre(row.genre) || NOT_CODED;
  }
  // Annotated per payload (see annotateThemeBuckets); the fallback has no catalogue-wide rarity
  // to break ties with, so it falls back to taxonomy-free alphabetical order.
  if (dim.source === 'theme') {
    return (row.themeBucket && row.themeBucket[dim.key])
      || themeBucket(themeGroupCounts(dim.col, row[dim.col], dim.category));
  }
  const v = row[dimensionKey];
  if (!v) return NOT_CODED;
  if (dim.source === 'scalar' && codebook.isSuppressed(v)) return NOT_CODED;
  return v;
}

function labelFor(dim, code) {
  if (code === NOT_CODED) return NOT_CODED_LABEL;
  if (code === OTHER_GENRES) return OTHER_GENRES_LABEL;
  if (dim.source === 'theme') {
    return (analysis.groupList(dim.col, dim.category).find(g => g.code === code) || {}).label || titleCase(code);
  }
  // getParentGenre returns the literal 'other' for a genre string it does not recognise —
  // the song HAS a genre, it just is not one we map. That is a different claim from
  // "Not coded", and naming it "Other" inside "Other genres" would blur both.
  if (dim.source === 'genre' && code === 'other') return 'Unclassified genre';
  if (dim.source === 'acoustic') return acoustic.codeLabel(dim.key, code);
  if (dim.source === 'scalar') return codebook.codeLabel(dim.key, code);
  return titleCase(code);
}

// The parent genres that get their own colour slot: the top N by count, excluding NOT_CODED
// and the literal 'other' parent (which already means "unclassified", so it never competes
// for a named slot). Every OTHER genre still appears in the legend by name — as a child of
// the "Other genres" group — because the palette caps how many colours can coexist, not how
// many genres a reader may see. (Genre predates the 7-colour palette - 2026-10-01 - and keeps
// its top-3 + Other split; raising GENRE_TOP_N is now possible but is a design change.)
function genreTopSet(rows) {
  const counts = new Map();
  for (const r of rows) {
    const code = codeFor('genre', r);
    if (code === NOT_CODED || code === 'other') continue;
    counts.set(code, (counts.get(code) || 0) + 1);
  }
  return new Set(
    [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, GENRE_TOP_N)
      .map(([code]) => code));
}

// Legend entries for one dimension, counted over the songs actually on the map. Codebook
// order first (so the legend reads the way the codebook does), then any observed
// off-codebook code by descending count, then "Not coded" last. Zero-count codes are
// omitted — the legend describes what is on screen. For genre, the top-N parents by count
// each get their own leaf entry; everything else is named as a `children` entry nested
// under one "Other genres" group, so the palette's slot cap never hides a genre's name.
function legendFor(dim, rows, top) {
  const counts = new Map();
  for (const r of rows) {
    const code = codeFor(dim.key, r);
    counts.set(code, (counts.get(code) || 0) + 1);
  }
  const ordered = [];
  const seen = new Set([NOT_CODED]);
  const known = dim.source === 'acoustic' ? acoustic.optionsFor(dim.key)
    : dim.source === 'scalar' ? codebook.optionsFor(dim.key)
    // Taxonomy order; the shared tail adds Not coded last.
    : dim.source === 'theme' ? analysis.groupList(dim.col, dim.category) : [];
  for (const o of known) {
    seen.add(o.code);
    if (counts.has(o.code)) ordered.push({ code: o.code, label: o.label, count: counts.get(o.code) });
  }

  if (dim.source === 'genre') {
    // Top-N first, in count order, each its own coloured entry.
    const ranked = [...counts.entries()]
      .filter(([code]) => code !== NOT_CODED)
      .sort((a, b) => b[1] - a[1]);
    for (const [code, count] of ranked.filter(([code]) => top.has(code))) {
      ordered.push({ code, label: labelFor(dim, code), count });
    }
    // Everything else becomes one group that SHARES a colour but names its members, so a
    // 1-song genre is still visible and still clickable.
    const rest = ranked.filter(([code]) => !top.has(code));
    if (rest.length) {
      ordered.push({
        code: OTHER_GENRES,
        label: OTHER_GENRES_LABEL,
        count: rest.reduce((n, [, c]) => n + c, 0),
        children: rest.map(([code, count]) => ({ code, label: labelFor(dim, code), count })),
      });
    }
  } else {
    const extras = [...counts.entries()]
      .filter(([code]) => !seen.has(code))
      .sort((a, b) => b[1] - a[1]);
    for (const [code, count] of extras) {
      ordered.push({ code, label: labelFor(dim, code), count });
    }
  }

  // More theme groups than colours: keep the largest, still in taxonomy order, and name the rest under "Other".
  if (dim.source === 'theme' && ordered.length > PALETTE_SLOTS) {
    const kept = new Set([...ordered].sort((a, b) => b.count - a.count).slice(0, PALETTE_SLOTS - 1).map(e => e.code));
    const rest = ordered.filter(e => !kept.has(e.code));
    ordered.splice(0, ordered.length, ...ordered.filter(e => kept.has(e.code)), {
      code: OTHER_GROUPS,
      label: 'Other',
      count: rest.reduce((n, e) => n + e.count, 0),
      children: rest,
    });
  }

  if (counts.has(NOT_CODED)) {
    ordered.push({ code: NOT_CODED, label: NOT_CODED_LABEL, count: counts.get(NOT_CODED) });
  }
  return ordered;
}

// Region labelling input for one space and dimension. 2D uses the raw 2D column; 3D uses the
// already-normalised cloud (aligned with `rows`), so a label centre is in the units the client
// draws. Terms are the codebook-known theme codes (same gate as themeGroupCounts), keyed
// `<column>:<code>`; a genre the site does not classify (the literal 'other') is not a term.
function labelItems(rows, space, dim, cloud3d) {
  const items = [];
  rows.forEach((r, i) => {
    let point = null;
    if (dim === '3d') {
      point = cloud3d && cloud3d[space.key] ? cloud3d[space.key][i] : null;
    } else {
      const v = r[space.column];
      point = Array.isArray(v) && v.length >= 2 && v.slice(0, 2).every(Number.isFinite)
        ? v.slice(0, 2) : null;
    }
    if (!point) return;
    const terms = [];
    for (const col of THEME_COLUMNS) {
      const seen = new Set();
      for (const row of Array.isArray(r[col]) ? r[col] : []) {
        const code = row && row.code;
        if (!code || seen.has(code) || !analysis.SUBDIM[col].has(code)) continue;
        seen.add(code);
        terms.push(`${col}:${code}`);
      }
    }
    const parent = getParentGenre(r.genre);
    items.push({ point, terms, genre: parent && parent !== 'other' ? parent : null });
  });
  return items;
}

const termLabel = (term) => {
  const at = term.indexOf(':');
  return analysis.label(term.slice(0, at), term.slice(at + 1));
};

function labelsFor(rows, space, dim, cloud3d) {
  return buildTieredLabels(labelItems(rows, space, dim, cloud3d), {
    labelOf: termLabel, genreLabelOf: titleCase,
  });
}

// Everything the Explore page needs, in one response: switching space, switching colour-by,
// spotlighting and searching then need no further request, and the selected-song card needs
// no second fetch.
async function mapPayload(db) {
  const spaces = await discoverSpaces(db);
  const rows = await mapRows(db, spaces);
  annotateThemeBuckets(rows);
  const live = await db.query(
    `SELECT COUNT(*)::int AS n FROM songs WHERE status = 'included' AND published = true`);
  // Computed once and shared with legendFor below: the legend and the colour assignment must
  // agree on which genres own a slot, or a dot could take a colour its legend never explains.
  const top = genreTopSet(rows);

  // 3D is normalised per space over the whole served cloud, once, here (not per client).
  const cloud3d = {};
  for (const s of spaces) {
    if (!s.column3d) continue;
    const raw = rows.map(r => {
      const v = r[s.column3d];
      return Array.isArray(v) && v.length >= 3 && v.slice(0, 3).every(Number.isFinite)
        ? v.slice(0, 3) : null;
    });
    cloud3d[s.key] = normaliseCloud(raw);
  }

  const songs = rows.map((r, idx) => {
    const coords = {};
    for (const s of spaces) coords[s.key] = r[s.column];
    const coords3 = {};
    for (const s of spaces) {
      const p = cloud3d[s.key] && cloud3d[s.key][idx];
      if (p) coords3[s.key] = p;
    }
    const codes = {};
    // Raw codes, deliberately unfolded: the spotlight targets an exact genre, and the
    // frontend derives a dot's COLOUR from the legend's nesting instead.
    for (const d of COLOUR_DIMENSIONS) codes[d.key] = codeFor(d.key, r);
    // A song's colour is single-valued, but a spotlight must light every song that TOUCHES a
    // group, so the full set rides along (omitted when empty).
    const subs = {};
    for (const d of THEME_DIMENSIONS) {
      const found = [...themeGroupCounts(d.col, r[d.col], d.category).keys()].sort();
      if (found.length) subs[d.key] = found;
    }
    return {
      id: r.id,
      title: r.title,
      artist: (r.artists || []).join(', '),
      year: r.year,
      art: r.art,
      coords,
      coords3,
      codes,
      subs,
    };
  });

  return {
    spaces: spaces.map(s => ({
      key: s.key, label: s.label, description: s.description, has3d: !!s.column3d,
      labels2d: labelsFor(rows, s, '2d', cloud3d),
      labels3d: s.column3d ? labelsFor(rows, s, '3d', cloud3d) : [],
    })),
    colourBy: COLOUR_DIMENSIONS.map(d => ({
      key: d.key, label: d.label, codes: legendFor(d, rows, top),
      ...(d.source === 'theme' ? { note: THEME_NOTE } : {}),
    })),
    coverage: { mapped: songs.length, live: live.rows[0].n },
    songs,
  };
}

// Similarity metrics are a REGISTRY, not discovery. Coordinates are interchangeable — every
// one is an (x, y) to plot — but each embedding needs a metric and a normalisation
// judgement that code must not guess. Adding a third tab is one entry plus a test.
const SIMILARITY = [
  // The analysis project's lyric-hybrid vector (1188 dims: qualitative codes + centred BGE-M3), the same vector that
  // builds the Thematic space, so "Similar message" matches neighbourhoods on the map. The older `lyric_embedding`
  // column (mixed 768 / 1024 widths) is no longer read.
  { key: 'message', label: 'Similar message', column: 'lyric_hybrid_embedding',
    dims: 1188, metric: 'cosine', lyricDerived: true },
  // The analysis project's hybrid audio vector (574 dims). `dims` is enforced on the target AND
  // every candidate, so a row of any other length can never enter a comparison.
  { key: 'sound', label: 'Similar sound', column: 'audio_hybrid_embedding',
    dims: 574, metric: 'cosine' },
];

// The card fields the song page already renders. LEFT JOIN albums: non-Spotify songs have
// no album row.
const SIMILAR_SELECT = `
  s.id, s.title, s.spotify_url,
  al.name AS album_name, al.images AS album_images,
  (SELECT ARRAY_AGG(a.name ORDER BY sa.id)
     FROM song_artists sa JOIN artists a ON a.id = sa.artist_id
    WHERE sa.song_id = s.id) AS artists`;

// Cosine over the full embedding. Candidates are matched on the TARGET's dimensionality, so
// a mixed-width column can never compare vectors of different lengths; an entry with a fixed
// `dims` additionally requires that length of the target itself.
function cosineSql(entry) {
  return `
    WITH target AS (
      SELECT ${entry.column} AS v FROM song_embeddings WHERE song_id = $1
    ),
    t AS (
      SELECT u.ord, u.val FROM target, unnest(target.v) WITH ORDINALITY AS u(val, ord)
       ${entry.dims ? `WHERE array_length(target.v, 1) = ${entry.dims}` : ''}
    ),
    cand AS (
      SELECT se.song_id, u.ord, u.val
        FROM song_embeddings se
        JOIN songs s2 ON s2.id = se.song_id
        CROSS JOIN LATERAL unnest(se.${entry.column}) WITH ORDINALITY AS u(val, ord)
       WHERE se.song_id <> $1
         AND s2.status = 'included' AND s2.published = true
         AND ${entry.lyricDerived ? ELIGIBLE('s2') : 'TRUE'}
         AND array_length(se.${entry.column}, 1)
             = (SELECT array_length(v, 1) FROM target)
         ${entry.dims ? `AND array_length(se.${entry.column}, 1) = ${entry.dims}` : ''}
    ),
    sim AS (
      SELECT c.song_id,
             SUM(c.val * t.val)
               / NULLIF(sqrt(SUM(c.val * c.val)) * sqrt(SUM(t.val * t.val)), 0) AS score
        FROM cand c JOIN t ON t.ord = c.ord
       GROUP BY c.song_id
    )
    SELECT ${SIMILAR_SELECT}
      FROM sim
      JOIN songs s ON s.id = sim.song_id
      LEFT JOIN albums al ON al.id = s.album_id
     WHERE sim.score IS NOT NULL
     ORDER BY sim.score DESC, s.id
     LIMIT $2`;
}

async function similarByEmbedding(db, songId, entry, limit = 6) {
  if (!entry) return [];
  // A lyric-derived embedding of a song with junk / cleared / stale lyrics is itself junk: offer nothing for it.
  if (entry.lyricDerived && !(await db.query(
    `SELECT 1 FROM songs s WHERE s.id = $1 AND ${ELIGIBLE('s')}`, [songId])).rows.length) return [];
  const sql = cosineSql(entry);
  const r = await db.query(sql, [songId, limit]);
  return r.rows;
}

// The honest fallback for the 692 of 1,333 live songs (52%) with no embeddings. This is the
// old /songs/:id/similar query with its dead Spotify-audio-feature clause removed (that
// half never matched) and its RANDOM() removed. It uses the
// EFFECTIVE genre — the artist's genre when the song has none — the same expression browse
// uses, which is why its coverage is ~1,003 songs rather than 492.
async function genreFallback(db, songId, limit = 6) {
  const r = await db.query(
    `WITH cs AS (
       SELECT ${genres.EFFECTIVE_GENRE_EXPR} AS g
         FROM songs s ${genres.EFFECTIVE_GENRE_JOIN}
        WHERE s.id = $1
     )
     SELECT ${SIMILAR_SELECT}
       FROM songs s
       ${genres.EFFECTIVE_GENRE_JOIN}
       LEFT JOIN albums al ON al.id = s.album_id
       CROSS JOIN cs
      WHERE s.id <> $1
        AND s.status = 'included' AND s.published = true
        AND cs.g IS NOT NULL
        AND ${genres.EFFECTIVE_GENRE_EXPR} = cs.g
      ORDER BY s.popularity DESC NULLS LAST, s.id
      LIMIT $2`, [songId, limit]);
  return r.rows;
}

// Both tabs and the fallback in one response, so switching tabs needs no request. A tab is
// omitted when its embedding is missing; the fallback fires only when no tab has anything.
async function similarFor(db, songId, limit = 6) {
  const tabs = [];
  for (const entry of SIMILARITY) {
    const songs = await similarByEmbedding(db, songId, entry, limit);
    if (songs.length > 0) tabs.push({ key: entry.key, label: entry.label, songs });
  }
  if (tabs.length > 0) return { tabs, fallback: null };
  const songs = await genreFallback(db, songId, limit);
  return {
    tabs: [],
    fallback: songs.length ? { label: 'More in this genre', songs } : null,
  };
}

module.exports = {
  SPACE_LABELS, spaceLabel, SPACE_DESCRIPTIONS, spaceDescription, discoverSpaces, mapRows,
  normaliseCloud, column3dFor, labelItems, THEME_DIMENSIONS, themeGroupCounts, themeBucket,
  NOT_CODED, COLOUR_DIMENSIONS, codeFor, mapPayload,
  GENRE_TOP_N, OTHER_GENRES, OTHER_GENRES_LABEL, genreTopSet, legendFor,
  SIMILARITY, similarByEmbedding, genreFallback, similarFor,
};
