import { test } from 'node:test';
import assert from 'node:assert/strict';

// adminApi runs in the browser; these stand-ins give it just the two globals it touches.
const events = [];
globalThis.window = { dispatchEvent: (e) => { events.push(e.type); return true; } };
let next = { status: 200, ok: true };
let lastCall = null;
globalThis.fetch = async (url, opts) => { lastCall = { url, opts }; return next; };

const { adminFetch, adminLogin, adminLogout, adminSession } = await import('./adminApi.js');

test('adminFetch sends the cookie and no password header', async () => {
  events.length = 0;
  next = { status: 200, ok: true };
  await adminFetch('/api/admin/leads');
  assert.equal(lastCall.opts.credentials, 'same-origin');
  assert.equal(Object.keys(lastCall.opts.headers).some((h) => h.toLowerCase() === 'x-admin-password'), false);
  assert.deepEqual(events, []);
});

test('a 401 from an admin call announces that the session ended, and still returns the response', async () => {
  events.length = 0;
  next = { status: 401, ok: false };
  const res = await adminFetch('/api/admin/leads');
  assert.equal(res.status, 401);
  assert.deepEqual(events, ['admin-unauthorized']);
});

test('adminFetch sends a JSON body with its content type', async () => {
  next = { status: 200, ok: true };
  await adminFetch('/api/admin/x', { method: 'POST', body: { a: 1 } });
  assert.equal(lastCall.opts.method, 'POST');
  assert.equal(lastCall.opts.headers['Content-Type'], 'application/json');
  assert.equal(lastCall.opts.body, '{"a":1}');
});

test('adminLogin says why a login failed: wrong password, too many attempts, or no server', async () => {
  events.length = 0;
  next = { status: 200, ok: true };
  assert.equal(await adminLogin('pw'), 'ok');
  assert.equal(lastCall.url, '/api/admin/login');
  assert.equal(JSON.parse(lastCall.opts.body).password, 'pw');
  next = { status: 401, ok: false };
  assert.equal(await adminLogin('bad'), 'denied');
  next = { status: 429, ok: false };
  assert.equal(await adminLogin('bad'), 'limited');
  globalThis.fetch = async () => { throw new Error('offline'); };
  assert.equal(await adminLogin('x'), 'error');
  assert.deepEqual(events, [], 'login must not trigger the session-ended message');
});

test('session and logout talk to the server; a failed session check is false, not a 401 event', async () => {
  events.length = 0;
  globalThis.fetch = async (url, opts) => { lastCall = { url, opts }; return next; };
  next = { status: 401, ok: false };
  assert.equal(await adminSession(), false);
  assert.equal(lastCall.url, '/api/admin/session');
  await adminLogout();
  assert.equal(lastCall.url, '/api/admin/logout');
  assert.deepEqual(events, []);
  globalThis.fetch = async () => { throw new Error('offline'); };
  assert.equal(await adminSession(), false);
});
