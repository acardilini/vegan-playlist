// Serves the built website (frontend/dist) from the same server as the API, so the hosted site is one service with
// no CORS and no second deploy. Off unless SERVE_FRONTEND is exactly 'true'; locally Vite serves the pages and proxies /api.
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { createPageResolver } = require('../services/pageResolver');
const { render } = require('../services/pageHtml');

// Hashed asset files never change under the same name, so they may be cached for a year. Everything else (index.html,
// favicon.svg) is revalidated: a deploy must not leave a visitor with a stale page pointing at deleted hashed files.
const IMMUTABLE = 'public, max-age=31536000, immutable';
const REVALIDATE = 'no-cache';

// A shared link's preview needs og:url to name the page itself (WhatsApp lists the tag as required; Facebook follows
// it). index.html carries the home address; its origin is kept and the requested path goes after it. Only plain URL
// characters are copied into the page, so an address cannot break out of the tag.
// The same tag names the site's own origin, which canonical addresses and the sitemap use.
const ORIGIN = /<meta property="og:url" content="(https:\/\/[^"/]+)\/" \/>/;
const OG_URL = /(<meta property="og:url" content="https:\/\/[^"/]+)\/(" \/>)/;
const SAFE_URL = /^\/[A-Za-z0-9\-._~/?=&%,+]*$/;

function pageFor(html, url) {
  const target = SAFE_URL.test(url) ? url.replace(/&/g, '&amp;') : '/';
  return html.replace(OG_URL, (all, start, end) => start + target + end);
}

// The absolute frontend/dist path when SERVE_FRONTEND is exactly 'true', else null. A missing build is a startup
// error with a fixed message (a clear stop at boot, not blank pages later).
function resolveStaticDir(env, backendDir) {
  if (env.SERVE_FRONTEND !== 'true') return null;
  const dir = path.resolve(backendDir, '..', 'frontend', 'dist');
  if (!fs.existsSync(path.join(dir, 'index.html'))) {
    throw new Error('SERVE_FRONTEND is true but frontend/dist/index.html is missing. Run the frontend build first. Not starting.');
  }
  return dir;
}

// `pages` false (or an index.html that names no origin) sends the plain page for every address.
function serveFrontend(staticDir, { pages = false, limiter = null } = {}) {
  const router = express.Router();
  const indexHtml = fs.readFileSync(path.join(staticDir, 'index.html'), 'utf8'); // fixed until the next deploy
  const assetsDir = path.join(staticDir, 'assets');
  const origin = ORIGIN.exec(indexHtml)?.[1];
  const resolver = pages && origin
    ? createPageResolver({ ...pages, db: pages.db || require('../database/db'), origin })
    : null;

  // Mounted after every real API router, so anything still under /api is unknown: a JSON 404, never the page.
  router.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  if (resolver) {
    router.get('/robots.txt', (req, res) => res.set('Cache-Control', REVALIDATE).type('text/plain').send(resolver.robots()));
    router.get('/sitemap.xml', async (req, res) => {
      const xml = await resolver.sitemap();
      if (!xml) return res.status(503).set('Cache-Control', 'no-store').type('text/plain').send('Sitemap unavailable');
      return res.set('Cache-Control', REVALIDATE).type('application/xml').send(xml);
    });
  }

  // index: false so '/' goes to the page fallback below; express.static refuses paths outside staticDir and ignores
  // dotfiles. A file it does not have falls through (a missing /assets/x.js stays a 404).
  router.use(express.static(staticDir, {
    index: false,
    setHeaders(res, filePath) {
      const inAssets = !path.relative(assetsDir, filePath).startsWith('..');
      res.setHeader('Cache-Control', inAssets ? IMMUTABLE : REVALIDATE);
    },
  }));

  // Any other GET/HEAD for something with no file extension is a page route of the single-page app (/song/12, /explore/map).
  // A path with an extension that was not found above is a missing file and stays a 404.
  router.use((req, res, next) => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || path.extname(req.path) !== '') return next();
    res.setHeader('Cache-Control', REVALIDATE);
    const plain = pageFor(indexHtml, req.originalUrl);
    if (!resolver) return res.type('html').send(plain);
    return limiter(req, res, () => filled(req, res, plain).catch(next));
  });

  // The page with its own tags and text. Anything going wrong sends the plain page, with 200.
  async function filled(req, res, plain) {
    const at = req.originalUrl.indexOf('?');
    const found = req.pageLimited ? null : await resolver.resolve(req.path, at === -1 ? '' : req.originalUrl.slice(at));
    let html = plain;
    let status = 200;
    if (found) {
      try {
        html = render(plain, found.meta);
        status = found.status;
      } catch (err) {
        console.error('Page not filled:', err.code || 'error');
      }
    }
    return res.status(status).type('html').send(html);
  }

  return router;
}

module.exports = { serveFrontend, resolveStaticDir };
