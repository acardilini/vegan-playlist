const express = require('express');
const pool = require('../database/db');
const analysis = require('../services/analysis');
const artistFacts = require('../services/artistFacts');
const genres_svc = require('../services/genres');
const browse = require('../services/browseFilters');
const { liveSearchParts } = require('../services/browseQuery');
const codebook = require('../services/metadataCodebook');
const acousticCodebook = require('../services/acousticCodebook');
const audioAnalysis = require('../services/audioAnalysis');
const platformLinks = require('../services/platformLinks');
const { countryFacets } = require('../services/countryFacets');
const { isCountryName } = require('../utils/countryNames');
const { parseId, clampPaging } = require('../utils/params');
const router = express.Router();

// Live site stats (homepage)
router.get('/db-stats', async (req, res) => {
  try {
    const songCount = await pool.query(`SELECT COUNT(*) FROM songs WHERE status = 'included' AND published = true`);
    const artistCount = await pool.query(`
      SELECT COUNT(DISTINCT a.id) FROM artists a
      JOIN song_artists sa ON a.id = sa.artist_id
      JOIN songs s ON sa.song_id = s.id
      WHERE s.status = 'included' AND s.published = true`);
    const albumCount = await pool.query(`
      SELECT COUNT(DISTINCT album_id) FROM songs
      WHERE status = 'included' AND published = true AND album_id IS NOT NULL`);

    // Songs with no stored duration contribute nothing, so this slightly under-counts.
    const durationSum = await pool.query(`
      SELECT COALESCE(SUM(duration_ms), 0) AS ms FROM songs
      WHERE status = 'included' AND published = true`);

    res.json({
      songs: parseInt(songCount.rows[0].count),
      artists: parseInt(artistCount.rows[0].count),
      albums: parseInt(albumCount.rows[0].count),
      hours: Math.round(Number(durationSum.rows[0].ms) / 3600000)
    });
  } catch (error) {
    console.error('Database stats error:', error);
    res.status(500).json({ error: 'Database error' });
  }
});

// Get featured/random songs for homepage - MANUAL PINS + SMART SELECTION
router.get('/songs/featured', async (req, res) => {
  try {
    const asked = parseInt(req.query.limit, 10);
    const limit = Number.isSafeInteger(asked) && asked >= 1 ? Math.min(asked, 4) : 4; // 1 to 4 songs; junk or a negative number gives 4
    
    // SIMPLIFIED: Just get manually featured songs first, then fill with random
    let featuredSongs = [];
    
    // 1. Get manually pinned songs. RANDOM() cycles the set when more than `limit`
    //    are pinned (a rotation through the curated pins on each load).
    const pinnedResult = await pool.query(`
      SELECT 
        s.id, s.spotify_id, s.title, s.duration_ms, s.popularity, s.spotify_url,
        s.playlist_added_at, ${audioAnalysis.MOOD_SUBQUERY()} AS mood_code,
        al.name as album_name, al.release_date, al.images as album_images,
        ARRAY_AGG(DISTINCT a.name) as artists,
        ARRAY_AGG(DISTINCT genre_elem) FILTER (WHERE genre_elem IS NOT NULL) as artist_genres,
        ${genres_svc.EFFECTIVE_GENRE_SUBQUERY} AS genre
      FROM songs s
      LEFT JOIN albums al ON s.album_id = al.id
      JOIN song_artists sa ON s.id = sa.song_id
      JOIN artists a ON sa.artist_id = a.id
      LEFT JOIN LATERAL UNNEST(COALESCE(a.genres, ARRAY[]::text[])) AS genre_elem ON true
      WHERE s.featured = true AND s.status = 'included' AND s.published = true
      GROUP BY s.id, s.spotify_id, s.title, s.duration_ms, s.popularity, s.spotify_url,
               s.playlist_added_at,
               al.name, al.release_date, al.images
      ORDER BY RANDOM()
      LIMIT $1
    `, [limit]);

    featuredSongs = audioAnalysis.attachMood(pinnedResult.rows);
    
    // 2. If we need more songs, fill with random ones
    if (featuredSongs.length < limit) {
      const remainingSlots = limit - featuredSongs.length;
      const usedIds = featuredSongs.map(s => s.id);
      
      let randomQuery = `
        SELECT 
          s.id, s.spotify_id, s.title, s.duration_ms, s.popularity, s.spotify_url,
          s.playlist_added_at, ${audioAnalysis.MOOD_SUBQUERY()} AS mood_code,
          al.name as album_name, al.release_date, al.images as album_images,
          ARRAY_AGG(DISTINCT a.name) as artists,
          ARRAY_AGG(DISTINCT genre_elem) FILTER (WHERE genre_elem IS NOT NULL) as artist_genres,
          ${genres_svc.EFFECTIVE_GENRE_SUBQUERY} AS genre
        FROM songs s
        LEFT JOIN albums al ON s.album_id = al.id
        JOIN song_artists sa ON s.id = sa.song_id
        JOIN artists a ON sa.artist_id = a.id
        LEFT JOIN LATERAL UNNEST(COALESCE(a.genres, ARRAY[]::text[])) AS genre_elem ON true
        WHERE (s.featured = false OR s.featured IS NULL) AND s.status = 'included' AND s.published = true
      `;
      
      const queryParams = [];
      
      if (usedIds.length > 0) {
        randomQuery += ' AND s.id != ALL($1)';
        queryParams.push(usedIds);
      }
      
      randomQuery += `
        GROUP BY s.id, s.spotify_id, s.title, s.duration_ms, s.popularity, s.spotify_url,
                 s.playlist_added_at,
                 al.name, al.release_date, al.images
        ORDER BY COALESCE(s.playlist_added_at, s.date_added) DESC NULLS LAST
        LIMIT $${queryParams.length + 1}
      `;
      
      queryParams.push(remainingSlots);
      
      const randomResult = await pool.query(randomQuery, queryParams);
      featuredSongs.push(...audioAnalysis.attachMood(randomResult.rows));
    }
    
    res.json(featuredSongs);
  } catch (error) {
    console.error('Error fetching enhanced featured songs:', error);
    res.status(500).json({ 
      error: 'Failed to fetch enhanced featured songs' });
  }
});

