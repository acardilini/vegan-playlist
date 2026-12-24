// The pull: bring the visitor suggestions waiting on the host to this computer, then clear them from the host.
// ORDER MATTERS: rows are written locally and COMMITTED first; only then are they deleted from the host. A crash
// between the two leaves them on the host, and the next pull sees them as already imported (the hosted id is
// unique locally), so nothing is lost and nothing is duplicated.
// Every row is re-validated here (the host is outside this computer): a malformed row is dropped, counted and
// still deleted so it cannot wedge the box. Visitor text is stored as plain text and never fetched or rendered.
// Nothing here logs or rethrows a row's text or a credential.
const { Pool } = require('pg');
const { poolConfig } = require('../database/poolConfig');
const { validateSuggestion } = require('../utils/suggestionInput');
const { findExistingSong } = require('./suggestions');

const COLUMNS = 'id, kind, song_id, artist_id, title, artist_name, album, release_year, field, link, evidence_url, note, created_at';

// The inbox's valid_year constraint: 1900 up to next year. A suggested year outside it is left off, never fatal.
const inboxYear = (y) => (Number.isInteger(y) && y >= 1900 && y <= new Date().getFullYear() + 1 ? y : null);

function bump(counts, kind) { counts[kind] = (counts[kind] || 0) + 1; }

// The hosted pool, from the pull role's settings in the curator's own backend/.env. TLS is verified unless
// SUGGESTIONS_PULL_DB_SSL is exactly 'false'. Fixed error text: a credential is never in a message.
function hostedPoolFromEnv(env) {
  const e = env || {};
  if (!e.SUGGESTIONS_PULL_DB_HOST || !e.SUGGESTIONS_PULL_DB_NAME || !e.SUGGESTIONS_PULL_DB_USER || !e.SUGGESTIONS_PULL_DB_PASSWORD) {
    throw Object.assign(new Error('The hosted pull settings (SUGGESTIONS_PULL_DB_*) are missing.'), { code: 'MISSING_CREDENTIAL' });
  }
  return new Pool(poolConfig({
    DB_HOST: e.SUGGESTIONS_PULL_DB_HOST,
    DB_PORT: e.SUGGESTIONS_PULL_DB_PORT || '5432',
    DB_NAME: e.SUGGESTIONS_PULL_DB_NAME,
    DB_USER: e.SUGGESTIONS_PULL_DB_USER,
    DB_PASSWORD: e.SUGGESTIONS_PULL_DB_PASSWORD,
    DB_SSL: e.SUGGESTIONS_PULL_DB_SSL === 'false' ? 'false' : 'true',
    DB_STATEMENT_TIMEOUT_MS: '30000',
  }));
}

async function importOne(db, row, v, existingSongId) {
  if (v.kind === 'new_song') {
    const r = await db.query(
      `INSERT INTO song_submissions (song_title, artist_name, album_name, release_year, youtube_url, submission_reason, existing_song_id, hosted_suggestion_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (hosted_suggestion_id) DO NOTHING RETURNING id`,
      [v.title, v.artist_name, v.album, inboxYear(v.release_year), v.link, v.note, existingSongId, row.id]);
    return r.rowCount === 1;
  }
  const r = await db.query(
    `INSERT INTO suggestion_reports (hosted_id, kind, song_id, artist_id, field, note, link, evidence_url, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (hosted_id) DO NOTHING RETURNING id`,
    [row.id, v.kind, v.song_id, v.artist_id, v.field, v.note, v.link, v.evidence_url, row.created_at]);
  return r.rowCount === 1;
}

async function alreadyHere(db, row, kind) {
  const r = kind === 'new_song'
    ? await db.query('SELECT 1 FROM song_submissions WHERE hosted_suggestion_id = $1', [row.id])
    : await db.query('SELECT 1 FROM suggestion_reports WHERE hosted_id = $1', [row.id]);
  return r.rows.length > 0;
}

async function pullSuggestions({ hosted, local, dryRun = false, maxRows = 1000 }) {
  const { rows } = await hosted.query(`SELECT ${COLUMNS} FROM visitor_suggestions ORDER BY id LIMIT $1`, [maxRows]);
  const result = { imported: {}, alreadyImported: 0, dropped: 0, deleted: 0, dryRun: !!dryRun };
  const items = [];
  for (const row of rows) {
    const checked = validateSuggestion(row, { stored: true });
    if (!checked.ok) result.dropped += 1; else items.push({ row, value: checked.value });
  }

  if (dryRun) {
    for (const { row, value } of items) {
      if (await alreadyHere(local, row, value.kind)) result.alreadyImported += 1; else bump(result.imported, value.kind);
    }
    return result;
  }

  const client = await local.connect();
  try {
    await client.query('BEGIN');
    for (const { row, value } of items) {
      const existing = value.kind === 'new_song' ? await findExistingSong(client, value.title, value.artist_name) : null;
      if (await importOne(client, row, value, existing)) bump(result.imported, value.kind); else result.alreadyImported += 1;
    }
    await client.query('COMMIT');
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch { /* the original error is the one that matters */ }
    throw err;
  } finally {
    client.release();
  }

  // Only after the local commit: clear everything we processed (imported, already imported and dropped) from the host.
  if (rows.length > 0) {
    const del = await hosted.query('DELETE FROM visitor_suggestions WHERE id = ANY($1)', [rows.map((r) => r.id)]);
    result.deleted = del.rowCount;
  }
  return result;
}

module.exports = { pullSuggestions, hostedPoolFromEnv };
