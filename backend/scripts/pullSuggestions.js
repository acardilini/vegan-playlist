// Brings the visitor suggestions waiting on the host to this computer, then clears them from the host.
//   node scripts/pullSuggestions.js --dry-run    shows what it would do, changes nothing
//   node scripts/pullSuggestions.js              imports (New songs -> Inbox, the rest -> Reports), then deletes on the host
// Needs SUGGESTIONS_PULL_DB_* in backend/.env (the pull role's connection). Prints counts only: never a suggestion's
// text, a link or a credential.
require('dotenv').config();
const local = require('../database/db');
const { pullSuggestions, hostedPoolFromEnv } = require('../services/suggestionPull');

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  let hosted;
  try {
    hosted = hostedPoolFromEnv(process.env);
    const r = await pullSuggestions({ hosted, local, dryRun });
    const kinds = Object.entries(r.imported).map(([k, n]) => `${k}: ${n}`).join(', ') || 'none';
    console.log(`${dryRun ? 'DRY RUN - nothing changed. Would import' : 'Imported'}: ${kinds}`);
    console.log(`Already here: ${r.alreadyImported}. Dropped as malformed: ${r.dropped}. Deleted from the host: ${r.deleted}.`);
  } catch (err) {
    // Fixed text only: an error's message can carry a connection detail.
    console.error(`The pull did not finish (${(err && (err.code || err.name)) || 'error'}). A suggestion is only deleted from the host after it is safely saved here, so running it again is safe.`);
    process.exitCode = 1;
  } finally {
    if (hosted) await hosted.end().catch(() => {});
    await local.end().catch(() => {});
  }
}

if (require.main === module) main();
