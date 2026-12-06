const { test } = require('node:test');
const assert = require('node:assert');
const { createAdminAuth } = require('../middleware/adminAuth');

// Throwaway values: this file never touches the real password or secret.
const PW = 'throwaway-test-password-1';
const SECRET = 'throwaway-test-secret-aaaaaaaaaaaaaaaa';

function makeAuth(over = {}) {
  return createAdminAuth({ password: PW, secret: SECRET, ...over });
}

function fakeRes() {
  return {
    statusCode: 200, body: null, headers: {},
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; return this; },
    getHeader(k) { return this.headers[k.toLowerCase()]; },
  };
}

function run(mw, req) {
  const res = fakeRes();
  let nexted = false;
  mw({ headers: {}, query: {}, body: {}, ip: '9.9.9.9', ...req }, res, () => { nexted = true; });
  return { res, nexted };
}

test('verifyPassword: only the exact password, never an empty or unset one', () => {
  const a = makeAuth();
  assert.strictEqual(a.verifyPassword(PW), true);
  for (const bad of ['', undefined, null, 'wrong', PW + ' ', 42]) assert.strictEqual(a.verifyPassword(bad), false);
  assert.strictEqual(createAdminAuth({ password: '', secret: SECRET }).verifyPassword(''), false);
  assert.strictEqual(createAdminAuth({ password: undefined, secret: SECRET }).verifyPassword(undefined), false);
  assert.strictEqual(createAdminAuth({ password: undefined, secret: SECRET }).verifyPassword('anything'), false);
});

test('a token reads true, a tampered or expired one false', () => {
  let t = 1_000_000;
  const a = makeAuth({ now: () => t, ttlMs: 1000 });
  const tok = a.issueToken();
  assert.strictEqual(a.readToken(tok), true);
  const flipped = tok.slice(0, -1) + (tok.slice(-1) === '0' ? '1' : '0');
  assert.strictEqual(a.readToken(flipped), false);
  assert.strictEqual(a.readToken(''), false);
  assert.strictEqual(a.readToken(undefined), false);
  assert.strictEqual(a.readToken('abc.def'), false);
  t += 1001;
  assert.strictEqual(a.readToken(tok), false, 'expired');
});

test('a token survives a restart (same secret) and dies when the secret changes', () => {
  const first = makeAuth();
  const tok = first.issueToken();
  assert.strictEqual(makeAuth().readToken(tok), true);
  assert.strictEqual(makeAuth({ secret: 'a-different-throwaway-secret-bbbbbbbbbbbb' }).readToken(tok), false);
});

test('requireAdmin: valid cookie or valid header passes; query, body and nothing do not', () => {
  const a = makeAuth();
  const cookie = `vp_admin=${a.issueToken()}`;
  assert.strictEqual(run(a.requireAdmin, { headers: { cookie: `other=1; ${cookie}; x=y` } }).nexted, true);
  assert.strictEqual(run(a.requireAdmin, { headers: { 'x-admin-password': PW } }).nexted, true);

  for (const req of [
    { query: { admin_password: PW } },
    { body: { admin_password: PW } },
    { headers: { 'x-admin-password': 'nope' } },
    { headers: { cookie: 'vp_admin=garbage' } },
    {},
  ]) {
    const r = run(a.requireAdmin, req);
    assert.strictEqual(r.nexted, false);
    assert.strictEqual(r.res.statusCode, 401);
    assert.deepStrictEqual(r.res.body, { error: 'Admin authentication required' });
  }
});

test('login: a wrong password is 401 with no cookie; the right one sets a locked-down cookie', () => {
  const a = makeAuth();
  const bad = run(a.login, { body: { password: 'wrong' } });
  assert.strictEqual(bad.res.statusCode, 401);
  assert.strictEqual(bad.res.getHeader('set-cookie'), undefined);

  const ok = run(a.login, { body: { password: PW } });
  assert.strictEqual(ok.res.statusCode, 200);
  assert.deepStrictEqual(ok.res.body, { ok: true });
  const cookie = ok.res.getHeader('set-cookie');
  for (const part of ['vp_admin=', 'HttpOnly', 'SameSite=Strict', 'Path=/api', 'Max-Age=43200']) {
    assert.ok(cookie.includes(part), `cookie lacks ${part}`);
  }
  assert.ok(!cookie.includes('Secure'), 'Secure only in production');
  // the cookie it set is accepted by the guard
  const value = cookie.split(';')[0];
  assert.strictEqual(run(a.requireAdmin, { headers: { cookie: value } }).nexted, true);
});

test('login: the cookie is Secure in production', () => {
  const before = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    const ok = run(makeAuth().login, { body: { password: PW } });
    assert.ok(ok.res.getHeader('set-cookie').includes('Secure'));
  } finally { if (before === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = before; }
});

test('login: the sixth consecutive failure from one IP is a 429', () => {
  // a small injected limiter standing in for express-rate-limit: it counts failures per IP
  const fails = new Map();
  const loginLimiter = (req, res, next) => {
    if ((fails.get(req.ip) || 0) >= 5) return res.status(429).json({ error: 'Too many requests, please try again later' });
    const done = res.status;
    res.status = function (c) { if (c === 401) fails.set(req.ip, (fails.get(req.ip) || 0) + 1); return done.call(this, c); };
    return next();
  };
  const a = makeAuth({ loginLimiter });
  const codes = [];
  for (let i = 0; i < 6; i++) codes.push(run(a.login, { body: { password: 'wrong' } }).res.statusCode);
  assert.deepStrictEqual(codes, [401, 401, 401, 401, 401, 429]);
});

test('logout clears the cookie; session is 200 with a cookie and 401 without', () => {
  const a = makeAuth();
  const out = run(a.logout, {});
  assert.strictEqual(out.res.statusCode, 200);
  const cleared = out.res.getHeader('set-cookie');
  assert.ok(cleared.includes('vp_admin=;') && cleared.includes('Max-Age=0') && cleared.includes('Path=/api'));

  const yes = run(a.session, { headers: { cookie: `vp_admin=${a.issueToken()}` } });
  assert.strictEqual(yes.res.statusCode, 200);
  assert.deepStrictEqual(yes.res.body, { authed: true });
  assert.strictEqual(run(a.session, {}).res.statusCode, 401);
});

test('with no secret it still works for the life of the process and warns without printing a value', () => {
  const warns = [];
  const original = console.warn;
  console.warn = (...x) => warns.push(x.join(' '));
  try {
    const a = createAdminAuth({ password: PW });
    assert.strictEqual(a.readToken(a.issueToken()), true);
    assert.strictEqual(warns.length, 1);
    assert.ok(!warns[0].includes(PW));
  } finally { console.warn = original; }
});
