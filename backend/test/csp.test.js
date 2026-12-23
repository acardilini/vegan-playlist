const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { directives, buildDirectives } = require('../middleware/csp');

const make = (opts) => require('../app').createApp(opts);
async function serve(app) {
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => server.close(r)) };
}

after(() => pool.end());

const TURNSTILE = 'https://challenges.cloudflare.com';
// The spec's table, plus the album-art hosts the live catalogue really uses (queried 2026-12-23: i.scdn.co 1332 songs,
// f4.bcbits.com 13, yt3.googleusercontent.com 1, encrypted-tbn0.gstatic.com 1) and four lock-down directives with no new hosts.
const EXPECTED = {
  'default-src': ["'self'"],
  'script-src': ["'self'"],
  'style-src': ["'self'", 'https://fonts.googleapis.com', "'unsafe-inline'"],
  'font-src': ['https://fonts.gstatic.com'],
  'img-src': [
    "'self'", 'data:', 'https://i.scdn.co', 'https://img.youtube.com',
    'https://*.bcbits.com', 'https://yt3.googleusercontent.com', 'https://encrypted-tbn0.gstatic.com',
  ],
  'frame-src': ['https://www.youtube.com'],
  'connect-src': ["'self'"],
  'base-uri': ["'self'"],
  'object-src': ["'none'"],
  'frame-ancestors': ["'self'"],
  'form-action': ["'self'"],
};

test('the exported policy is exactly the allow-list, with suggestions off', () => {
  assert.deepStrictEqual(directives, EXPECTED);
  assert.deepStrictEqual(buildDirectives({ suggestions: false }), EXPECTED);
  assert.deepStrictEqual(buildDirectives({}), EXPECTED);
});

test('suggestions on adds Cloudflare Turnstile to script, frame and connect only', () => {
  const on = buildDirectives({ suggestions: true });
  assert.deepStrictEqual(on['script-src'], ["'self'", TURNSTILE]);
  assert.deepStrictEqual(on['frame-src'], ['https://www.youtube.com', TURNSTILE]);
  assert.deepStrictEqual(on['connect-src'], ["'self'", TURNSTILE]);
  for (const k of Object.keys(EXPECTED)) {
    if (!['script-src', 'frame-src', 'connect-src'].includes(k)) assert.deepStrictEqual(on[k], EXPECTED[k], k);
  }
  // building the policy must not change the exported one
  assert.deepStrictEqual(directives, EXPECTED);
});

test('the live header on API JSON carries the policy and never upgrades insecure requests', async () => {
  const s = await serve(make());
  try {
    const csp = (await fetch(s.base + '/api/test')).headers.get('content-security-policy');
    assert.ok(csp, 'no policy header on /api/test');
    assert.ok(csp.includes("img-src 'self' data: https://i.scdn.co https://img.youtube.com https://*.bcbits.com https://yt3.googleusercontent.com https://encrypted-tbn0.gstatic.com"), csp);
    assert.ok(csp.includes('frame-src https://www.youtube.com'), csp);
    assert.ok(!csp.includes('upgrade-insecure-requests'), csp);
    assert.ok(!csp.includes('challenges.cloudflare.com'), 'Turnstile must not be allowed while suggestions are off');
    // Express's own default 404 page sets a stricter policy (default-src 'none') of its own; it still has one.
    assert.ok((await fetch(s.base + '/api/nope')).headers.get('content-security-policy'));
  } finally { await s.close(); }
});

// helmet's default is `no-referrer`, which makes YouTube's embedded player refuse to play ("Video player configuration
// error", error 153): it needs the embedding site's origin. Found by loading the served page in a real browser (2026-12-23);
// the Vite dev server never sent the header, so development never showed it.
test('Referrer-Policy sends the site origin to other sites, so the YouTube embed plays (not no-referrer)', async () => {
  const s = await serve(make());
  try {
    const r = await fetch(s.base + '/api/test');
    assert.strictEqual(r.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  } finally { await s.close(); }
});

test('with suggestions enabled the live header allows Turnstile', async () => {
  const s = await serve(make({ suggestions: {} }));
  try {
    const csp = (await fetch(s.base + '/api/test')).headers.get('content-security-policy');
    assert.ok(csp.includes(`script-src 'self' ${TURNSTILE}`), csp);
    assert.ok(csp.includes(`frame-src https://www.youtube.com ${TURNSTILE}`), csp);
  } finally { await s.close(); }
});
