// Lists every country whose live song or artist count differs from the hexes in the mirrored World atlas
// (backend/data/world_hex_atlas.json), plus countries that have songs but no hexes. Informs only: always exits 0.
//   node scripts/checkWorldAtlas.js
// Information only: the analysis pipeline's atlas is correct as produced (curator, 2027-01-01), so a difference is not a fault.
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
    ? `Atlas generated ${payload.meta.atlasGenerated}. ${countries} countries differ from the live data (information only: the pipeline's atlas is used as it is).`
    : `Atlas generated ${payload.meta.atlasGenerated}. Every country matches the live data.`);
}

main()
  .catch(() => { console.error('The check did not finish. Is the database running?'); })
  .finally(() => pool.end().catch(() => {}));