// Get single song by ID
// "My playlist": the live songs among up to 300 ids, in the order asked, as slim rows (id, title, artists and the
// song page's default video). Registered before /songs/:id so "by-ids" is not read as an id.
const PLAYLIST_ROW_SQL = `
  s.id,
  s.title,
  ARRAY_AGG(DISTINCT a.name) AS artists,
  yv.youtube_id`;
const PLAYLIST_VIDEO_JOIN = `
  LEFT JOIN LATERAL (
    SELECT youtube_id FROM youtube_videos
    WHERE song_id = s.id
    ORDER BY is_primary DESC, created_at DESC, id DESC
    LIMIT 1
  ) yv ON true`;

router.get('/songs/by-ids', async (req, res) => {
  try {
    const raw = req.query.ids;
    if (typeof raw !== 'string' || raw === '') return res.status(400).json({ error: 'Bad request' });
    const parts = raw.split(',');
    if (parts.length > 300) return res.status(400).json({ error: 'Bad request' });
    const ids = [];
    for (const part of parts) {
      const id = parseId(part);
      if (id === null) return res.status(400).json({ error: 'Bad request' });
      if (!ids.includes(id)) ids.push(id);
    }
    const result = await pool.query(`
      SELECT ${PLAYLIST_ROW_SQL}
      FROM songs s
      JOIN song_artists sart ON sart.song_id = s.id
      JOIN artists a ON a.id = sart.artist_id
      ${PLAYLIST_VIDEO_JOIN}
      WHERE s.id = ANY($1::bigint[]) AND s.status = 'included' AND s.published = true
      GROUP BY s.id, yv.youtube_id
      ORDER BY array_position($1::bigint[], s.id)
    `, [ids]);
    res.json({ songs: result.rows });
  } catch (error) {
    console.error('Error fetching songs by ids:', error.code || 'error');
    res.status(500).json({ error: 'Failed to fetch songs' });
  }
});

