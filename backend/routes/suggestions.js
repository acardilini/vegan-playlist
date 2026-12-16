// The public suggestions route: POST /api/suggestions, plus GET /status and GET /start. Mounted by app.js only
// when SUGGESTIONS_ENABLED is exactly 'true'. Layers, in order, each failing closed with a fixed reply:
//   validate -> honeypot -> signed form token -> Turnstile -> waiting cap -> target exists -> daily cap -> insert.
// The reply to a stored (or silently dropped) suggestion is always exactly { ok: true }. Nothing a visitor sends is
// echoed back, logged or put in an error. The per-address limit (5 an hour) is the `submit` limiter in app.js.
const express = require('express');
const defaultDb = require('../database/db');
const { validateSuggestion } = require('../utils/suggestionInput');
const guards = require('../services/suggestionGuards');
const store = require('../services/suggestions');

const DEFAULT_CAPS = { daily: 200, waiting: 500 };

// Why the server must not start with suggestions on (fixed text, nothing echoed), or null when the settings are fine.
function suggestionsConfigProblem(env) {
  const e = env || {};
  if (!e.TURNSTILE_SECRET) return 'SUGGESTIONS_ENABLED is true but TURNSTILE_SECRET is missing.';
  if (!e.TURNSTILE_SITE_KEY) return 'SUGGESTIONS_ENABLED is true but TURNSTILE_SITE_KEY is missing.';
  if (typeof e.SUGGESTIONS_SIGNING_SECRET !== 'string' || e.SUGGESTIONS_SIGNING_SECRET.length < 32) {
    return 'SUGGESTIONS_ENABLED is true but SUGGESTIONS_SIGNING_SECRET is missing or shorter than 32 characters.';
  }
  return null;
}

function createSuggestionsRouter({
  db = defaultDb, fetchImpl = fetch, now = Date.now, env = process.env, caps = {}, turnstileTimeoutMs = 5000,
} = {}) {
  const limit = { ...DEFAULT_CAPS, ...caps };
  const daily = guards.makeDailyCounter(now);
  const router = express.Router();

  router.get('/start', (req, res) => {
    res.json({ token: guards.issueFormToken(env.SUGGESTIONS_SIGNING_SECRET, now()) });
  });

  router.get('/status', (req, res) => {
    res.json({ enabled: true, siteKey: env.TURNSTILE_SITE_KEY });
  });

  router.post('/', async (req, res, next) => {
    try {
      const body = req.body;
      // A filled honeypot is a bot: say thanks and keep nothing, so it learns nothing.
      if (body && typeof body === 'object' && typeof body.website === 'string' && body.website.trim() !== '') {
        return res.json({ ok: true });
      }
      const checked = validateSuggestion(body);
      if (!checked.ok) return res.status(400).json({ error: checked.error });

      const token = checkToken(body);
      if (!token) return res.status(400).json({ error: 'Please reload the page and try again.' });

      const human = await guards.verifyTurnstile({
        secret: env.TURNSTILE_SECRET, token: body.cf_turnstile_response, fetchImpl, timeoutMs: turnstileTimeoutMs,
      });
      if (!human) return res.status(400).json({ error: 'The check did not pass. Please try again.' });

      if ((await store.waitingCount(db)) >= limit.waiting) return paused(res);
      if (!(await store.targetExists(db, checked.value))) {
        return res.status(400).json({ error: 'That song or artist could not be found.' });
      }
      if (!daily.take(limit.daily)) return paused(res);

      await store.insertSuggestion(db, checked.value);
      return res.json({ ok: true });
    } catch (err) {
      return next(err);
    }
  });

  function checkToken(body) {
    return guards.checkFormToken(env.SUGGESTIONS_SIGNING_SECRET, body.form_token, now()).ok;
  }
  return router;
}

function paused(res) {
  return res.status(503).json({ error: 'Suggestions are paused, please try again later.' });
}

module.exports = { createSuggestionsRouter, suggestionsConfigProblem };
