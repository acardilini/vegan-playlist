// The store behind the public suggestions route. Every query here is parameterised; the visitor's text only ever
// travels as a parameter and is stored as plain text.
const { isLive } = require('./liveSongs');

const COLUMNS = ['kind', 'song_id', 'artist_id', 'title', 'artist_name', 'album', 'release_year', 'field', 'link', 'evidence_url', 'note'];

// One INSERT of the validated value (the columns of visitor_suggestions a visitor may set). Returns nothing: the
// live role cannot read the row back.
async function insertSuggestion(db, value) {
  const params = COLUMNS.map((c) => (value[c] === undefined ? null : value[c]));
  const marks = COLUMNS.map((_, i) => `$${i + 1}`).join(', ');
  await db.query(`INSERT INTO visitor_suggestions (${COLUMNS.join(', ')}) VALUES (${marks})`, params);
}

// How many suggestions are waiting on the host (the live role may count but not read).
async function waitingCount(db) {
  const r = await db.query('SELECT count(*)::int AS n FROM visitor_suggestions');
  return r.rows[0].n;
}

// Does the song or artist a suggestion names exist on the public site? A song must be live; an artist must have
// at least one live song. A new song names nothing; a kind that names a target needs exactly the right id.
async function targetExists(db, value) {
  if (value.kind === 'new_song') return true;
  const wantsSong = value.kind === 'broken_link' || value.kind === 'song_details';
  const id = wantsSong ? value.song_id : value.artist_id;
  const other = wantsSong ? value.artist_id : value.song_id;
  if (!id || other) return false;
  if (wantsSong) return isLive(db, id);
  const r = await db.query(
    `SELECT 1 FROM song_artists sa JOIN songs s ON s.id = sa.song_id
      WHERE sa.artist_id = $1 AND s.status = 'included' AND s.published = true LIMIT 1`, [id]);
  return r.rows.length > 0;
}

// The catalogue song a new-song suggestion probably is (same artist; exact title, a title that starts with it, or
// the title with " - 2011 Remaster" / "(...)" removed), live songs first. Null when there is none. A % or _ in the
// title is literal.
async function findExistingSong(db, title, artistName) {
  const r = await db.query(`
    SELECT s.id
      FROM songs s
      JOIN song_artists sa ON s.id = sa.song_id
      JOIN artists a ON sa.artist_id = a.id
     WHERE LOWER(a.name) = LOWER($2)
       AND (
         LOWER(s.title) = LOWER($1) OR
         LOWER(s.title) LIKE LOWER($3) || '%' OR
         LOWER(REGEXP_REPLACE(s.title, ' - \\d+ Remaster$', '', 'i')) = LOWER($1) OR
         LOWER(REGEXP_REPLACE(s.title, ' \\(.*\\)$', '', 'i')) = LOWER($1)
       )
     ORDER BY (s.status = 'included' AND s.published = true) DESC, s.id
     LIMIT 1`, [title, artistName, String(title).replace(/[\\%_]/g, '\\$&')]);
  return r.rows.length ? r.rows[0].id : null;
}

module.exports = { insertSuggestion, waitingCount, targetExists, findExistingSong };
