// What the text version of a page is made from. The same live-song rule and only the columns the public API
// already serves; no lyric quotes (a subject is copied as its code and name only).
const fs = require('node:fs');
const path = require('node:path');
const analysis = require('./analysis');
const artistFacts = require('./artistFacts');
const genres = require('./genres');
const stories = require('./stories');
const { liveSearchParts } = require('./browseQuery');
const { getParentGenre } = require('../utils/genreMapping');
const { parseId } = require('../utils/params');
const { words } = require('../utils/pageWords');

const LIVE = `s.status = 'included' AND s.published = true`;
const STORIES_DIR = path.join(__dirname, '..', 'data', 'stories');
const YEAR = 'EXTRACT(YEAR FROM al.release_date)::int';

// An id the database could not hold is simply not a record (asking it would raise an error).
const recordId = (raw) => {
  const id = parseId(raw);
  return id !== null && id <= 2147483647 ? id : null;
};

async function songData(db, id) {
  const songId = recordId(id);
  if (songId === null) return null;
  const song = (await db.query(
    `SELECT s.title, ${genres.EFFECTIVE_GENRE_SUBQUERY} AS genre, al.name AS album, ${YEAR} AS year
     FROM songs s LEFT JOIN albums al ON al.id = s.album_id
     WHERE s.id = $1 AND ${LIVE}`, [songId])).rows[0];
  if (!song) return null;
  const artists = (await db.query(
    `SELECT a.id, a.name FROM song_artists sa JOIN artists a ON a.id = sa.artist_id
     WHERE sa.song_id = $1 ORDER BY sa.id`, [songId])).rows;
  const found = await analysis.getSongAnalysis(db, songId);
  return {
    id: songId,
    title: song.title,
    artists,
    year: song.year,
    genre: song.genre || null,
    parentGenre: getParentGenre(song.genre),
    album: song.album || null,
    summary: found?.summary || null,
    sound: found?.audio?.summary || null,
    themes: (found?.themes || []).map(({ label }) => label), // the names only: the evidence is a lyric quote
    // Only what can be a subject page (animals, industries, the environment, speciesism): not the
    // attitudes and groups of people the analysis also codes.
    subjects: (found?.targets || []).filter(({ code }) => Object.hasOwn(words.subjects, code))
      .map(({ code, label }) => ({ code, label })),
  };
}

// The line under the artist's name, as the artist page writes it (frontend utils/artistPageModel.js factsLine).
function factsLine(facts, total) {
  let first = facts?.first_release_year;
  const last = facts?.last_release_year;
  if (first && last && first > last) first = null;
  let range = null;
  if (first && last) range = first === last ? `Released ${first}` : `Released ${first}–${last}`;
  else if (last) range = `Last release ${last}`;
  else if (first) range = `First release ${first}`;
  return [facts?.country, total === 1 ? '1 song' : `${total} songs`, range].filter(Boolean).join(' · ');
}

async function artistData(db, id) {
  const artistId = recordId(id);
  if (artistId === null) return null;
  // The summary is the song page's "In short": the curator's wording, else the AI's, and only where the analysis shows.
  const songs = (await db.query(
    `SELECT s.id, s.title, ${YEAR} AS year,
            CASE WHEN la.song_id IS NULL THEN NULL ELSE COALESCE(ss.text, la.lyric_summary) END AS summary
     FROM song_artists sa JOIN songs s ON s.id = sa.song_id LEFT JOIN albums al ON al.id = s.album_id
     LEFT JOIN ${analysis.LATEST_ANALYSIS} la ON la.song_id = s.id
     LEFT JOIN song_summaries ss ON ss.song_id = s.id AND ss.side = 'lyrics'
     WHERE sa.artist_id = $1 AND ${LIVE}
     ORDER BY al.release_date DESC NULLS LAST, s.title, s.id`, [artistId])).rows;
  if (!songs.length) return null; // no listed song: the public site has no page for them
  const artist = (await db.query(
    `SELECT a.name, a.genres, a.bio, a.vegan_advocacy_notes FROM artists a WHERE a.id = $1`, [artistId])).rows[0];
  const facts = await artistFacts.publicFacts(db, artistId);
  return {
    id: artistId,
    name: artist.name,
    genres: artist.genres || [],
    country: facts?.country || null,
    factsLine: factsLine(facts, songs.length),
    bio: artist.bio || null,
    notes: artist.vegan_advocacy_notes || null,
    songs,
  };
}

