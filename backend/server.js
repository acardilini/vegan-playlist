require('dotenv').config();
const { createApp } = require('./app');
const { suggestionsConfigProblem } = require('./routes/suggestions');
const { resolveStaticDir } = require('./middleware/serveFrontend');
const { budgetFromEnv } = require('./middleware/bandwidthBudget');
const { cdnCacheFromEnv } = require('./middleware/cdnCache');
const pool = require('./database/db');
const { warmSimilarity } = require('./services/explore');
const facetIndex = require('./services/facetIndex');

const PORT = process.env.PORT || 5000;
// Loopback by default: the PC's admin API is not reachable from the LAN. A hosted environment sets HOST=0.0.0.0.
const HOST = process.env.HOST || '127.0.0.1';
// The admin is off unless exactly 'true'. The curator's launcher sets it; a deployed server never does.
const ADMIN = process.env.ENABLE_ADMIN === 'true';

// With the admin on, a missing or short password is a startup error (fixed text: nothing is echoed).
if (ADMIN && (process.env.ADMIN_PASSWORD || '').length < 12) {
  console.error('ENABLE_ADMIN is true but ADMIN_PASSWORD is missing or shorter than 12 characters. Not starting.');
  process.exit(1);
}

// Visitor suggestions are off unless exactly 'true'. With them on, the Turnstile keys and the form-signing secret
// must be set, or the server does not start (fixed text: nothing is echoed).
const SUGGESTIONS = process.env.SUGGESTIONS_ENABLED === 'true';
if (SUGGESTIONS) {
  const problem = suggestionsConfigProblem(process.env);
  if (problem) { console.error(`${problem} Not starting.`); process.exit(1); }
}

// The built website is served only for SERVE_FRONTEND=true (the hosted site); a missing build is a startup error.
let STATIC_DIR = null;
try {
  STATIC_DIR = resolveStaticDir(process.env, __dirname);
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

// The daily bandwidth budget: off unless BANDWIDTH_BUDGET_MB is a positive whole number; it only logs unless
// BANDWIDTH_BUDGET_MODE is exactly 'enforce'. Set in the host's dashboard so a rollback needs no deploy.
const BUDGET = budgetFromEnv(process.env);

// CDN cache headers on the public read-only payloads: only for CDN_CACHE=true (set when Cloudflare is in front).
const CDN_CACHE = cdnCacheFromEnv(process.env);

createApp({ admin: ADMIN, suggestions: SUGGESTIONS ? {} : false, staticDir: STATIC_DIR, budget: BUDGET, cdnCache: CDN_CACHE }).listen(PORT, HOST, () => {
  console.log(`Server running on ${HOST}:${PORT}${ADMIN ? ' (admin on)' : ' (admin off)'}${STATIC_DIR ? ' (site on)' : ''}`);
  if (BUDGET) console.log(`Bandwidth budget: ${BUDGET.limitBytes / (1024 * 1024)} MB a day (${BUDGET.mode})`);
  if (CDN_CACHE) console.log('CDN cache headers: on');
  // Similar songs and the filter counts are worked out from data held in memory: load it now, not for the first visitor.
  warmSimilarity(pool).catch(() => console.warn('Similar songs: not loaded ahead, the first song page will load them.'));
  facetIndex.warm(pool).catch(() => console.warn('Filter counts: not loaded ahead, the first visit will load them.'));
});
