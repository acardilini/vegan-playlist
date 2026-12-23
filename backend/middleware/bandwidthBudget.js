// A daily bandwidth budget: the server adds up the bytes it sends each UTC day and, at the limit, answers with a short
// "busy" reply instead of anything large, so a host that bills for outbound traffic cannot bill without a ceiling.
// IT TRADES AVAILABILITY FOR COST: once spent, visitors are turned away until the next UTC midnight.
//
// Modes: 'log' counts and logs but never refuses (the default whenever a budget is set, so real use can be watched
// first); 'enforce' refuses. Off entirely unless BANDWIDTH_BUDGET_MB is set. Switches live in the host's dashboard.
//
// Mount it AFTER helmet and BEFORE compression: compression wraps the response methods this wraps, so what is counted
// is the compressed bytes actually sent. The count is in memory: a restart resets it, and it assumes one instance.
// /api/test (the host's health check) is never counted or refused: a refused health check makes the host restart the site.
// Nothing here logs a path, an address or a header: only percentages.

const MB = 1024 * 1024;
const THRESHOLDS = [50, 80, 100];
const HEALTH_PATH = '/api/test';

// The page a visitor sees when the budget is spent. Self-contained (inline style, no script, no external address),
// so it works under the site's Content-Security-Policy and costs a few hundred bytes. The curator may edit the words.
const BUSY_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>The Vegan Playlist</title>
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;background:#141110;color:#f1ece6;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;text-align:center}
h1{font-size:1.5rem;margin:0 0 12px}
p{margin:0;color:#bcb6ae;font-size:1.05rem;line-height:1.5}
</style>
</head>
<body>
<main>
<h1>The Vegan Playlist is resting</h1>
<p>It is very busy today. Please try again in a few hours.</p>
</main>
</body>
</html>
`;

function dayKey(ms) { return new Date(ms).toISOString().slice(0, 10); }

function secondsToNextUtcMidnight(ms) {
  const d = new Date(ms);
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
  return Math.max(1, Math.ceil((next - ms) / 1000));
}

// A page is a GET/HEAD outside /api for something with no file extension (the same rule the site server uses for
// its page fallback); everything else (API calls, scripts, images) gets a small JSON reply.
function isPageRequest(req) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  if (req.path.startsWith('/api')) return false;
  return !/\.[A-Za-z0-9]+$/.test(req.path);
}

function createBandwidthBudget({ limitBytes, mode = 'log', now = Date.now, log = console.log }) {
  let day = dayKey(now());
  let used = 0;
  let logged = new Set();

  function roll() {
    const k = dayKey(now());
    if (k !== day) { day = k; used = 0; logged = new Set(); }
  }

  function note() {
    for (const t of THRESHOLDS) {
      if (!logged.has(t) && used * 100 >= t * limitBytes) {
        logged.add(t);
        if (t < 100) log(`bandwidth budget: ${t}% of today's allowance used`);
        else log(`bandwidth budget: 100% of today's allowance used; ${mode === 'enforce' ? 'refusing' : 'would refuse'} from now`);
      }
    }
  }

  function add(bytes) {
    roll();
    used += bytes;
    note();
  }

  function size(chunk, encoding) {
    if (Buffer.isBuffer(chunk)) return chunk.length;
    if (typeof chunk === 'string') return Buffer.byteLength(chunk, typeof encoding === 'string' ? encoding : 'utf8');
    return 0;
  }

  function refuse(req, res) {
    res.status(503);
    res.set({ 'Retry-After': String(secondsToNextUtcMidnight(now())), 'Cache-Control': 'no-store' });
    if (isPageRequest(req)) return res.type('html').send(BUSY_HTML);
    return res.json({ error: 'Busy' });
  }

  function middleware(req, res, next) {
    if (req.path.replace(/\/+$/, '') === HEALTH_PATH) return next();
    roll();
    if (mode === 'enforce' && used >= limitBytes) return refuse(req, res);

    const write = res.write;
    const end = res.end;
    res.write = function countedWrite(chunk, encoding, cb) {
      add(size(chunk, encoding));
      return write.apply(this, arguments); // eslint-disable-line prefer-rest-params
    };
    res.end = function countedEnd(chunk, encoding, cb) {
      add(size(chunk, encoding));
      return end.apply(this, arguments); // eslint-disable-line prefer-rest-params
    };
    return next();
  }

  return { middleware, usedToday: () => { roll(); return used; } };
}

// BANDWIDTH_BUDGET_MB: a positive whole number of megabytes a day, else off (null). BANDWIDTH_BUDGET_MODE: 'enforce'
// (exact word) refuses; anything else, including unset, only logs.
function budgetFromEnv(env) {
  const mb = env.BANDWIDTH_BUDGET_MB;
  if (typeof mb !== 'string' || !/^[1-9][0-9]*$/.test(mb)) return null;
  return { limitBytes: Number(mb) * MB, mode: env.BANDWIDTH_BUDGET_MODE === 'enforce' ? 'enforce' : 'log' };
}

module.exports = { createBandwidthBudget, budgetFromEnv, BUSY_HTML };
