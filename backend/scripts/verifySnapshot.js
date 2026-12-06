// Checks a snapshot database before it goes live. Prints "clean" (plus how many songs of each status it holds) or
// the problems, and exits non-zero on a problem or if it cannot check.
//   1. no private table (the submissions inbox included) holds any rows;
//   2. the restricted web role (vegan_playlist_web) has no access to a private table and cannot read a hidden column.
//      Restoring a dump uses --no-privileges, so the role SQL must be run again after every restore; this catches a
//      restore that was not followed by it only if the role was ever over-granted, and a missing role fails the check.
//
//   SNAPSHOT_DB_URL=<connection string of the copy> node scripts/verifySnapshot.js
//
// The connection string is read from the environment only and is never printed.
const { PRIVATE_TABLES, INSERT_ONLY, HIDDEN_COLUMNS } = require('../database/dataBoundary');

const ROLE = 'vegan_playlist_web';

// counts: { tableName: rowCount }. Returns the private tables that have rows.
function findViolations(counts) {
  return PRIVATE_TABLES.filter((t) => !INSERT_ONLY.includes(t) && Number(counts[t]) > 0);
}

// What the role must have no access to: every private table, and every hidden column of a public table.
function privilegeTargets() {
  return {
    tables: [...PRIVATE_TABLES],
    columns: Object.entries(HIDDEN_COLUMNS).flatMap(([table, cols]) => cols.map((c) => `${table}.${c}`)),
  };
}

// facts: { tables: { name: true|false }, columns: { 'table.column': true|false } } = "the role CAN access it".
// Anything that is not exactly false (including a missing answer) is a problem: the check fails closed.
function findPrivilegeProblems(facts) {
  const bad = [];
  for (const [name, can] of Object.entries(facts.tables || {})) if (can !== false) bad.push(name);
  for (const [name, can] of Object.entries(facts.columns || {})) if (can !== false) bad.push(name);
  return bad;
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

// Asks Postgres what the role can do. A table missing from this copy has nothing to read, so it is "no access".
async function readPrivilegeFacts(client) {
  const exists = (await client.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [ROLE])).rows.length > 0;
  if (!exists) return { missingRole: true };
  const targets = privilegeTargets();
  const facts = { tables: {}, columns: {} };
  for (const t of targets.tables) {
    const present = (await client.query('SELECT to_regclass($1) IS NOT NULL AS ok', [`public."${t}"`])).rows[0].ok;
    facts.tables[t] = present
      ? (await client.query(
        "SELECT has_table_privilege($1, $2, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER') AS can",
        [ROLE, `public."${t}"`])).rows[0].can
      : false;
  }
  for (const c of targets.columns) {
    const [table, column] = c.split('.');
    facts.columns[c] = (await client.query(
      "SELECT has_column_privilege($1, $2, $3, 'SELECT') AS can", [ROLE, `public."${table}"`, column])).rows[0].can;
  }
  return facts;
}

async function songStatusCounts(client) {
  const rows = (await client.query("SELECT status, published, count(*)::int AS n FROM songs GROUP BY status, published ORDER BY status, published")).rows;
  return rows.map((r) => `${r.status}${r.published ? ' (published)' : ''}: ${r.n}`);
}

module.exports = { findViolations, findPrivilegeProblems, privilegeTargets, countPrivateRows };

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
    const facts = await readPrivilegeFacts(client);
    const statuses = await songStatusCounts(client);
    await client.end();
    let failed = false;
    if (violations.length > 0) {
      console.error(`FAIL: these private tables hold rows: ${violations.join(', ')}`);
      failed = true;
    }
    if (facts.missingRole) {
      console.error(`FAIL: the role ${ROLE} does not exist on this database server (run the role SQL after restoring).`);
      failed = true;
    } else {
      const problems = findPrivilegeProblems(facts);
      if (problems.length > 0) {
        console.error(`FAIL: ${ROLE} has access it must not have: ${problems.join(', ')} (re-run the role SQL).`);
        failed = true;
      }
    }
    console.log(`songs in this copy - ${statuses.join(', ') || 'none'}`);
    if (failed) process.exit(1);
    console.log('clean');
  })().catch(() => {
    // A fixed message only: a connection error can carry the host and user from the URL.
    console.error('FAIL: could not check the snapshot database (is SNAPSHOT_DB_URL right and reachable?).');
    process.exit(1);
  });
}
