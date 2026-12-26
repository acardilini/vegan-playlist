// The Browse sidebar's filter counts (GET /api/spotify/browse-facets), counted in the web server.
//
// Each filter is still written once, as SQL, in browseFilters.buildWhere: the database says which live songs a single
// filter matches, and the counting queries run once over every live song. Both are held until the data changes, and
// combining and counting happen here, so a click costs at most one small query. (Running every count query on every
// click took 3 to 5 s on the hosted database.) Read-only.
const browse = require('./browseFilters');
const genres = require('./genres');
const analysis = require('./analysis');
const audioAnalysis = require('./audioAnalysis');
const codebook = require('./metadataCodebook');
const acoustic = require('./acousticCodebook');
const { countryRows, countCountries } = require('./countryFacets');
const { countRows } = require('./facetSql');

// The request keys that make up each filter. A filter's own counts ignore it, so that it can be widened; the search
// text, year and tempo narrow every count. A key buildWhere reads must be listed here (facetIndex.test.js checks).
const FILTERS = {
  q: ['q'],
  year: ['year_from', 'year_to'],
  tempo: ['tempo_from', 'tempo_to'],
  genre: ['genres', 'parent_genres'],
  length: ['lengths'],
  available: ['on_spotify', 'has_youtube'],
  analysis_toggle: ['has_analysis'],
  language: ['languages'],
  country: ['countries'],
  analysis: ['themes', 'targets', 'actions', 'moral_frames', 'facet_groups', 'facet_subdims'],
  ...Object.fromEntries(codebook.COMPONENTS.map((c) => [`scalar:${c.key}`, [c.key]])),
  ...Object.fromEntries(acoustic.FILTER_KEYS.map((k) => [`audio:${k}`, [k]])),
};

const LIVE = `s.status = 'included' AND s.published = true`;
const MAX_SETS = 300; // single-filter answers held (search text makes new ones); the least recently used goes first

// ---- noticing that the data changed ----

// The web role reads only some columns of these two, which rules out their row stamps: their values are fingerprinted.
const BY_VALUE = ['songs', 'artists'];
const BY_STAMP = ['albums', 'song_artists', 'song_lyric_analysis', 'song_lyric_flags', 'song_audio_analysis', 'youtube_videos'];

async function versionSql(db) {
  const parts = [];
  for (const table of BY_VALUE) {
    // information_schema lists only the columns this role may read
    const r = await db.query(
      `SELECT column_name FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = $1 ORDER BY ordinal_position`, [table]);
    const columns = r.rows.map((c) => `"${c.column_name}"`).join(', ');
    parts.push(`(SELECT count(*)::text || '.' || COALESCE(sum(hashtextextended(ROW(${columns})::text, 0)::numeric), 0)::text FROM ${table})`);
  }
  for (const table of BY_STAMP) {
    parts.push(`(SELECT count(*)::text || '.' || COALESCE(sum(xmin::text::bigint), 0)::text FROM ${table})`);
  }
  return `SELECT ${parts.join(" || '|' || ")} AS v`;
}

const held = new WeakMap(); // db -> { snapshot, version, rows: Map, sets: Map }

// What is held for the data as it is now. The first check is nearly free and says whether anything at all has been
// committed since last time; only then is it worth looking at the tables the counts read.
async function current(db) {
  const snapshot = (await db.query('SELECT pg_current_snapshot()::text AS s')).rows[0].s;
  let now = held.get(db);
  if (now && now.snapshot === snapshot) return now;
  // the column list is read afresh each time, so a table altered by a publish cannot break the check
  const version = (await db.query(await versionSql(db))).rows[0].v;
  now = held.get(db);
  if (!now || now.version !== version) {
    now = { version, rows: new Map(), sets: new Map() };
    held.set(db, now);
  }
  now.snapshot = snapshot;
  return now;
}

// A keyed memo of promises that forgets a failed load, and drops the least recently used entry beyond `max`.
function remember(map, key, make, max = Infinity) {
  let promise = map.get(key);
  if (promise) {
    map.delete(key);
    map.set(key, promise);
    return promise;
  }
  promise = make();
  map.set(key, promise);
  promise.catch(() => { if (map.get(key) === promise) map.delete(key); });
  if (map.size > max) map.delete(map.keys().next().value);
  return promise;
}

// ---- which songs each active filter matches ----

function activeFilters(db, cache, query) {
  const active = [];
  for (const [name, keys] of Object.entries(FILTERS)) {
    const only = Object.fromEntries(keys.filter((k) => query[k] !== undefined).map((k) => [k, query[k]]));
    const bw = browse.buildWhere(only);
    if (!bw.where.length) continue;
    const sql = `SELECT DISTINCT s.id FROM songs s${browse.joinSql(bw.joins)} WHERE ${[LIVE, ...bw.where].join(' AND ')}`;
    const ids = remember(cache.sets, `${sql}\n${JSON.stringify(bw.params)}`,
      async () => new Set((await db.query(sql, bw.params)).rows.map((r) => r.id)), MAX_SETS);
    active.push({ name, ids });
  }
  return active;
}

// ---- the rows the counts are made from, over every live song ----

