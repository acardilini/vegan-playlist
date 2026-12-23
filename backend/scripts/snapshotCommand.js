// Prints the pg_dump command that makes a publishable snapshot of the local database: every table's
// structure, and the rows of every PUBLIC table only. The private tables (lyrics, transcripts, submissions,
// curator working tables) are dumped as empty tables. The insert-only visitor suggestions table is left out
// ENTIRELY (structure too), so restoring the dump can never drop the suggestions waiting on the host.
//
//   node scripts/publishGate.js                   (first: pulls the suggestions and clears the host box)
//   node scripts/snapshotCommand.js [dbName] [user] [outFile]
//
// This command refuses to print unless the publish gate passed in the last 60 minutes.

// The command holds no password: pg_dump asks for it (or reads PGPASSWORD from your own session).
const { PRIVATE_TABLES, INSERT_ONLY } = require('../database/dataBoundary');

const SAFE_NAME = /^[A-Za-z0-9_.-]+$/;

function buildDumpCommand({ dbName, user, outFile }) {
  if (!SAFE_NAME.test(dbName || '')) throw new Error('dbName must be letters, digits, _ . or -');
  if (!SAFE_NAME.test(user || '')) throw new Error('user must be letters, digits, _ . or -');
  if (!outFile || /["\r\n]/.test(outFile)) throw new Error('outFile must be a plain file path');
  const file = /\s/.test(outFile) ? `"${outFile}"` : outFile;
  const excludes = PRIVATE_TABLES
    // an insert-only table is left out whole, and so is its id counter (pg_dump treats the sequence as its own object)
    .map((t) => (INSERT_ONLY.includes(t) ? `--exclude-table=${t} --exclude-table=${t}_id_seq` : `--exclude-table-data=${t}`)).join(' ');
  return `pg_dump -U ${user} -d ${dbName} --format=custom --no-owner --no-privileges ${excludes} -f ${file}`;
}

module.exports = { buildDumpCommand };

if (require.main === module) {
  const { isStampFresh, readStamp, defaultStampPath } = require('../services/publishGate');
  if (!isStampFresh(readStamp(defaultStampPath()), Date.now())) {
    console.error('Not making a snapshot: run the publish gate first (node scripts/publishGate.js). It pulls the visitor suggestions off the host and the stamp it writes lasts 60 minutes.');
    process.exit(1);
  }
  const [dbName = 'vegan_playlist', user = 'postgres', outFile = 'vegan_playlist_snapshot.dump'] = process.argv.slice(2);
  console.log(buildDumpCommand({ dbName, user, outFile }));
}
