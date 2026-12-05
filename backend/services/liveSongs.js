const { parseId } = require('../utils/params');

// True only for an existing song that is on the public site: status 'included' AND published. Every public route that
// takes a song id and reads something other than the song row itself uses this, so a curated-but-unpublished song
// (or a pending one) is never served. Invalid ids are simply not live.
async function isLive(db, songId) {
  const id = parseId(songId);
  if (id === null) return false;
  const r = await db.query(`SELECT 1 FROM songs WHERE id = $1 AND status = 'included' AND published = true`, [id]);
  return r.rows.length > 0;
}

module.exports = { isLive };
