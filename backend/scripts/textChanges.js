// Prints the site text changes the curator decided on in Admin > Site text, so they can be applied in the code
// (read-only: it never writes the database, a page or the inventory).
//   cd backend && node scripts/textChanges.js
// Lists every block marked Change or Cut whose text has not changed since the review. A block on the live-override list
// (a "key") whose new wording is already live is skipped: it is applied. Always exits 0.

function flatten(review) {
  const rows = [];
  for (const s of (review && review.sections) || []) {
    for (const b of s.blocks) {
      rows.push({ section: s.title, source: s.source, id: b.id, element: b.element, text: b.text, decision: b.decision, edit: b.edit, key: b.key, live: b.live, stale: b.stale });
    }
  }
  return rows;
}

// Pure: rows -> text. Sections keep the order of first appearance.
function formatChanges(rows) {
  const todo = (rows || []).filter((r) => !r.stale && (r.decision === 'change' || r.decision === 'cut') && !(r.key && r.decision === 'change' && r.live === r.edit));
  if (todo.length === 0) return 'No changes to apply.';
  const groups = new Map();
  for (const r of todo) {
    if (!groups.has(r.section)) groups.set(r.section, { source: r.source, rows: [] });
    groups.get(r.section).rows.push(r);
  }
  const out = [`${todo.length} ${todo.length === 1 ? 'change' : 'changes'} to apply`, ''];
  for (const [section, g] of groups) {
    out.push(`## ${section}`, `Source: ${g.source}`, '');
    for (const r of g.rows) {
      out.push(`${r.id} (${r.element})`, `  now:  ${r.text}`, `  to:   ${r.decision === 'cut' ? 'CUT' : r.edit}`, '');
    }
  }
  return out.join('\n').trimEnd();
}

async function main() {
  const pool = require('../database/db');
  try {
    const review = await require('../services/textReview').list(pool);
    console.log(formatChanges(flatten(review)));
  } catch (e) {
    console.log(`Could not read the site text review (${e.code || 'error'}).`);
  } finally {
    await pool.end().catch(() => {});
  }
}

if (require.main === module) main();
module.exports = { formatChanges, flatten };