const SONGS_SQL = `
  SELECT s.id AS song_id, s.duration_ms,
         (s.spotify_id IS NOT NULL AND s.spotify_id <> '') AS on_spotify,
         EXISTS (SELECT 1 FROM youtube_videos yv WHERE yv.song_id = s.id) AS has_youtube,
         ${analysis.hasAnalysisExists('s')} AS has_analysis,
         ${analysis.hasCodesExists('s')} AS has_codes,
         ${genres.EFFECTIVE_GENRE_EXPR} AS effective_genre
    FROM songs s ${genres.EFFECTIVE_GENRE_JOIN}
   WHERE ${LIVE}`;
const LANGUAGES_SQL = `
  SELECT DISTINCT s.id AS song_id, lang FROM songs s CROSS JOIN LATERAL unnest(s.language) AS lang
   WHERE ${LIVE} ORDER BY lang ASC`;
const YEARS_SQL = `
  SELECT MIN(EXTRACT(YEAR FROM release_date)) AS min_year, MAX(EXTRACT(YEAR FROM release_date)) AS max_year
    FROM albums WHERE release_date IS NOT NULL
     AND id IN (SELECT album_id FROM songs WHERE status = 'included' AND published = true AND album_id IS NOT NULL)`;

function allRows(db, cache) {
  const held_ = (key, load) => remember(cache.rows, key, load);
  const query = (sql, params) => db.query(sql, params).then((r) => r.rows);
  const perKey = (kind, keys, sqlFor) => Promise.all(keys.map((key) =>
    held_(`${kind}:${key.key || key}`, () => { const { sql, params } = sqlFor(key); return query(sql, params); })));
  return Promise.all([
    held_('songs', () => query(SONGS_SQL)),
    held_('languages', () => query(LANGUAGES_SQL)),
    held_('countries', () => countryRows(db)),
    held_('themes', () => analysis.facetRows(db)),
    perKey('scalar', codebook.COMPONENTS, (c) => analysis.scalarSql(c)),
    perKey('audio', acoustic.FILTER_KEYS, (key) => audioAnalysis.audioSql(key)),
    held_('years', () => query(YEARS_SQL)),
    held_('tempo', () => audioAnalysis.tempoRange(db)),
  ]);
}

// ---- the answer ----

async function browseFacets(db, query) {
  const cache = await current(db);
  const active = activeFilters(db, cache, query);
  const [sets, [songs, languages, countries, themes, scalars, audios, years, tempo]] = await Promise.all([
    Promise.all(active.map((a) => a.ids)),
    allRows(db, cache),
  ]);

  // Does a song pass every active filter other than `excluded`?
  const allows = (excluded) => {
    const applying = sets.filter((_, i) => active[i].name !== excluded);
    return (songId) => applying.every((set) => set.has(songId));
  };
  const under = (rows, excluded) => {
    const ok = allows(excluded);
    return rows.filter((r) => ok(r.song_id));
  };
  const count = (rows, test) => rows.reduce((n, r) => n + (test(r) ? 1 : 0), 0);

  const byLength = under(songs, 'length');
  const availability = under(songs, 'available');
  const toggles = under(songs, 'analysis_toggle');
  const byLanguage = new Map();
  for (const { lang } of under(languages, 'language')) byLanguage.set(lang, (byLanguage.get(lang) || 0) + 1);
  const { countries: countryCounts, no_country } = countCountries(countries, allows('country'));

  return {
    genre_tree: genres.buildGenreTree(under(songs, 'genre')),
    facets: analysis.facetTreeFrom(new Map([...themes].map(([column, rows]) => [column, under(rows, 'analysis')]))),
    scalar_facets: analysis.scalarFacetsFrom(Object.fromEntries(
      codebook.COMPONENTS.map((c, i) => [c.key, countRows(under(scalars[i], `scalar:${c.key}`))]))),
    audio_facets: audioAnalysis.audioFacetsFrom(Object.fromEntries(
      acoustic.FILTER_KEYS.map((key, i) => [key, countRows(under(audios[i], `audio:${key}`))]))),
    tempo_range: tempo,
    length_buckets: genres.LENGTH_BUCKETS.map((b) => ({
      value: b.value,
      label: b.label,
      count: count(byLength, (r) => r.duration_ms >= b.min && (b.max === null || r.duration_ms < b.max)),
    })),
    availability: {
      on_spotify: count(availability, (r) => r.on_spotify),
      has_youtube: count(availability, (r) => r.has_youtube),
      has_analysis: count(toggles, (r) => r.has_analysis),
      coded_count: count(toggles, (r) => r.has_codes),
    },
    // Most songs first; equal counts keep the database's alphabetical order (the rows arrive in it).
    languages: [...byLanguage].map(([value, n]) => ({ value, count: n })).sort((a, b) => b.count - a.count),
    countries: countryCounts,
    no_country,
    year_range: years[0] || { min_year: null, max_year: null },
  };
}

// Reads the rows before the first visitor needs them.
async function warm(db) {
  await browseFacets(db, {});
}

module.exports = { browseFacets, warm, remember, FILTERS };
