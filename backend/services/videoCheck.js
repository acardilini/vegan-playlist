// Whether visitors can watch each song's videos, as YouTube last answered. The only writer of
// youtube_videos.watch_problem / watch_checked_at. The YouTube request itself is in youtubeSearch.js.
const youtube = require('./youtubeSearch');

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

// A song visitors cannot watch: it has videos and every one of them was found blocked. A video not checked yet counts as
// working, so adding a link clears the song at once (adding it also checks it).
const UNWATCHABLE_SQL = (alias = 's') =>
  `EXISTS (SELECT 1 FROM youtube_videos wv WHERE wv.song_id = ${alias}.id)
   AND NOT EXISTS (SELECT 1 FROM youtube_videos wv WHERE wv.song_id = ${alias}.id AND wv.watch_problem IS NULL)`;

// Ask about these videos, or about every video on an included song when no ids are given. Nothing is written unless
// YouTube answered for all of them. `titleLike` (an ILIKE pattern) is for tests only: it confines a full check to
// fixture songs. The route never passes it.
async function checkVideos(db, { youtubeIds = null, titleLike = null, ...request } = {}) {
  const wanted = youtubeIds || (await db.query(
    `SELECT DISTINCT v.youtube_id FROM youtube_videos v JOIN songs s ON s.id = v.song_id
      WHERE s.status = 'included' AND ($1::text IS NULL OR s.title ILIKE $1)`, [titleLike])).rows.map((r) => r.youtube_id);
  const ids = wanted.filter((id) => VIDEO_ID_RE.test(id));
  if (!ids.length) return { checked: 0, blocked: 0 };
  const found = await youtube.checkWatchable(ids, request);
  const problems = ids.map((id) => found.get(id) ?? null);
  await db.query(
    `UPDATE youtube_videos v SET watch_problem = c.problem, watch_checked_at = CURRENT_TIMESTAMP
       FROM unnest($1::text[], $2::text[]) AS c(youtube_id, problem) WHERE v.youtube_id = c.youtube_id`, [ids, problems]);
  return { checked: ids.length, blocked: problems.filter(Boolean).length };
}

// The check made when a video is added. It never fails the add: an unchecked video waits for the next full check.
async function checkAdded(db, youtubeIds, request = {}) {
  if (!youtubeIds.length) return;
  try {
    await checkVideos(db, { ...request, youtubeIds });
  } catch (e) {
    console.warn('video check after add failed:', e.code || 'error');
  }
}

module.exports = { UNWATCHABLE_SQL, checkVideos, checkAdded };
