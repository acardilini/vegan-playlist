// The curator's wording of the two "In short" summaries (song_summaries, migration 033), as the public reads need it.
// Kept apart from services/summaries.js (the admin writer, view and queue) so analysis.js and audioAnalysis.js can
// require it without a cycle: this file depends on nothing but the database handle it is given.

const SIDES = ['lyrics', 'sound'];

// The curator's text per side, or null: no row, an accepted row ("the AI text is fine", NULL text) and blank text all
// mean "show the AI text". Never throws on a song with no rows.
async function curatorText(db, songId) {
  const r = await db.query('SELECT side, text FROM song_summaries WHERE song_id = $1', [songId]);
  const out = { lyrics: null, sound: null };
  for (const row of r.rows) {
    const text = (row.text || '').trim();
    if (SIDES.includes(row.side) && text) out[row.side] = text;
  }
  return out;
}

module.exports = { SIDES, curatorText };
