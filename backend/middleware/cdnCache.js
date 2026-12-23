// Cache headers for the public read-only payloads, so a CDN in front of the site (Cloudflare's free plan) can answer
// repeat requests itself: the host then sends each heavy payload about once every five minutes instead of once per
// visitor. Off unless CDN_CACHE is exactly 'true' (set in the host's dashboard; unsetting it is the rollback).
//
// Only these payloads, only GET, and only when the response is a 200 at the moment its headers are written, so an
// error (a 500, a missing story, a 429 from the rate limit) is never cached. None of them depends on who is asking.
//   Cache-Control: public, max-age=60        the visitor's browser keeps it for a minute
//   Cloudflare-CDN-Cache-Control: max-age=300  Cloudflare keeps it for five minutes (read by Cloudflare, see its
//                                              CDN-Cache-Control docs); a Cloudflare Cache Rule makes the path eligible
// A curator edit to Site text or an About page can therefore take up to five minutes to show on the live site.

const CDN_PATHS = [
  '/api/analysis/codebook',
  '/api/analysis/explore/points',
  '/api/analytics/dataset',
  '/api/analytics/words',
  '/api/analytics/world',
  '/api/content/:slug',
  '/api/content/text',
  '/api/stories',
  '/api/stories/:slug',
];

const BROWSER = 'public, max-age=60';
const EDGE = 'max-age=300';

function cdnCacheFromEnv(env) {
  return env.CDN_CACHE === 'true';
}

// Mount as app.get(CDN_PATHS, cdnCache()) ahead of the routers.
function cdnCache() {
  return (req, res, next) => {
    const writeHead = res.writeHead;
    res.writeHead = function cachedWriteHead(statusCode, ...rest) {
      const status = typeof statusCode === 'number' ? statusCode : this.statusCode;
      if (status === 200 && !this.headersSent) {
        this.setHeader('Cache-Control', BROWSER);
        this.setHeader('Cloudflare-CDN-Cache-Control', EDGE);
      }
      return writeHead.call(this, statusCode, ...rest);
    };
    next();
  };
}

module.exports = { cdnCache, cdnCacheFromEnv, CDN_PATHS };
