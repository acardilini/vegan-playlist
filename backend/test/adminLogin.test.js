const { test, after } = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { spawnSync } = require('child_process');

// Throwaway values set before the app is built; the real password and secret are never read here.
const PW = 'throwaway-login-test-password';
process.env.ADMIN_PASSWORD = PW;
process.env.ADMIN_SESSION_SECRET = 'throwaway-login-test-secret-cccccccccccccccc';

const pool = require('../database/db');
const { createApp } = require('../app');

after(() => pool.end());

async function serve(opts) {
  const app = createApp({ admin: true, ...opts });
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => server.close(r)) };
}
const login = (base, password) => fetch(`${base}/api/admin/login`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }),
});
const cookieOf = (res) => res.headers.get('set-cookie').split(';')[0];

test('login with the wrong password is a 401 and sets no cookie', async () => {
  const s = await serve();
  try {
    const r = await login(s.base, 'wrong');
    assert.strictEqual(r.status, 401);
    assert.strictEqual(r.headers.get('set-cookie'), null);
  } finally { await s.close(); }
});

test('login with the right password gives a cookie that opens the admin routes', async () => {
  const s = await serve();
  try {
    const r = await login(s.base, PW);
    assert.strictEqual(r.status, 200);
    const cookie = cookieOf(r);
    assert.ok(cookie.startsWith('vp_admin='));
    assert.strictEqual((await fetch(`${s.base}/api/admin/session`, { headers: { Cookie: cookie } })).status, 200);
    assert.strictEqual((await fetch(`${s.base}/api/admin/leads?status=new`, { headers: { Cookie: cookie } })).status, 200);
  } finally { await s.close(); }
});

test('without a cookie the session and the admin routes are 401, and so are the password in the query and a wrong header', async () => {
  const s = await serve();
  try {
    assert.strictEqual((await fetch(`${s.base}/api/admin/session`)).status, 401);
    assert.strictEqual((await fetch(`${s.base}/api/admin/leads?status=new`)).status, 401);
    assert.strictEqual((await fetch(`${s.base}/api/admin/leads?status=new&admin_password=${encodeURIComponent(PW)}`)).status, 401);
    assert.strictEqual((await fetch(`${s.base}/api/admin/leads?status=new`, { headers: { 'X-Admin-Password': 'nope' } })).status, 401);
    // the header still works for curl and scripts
    assert.strictEqual((await fetch(`${s.base}/api/admin/leads?status=new`, { headers: { 'X-Admin-Password': PW } })).status, 200);
  } finally { await s.close(); }
});

test('logout clears the cookie', async () => {
  const s = await serve();
  try {
    const cookie = cookieOf(await login(s.base, PW));
    const out = await fetch(`${s.base}/api/admin/logout`, { method: 'POST', headers: { Cookie: cookie } });
    assert.strictEqual(out.status, 200);
    const cleared = out.headers.get('set-cookie');
    assert.ok(cleared.includes('vp_admin=;') && cleared.includes('Max-Age=0'));
    // the client drops the cookie, so the next session check carries none
    assert.strictEqual((await fetch(`${s.base}/api/admin/session`)).status, 401);
  } finally { await s.close(); }
});

test('a session survives a restart: a cookie from one app is accepted by a second app with the same secret', async () => {
  const a = await serve();
  const cookie = cookieOf(await login(a.base, PW));
  await a.close();
  const b = await serve();
  try {
    assert.strictEqual((await fetch(`${b.base}/api/admin/session`, { headers: { Cookie: cookie } })).status, 200);
  } finally { await b.close(); }
});

test('five failed logins from one IP are allowed, the sixth is a 429', async () => {
  const s = await serve();
  try {
    const codes = [];
    for (let i = 0; i < 6; i++) codes.push((await login(s.base, 'wrong')).status);
    assert.deepStrictEqual(codes, [401, 401, 401, 401, 401, 429]);
  } finally { await s.close(); }
});

test('the Spotify sign-in routes use the same guard (cookie or header, nothing else)', async () => {
  const s = await serve();
  try {
    assert.strictEqual((await fetch(`${s.base}/api/spotify-auth/status`)).status, 401);
    assert.strictEqual((await fetch(`${s.base}/api/spotify-auth/status?admin_password=${encodeURIComponent(PW)}`)).status, 401);
    const cookie = cookieOf(await login(s.base, PW));
    assert.strictEqual((await fetch(`${s.base}/api/spotify-auth/status`, { headers: { Cookie: cookie } })).status, 200);
    assert.strictEqual((await fetch(`${s.base}/api/spotify-auth/status`, { headers: { 'X-Admin-Password': PW } })).status, 200);
  } finally { await s.close(); }
});

test('the server refuses to start with the admin on and a missing or short password', () => {
  const server = path.join(__dirname, '..', 'server.js');
  for (const pw of ['pw-xq7', '']) {
    const r = spawnSync(process.execPath, [server], {
      env: { ...process.env, ENABLE_ADMIN: 'true', ADMIN_PASSWORD: pw, PORT: '0' },
      encoding: 'utf8', timeout: 15000,
    });
    assert.notStrictEqual(r.status, 0, `exit status for password length ${pw.length}`);
    assert.ok(!String(r.stdout).includes('Server running'), 'it must not have started listening');
    assert.ok(pw === '' || !String(r.stdout + r.stderr).includes(pw), 'the password is never printed');
  }
});

test('wrong passwords sent as the header are limited like failed logins; requests with no credentials are not counted', async () => {
  const s = await serve();
  try {
    // an expired session fires a burst of credential-less requests: they must never lock the curator out
    for (let i = 0; i < 12; i++) assert.strictEqual((await fetch(`${s.base}/api/admin/leads?status=new`)).status, 401);
    const codes = [];
    for (let i = 0; i < 6; i++) codes.push((await fetch(`${s.base}/api/admin/leads?status=new`, { headers: { 'X-Admin-Password': 'wrong' } })).status);
    assert.deepStrictEqual(codes, [401, 401, 401, 401, 401, 429]);
  } finally { await s.close(); }
});

test('a valid session is never counted against the limit, even when a route answers 404 or 400', async () => {
  const s = await serve();
  try {
    const cookie = cookieOf(await login(s.base, PW));
    for (let i = 0; i < 8; i++) {
      const r = await fetch(`${s.base}/api/admin/no-such-route`, { headers: { Cookie: cookie } });
      assert.strictEqual(r.status, 404);
    }
    assert.strictEqual((await fetch(`${s.base}/api/admin/session`, { headers: { Cookie: cookie } })).status, 200);
  } finally { await s.close(); }
});
