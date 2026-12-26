// Prints how far the data completion work has got, one line per measure (read-only; never prints lyric text).
//   cd backend && node scripts/dataProgress.js
// Run it before and after a working session to see what moved. Always exits 0.
const path = require('path');

const num = (n) => (Number.isFinite(n) ? n.toLocaleString('en-US') : 'n/a');
const pct = (n, d) => (Number.isFinite(n) && Number.isFinite(d) && d > 0 ? `${Math.round((n / d) * 100)}%` : 'n/a');
const of = (n, d) => (Number.isFinite(n) && Number.isFinite(d) ? `${num(n)} of ${num(d)}` : 'n/a');

// Pure: stats object -> text. A missing key reads n/a.
function formatProgress(stats) {
  const s = stats || {};
  // "265 of 643 artists (41%)": the unit sits between the counts and the percentage; a missing number reads n/a
  const w = (n, d, unit) => (Number.isFinite(n) && Number.isFinite(d) ? `${of(n, d)} ${unit} (${pct(n, d)})` : 'n/a');
  return [
    `Countries: ${w(s.artistsWithCountry, s.liveArtists, 'artists')}, ${w(s.songsPlaced, s.liveSongs, 'songs placed')}`,
    `Languages: ${w(s.songsWithLanguage, s.liveSongs, 'songs have one')}`,
    `Lyrics: ${w(s.realLyrics, s.liveSongs, 'songs have real lyrics')}, ${num(s.draftsWaiting)} AI drafts waiting`,
    `Apple Music links: ${num(s.appleConfirmed)} confirmed, ${num(s.applePending)} proposed`,
    `YouTube Music links: ${num(s.youtubeConfirmed)} confirmed, ${num(s.youtubePending)} proposed`,
    `Bios: ${w(s.artistsWithBio, s.liveArtists, 'artists')}`,
    `Genre: ${num(s.songsNoGenre)} songs show no genre`,
  ].join('\n');
}

const LIVE = "s.status = 'included' AND s.published";
const LIVE_ARTIST = `EXISTS (SELECT 1 FROM song_artists sa JOIN songs s ON s.id = sa.song_id WHERE sa.artist_id = a.id AND ${LIVE})`;

// Read-only counts over live songs and the artists who have one.
async function collectStats(db) {
  const one = async (sql) => Object.values((await db.query(sql)).rows[0])[0];
  const { isCountryName } = require('../utils/countryNames');
  const { EFFECTIVE_GENRE_SUBQUERY } = require('../services/genres');
  const curation = require('../services/curation');
  const countries = (await db.query(
    `SELECT a.country, (SELECT count(DISTINCT sa.song_id)::int FROM song_artists sa JOIN songs s ON s.id = sa.song_id
                         WHERE sa.artist_id = a.id AND ${LIVE}) AS live_songs
       FROM artists a WHERE ${LIVE_ARTIST} AND COALESCE(btrim(a.country), '') <> ''`)).rows
    .filter((r) => isCountryName(String(r.country).trim()));
  const placedSongs = (await db.query(
    `SELECT DISTINCT sa.song_id FROM song_artists sa JOIN songs s ON s.id = sa.song_id JOIN artists a ON a.id = sa.artist_id
      WHERE ${LIVE} AND COALESCE(btrim(a.country), '') <> ''`)).rows.length;
  const queues = await curation.queueCounts(db);
  return {
    liveSongs: await one(`SELECT count(*)::int FROM songs s WHERE ${LIVE}`),
    liveArtists: await one(`SELECT count(*)::int FROM artists a WHERE ${LIVE_ARTIST}`),
    artistsWithCountry: countries.length,
    songsPlaced: placedSongs,
    songsWithLanguage: await one(`SELECT count(*)::int FROM songs s WHERE ${LIVE} AND cardinality(s.language) > 0`),
    realLyrics: await one(`SELECT count(*)::int FROM songs s WHERE ${LIVE} AND EXISTS (SELECT 1 FROM song_lyric_flags f
                            WHERE f.song_id = s.id AND f.lyrics_present AND NOT f.lyrics_blank AND f.junk_kind IS NULL)`),
    draftsWaiting: queues['check-transcripts'],
    applePending: await one(`SELECT count(*)::int FROM song_platform_links WHERE platform = 'apple_music' AND status = 'proposed'`),
    appleConfirmed: await one(`SELECT count(*)::int FROM song_platform_links WHERE platform = 'apple_music' AND status = 'confirmed'`),
    youtubePending: await one(`SELECT count(*)::int FROM song_platform_links WHERE platform = 'youtube_music' AND status = 'proposed'`),
    youtubeConfirmed: await one(`SELECT count(*)::int FROM song_platform_links WHERE platform = 'youtube_music' AND status = 'confirmed'`),
    artistsWithBio: await one(`SELECT count(*)::int FROM artists a WHERE ${LIVE_ARTIST} AND COALESCE(btrim(a.bio), '') <> ''`),
    songsNoGenre: await one(`SELECT count(*)::int FROM songs s WHERE ${LIVE} AND COALESCE(${EFFECTIVE_GENRE_SUBQUERY}, '') = ''`),
  };
}

async function main() {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
  const pool = require('../database/db');
  try {
    console.log(formatProgress(await collectStats(pool)));
  } catch {
    console.error('The report did not finish. Is the database running?');
  } finally {
    await pool.end().catch(() => {});
  }
}

if (require.main === module) main();
module.exports = { formatProgress, collectStats };
