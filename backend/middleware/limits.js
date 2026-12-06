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
    skipSuccessfulRequests: name === 'login', // only failed sign-ins count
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
