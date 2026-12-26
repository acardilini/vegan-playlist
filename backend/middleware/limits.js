const { rateLimit } = require('express-rate-limit');

// The per-IP limits. Numbers come from the security design; tests override `max` per limiter.
const DEFAULTS = {
  general: { windowMs: 60 * 1000, max: 300 },          // public data APIs
  submit: { windowMs: 60 * 60 * 1000, max: 5 },        // song suggestions
  login: { windowMs: 15 * 60 * 1000, max: 5 },         // admin sign-in failures (used by Part B)
  heavy: { windowMs: 60 * 1000, max: 20 },             // the six big public payloads (cost guard, see HEAVY_PATHS)
  pages: { windowMs: 60 * 1000, max: 300 },            // filling in a page for one address (see below)
};

// The public payloads that are big enough to cost real bandwidth on a host that bills for it (measured compressed,
// 2026-12-23: Explore map points 161 KB, World 118 KB, Words 106 KB, Data 79 KB, playlist export 39 KB, stories 16-30 KB).
// A real visitor asks for each about once; the general limit (300 requests a minute) would let one address pull the
// map data about 70 GB a day. Counted IN ADDITION to the general limit.
const HEAVY_PATHS = [
  '/api/analysis/explore/points',
  '/api/analytics/dataset',
  '/api/analytics/words',
  '/api/analytics/world',
  '/api/spotify/search/export',
  '/api/stories/:slug',
];

// HEAVY_LIMIT_PER_MIN: unset or anything but a whole number gives the default (20); '0' switches the guard off
// (the rollback, set in the host's dashboard); a positive whole number is used as given.
function heavyMax(env) {
  const v = env.HEAVY_LIMIT_PER_MIN;
  if (typeof v === 'string' && /^(0|[1-9][0-9]*)$/.test(v)) return Number(v);
  return DEFAULTS.heavy.max;
}

function build(name, override) {
  const cfg = { ...DEFAULTS[name], ...(override || {}) };
  return rateLimit({
    windowMs: cfg.windowMs,
    limit: cfg.max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    // The sign-in limiter counts only a presented-but-wrong credential: a failed login, or a wrong
    // X-Admin-Password header on any admin route. A request with no credentials (an expired session) and a valid
    // session (even one that gets a 400 or 404) are never counted, so normal use cannot lock the curator out.
    ...(name === 'login' ? {
      skip: (req) => !(req.method === 'POST' && /\/login$/.test(req.path)) && !req.headers['x-admin-password'],
      skipSuccessfulRequests: true,
      requestWasSuccessful: (req, res) => res.statusCode !== 401,
    } : {}),
    // A page is never refused: past the limit it is only marked, and is sent without the database work.
    ...(name === 'pages' ? { handler: (req, res, next) => { req.pageLimited = true; next(); } } : {}),
    message: { error: 'Too many requests, please try again later' },
  });
}

// A fresh set of limiters (each with its own counters) per app.
function makeLimiters(overrides = {}) {
  return {
    general: build('general', overrides.general),
    submit: build('submit', overrides.submit),
    login: build('login', overrides.login),
    heavy: build('heavy', overrides.heavy),
    pages: build('pages', overrides.pages),
  };
}

module.exports = { makeLimiters, DEFAULTS, HEAVY_PATHS, heavyMax };
