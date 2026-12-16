// The bot checks in front of the public suggestions route: a signed form token (a bot has to load the form
// first and cannot post instantly), the Cloudflare Turnstile server check, and a global per-day counter.
// Nothing here logs or rethrows a token, a secret or a fetch error's message.
const crypto = require('crypto');

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const MIN_AGE_MS = 4000;
const MAX_AGE_MS = 2 * 60 * 60 * 1000;

function sign(secret, ms) {
  return crypto.createHmac('sha256', String(secret)).update(String(ms)).digest('hex');
}

// "<issued ms>.<hex HMAC-SHA256 of the ms>"
function issueFormToken(secret, nowMs) {
  const ms = String(nowMs);
  return `${ms}.${sign(secret, ms)}`;
}

function checkFormToken(secret, token, nowMs, { minMs = MIN_AGE_MS, maxMs = MAX_AGE_MS } = {}) {
  const bad = { ok: false, reason: 'bad' };
  if (typeof token !== 'string') return bad;
  const m = /^([0-9]{1,15})\.([0-9a-f]{64})$/.exec(token);
  if (!m) return bad;
  const expected = Buffer.from(sign(secret, m[1]), 'hex');
  const given = Buffer.from(m[2], 'hex');
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return bad;
  const age = nowMs - Number(m[1]);
  if (age < 0) return bad; // dated in the future
  if (age < minMs) return { ok: false, reason: 'young' };
  if (age > maxMs) return { ok: false, reason: 'old' };
  return { ok: true };
}

// True only when Cloudflare answers 200 with success === true. Any other outcome (a no, an error status, bad
// JSON, a thrown error, a timeout) is false: the route refuses the suggestion rather than letting it through.
async function verifyTurnstile({ secret, token, fetchImpl = fetch, timeoutMs = 5000 }) {
  if (typeof token !== 'string' || token.trim() === '' || typeof secret !== 'string' || secret === '') return false;
  const ctrl = new AbortController();
  let timer;
  const timeout = new Promise((resolve) => { timer = setTimeout(() => { ctrl.abort(); resolve(false); }, timeoutMs); });
  const check = (async () => {
    try {
      const res = await fetchImpl(VERIFY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ secret, response: token }).toString(),
        signal: ctrl.signal,
      });
      if (!res || res.status !== 200) return false;
      const json = await res.json();
      return !!json && json.success === true;
    } catch {
      return false;
    }
  })();
  try {
    return await Promise.race([check, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

// Counts accepted suggestions per UTC day for the whole site (a botnet with many addresses still hits this).
function makeDailyCounter(nowFn = Date.now) {
  let day = null;
  let count = 0;
  return {
    take(cap) {
      const today = new Date(nowFn()).toISOString().slice(0, 10);
      if (today !== day) { day = today; count = 0; }
      if (count >= cap) return false;
      count += 1;
      return true;
    },
  };
}

module.exports = { issueFormToken, checkFormToken, verifyTurnstile, makeDailyCounter, MIN_AGE_MS, MAX_AGE_MS };