// Everyone with an artist page, for the links on /artists (the app itself shows 20 at a time behind buttons).
async function listArtists(db) {
  return (await db.query(
    `SELECT a.id, a.name FROM artists a
     WHERE EXISTS (SELECT 1 FROM song_artists sa JOIN songs s ON s.id = sa.song_id WHERE sa.artist_id = a.id AND ${LIVE})
     ORDER BY LOWER(a.name), a.id`)).rows;
}

// The genre and subject pages that exist (enough songs each), and the site's two totals.
async function listIndex(db) {
  const totals = (await db.query(
    `SELECT COUNT(DISTINCT s.id)::int AS songs, COUNT(DISTINCT sa.artist_id)::int AS artists
     FROM songs s LEFT JOIN song_artists sa ON sa.song_id = s.id WHERE ${LIVE}`)).rows[0];
  const rows = (await db.query(
    `SELECT DISTINCT s.id, ${genres.EFFECTIVE_GENRE_EXPR} AS effective_genre
     FROM songs s ${genres.EFFECTIVE_GENRE_JOIN} WHERE ${LIVE}`)).rows;
  const tree = await analysis.facetTree(db);
  const enough = (entry) => entry.count >= words.listMinimum;
  return {
    songs: totals.songs,
    artists: totals.artists,
    genres: genres.buildGenreTree(rows).parents
      .filter((g) => enough(g) && !words.genresWithoutPage.includes(g.value))
      .map(({ value, count }) => ({ value, count })),
    subjects: [...tree.species.groups, ...tree.industries.groups]
      .flatMap((group) => group.codes)
      .filter((c) => enough(c) && Object.hasOwn(words.subjects, c.code))
      .map((c) => ({ value: c.code, count: c.count })),
  };
}

// The same songs /search finds for this one filter, so the two cannot disagree.
async function listSongs(db, { kind, value }, limit = 100) {
  const parts = liveSearchParts(kind === 'genre' ? { parent_genres: value } : { targets: value });
  const rows = (await db.query(
    `SELECT s.id, s.title, COUNT(*) OVER ()::int AS total,
            (SELECT string_agg(x.name, ', ' ORDER BY y.id)
             FROM song_artists y JOIN artists x ON x.id = y.artist_id WHERE y.song_id = s.id) AS artists
     FROM songs s
     LEFT JOIN albums al ON s.album_id = al.id
     JOIN song_artists sart ON s.id = sart.song_id
     JOIN artists a ON sart.artist_id = a.id
     ${parts.extraJoins}
     ${parts.whereClause}
     GROUP BY s.id
     ORDER BY s.title, s.id
     LIMIT $${parts.nextIndex}`, [...parts.params, limit])).rows;
  return {
    total: rows[0]?.total ?? 0,
    songs: rows.map((r) => ({ id: r.id, title: r.title, artists: r.artists || '' })),
  };
}

// The slug is only ever a Map key, never part of a path.
async function storyData(slug) {
  const file = stories.storyFiles(STORIES_DIR).get(slug);
  if (!file) return null;
  const { meta } = stories.parseStory(fs.readFileSync(file, 'utf8'));
  return { title: meta.title, subtitle: meta.subtitle || null };
}

// Every address a search engine should know about.
async function sitemapPaths(db) {
  const songs = (await db.query(`SELECT s.id FROM songs s WHERE ${LIVE} ORDER BY s.id`)).rows;
  const artists = (await db.query(
    `SELECT DISTINCT sa.artist_id AS id FROM song_artists sa JOIN songs s ON s.id = sa.song_id WHERE ${LIVE} ORDER BY 1`)).rows;
  const index = await listIndex(db);
  return [
    '/',
    ...Object.entries(words.pages).filter(([, p]) => !p.noindex).map(([route]) => route),
    ...[...stories.storyFiles(STORIES_DIR).keys()].map((slug) => `/explore/stories/${encodeURIComponent(slug)}`),
    ...index.genres.map((g) => `/?parent_genres=${encodeURIComponent(g.value)}`),
    ...index.subjects.map((s) => `/?targets=${encodeURIComponent(s.value)}`),
    ...artists.map((a) => `/artist/${a.id}`),
    ...songs.map((s) => `/song/${s.id}`),
  ];
}

module.exports = { songData, artistData, factsLine, listArtists, listIndex, listSongs, storyData, sitemapPaths };
