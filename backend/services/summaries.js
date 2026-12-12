// The curator's wording of the two AI "In short" summaries (table song_summaries, migration 033): the single writer, the
// workbench view, and (Task 5) the Polish summaries queue predicate. The public reads use summaryOverlay.js instead.
// Both analysis tables are read-only here, and the client never supplies the AI text: it is read on the server.
const analysis = require('./analysis');
const audioAnalysis = require('./audioAnalysis');
const { SIDES } = require('./summaryOverlay');

const MAX_LENGTH = 300;
const ACTIONS = ['save', 'accept', 'revert'];

const bad = (msg) => { const e = new Error(msg); e.code = 'BAD_INPUT'; return e; };

// Plain text: whitespace (tabs, line breaks) collapses to single spaces, the ends are trimmed. 1-300 characters.
function cleanText(text) {
  if (typeof text !== 'string') throw bad('text must be a string');
  const t = text.replace(/\s+/g, ' ').trim();
  // Invisible-only text (zero-width spaces, BOM) would save as a blank public summary; control characters (NUL...) and a lone
  // surrogate are not text and would reach Postgres as an error. A zero-width joiner inside real text (emoji) is fine.
  if (!t.replace(/[\p{Cf}\p{Cc}]/gu, '')) throw bad('text must not be empty');
  if (/\p{Cc}/u.test(t) || !t.isWellFormed()) throw bad('text has characters that cannot be stored');
  const n = [...t].length;
  if (n > MAX_LENGTH) throw bad(`text must be at most ${MAX_LENGTH} characters`);
  return t;
}

const trimmedOrNull = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

// What each side shows on the page today: a side is `available` when the page would show it at all (a visible lyric
// analysis row, an OK audio row); `ai` is that row's own summary (null when blank).
async function aiSummaries(db, songId) {
  const l = await db.query(`SELECT sla.lyric_summary FROM ${analysis.LATEST_ANALYSIS} sla WHERE sla.song_id = $1`, [songId]);
  const s = await db.query(
    `SELECT sonic_summary FROM song_audio_analysis
      WHERE song_id = $1 AND audio_status = 'OK'
      ORDER BY analyzed_at DESC NULLS LAST, model_used DESC LIMIT 1`, [songId]);
  return {
    lyrics: { available: !!l.rows[0], ai: l.rows[0] ? trimmedOrNull(l.rows[0].lyric_summary) : null },
    sound: { available: !!s.rows[0], ai: s.rows[0] ? trimmedOrNull(s.rows[0].sonic_summary) : null },
  };
}

// The workbench's view: per side { available, ai, curator, decision } with decision 'edited' (a row with text),
// 'kept' (a row with NULL text: the AI text is fine) or null (undecided).
async function adminView(db, songId) {
  const ai = await aiSummaries(db, songId);
  const rows = (await db.query('SELECT side, text FROM song_summaries WHERE song_id = $1', [songId])).rows;
  const out = {};
  for (const side of SIDES) {
    const row = rows.find((r) => r.side === side);
    const curator = row ? trimmedOrNull(row.text) : null;
    out[side] = { available: ai[side].available, ai: ai[side].ai, curator, decision: row ? (curator ? 'edited' : 'kept') : null };
  }
  return out;
}

// save: the curator's text (the side must be on the page, even when its AI summary is blank, so a missing one can be
// written); accept: "the AI text is fine" (needs a non-blank AI summary); revert: back to undecided (no row is fine).
async function write(db, songId, { side, action, text } = {}) {
  if (!SIDES.includes(side)) throw bad('side must be lyrics or sound');
  if (!ACTIONS.includes(action)) throw bad('action must be save, accept or revert');
  if (action === 'revert') {
    await db.query('DELETE FROM song_summaries WHERE song_id = $1 AND side = $2', [songId, side]);
    return;
  }
  const value = action === 'save' ? cleanText(text) : null;
  const ai = (await aiSummaries(db, songId))[side];
  if (!ai.available) throw bad(`this song has no ${side} analysis to summarise`);
  if (action === 'accept' && !ai.ai) throw bad('there is no AI summary to keep');
  await db.query(
    `INSERT INTO song_summaries (song_id, side, text) VALUES ($1, $2, $3)
     ON CONFLICT (song_id, side) DO UPDATE SET text = EXCLUDED.text, updated_at = CURRENT_TIMESTAMP`,
    [songId, side, value]);
}

// The Polish summaries queue: a live song where, on at least one side, the page shows a non-blank AI summary and the
// curator has made no decision (no song_summaries row). A junk-hidden lyric analysis is not in LATEST_ANALYSIS, so it
// never queues the lyrics side. `alias` is the songs table alias of the caller's query.
function queueWhere(alias = 's') {
  const undecided = (side) =>
    `NOT EXISTS (SELECT 1 FROM song_summaries ds WHERE ds.song_id = ${alias}.id AND ds.side = '${side}')`;
  return `${alias}.status = 'included' AND ${alias}.published = true AND (
    (EXISTS (SELECT 1 FROM ${analysis.LATEST_ANALYSIS} sla WHERE sla.song_id = ${alias}.id AND btrim(COALESCE(sla.lyric_summary, '')) <> '')
       AND ${undecided('lyrics')})
    OR
    (EXISTS (SELECT 1 FROM ${audioAnalysis.LATEST_AUDIO} sau WHERE sau.song_id = ${alias}.id AND btrim(COALESCE(sau.sonic_summary, '')) <> '')
       AND ${undecided('sound')}))`;
}

module.exports = { MAX_LENGTH, cleanText, adminView, write, queueWhere };
