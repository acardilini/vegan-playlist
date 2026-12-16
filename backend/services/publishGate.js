// The publish gate: a snapshot may only be made right after the visitor suggestions on the host have been pulled
// and the host box is confirmed empty. runGate does the pull, counts what is left, and only then writes a stamp
// (backend/.publish-clear.json, git-ignored) that scripts/snapshotCommand.js requires and that expires after 60
// minutes. Any failure removes the stamp and says nothing about why beyond a fixed sentence: an error message can
// carry a host name or a credential.
const fs = require('fs');
const path = require('path');
const { pullSuggestions } = require('./suggestionPull');

const STAMP_MAX_MS = 60 * 60 * 1000;
const defaultStampPath = () => process.env.PUBLISH_STAMP_PATH || path.join(__dirname, '..', '.publish-clear.json');

function readStamp(stampPath) {
  try { return JSON.parse(fs.readFileSync(stampPath, 'utf8')); } catch { return null; }
}

function removeStamp(stampPath) {
  try { fs.unlinkSync(stampPath); } catch { /* none to remove */ }
}

// A stamp is fresh when it holds a clearedAt time no later than now and no more than 60 minutes old.
function isStampFresh(stamp, nowMs, maxMs = STAMP_MAX_MS) {
  if (!stamp || typeof stamp !== 'object' || typeof stamp.clearedAt !== 'string') return false;
  const t = Date.parse(stamp.clearedAt);
  if (!Number.isFinite(t)) return false;
  const age = nowMs - t;
  return age >= 0 && age <= maxMs;
}

async function runGate({ hosted, local, now = Date.now, stampPath = defaultStampPath(), pull = pullSuggestions }) {
  removeStamp(stampPath); // a failed or interrupted run must leave no stamp behind
  try {
    await pull({ hosted, local });
    const left = (await hosted.query('SELECT count(*)::int AS n FROM visitor_suggestions')).rows[0].n;
    if (left !== 0) return { ok: false, reason: 'Suggestions are still waiting on the host after the pull.' };
  } catch {
    return { ok: false, reason: 'Could not pull and check the host. Check the SUGGESTIONS_PULL_DB_* settings and try again.' };
  }
  const clearedAt = new Date(now()).toISOString();
  fs.writeFileSync(stampPath, JSON.stringify({ clearedAt }));
  return { ok: true, clearedAt };
}

module.exports = { runGate, isStampFresh, readStamp, defaultStampPath, STAMP_MAX_MS };
