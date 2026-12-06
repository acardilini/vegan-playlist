const { rateLimit } = require('express-rate-limit');

// The three per-IP limits. Numbers come from the security design; tests override `max` per limiter.
const DEFAULTS = {
  general: { windowMs: 60 * 1000, max: 300 },          // public data APIs
  submit: { windowMs: 60 * 60 * 1000, max: 5 },        // song suggestions
  login: { windowMs: 15 * 60 * 1000, max: 5 },         // admin sign-in failures (used by Part B)
};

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
    message: { error: 'Too many requests, please try again later' },
  });
}

// A fresh set of limiters (each with its own counters) per app.
function makeLimiters(overrides = {}) {
  return {
    general: build('general', overrides.general),
    submit: build('submit', overrides.submit),
    login: build('login', overrides.login),
  };
}

module.exports = { makeLimiters, DEFAULTS };
