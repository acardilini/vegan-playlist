const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const { makeLimiters, heavyMax, HEAVY_PATHS } = require('./middleware/limits');
const { buildDirectives } = require('./middleware/csp');
const { serveFrontend } = require('./middleware/serveFrontend');
const { createBandwidthBudget } = require('./middleware/bandwidthBudget');
const { cdnCache: cdnCacheMiddleware, CDN_PATHS } = require('./middleware/cdnCache');

// Final error handler: a plain JSON message, never a stack, a path, a query or the request body.
function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  const type = err && (err.type || err.code);
  console.error(type || 'error'); // the kind only: messages can hold SQL or user input
  if (res.headersSent) return undefined;
  if (type === 'entity.parse.failed') return res.status(400).json({ error: 'Bad request' });
  if (type === 'entity.too.large') return res.status(413).json({ error: 'Request too large' });
  return res.status(500).json({ error: 'Server error' });
}

// How many proxies sit in front of the server (so the rate limits see each visitor's real address). Only a
// positive whole number: `true` would trust whatever X-Forwarded-For a visitor sends and let them dodge every limit.
function trustProxySetting(v) {
  return typeof v === 'string' && /^[1-9][0-9]*$/.test(v) ? Number(v) : null;
}

function corsMiddleware(list) {
  const allowed = new Set(String(list || '').split(',').map((s) => s.trim()).filter(Boolean));
  if (allowed.size === 0) return null; // no CORS headers at all (the dev proxy and same-origin hosting need none)
  return cors({ origin: (origin, cb) => cb(null, allowed.has(origin) ? origin : false) });
}

// createApp builds the Express app without listening, so the hardening can be tested without a port.
//   admin:  mount the admin routes (always true for now; Part B decides it from ENABLE_ADMIN)
//   suggestions: false (off), or the options object for routes/suggestions.js ({} = read everything from the environment).
//     Off by default: only server.js turns it on, and only for SUGGESTIONS_ENABLED=true. The status route always answers.
//   limits: per-limiter overrides, e.g. { submit: { max: 2 } } (tests)
//   staticDir: the built website to serve (frontend/dist), or null (off). server.js sets it only for SERVE_FRONTEND=true.
//   budget: the daily bandwidth budget, { limitBytes, mode: 'log' | 'enforce' } (see middleware/bandwidthBudget.js), or null (off).
//   cdnCache: true adds the CDN cache headers to the public read-only payloads (middleware/cdnCache.js); server.js sets it from CDN_CACHE.
//   pages: with staticDir, each address gets its own title and text for search engines (services/pageResolver.js).
//     false sends the plain page; an object is passed to the resolver (tests: { db }).
function createApp({ admin = true, suggestions = false, limits = {}, staticDir = null, budget = null, cdnCache = false, pages = {} } = {}) {
  const app = express();
  app.disable('x-powered-by');
  const trust = trustProxySetting(process.env.TRUST_PROXY);
  if (trust !== null) app.set('trust proxy', trust);

  app.use(helmet({
    contentSecurityPolicy: { useDefaults: false, directives: buildDirectives({ suggestions: Boolean(suggestions) }) },
    // helmet's default `no-referrer` makes YouTube's embedded player refuse to play (error 153): it needs the site's origin.
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  }));
  // The daily bandwidth budget sits BEFORE compression so it counts the compressed bytes actually sent. Off (null) unless server.js sets it.
  if (budget) app.use(createBandwidthBudget(budget).middleware);
  app.use(compression()); // the Explore > Data payload is several hundred KB of repetitive JSON
  const corsMw = corsMiddleware(process.env.CORS_ALLOWED_ORIGINS);
  if (corsMw) app.use(corsMw);

  // The admin API can carry pasted lyrics for up to 100 songs, so it keeps 5 MB; everything else is 100 KB.
  // body-parser skips a body that is already parsed, so the admin parser must come first.
  // Only mounted when the admin is: on a public server nothing under /api/admin may parse a large body.
  if (admin) app.use('/api/admin', express.json({ limit: '5mb' }));
  app.use(express.json({ limit: '100kb' }));

  // The heavy-payload limit: a test's override wins; the curator's own server (admin on, never hosted) has none, because
  // every local request comes from one address and a dev or test sweep would trip it; else HEAVY_LIMIT_PER_MIN (default 20,
  // 0 = off, the rollback).
  const heavyCap = limits.heavy && limits.heavy.max !== undefined ? limits.heavy.max : (admin ? 0 : heavyMax(process.env));
  const { general, submit, login, heavy, pages: pageLimit } = makeLimiters({ ...limits, heavy: { ...limits.heavy, max: heavyCap } });

  app.get('/api/test', (req, res) => {
    res.json({ message: 'Backend server is running!' });
  });

  // Public data routers: limited per IP. The admin and Spotify-sign-in routes are not counted.
  if (suggestions) app.post('/api/suggestions', submit);
  // Failed sign-ins and wrong X-Admin-Password headers, on the admin routes and the Spotify sign-in routes (one shared count).
  if (admin) { app.use('/api/admin', login); app.use('/api/spotify-auth', login); }
  if (heavyCap > 0) app.get(HEAVY_PATHS, heavy); // before the routers, so a request is counted even when its route 404s
  if (cdnCache) app.get(CDN_PATHS, cdnCacheMiddleware()); // cache headers on the public read-only payloads (200 responses only)
  app.use('/api/spotify', general, require('./routes/spotify'));
  if (admin) app.use('/api/admin', require('./routes/admin'));
  app.use('/api/playlists', general, require('./routes/playlists'));
  app.use('/api/youtube', general, require('./routes/youtube'));
  // The page asks this to know whether to show the Suggest form; it answers whether or not suggestions are on.
  if (suggestions) {
    const { createSuggestionsRouter } = require('./routes/suggestions');
    app.use('/api/suggestions', general, createSuggestionsRouter(suggestions === true ? {} : suggestions));
  } else {
    app.get('/api/suggestions/status', general, (req, res) => res.json({ enabled: false }));
  }
  app.use('/api/analytics', general, require('./routes/analytics'));
  app.use('/api/analysis', general, require('./routes/analysis'));
  app.use('/api/content', general, require('./routes/content'));
  app.use('/api/stories', general, require('./routes/stories'));
  if (admin) app.use('/api/spotify-auth', require('./routes/spotifyAuth'));

  // The built website and its page fallback, last of all so every real API route wins and an unknown /api path is a JSON 404.
  if (staticDir) app.use(serveFrontend(staticDir, { pages, limiter: pageLimit }));

  app.use(errorHandler);
  return app;
}

module.exports = { createApp, errorHandler, trustProxySetting };
