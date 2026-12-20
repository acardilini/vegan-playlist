// Lists every country whose live song or artist count differs from the hexes in the mirrored World atlas
// (backend/data/world_hex_atlas.json), plus countries that have songs but no hexes. Informs only: always exits 0.
//   node scripts/checkWorldAtlas.js
// When it lists drift, ask the analysis project for a fresh atlas export (docs/ANALYSIS_PIPELINE_WORLD_ATLAS_REQUEST.md).
require('dotenv').config();
const pool = require('../database/db');
const { getWorldPayload, atlasDrift } = require('../services/world');

async function main() {
  const payload = await getWorldPayload(pool);
  const rows = atlasDrift(payload);
  for (const r of rows) {
    console.log(`${r.name} (${r.id}) ${r.mode}: ${r.live} live, ${r.hexes} hexes${r.hexes === 0 ? ' (no hexes in the atlas)' : ''}`);
  }
  const countries = new Set(rows.map(r => r.id)).size;
  console.log(rows.length
    ? `Atlas generated ${payload.meta.atlasGenerated}. ${countries} countries out of step with the live data: ask the analysis project for a new atlas export.`
    : `Atlas generated ${payload.meta.atlasGenerated}. Every country matches the live data.`);
}

main()
  .catch(() => { console.error('The check did not finish. Is the database running?'); })
  .finally(() => pool.end().catch(() => {}));
