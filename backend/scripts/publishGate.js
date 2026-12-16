// Run this before making a snapshot to publish:
//   node scripts/publishGate.js
// It pulls the visitor suggestions waiting on the host, checks the host box is empty, and then lets
// `node scripts/snapshotCommand.js` print the dump command for the next 60 minutes. If anything fails it says so,
// writes nothing and the snapshot command refuses. Prints counts and a verdict only.
require('dotenv').config();
const local = require('../database/db');
const { hostedPoolFromEnv } = require('../services/suggestionPull');
const { runGate, defaultStampPath } = require('../services/publishGate');

async function main() {
  let hosted;
  try {
    hosted = hostedPoolFromEnv(process.env);
    const r = await runGate({ hosted, local, stampPath: defaultStampPath() });
    if (!r.ok) {
      console.error(`Publish gate FAILED: ${r.reason}`);
      process.exitCode = 1;
    } else {
      console.log('Publish gate passed: the suggestions are pulled and the host box is empty. You have 60 minutes to make the snapshot.');
    }
  } catch (err) {
    console.error(`Publish gate FAILED: ${err && err.code === 'MISSING_CREDENTIAL' ? err.message : 'could not start.'}`);
    process.exitCode = 1;
  } finally {
    if (hosted) await hosted.end().catch(() => {});
    await local.end().catch(() => {});
  }
}

if (require.main === module) main();
