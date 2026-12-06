const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { makeLimiters } = require('./middleware/limits');

// Final error handler: a plain JSON message, never a stack, a path, a query or the request body.
function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  const type = err && (err.type || err.code);
  console.error(type || 'error'); // the kind only: messages can hold SQL or user input
  if (res.headersSent) return undefined;
  if (type === 'entity.parse.failed') return res.status(400).json({ error: 'Bad request' });
  if (type === 'entity.too.large') return res.status(413).json({ error: 'Request too large' });
  return res.status(500).json({ error: 'Server error' });
}

function trustProxySetting(v) {
  if (v === undefined || v === '') return null;
  if (v === 'true') return true;
  return /^[0-9]+$/.test(v) ? Number(v) : null;
}

function corsMiddleware(list) {
  const allowed = new Set(String(list || '').split(',').map((s) => s.trim()).filter(Boolean));
  if (allowed.size === 0) return null; // no CORS headers at all (the dev proxy and same-origin hosting need none)
  return cors({ origin: (origin, cb) => cb(null, allowed.has(origin) ? origin : false) });
}

// createApp builds the Express app without listening, so the hardening can be tested without a port.
//   admin:  mount the admin routes (always true for now; Part B decides it from ENABLE_ADMIN)
//   limits: per-limiter overrides, e.g. { submit: { max: 2 } } (tests)
function createApp({ admin = true, limits = {} } = {}) {
  const app = express();
  app.disable('x-powered-by');
  const trust = trustProxySetting(process.env.TRUST_PROXY);
  if (trust !== null) app.set('trust proxy', trust);

  app.use(helmet());
  const corsMw = corsMiddleware(process.env.CORS_ALLOWED_ORIGINS);
  if (corsMw) app.use(corsMw);

  // The admin API can carry pasted lyrics for up to 100 songs, so it keeps 5 MB; everything else is 100 KB.
  // body-parser skips a body that is already parsed, so the admin parser must come first.
  app.use('/api/admin', express.json({ limit: '5mb' }));
  app.use(express.json({ limit: '100kb' }));

  const { general, submit, login } = makeLimiters(limits);

  app.get('/api/test', (req, res) => {
    res.json({ message: 'Backend server is running!' });
  });

  // Public data routers: limited per IP. The admin and Spotify-sign-in routes are not counted.
  app.post('/api/submissions/submit', submit);
  if (admin) app.post('/api/admin/login', login); // counts failed sign-ins only; the route itself is in routes/admin.js
  app.use('/api/spotify', general, require('./routes/spotify'));
  if (admin) app.use('/api/admin', require('./routes/admin'));
  app.use('/api/playlists', general, require('./routes/playlists'));
  app.use('/api/youtube', general, require('./routes/youtube'));
  app.use('/api/submissions', general, require('./routes/submissions'));
  app.use('/api/analytics', general, require('./routes/analytics'));
  app.use('/api/analysis', general, require('./routes/analysis'));
  app.use('/api/content', general, require('./routes/content'));
  app.use('/api/stories', general, require('./routes/stories'));
  if (admin) app.use('/api/spotify-auth', require('./routes/spotifyAuth'));

  app.use(errorHandler);
  return app;
}

module.exports = { createApp, errorHandler };