router.get('/songs/:id', async (req, res) => {
  try {
    const songId = parseId(req.params.id);
    if (songId === null) return res.status(400).json({ error: 'Invalid song id' });
    
    const result = await pool.query(`
      SELECT 
        s.id,
        s.spotify_id,
        s.title,
        s.duration_ms,
        s.popularity,
        s.spotify_url,
        s.preview_url,
        s.explicit,
        s.track_number,
        s.disc_number,
        s.playlist_added_at,
        ${audioAnalysis.MOOD_SUBQUERY()} AS mood_code,
        s.lyrics_url,
        s.lyrics_source,
        s.lyrics_highlights,
        s.language,
        s.no_video_display,
        s.bandcamp_url,
        s.soundcloud_url,
        s.spotify_dormant,
        al.name as album_name,
        al.release_date,
        al.images as album_images,
        al.spotify_url as album_spotify_url,
        ARRAY_AGG(DISTINCT jsonb_build_object(
          'id', a.id,
          'name', a.name,
          'spotify_id', a.spotify_id,
          'spotify_url', a.spotify_url,
          'genres', a.genres,
          'popularity', a.popularity,
          'followers', a.followers
        )) as artists,
        ${genres_svc.EFFECTIVE_GENRE_SUBQUERY} AS genre
      FROM songs s
      LEFT JOIN albums al ON s.album_id = al.id
      JOIN song_artists sa ON s.id = sa.song_id
      JOIN artists a ON sa.artist_id = a.id
      WHERE s.id = $1 AND s.status = 'included' AND s.published = true
      GROUP BY s.id, s.language, al.id
    `, [songId]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Song not found' });
    }
    
    const song = audioAnalysis.attachMood(result.rows)[0];
    song.platform_links = await platformLinks.publicLinks(pool, song.id);   // confirmed links only
    res.json(song);
  } catch (error) {
    console.error('Error fetching song:', error);
    res.status(500).json({ error: 'Failed to fetch song' });
  }
});

