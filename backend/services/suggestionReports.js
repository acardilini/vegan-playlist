// The curator's view of pulled visitor suggestions that are not new songs (table suggestion_reports, private,
// local only). A report is only ever READ and MARKED: Done and Dismiss change the report's own status and nothing
// else; nothing a visitor sent is applied to a song or an artist. "What the site says now" is read here, from an
// allow-listed column per field, and never contains visitor text.
const { isSafeHttpUrl } = require('../utils/safeUrl');
const { parseId } = require('../utils/params');

function coded(code, message) { const e = new Error(message); e.code = code; return e; }

const SONG_KINDS = new Set(['broken_link', 'song_details']);

// "kind:field" -> a query returning one column `v` for the target id ($1). A Map on purpose (no inherited keys).
const CURRENT = new Map([
  ['song_details:title', 'SELECT s.title AS v FROM songs s WHERE s.id = $1'],
  ['song_details:artist', `SELECT string_agg(a.name, ', ' ORDER BY sa.id) AS v FROM song_artists sa JOIN artists a ON a.id = sa.artist_id WHERE sa.song_id = $1`],
  ['song_details:album', 'SELECT al.name AS v FROM songs s JOIN albums al ON al.id = s.album_id WHERE s.id = $1'],
  ['song_details:year', 'SELECT substring(al.release_date::text from 1 for 4) AS v FROM songs s JOIN albums al ON al.id = s.album_id WHERE s.id = $1'],
  ['song_details:genre', 'SELECT s.genre AS v FROM songs s WHERE s.id = $1'],
  ['song_details:language', `SELECT array_to_string(s.language, ', ') AS v FROM songs s WHERE s.id = $1`],
  ['artist_details:country', 'SELECT a.country AS v FROM artists a WHERE a.id = $1'],
  ['artist_details:formed_year', 'SELECT a.formed_year::text AS v FROM artists a WHERE a.id = $1'],
  ['artist_details:website', 'SELECT a.website_url AS v FROM artists a WHERE a.id = $1'],
  ['artist_details:members', `SELECT string_agg(m.name, ', ' ORDER BY m.id) AS v FROM artist_members m WHERE m.artist_id = $1`],
  ...['band_vegan', 'members_vegan', 'not_vegan', 'other'].map((f) => [`vegan_stance:${f}`, 'SELECT a.vegan_stance AS v FROM artists a WHERE a.id = $1']),
]);

async function targetOf(db, report) {
  if (SONG_KINDS.has(report.kind)) {
    if (!report.song_id) return null;
    const r = await db.query('SELECT id, title AS name FROM songs WHERE id = $1', [report.song_id]);
    return r.rows[0] ? { type: 'song', id: r.rows[0].id, name: r.rows[0].name } : null;
  }
  if (!report.artist_id) return null;
  const r = await db.query('SELECT id, name FROM artists WHERE id = $1', [report.artist_id]);
  return r.rows[0] ? { type: 'artist', id: r.rows[0].id, name: r.rows[0].name } : null;
}

async function currentOf(db, report, target) {
  const sql = CURRENT.get(`${report.kind}:${report.field}`);
  if (!sql || !target) return null;
  const r = await db.query(sql, [target.id]);
  const v = r.rows[0] ? r.rows[0].v : null;
  return v === null || v === undefined || v === '' ? null : String(v);
}

const safe = (u) => (isSafeHttpUrl(u) ? u : null);

// Pending reports, oldest first.
async function listReports(db) {
  const { rows } = await db.query(
    `SELECT id, kind, song_id, artist_id, field, note, link, evidence_url, created_at
       FROM suggestion_reports WHERE status = 'pending' ORDER BY created_at ASC, id ASC`);
  const out = [];
  for (const row of rows) {
    const target = await targetOf(db, row);
    out.push({
      id: row.id, kind: row.kind, field: row.field, note: row.note,
      link: safe(row.link), evidence_url: safe(row.evidence_url), created_at: row.created_at,
      target, current: await currentOf(db, row, target),
    });
  }
  return out;
}

// pending -> done | dismissed. Only the status column changes.
async function setReportStatus(db, id, status) {
  if (status !== 'done' && status !== 'dismissed') throw coded('BAD_INPUT', 'status must be done or dismissed');
  const rid = parseId(id);
  if (rid === null) throw coded('NOT_FOUND', 'report not found');
  const u = await db.query(`UPDATE suggestion_reports SET status = $2 WHERE id = $1 AND status = 'pending'`, [rid, status]);
  if (u.rowCount) return;
  const cur = await db.query('SELECT status FROM suggestion_reports WHERE id = $1', [rid]);
  if (!cur.rows[0]) throw coded('NOT_FOUND', 'report not found');
  throw coded('NOT_PENDING', `report is already ${cur.rows[0].status}`);
}

async function reportCounts(db) {
  const r = await db.query(`SELECT count(*)::int AS n FROM suggestion_reports WHERE status = 'pending'`);
  return { pending: r.rows[0].n };
}

module.exports = { listReports, setReportStatus, reportCounts };
