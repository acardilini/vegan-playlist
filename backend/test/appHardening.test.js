const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');

// Loaded lazily so each test controls the environment the app is created under.
const make = (opts) => require('../app').createApp(opts);

async function serve(app) {
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, close: () => new Promise((r) => server.close(r)) };
}
const postJson = (base, path, body, headers = {}) =>
  fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body });

after(() => pool.end());

test('a malformed JSON body gets a plain 400 with no stack or file paths', async () => {
  const s = await serve(make({ suggestions: {} }));
  try {
    const r = await postJson(s.base, '/api/suggestions', '{"title": ');
    assert.strictEqual(r.status, 400);
    const text = await r.text();
    assert.deepStrictEqual(JSON.parse(text), { error: 'Bad request' });
    for (const leak of ['node_modules', ' at ', 'C:\\', 'SyntaxError']) assert.ok(!text.includes(leak), `leaked ${leak}`);
  } finally { await s.close(); }
});

test('an oversized public body is a 413', async () => {
  const s = await serve(make({ suggestions: {} }));
  try {
    const r = await postJson(s.base, '/api/suggestions', JSON.stringify({ title: 'x'.repeat(150 * 1024) }));
    assert.strictEqual(r.status, 413);
    assert.deepStrictEqual(await r.json(), { error: 'Request too large' });
  } finally { await s.close(); }
});

test('no x-powered-by, helmet headers present, and no CORS headers by default', async () => {
  delete process.env.CORS_ALLOWED_ORIGINS;
  const s = await serve(make());
  try {
    const r = await fetch(s.base + '/api/test', { headers: { Origin: 'http://a.test' } });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.headers.get('x-powered-by'), null);
    assert.strictEqual(r.headers.get('access-control-allow-origin'), null);
    assert.strictEqual(r.headers.get('x-content-type-options'), 'nosniff');
  } finally { await s.close(); }
});

test('CORS is an allow-list from CORS_ALLOWED_ORIGINS', async () => {
  process.env.CORS_ALLOWED_ORIGINS = 'http://a.test, http://c.test';
  const s = await serve(make());
  try {
    const ok = await fetch(s.base + '/api/test', { headers: { Origin: 'http://a.test' } });
    assert.strictEqual(ok.headers.get('access-control-allow-origin'), 'http://a.test');
    const ok2 = await fetch(s.base + '/api/test', { headers: { Origin: 'http://c.test' } });
    assert.strictEqual(ok2.headers.get('access-control-allow-origin'), 'http://c.test');
    const no = await fetch(s.base + '/api/test', { headers: { Origin: 'http://b.test' } });
    assert.strictEqual(no.headers.get('access-control-allow-origin'), null);
  } finally { delete process.env.CORS_ALLOWED_ORIGINS; await s.close(); }
});

test('suggestions are limited per IP and other routes are unaffected', async () => {
  const s = await serve(make({ suggestions: {}, limits: { submit: { max: 2 } } }));
  try {
    const codes = [];
    for (let i = 0; i < 3; i++) codes.push((await postJson(s.base, '/api/suggestions', '{}')).status);
    assert.deepStrictEqual(codes, [400, 400, 429]);
    assert.strictEqual((await fetch(s.base + '/api/test')).status, 200);
  } finally { await s.close(); }
});

test('public data routes have a general per-IP limit; /api/test is not counted', async () => {
  const s = await serve(make({ limits: { general: { max: 3 } } }));
  try {
    const codes = [];
    for (let i = 0; i < 4; i++) codes.push((await fetch(s.base + '/api/analysis/facets')).status);
    assert.deepStrictEqual(codes.slice(0, 3).map((c) => c < 400), [true, true, true]);
    assert.strictEqual(codes[3], 429);
    assert.strictEqual((await fetch(s.base + '/api/test')).status, 200);
  } finally { await s.close(); }
});

test('the admin routes are never counted by the public limiter', async () => {
  process.env.ADMIN_PASSWORD = 'throwaway-test-password';
  const s = await serve(make({ limits: { general: { max: 1 } } }));
  try {
    const codes = [];
    for (let i = 0; i < 4; i++) codes.push((await fetch(s.base + '/api/admin/songs', { headers: { 'X-Admin-Password': 'wrong' } })).status);
    assert.ok(codes.every((c) => c === 401), `expected only 401, got ${codes}`);
  } finally { delete process.env.ADMIN_PASSWORD; await s.close(); }
});

test('an unhandled error in a route becomes a plain 500', async () => {
  const app = make();
  // the app's own error handler is last, so a route added afterwards cannot be reached; use the exported handler directly
  const { errorHandler } = require('../app');
  const res = { _s: 0, _b: null, status(c) { this._s = c; return this; }, json(b) { this._b = b; return this; } };
  const originalError = console.error;
  const logged = [];
  console.error = (...a) => logged.push(a.join(' '));
  try {
    errorHandler(new Error('SELECT secret FROM users at C:\\x'), {}, res, () => {});
  } finally { console.error = originalError; }
  assert.strictEqual(res._s, 500);
  assert.deepStrictEqual(res._b, { error: 'Server error' });
  assert.ok(logged.every((l) => !l.includes('SELECT') && !l.includes('C:\\')), 'the message is not logged');
  assert.ok(app);
});