// Advanced search and filter songs
router.get('/search', async (req, res) => {
  try {
    console.log('🔍 Search endpoint hit with query:', req.query);
    const {
      q,
      sort_by = 'popularity'
    } = req.query;
    const { page, limit, offset } = clampPaging(req.query);

    const parts = liveSearchParts(req.query);
    const queryParams = [...parts.params];
    const paramIndex = parts.nextIndex;
    const whereClause = parts.whereClause;
    const extraJoins = parts.extraJoins;

    // Sorting (whitelisted field + direction; see services/browseFilters.buildOrderBy)
    const orderBy = browse.buildOrderBy(sort_by, req.query.dir);

    // Pagination
    queryParams.push(limit, offset);

    const searchQuery = `
      SELECT
        s.id,
        s.spotify_id,
        s.title,
        s.duration_ms,
        s.popularity,
        s.spotify_url,
        ${audioAnalysis.MOOD_SUBQUERY()} AS mood_code,
        al.name as album_name,
        al.release_date,
        al.images as album_images,
        ARRAY_AGG(DISTINCT a.name) as artists,
        ARRAY_AGG(DISTINCT genre_elem) FILTER (WHERE genre_elem IS NOT NULL) as artist_genres,
        ${genres_svc.EFFECTIVE_GENRE_SUBQUERY} AS genre
      FROM songs s
      LEFT JOIN albums al ON s.album_id = al.id
      JOIN song_artists sart ON s.id = sart.song_id
      JOIN artists a ON sart.artist_id = a.id
      LEFT JOIN LATERAL UNNEST(COALESCE(a.genres, ARRAY[]::text[])) AS genre_elem ON true
      ${extraJoins}
      ${whereClause}
      GROUP BY s.id, al.id
      ${orderBy}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    const result = await pool.query(searchQuery, queryParams);

    // Get total count for pagination
    const countQuery = `
      SELECT COUNT(DISTINCT s.id) as total
      FROM songs s
      LEFT JOIN albums al ON s.album_id = al.id
      JOIN song_artists sart ON s.id = sart.song_id
      JOIN artists a ON sart.artist_id = a.id
      ${extraJoins}
      ${whereClause}
    `;
    
    const countResult = await pool.query(countQuery, queryParams.slice(0, -2));
    const total = parseInt(countResult.rows[0].total);

    res.json({
      songs: audioAnalysis.attachMood(result.rows),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      },
      filters_applied: {
        query: q || null,
        genres: req.query.genres ? (Array.isArray(req.query.genres) ? req.query.genres : [req.query.genres]) : null,
        parent_genres: req.query.parent_genres ? [].concat(req.query.parent_genres) : null,
        year_range: { from: req.query.year_from || null, to: req.query.year_to || null },
        sort_by
      }
    });
  } catch (error) {
    console.error('Error in advanced search:', error);
    res.status(500).json({ error: 'Failed to search songs' });
  }
});

// "My playlist": every song a browse search matches (no paging), as slim rows, for "Add all" and "Open all in
// YouTube". Same filters, live gate and ordering as /search because it shares liveSearchParts; capped at 2000 rows,
// `total` is the true match count.
const EXPORT_CEILING = 2000;
router.get('/search/export', async (req, res) => {
  try {
    const { sort_by = 'popularity' } = req.query;
    const parts = liveSearchParts(req.query);
    const orderBy = browse.buildOrderBy(sort_by, req.query.dir);
    const from = `
      FROM songs s
      LEFT JOIN albums al ON s.album_id = al.id
      JOIN song_artists sart ON s.id = sart.song_id
      JOIN artists a ON sart.artist_id = a.id
      ${parts.extraJoins}`;

    const rows = await pool.query(`
      SELECT ${PLAYLIST_ROW_SQL}
      ${from}
      ${PLAYLIST_VIDEO_JOIN}
      ${parts.whereClause}
      GROUP BY s.id, al.id, yv.youtube_id
      ${orderBy}
      LIMIT ${EXPORT_CEILING}
    `, parts.params);
    const count = await pool.query(`SELECT COUNT(DISTINCT s.id) AS total ${from} ${parts.whereClause}`, parts.params);
    res.json({ total: parseInt(count.rows[0].total, 10), songs: rows.rows });
  } catch (error) {
    console.error('Error exporting search:', error.code || 'error');
    res.status(500).json({ error: 'Failed to export songs' });
  }
});

// Get filter options and counts for the browse UI.
router.get('/filter-options', async (req, res) => {
  try {
    const LIVE = `s.status = 'included' AND s.published = true`;

    // Effective genre per live song (song genre, else primary artist's first genre).
    const effectiveGenreQuery = `
      SELECT ${genres_svc.EFFECTIVE_GENRE_EXPR} AS effective_genre
      FROM songs s
      ${genres_svc.EFFECTIVE_GENRE_JOIN}
      WHERE ${LIVE}`;

    const yearRangeQuery = `
      SELECT MIN(EXTRACT(YEAR FROM release_date)) AS min_year,
             MAX(EXTRACT(YEAR FROM release_date)) AS max_year
      FROM albums
      WHERE release_date IS NOT NULL
        AND id IN (SELECT album_id FROM songs WHERE status = 'included' AND published = true AND album_id IS NOT NULL)`;

    const languagesQuery = `
      SELECT lang AS value, COUNT(*)::int AS count
      FROM songs s, unnest(s.language) AS lang
      WHERE s.status = 'included' AND s.published = true
      GROUP BY lang
      ORDER BY count DESC, value ASC`;

    const lengthCountsQuery = `
      SELECT
        COUNT(*) FILTER (WHERE duration_ms < 120000)::int AS short,
        COUNT(*) FILTER (WHERE duration_ms >= 120000 AND duration_ms < 240000)::int AS medium,
        COUNT(*) FILTER (WHERE duration_ms >= 240000)::int AS long
      FROM songs
      WHERE status = 'included' AND published = true AND duration_ms > 0`;

    const availabilityQuery = `
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE spotify_id IS NOT NULL AND spotify_id <> '')::int AS on_spotify,
        COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM youtube_videos yv WHERE yv.song_id = songs.id))::int AS has_youtube,
        COUNT(*) FILTER (WHERE ${analysis.hasAnalysisExists('songs')})::int AS has_analysis
      FROM songs
      WHERE status = 'included' AND published = true`;

    const [effGenres, yearRange, languages, lengthCounts, availability] = await Promise.all([
      pool.query(effectiveGenreQuery),
      pool.query(yearRangeQuery),
      pool.query(languagesQuery),
      pool.query(lengthCountsQuery),
      pool.query(availabilityQuery),
    ]);

    const lc = lengthCounts.rows[0] || {};
    res.json({
      genre_tree: genres_svc.buildGenreTree(effGenres.rows),
      year_range: yearRange.rows[0] || { min_year: null, max_year: null },
      languages: languages.rows,
      length_buckets: genres_svc.LENGTH_BUCKETS.map(b => ({ value: b.value, label: b.label, count: lc[b.value] || 0 })),
      availability: availability.rows[0] || { total: 0, on_spotify: 0, has_youtube: 0, has_analysis: 0 },
    });
  } catch (error) {
    console.error('Error fetching filter options:', error);
    res.status(500).json({ error: 'Failed to fetch filter options' });
  }
});

// Dynamic, cross-filtered facet counts (exclude-self). Same params as /search.
router.get('/browse-facets', async (req, res) => {
  try {
    const f = req.query;
    const LIVE = `s.status = 'included' AND s.published = true`;
    const whereSql = (bw) => 'WHERE ' + [LIVE, ...bw.where].join(' AND ');

    const bwG = browse.buildWhere(f, { exclude: 'genre' });
    const genreSql = `SELECT DISTINCT s.id, ${genres_svc.EFFECTIVE_GENRE_EXPR} AS effective_genre
      FROM songs s${browse.joinSql({ ...bwG.joins, effectiveGenre: true })} ${whereSql(bwG)}`;

    const bwL = browse.buildWhere(f, { exclude: 'length' });
    const lengthSql = `SELECT
        COUNT(DISTINCT s.id) FILTER (WHERE s.duration_ms >= 1 AND s.duration_ms < 120000)::int AS short,
        COUNT(DISTINCT s.id) FILTER (WHERE s.duration_ms >= 120000 AND s.duration_ms < 240000)::int AS medium,
        COUNT(DISTINCT s.id) FILTER (WHERE s.duration_ms >= 240000)::int AS long
      FROM songs s${browse.joinSql(bwL.joins)} ${whereSql(bwL)}`;

    const bwA = browse.buildWhere(f, { exclude: 'available' });
    const availSql = `SELECT
        COUNT(DISTINCT s.id) FILTER (WHERE s.spotify_id IS NOT NULL AND s.spotify_id <> '')::int AS on_spotify,
        COUNT(DISTINCT s.id) FILTER (WHERE EXISTS (SELECT 1 FROM youtube_videos yv WHERE yv.song_id = s.id))::int AS has_youtube
      FROM songs s${browse.joinSql(bwA.joins)} ${whereSql(bwA)}`;

    const bwT = browse.buildWhere(f, { exclude: 'analysis_toggle' });
    const toggleSql = `SELECT
        COUNT(DISTINCT s.id) FILTER (WHERE ${analysis.hasAnalysisExists('s')})::int AS has_analysis,
        COUNT(DISTINCT s.id) FILTER (WHERE ${analysis.hasCodesExists('s')})::int AS coded_count
      FROM songs s${browse.joinSql(bwT.joins)} ${whereSql(bwT)}`;

    const bwLang = browse.buildWhere(f, { exclude: 'language' });
    const langSql = `SELECT lang AS value, COUNT(DISTINCT s.id)::int AS count
      FROM songs s${browse.joinSql(bwLang.joins)} CROSS JOIN LATERAL unnest(s.language) AS lang
      ${whereSql(bwLang)}
      GROUP BY lang ORDER BY count DESC, value ASC`;

    const bwC = browse.buildWhere(f, { exclude: 'country' });
    const countryConstraint = { joinSql: browse.joinSql(bwC.joins), where: bwC.where, params: bwC.params };

    const bwAn = browse.buildWhere(f, { exclude: 'analysis', startIndex: 1 });
    const constraint = { joinSql: browse.joinSql(bwAn.joins), where: bwAn.where, params: bwAn.params };

    // One exclude-self constraint per scalar component.
    const scalarConstraints = {};
    for (const c of codebook.COMPONENTS) {
      const bwS = browse.buildWhere(f, { exclude: `scalar:${c.key}`, startIndex: 1 });
      scalarConstraints[c.key] = {
        joinSql: browse.joinSql(bwS.joins), where: bwS.where, params: bwS.params,
      };
    }

    // One exclude-self constraint per audio dimension (and the samples filter).
    const audioConstraints = {};
    for (const key of acousticCodebook.FILTER_KEYS) {
      const bwAu = browse.buildWhere(f, { exclude: `audio:${key}`, startIndex: 1 });
      audioConstraints[key] = {
        joinSql: browse.joinSql(bwAu.joins), where: bwAu.where, params: bwAu.params,
      };
    }

    const yearSql = `SELECT MIN(EXTRACT(YEAR FROM release_date)) AS min_year, MAX(EXTRACT(YEAR FROM release_date)) AS max_year
      FROM albums WHERE release_date IS NOT NULL
        AND id IN (SELECT album_id FROM songs WHERE status = 'included' AND published = true AND album_id IS NOT NULL)`;

    const [gR, lR, aR, tR, langR, facets, yR, scalar_facets, audio_facets, tempo_range, byCountry] =
      await Promise.all([
        pool.query(genreSql, bwG.params),
        pool.query(lengthSql, bwL.params),
        pool.query(availSql, bwA.params),
        pool.query(toggleSql, bwT.params),
        pool.query(langSql, bwLang.params),
        analysis.facetTree(pool, constraint),
        pool.query(yearSql),
        analysis.scalarFacets(pool, scalarConstraints),
        audioAnalysis.audioFacets(pool, audioConstraints),
        audioAnalysis.tempoRange(pool),
        countryFacets(pool, countryConstraint),
      ]);

    const lc = lR.rows[0] || {};
    res.json({
      genre_tree: genres_svc.buildGenreTree(gR.rows),
      facets,
      scalar_facets,
      audio_facets,
      tempo_range,
      length_buckets: genres_svc.LENGTH_BUCKETS.map(b => ({ value: b.value, label: b.label, count: lc[b.value] || 0 })),
      availability: {
        on_spotify: aR.rows[0]?.on_spotify || 0,
        has_youtube: aR.rows[0]?.has_youtube || 0,
        has_analysis: tR.rows[0]?.has_analysis || 0,
        coded_count: tR.rows[0]?.coded_count || 0,
      },
      languages: langR.rows,
      countries: byCountry.countries,
      no_country: byCountry.no_country,
      year_range: yR.rows[0] || { min_year: null, max_year: null },
    });
  } catch (error) {
    console.error('Error in browse-facets:', error);
    res.status(500).json({ error: 'Failed to load browse facets' });
  }
});

// Filter options for the Artists list. Counts are of listed artists (those with a live song).
router.get('/artist-filter-options', async (req, res) => {
  try {
    const liveArtist = `EXISTS (SELECT 1 FROM song_artists sa JOIN songs s ON s.id = sa.song_id
      WHERE sa.artist_id = a.id AND s.status = 'included' AND s.published = true)`;
    const [genreRows, countryRows, yearRows] = await Promise.all([
      pool.query(`SELECT a.id AS artist_id, g.genre FROM artists a
        LEFT JOIN LATERAL UNNEST(a.genres) AS g(genre) ON true WHERE ${liveArtist}`),
      pool.query(`SELECT a.country AS value, COUNT(*)::int AS count FROM artists a
        WHERE a.country IS NOT NULL AND ${liveArtist} GROUP BY a.country ORDER BY count DESC, value ASC`),
      pool.query(`SELECT MIN(EXTRACT(YEAR FROM al.release_date))::int AS min_year,
          MAX(EXTRACT(YEAR FROM al.release_date))::int AS max_year
        FROM songs s JOIN albums al ON al.id = s.album_id
        WHERE s.status = 'included' AND s.published = true
          AND EXISTS (SELECT 1 FROM song_artists sa WHERE sa.song_id = s.id)`),
    ]);
    const countries = countryRows.rows.filter((r) => isCountryName(r.value)); // 'International' is not a place
    const artists = new Set(genreRows.rows.map((r) => r.artist_id)).size;
    res.json({
      genre_tree: genres_svc.artistGenreTree(genreRows.rows),
      countries,
      no_country: artists - countries.reduce((n, c) => n + c.count, 0),
      year_range: yearRows.rows[0],
    });
  } catch (error) {
    console.error('Error fetching artist filter options:', error.code || error.name);
    res.status(500).json({ error: 'Failed to fetch artist filter options' });
  }
});

// A repeated query value as a list of non-empty strings; anything else in there is dropped.
const textList = (v) => [].concat(v ?? []).filter((x) => typeof x === 'string' && x.trim());
const asYear = (v) => (typeof v === 'string' && /^[0-9]{4}$/.test(v) ? Number(v) : null);

// Search and filter artists (must come before /:id route)
router.get('/artists/search', async (req, res) => {
  try {
    const { 
      q: query,
      genres,
      parent_genres,
      min_songs = 1,
      min_followers,
      max_followers,
      min_popularity,
      max_popularity,
      year_from,
      year_to,
      sort_by = 'song_count',
      name_only,
      countries
    } = req.query;
    const { page, limit, offset } = clampPaging(req.query);

    let whereConditions = [];
    let queryParams = [];
    let paramIndex = 1;

    // Text search. `name_only=1` (the homepage Artists strip) matches the name alone, so a
    // topic search like "vivisection" does not surface artists whose bio merely mentions it.
    if (query && query.trim()) {
      const searchTerm = `%${query.trim()}%`;
      whereConditions.push(name_only === '1'
        ? `LOWER(a.name) LIKE LOWER($${paramIndex})`
        : `(
        LOWER(a.name) LIKE LOWER($${paramIndex}) OR
        LOWER(a.bio) LIKE LOWER($${paramIndex}) OR
        LOWER(a.vegan_advocacy_notes) LIKE LOWER($${paramIndex})
      )`);
      queryParams.push(searchTerm);
      paramIndex++;
    }

    // Genre filter: any of the artist's genres is one of the ticked ones, or files under a family named without any of
    // them (a link naming the family alone). Whatever its case.
    const genreList = textList(genres).map((g) => g.toLowerCase().trim());
    const families = genres_svc.bareFamilies(textList(parent_genres), genreList);
    if (genreList.length || families.length) {
      let wanted = genreList;
      if (families.length) {
        // Every stored genre that files under the family (not just the hierarchy's listed ones), so the count shown
        // beside a family equals what naming it returns - 'other' included.
        const stored = (await pool.query(
          `SELECT DISTINCT LOWER(TRIM(g)) AS genre FROM artists a, UNNEST(a.genres) AS g WHERE TRIM(g) <> ''`)).rows;
        wanted = [...genreList, ...genres_svc.genresForParents(stored.map((r) => r.genre), families)];
      }
      whereConditions.push(`EXISTS (SELECT 1 FROM UNNEST(a.genres) AS g(genre) WHERE LOWER(TRIM(g.genre)) = ANY($${paramIndex}::text[]))`);
      queryParams.push(wanted);
      paramIndex++;
    }

    const countryList = textList(countries);
    if (countryList.length) {
      whereConditions.push(`a.country = ANY($${paramIndex}::text[])`);
      queryParams.push(countryList);
      paramIndex++;
    }

    // Followers filter
    if (min_followers) {
      whereConditions.push(`a.followers >= $${paramIndex}`);
      queryParams.push(parseInt(min_followers));
      paramIndex++;
    }
    if (max_followers) {
      whereConditions.push(`a.followers <= $${paramIndex}`);
      queryParams.push(parseInt(max_followers));
      paramIndex++;
    }

    // Popularity filter
    if (min_popularity) {
      whereConditions.push(`a.popularity >= $${paramIndex}`);
      queryParams.push(parseInt(min_popularity));
      paramIndex++;
    }
    if (max_popularity) {
      whereConditions.push(`a.popularity <= $${paramIndex}`);
      queryParams.push(parseInt(max_popularity));
      paramIndex++;
    }

    // Active years: from the artist's first live release to their last. That span overlaps the chosen years when
    // some release is at or after the start and some release is at or before the end.
    const yearFrom = asYear(year_from);
    const yearTo = asYear(year_to);
    if (yearFrom) {
      whereConditions.push(`EXISTS (
        SELECT 1 FROM songs s2 
        JOIN albums al2 ON s2.album_id = al2.id 
        JOIN song_artists sa2 ON s2.id = sa2.song_id 
        WHERE sa2.artist_id = a.id
        AND s2.status = 'included' AND s2.published = true
        AND EXTRACT(YEAR FROM al2.release_date) >= $${paramIndex}
      )`);
      queryParams.push(yearFrom);
      paramIndex++;
    }
    if (yearTo) {
      whereConditions.push(`EXISTS (
        SELECT 1 FROM songs s2 
        JOIN albums al2 ON s2.album_id = al2.id 
        JOIN song_artists sa2 ON s2.id = sa2.song_id 
        WHERE sa2.artist_id = a.id
        AND s2.status = 'included' AND s2.published = true
        AND EXTRACT(YEAR FROM al2.release_date) <= $${paramIndex}
      )`);
      queryParams.push(yearTo);
      paramIndex++;
    }

    // Minimum songs filter
    // a junk or huge value falls back to 1: it must never reach the query as NaN
    const askedMin = parseInt(min_songs, 10);
    const minSongs = Number.isSafeInteger(askedMin) && askedMin >= 1 && askedMin <= 100000 ? askedMin : 1;
    const havingClause = `HAVING COUNT(DISTINCT s.id) >= $${paramIndex}`;
    queryParams.push(minSongs);
    paramIndex++;

    // Build WHERE clause
    const whereClause = whereConditions.length > 0 ? 
      `WHERE ${whereConditions.join(' AND ')}` : '';

    // Sorting options
    let orderBy = 'ORDER BY song_count DESC, a.name ASC';
    switch (sort_by) {
      case 'name':
        orderBy = 'ORDER BY a.name ASC';
        break;
      case 'popularity':
        orderBy = 'ORDER BY a.popularity DESC NULLS LAST, a.name ASC';
        break;
      case 'followers':
        orderBy = 'ORDER BY a.followers DESC NULLS LAST, a.name ASC';
        break;
      default:
        orderBy = 'ORDER BY song_count DESC, a.name ASC';
    }

    // Pagination
    queryParams.push(limit, offset);

    const searchQuery = `
      SELECT 
        a.id,
        a.name,
        a.spotify_id,
        a.spotify_url,
        a.genres,
        a.images,
        a.followers,
        a.popularity,
        a.bio,
        a.vegan_advocacy_notes,
        a.country,
        COUNT(DISTINCT s.id) as song_count,
        AVG(s.popularity) as avg_song_popularity
      FROM artists a
      JOIN song_artists sa ON a.id = sa.artist_id
      JOIN songs s ON sa.song_id = s.id AND s.status = 'included' AND s.published = true
      ${whereClause}
      GROUP BY a.id
      ${havingClause}
      ${orderBy}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    const result = await pool.query(searchQuery, queryParams);

    // Get total count for pagination
    const countQuery = `
      SELECT COUNT(DISTINCT a.id) as total
      FROM artists a
      JOIN song_artists sa ON a.id = sa.artist_id
      JOIN songs s ON sa.song_id = s.id AND s.status = 'included' AND s.published = true
      ${whereClause}
      GROUP BY a.id
      ${havingClause}
    `;
    
    const countResult = await pool.query(countQuery, queryParams.slice(0, -2));
    const total = countResult.rows.length;

    res.json({
      artists: result.rows,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      },
      filters_applied: {
        query: query || null,
        genres: genreList.length ? genreList : null,
        countries: countryList.length ? countryList : null,
        min_songs: minSongs,
        min_followers: min_followers ? parseInt(min_followers) : null,
        max_followers: max_followers ? parseInt(max_followers) : null,
        min_popularity: min_popularity ? parseInt(min_popularity) : null,
        max_popularity: max_popularity ? parseInt(max_popularity) : null,
        year_range: { from: yearFrom, to: yearTo },
        sort_by
      }
    });
  } catch (error) {
    console.error('Error in artist search:', error);
    res.status(500).json({ error: 'Failed to search artists' });
  }
});

