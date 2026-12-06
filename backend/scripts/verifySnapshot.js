// Checks a snapshot database before it goes live: no private table other than the submissions inbox may hold
// any rows. Prints "clean" or the offending table names, and exits non-zero on a violation or if it cannot check.
//
//   SNAPSHOT_DB_URL=<connection string of the copy> node scripts/verifySnapshot.js
//
// The connection string is read from the environment only and is never printed.
const { PRIVATE_TABLES, INSERT_ONLY } = require('../database/dataBoundary');

// counts: { tableName: rowCount }. Returns the private tables (not the insert-only inbox) that have rows.
function findViolations(counts) {
  return PRIVATE_TABLES.filter((t) => !INSERT_ONLY.includes(t) && Number(counts[t]) > 0);
}

async function countPrivateRows(client) {
  const counts = {};
  for (const t of PRIVATE_TABLES) {
    try {
      counts[t] = (await client.query(`SELECT count(*)::int AS n FROM public."${t}"`)).rows[0].n;
    } catch (e) {
      if (e.code === '42P01') counts[t] = 0; // the table does not exist in this copy: nothing to leak
      else throw e;
    }
  }
  return counts;
}

module.exports = { findViolations, countPrivateRows };

if (require.main === module) {
  const url = process.env.SNAPSHOT_DB_URL;
  if (!url) {
    console.error('FAIL: set SNAPSHOT_DB_URL to the connection string of the snapshot database.');
    process.exit(1);
  }
  const { Client } = require('pg');
  const client = new Client({ connectionString: url });
  (async () => {
    await client.connect();
    const violations = findViolations(await countPrivateRows(client));
    await client.end();
    if (violations.length > 0) {
      console.error(`FAIL: these private tables hold rows: ${violations.join(', ')}`);
      process.exit(1);
    }
    console.log('clean');
  })().catch(() => {
    // A fixed message only: a connection error can carry the host and user from the URL.
    console.error('FAIL: could not check the snapshot database (is SNAPSHOT_DB_URL right and reachable?).');
    process.exit(1);
  });
}
