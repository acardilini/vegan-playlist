const { test } = require('node:test');
const assert = require('node:assert');
const { issueFormToken, checkFormToken, verifyTurnstile, makeDailyCounter } = require('../services/suggestionGuards');

const SECRET = 'a'.repeat(40);
const T0 = Date.UTC(2026, 11, 16, 12, 0, 0);

test('a form token is accepted between 4 seconds and 2 hours after it was issued', () => {
  const tok = issueFormToken(SECRET, T0);
  assert.deepStrictEqual(checkFormToken(SECRET, tok, T0 + 4000), { ok: true });
  assert.deepStrictEqual(checkFormToken(SECRET, tok, T0 + 2 * 3600 * 1000), { ok: true });
  assert.deepStrictEqual(checkFormToken(SECRET, tok, T0 + 3999), { ok: false, reason: 'young' });
  assert.deepStrictEqual(checkFormToken(SECRET, tok, T0 + 2 * 3600 * 1000 + 1), { ok: false, reason: 'old' });
});

test('a forged, foreign or malformed form token is bad', () => {
  const tok = issueFormToken(SECRET, T0);
  const [ms, mac] = tok.split('.');
  const flipped = ms + '.' + (mac[0] === 'a' ? 'b' : 'a') + mac.slice(1);
  const bumped = (Number(ms) - 100000) + '.' + mac; // a different timestamp with the old signature
  const foreign = issueFormToken('b'.repeat(40), T0);
  for (const bad of [flipped, bumped, foreign, '', null, undefined, 5, {}, 'x.y.z', 'x', '.', ms + '.', '.' + mac, 'NaN.' + mac]) {
    assert.deepStrictEqual(checkFormToken(SECRET, bad, T0 + 10000), { ok: false, reason: 'bad' }, String(bad));
  }
});

test('a token dated in the future is not accepted', () => {
  const tok = issueFormToken(SECRET, T0 + 60000);
  assert.strictEqual(checkFormToken(SECRET, tok, T0).ok, false);
});

function fakeFetch(handler) {
  const calls = [];
  const fn = async (url, init) => { calls.push({ url, init }); return handler(url, init); };
  fn.calls = calls;
  return fn;
}
const reply = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

test('Turnstile passes only when Cloudflare says success is true', async () => {
  const f = fakeFetch(() => reply(200, { success: true }));
  assert.strictEqual(await verifyTurnstile({ secret: 'S3CRET', token: 'tok', fetchImpl: f }), true);
  assert.strictEqual(f.calls.length, 1);
  assert.strictEqual(f.calls[0].url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
  assert.strictEqual(f.calls[0].init.method, 'POST');
  const body = new URLSearchParams(String(f.calls[0].init.body));
  assert.strictEqual(body.get('secret'), 'S3CRET');
  assert.strictEqual(body.get('response'), 'tok');
});

test('Turnstile fails closed on a no, an error status, bad JSON, a throw or a hang', async () => {
  const cases = [
    () => reply(200, { success: false }),
    () => reply(200, { success: 'true' }),
    () => reply(200, {}),
    () => reply(500, { success: true }),
    () => ({ ok: true, status: 200, json: async () => { throw new Error('not json'); } }),
    () => { throw new Error('network down SECRET-IN-ERROR'); },
    () => new Promise(() => {}),
  ];
  const seen = [];
  const orig = console.error; console.error = (...a) => seen.push(a.join(' '));
  try {
    for (const h of cases) {
      assert.strictEqual(await verifyTurnstile({ secret: 'S3CRET', token: 'tok', fetchImpl: fakeFetch(h), timeoutMs: 30 }), false);
    }
  } finally { console.error = orig; }
  assert.deepStrictEqual(seen.filter((s) => /S3CRET|tok|SECRET-IN-ERROR/.test(s)), []);
});

test('Turnstile does not call out for an empty or non-string token', async () => {
  const f = fakeFetch(() => reply(200, { success: true }));
  for (const t of ['', '   ', null, undefined, 5, {}]) {
    assert.strictEqual(await verifyTurnstile({ secret: 'S', token: t, fetchImpl: f }), false);
  }
  assert.strictEqual(f.calls.length, 0);
});

test('the daily counter allows exactly the cap, then refuses until UTC midnight', () => {
  let now = Date.UTC(2026, 11, 16, 23, 59, 0);
  const c = makeDailyCounter(() => now);
  assert.strictEqual(c.take(2), true);
  assert.strictEqual(c.take(2), true);
  assert.strictEqual(c.take(2), false);
  assert.strictEqual(c.take(2), false);
  now = Date.UTC(2026, 11, 17, 0, 0, 1);
  assert.strictEqual(c.take(2), true);
});
