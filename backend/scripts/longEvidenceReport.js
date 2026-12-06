// Lists the evidence quotes over 400 characters in the latest coding pass of every LIVE song, so the curator can judge
// whether any is long enough to be a copyright concern. Read-only.
//
//   node backend/scripts/longEvidenceReport.js [outputFile]
//
// The quote text is written to the output file ONLY (default: evidence_over_400.txt in the system temp directory);
// the console shows just the count and the path, so nothing is echoed into logs or a terminal history.
const fs = require('fs');
const os = require('os');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const pool = require('../database/db');
const analysis = require('../services/analysis');

const DIMENSIONS = ['themes', 'topics', 'advocacy', 'moral_frames'];
const LIMIT = 400;

async function findLongEvidence(db) {
  const rows = [];
  for (const dimension of DIMENSIONS) {
    const r = await db.query(
      `SELECT sla.song_id, e->>'code' AS code, e->>'evidence' AS evidence, length(e->>'evidence') AS len
         FROM ${analysis.LATEST_ANALYSIS} sla
         JOIN songs s ON s.id = sla.song_id AND s.status = 'included' AND s.published = true
         CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(sla.${dimension}) = 'array' THEN sla.${dimension} ELSE '[]'::jsonb END) e
        WHERE length(e->>'evidence') > ${LIMIT}
        ORDER BY length(e->>'evidence') DESC, sla.song_id`);
    for (const row of r.rows) rows.push({ dimension, ...row });
  }
  return rows;
}

function format(rows) {
  const head = `Evidence quotes over ${LIMIT} characters in the latest coding pass of live songs (${rows.length}).\nColumns: song id | dimension | code | length, then the quote.\n`;
  return head + rows.map((r) => `\n${r.song_id} | ${r.dimension} | ${r.code} | ${r.len}\n${r.evidence}\n`).join('');
}

async function main() {
  const out = process.argv[2] || path.join(os.tmpdir(), 'evidence_over_400.txt');
  const rows = await findLongEvidence(pool);
  fs.writeFileSync(out, format(rows), 'utf8');
  console.log(`${rows.length} evidence quote(s) over ${LIMIT} characters. Written to ${out}`);
}

if (require.main === module) {
  main().catch((e) => { console.error('report failed:', e.code || 'error'); process.exitCode = 1; }).finally(() => pool.end());
}

module.exports = { findLongEvidence, format, DIMENSIONS, LIMIT };
