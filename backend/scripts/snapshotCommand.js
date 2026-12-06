// Prints the pg_dump command that makes a publishable snapshot of the local database: every table's
// structure, and the rows of every PUBLIC table only. The private tables (lyrics, transcripts, submissions,
// curator working tables) are dumped as empty tables.
//
//   node scripts/snapshotCommand.js [dbName] [user] [outFile]
//
// The command holds no password: pg_dump asks for it (or reads PGPASSWORD from your own session).
const { PRIVATE_TABLES } = require('../database/dataBoundary');

const SAFE_NAME = /^[A-Za-z0-9_.-]+$/;

function buildDumpCommand({ dbName, user, outFile }) {
  if (!SAFE_NAME.test(dbName || '')) throw new Error('dbName must be letters, digits, _ . or -');
  if (!SAFE_NAME.test(user || '')) throw new Error('user must be letters, digits, _ . or -');
  if (!outFile || /["\r\n]/.test(outFile)) throw new Error('outFile must be a plain file path');
  const file = /\s/.test(outFile) ? `"${outFile}"` : outFile;
  const excludes = PRIVATE_TABLES.map((t) => `--exclude-table-data=${t}`).join(' ');
  return `pg_dump -U ${user} -d ${dbName} --format=custom --no-owner --no-privileges ${excludes} -f ${file}`;
}

module.exports = { buildDumpCommand };

if (require.main === module) {
  const [dbName = 'vegan_playlist', user = 'postgres', outFile = 'vegan_playlist_snapshot.dump'] = process.argv.slice(2);
  console.log(buildDumpCommand({ dbName, user, outFile }));
}
