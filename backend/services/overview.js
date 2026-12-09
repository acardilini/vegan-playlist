// The admin dashboard's snapshot: every count it shows, gathered in one round trip from the existing
// count functions. Read-only; the display decisions (which rows show) live in the frontend's
// dashboardModel. Deliberately leaves out anything expensive (the duplicate scan, Spotify validation).
// The enrichment queue counts arrive as `deps.enrichmentCounts`: routes/admin.js is the only file allowed
// to require that service (test/enrichmentRoutes.test.js), so it hands the function in.
const curation = require('./curation');
const artists = require('./artists');
const leads = require('./leads');
const platformLinks = require('./platformLinks');

async function playlistCounts(db) {
  const r = await db.query(`
    SELECT COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM playlist_songs ps WHERE ps.playlist_id = p.id))::int AS empty
      FROM playlists p`);
  return r.rows[0];
}

async function overview(db, deps = {}) {
  const enrichmentCounts = deps.enrichmentCounts || (async () => ({}));
  const [stats, queues, artistCounts, enrichmentCounts, leadCounts, playlists, links] = await Promise.all([
    curation.catalogueStats(db),
    curation.queueCounts(db),
    artists.counts(db),
    enrichmentCounts(db),
    leads.leadCounts(db),
    playlistCounts(db),
    platformLinks.counts(db),
  ]);
  const artistQueues = { ...artistCounts, ...enrichmentCounts };
  return {
    songs: { stats, queues },
    artists: { total: artistQueues.all, queues: artistQueues },
    leads: leadCounts,
    playlists,
    platformLinks: links,
  };
}

module.exports = { overview };