// Get individual artist with their songs
router.get('/artists/:id', async (req, res) => {
  try {
    const artistId = parseId(req.params.id);
    if (artistId === null) return res.status(400).json({ error: 'Invalid artist id' });
    
    // Get artist details
    const artistResult = await pool.query(`
      SELECT 
        a.id,
        a.spotify_id,
        a.name,
        a.spotify_url,
        a.genres,
        a.images,
        a.followers,
        a.popularity,
        a.bio,
        a.vegan_advocacy_notes,
        a.website_url,
        a.bandcamp_url
      FROM artists a
      WHERE a.id = $1
        AND EXISTS (SELECT 1 FROM song_artists sa JOIN songs s ON s.id = sa.song_id
                    WHERE sa.artist_id = a.id AND s.status = 'included' AND s.published = true)
    `, [artistId]);

    if (artistResult.rows.length === 0) {
      return res.status(404).json({ error: 'Artist not found' });
    }
    
    const artist = artistResult.rows[0];
    
    // Get all songs by this artist
    const songsResult = await pool.query(`
      SELECT 
        s.id,
        s.spotify_id,
        s.title,
        s.duration_ms,
        s.popularity,
        s.spotify_url,
        s.preview_url,
        ${audioAnalysis.MOOD_SUBQUERY()} AS mood_code,
        al.name as album_name,
        al.release_date,
        al.images as album_images,
        ARRAY_AGG(DISTINCT a2.name) as collaborators
      FROM songs s
      LEFT JOIN albums al ON s.album_id = al.id
      JOIN song_artists sa ON s.id = sa.song_id
      JOIN song_artists sa2 ON s.id = sa2.song_id
      JOIN artists a2 ON sa2.artist_id = a2.id
      WHERE sa.artist_id = $1 AND s.status = 'included' AND s.published = true
      GROUP BY s.id, al.id
      ORDER BY s.popularity DESC, s.title ASC
    `, [artistId]);
    
    // Get artist statistics
    const statsResult = await pool.query(`
      SELECT 
        COUNT(DISTINCT s.id) as total_songs,
        COUNT(DISTINCT al.id) as total_albums,
        AVG(s.popularity) as avg_popularity
      FROM songs s
      LEFT JOIN albums al ON s.album_id = al.id
      JOIN song_artists sa ON s.id = sa.song_id
      WHERE sa.artist_id = $1 AND s.status = 'included' AND s.published = true
    `, [artistId]);
    
    artist.facts = await artistFacts.publicFacts(pool, artist.id); // accepted facts only; null when there are none
    res.json({
      artist,
      songs: audioAnalysis.attachMood(songsResult.rows),
      stats: statsResult.rows[0]
    });
  } catch (error) {
    console.error('Error fetching artist:', error);
    res.status(500).json({ error: 'Failed to fetch artist details' });
  }
});

module.exports = router;