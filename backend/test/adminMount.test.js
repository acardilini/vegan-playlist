const { test, after } = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { spawnSync } = require('child_process');

const pool = require('../database/db');
const { createApp } = require('../app');

after(() => pool.end());

async function serve(opts) {
  const server = await new Promise((resolve) => { const s = createApp(opts).listen(0, '127.0.0.1', () => resolve(s)); });
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => server.close(r)) };
}

test('with the admin off, the admin and Spotify sign-in routes do not exist (404, not 401)', async () => {
  const s = await serve({ admin: false });
  try {
    assert.strictEqual((await fetch(`${s.base}/api/admin/session`)).status, 404);
    assert.strictEqual((await fetch(`${s.base}/api/admin/login`, { method: 'POST' })).status, 404);
    assert.strictEqual((await fetch(`${s.base}/api/admin/leads`)).status, 404);
    assert.strictEqual((await fetch(`${s.base}/api/spotify-auth/status`)).status, 404);
    assert.strictEqual((await fetch(`${s.base}/api/test`)).status, 200);
  } finally { await s.close(); }
});

test('with the admin on, the admin routes are mounted and guarded', async () => {
  process.env.ADMIN_PASSWORD = 'throwaway-mount-test-password';
  const s = await serve({ admin: true });
  try {
    assert.strictEqual((await fetch(`${s.base}/api/admin/session`)).status, 401);
  } finally { delete process.env.ADMIN_PASSWORD; await s.close(); }
});

// The admin and lyric services must not even be loaded when the admin is off, so a hosted process
// cannot reach them by any route or mistake. A fresh process shows what createApp pulled in.
test('with the admin off, no admin, curation or lyric service is loaded; with it on they are', () => {
  const probe = (admin) => {
    const code = String.raw`
      require('./app').createApp({ admin: ${admin} });
      const loaded = (re) => Object.keys(require.cache).some((k) => re.test(k));
      console.log(JSON.stringify({
        curation: loaded(/services[\\/]curation\.js$/),
        junk: loaded(/services[\\/]junkLyrics\.js$/),
        bandcampLyrics: loaded(/services[\\/]bandcampLyrics[\\/]index\.js$/),
        bandCheck: loaded(/services[\\/]bandCheck[\\/]index\.js$/),
        adminRoute: loaded(/routes[\\/]admin\.js$/),
      }));
      process.exit(0);
    `;
    const r = spawnSync(process.execPath, ['-e', code], { cwd: path.join(__dirname, '..'), encoding: 'utf8', timeout: 30000 });
    assert.strictEqual(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
  };
  assert.deepStrictEqual(probe(false), { curation: false, junk: false, bandcampLyrics: false, bandCheck: false, adminRoute: false });
  assert.deepStrictEqual(probe(true), { curation: true, junk: true, bandcampLyrics: true, bandCheck: true, adminRoute: true });
});

test('server.js turns the admin on only for ENABLE_ADMIN=true, and binds to 127.0.0.1 unless HOST says otherwise', () => {
  const src = require('fs').readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.match(src, /process\.env\.ENABLE_ADMIN === 'true'/);
  assert.match(src, /process\.env\.HOST \|\| '127\.0\.0\.1'/);
  assert.doesNotMatch(src, /createApp\(\{ admin: true \}\)/);
});

test('with the admin off, the large admin body limit is not active: a 200 KB body to /api/admin is refused as too large', async () => {
  const s = await serve({ admin: false });
  try {
    const big = JSON.stringify({ pad: 'x'.repeat(200 * 1024) });
    const r = await fetch(`${s.base}/api/admin/anything`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: big });
    assert.strictEqual(r.status, 413);
  } finally { await s.close(); }
});

test('with the admin on, the admin routes still accept large bodies (pasted lyrics)', async () => {
  process.env.ADMIN_PASSWORD = 'throwaway-mount-test-password';
  const s = await serve({ admin: true });
  try {
    const big = JSON.stringify({ pad: 'x'.repeat(200 * 1024) });
    const r = await fetch(`${s.base}/api/admin/anything`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: big });
    assert.strictEqual(r.status, 401, 'parsed, then refused by the guard (not 413)');
  } finally { delete process.env.ADMIN_PASSWORD; await s.close(); }
});

test('TRUST_PROXY accepts only a hop count: "true" would trust a spoofable X-Forwarded-For', () => {
  const { trustProxySetting } = require('../app');
  assert.strictEqual(trustProxySetting('1'), 1);
  assert.strictEqual(trustProxySetting('2'), 2);
  for (const v of ['true', 'false', '', undefined, '-1', '1.5', 'loopback', '0']) assert.strictEqual(trustProxySetting(v), null, String(v));
});

test('adminAuth.js is plain text: a raw NUL byte makes git treat the file as binary and hides its diffs', () => {
  const bytes = require('fs').readFileSync(path.join(__dirname, '..', 'middleware', 'adminAuth.js'));
  assert.ok(!bytes.includes(0), 'no NUL byte in the file');
});
