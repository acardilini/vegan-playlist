import test from 'node:test';
import assert from 'node:assert/strict';
import { installBusyGuard } from './busyGuard.js';

function fakeWindow(respond) {
  const store = new Map();
  const win = {
    reloads: 0,
    location: { reload() { win.reloads += 1; } },
    sessionStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
    fetch: async (url) => respond(url),
  };
  return win;
}
const busy = () => new Response(JSON.stringify({ error: 'Busy' }), { status: 503, headers: { 'content-type': 'application/json' } });

test('a Busy answer from the API reloads the page, which then shows the resting page', async () => {
  const win = fakeWindow(() => busy());
  installBusyGuard(win, () => 1000);
  const res = await win.fetch('/api/spotify/songs/featured');
  assert.equal(res.status, 503);
  assert.equal(win.reloads, 1);
});

test('the caller still gets the response (its own error text keeps working)', async () => {
  const win = fakeWindow(() => busy());
  installBusyGuard(win, () => 1000);
  const res = await win.fetch('/api/x');
  assert.deepEqual(await res.json(), { error: 'Busy' });
});

test('reloads at most once a minute, so a cached page can never loop', async () => {
  const win = fakeWindow(() => busy());
  let now = 1000;
  installBusyGuard(win, () => now);
  await win.fetch('/api/a');
  await win.fetch('/api/b');
  now += 59 * 1000;
  await win.fetch('/api/c');
  assert.equal(win.reloads, 1);
  now += 2 * 1000;
  await win.fetch('/api/d');
  assert.equal(win.reloads, 2);
});

test('other failures and other 503 bodies do not reload', async () => {
  for (const make of [
    () => new Response('{"error":"Busy"}', { status: 429 }),
    () => new Response('{"error":"Server error"}', { status: 503 }),
    () => new Response('not json', { status: 503 }),
    () => new Response('{"ok":true}', { status: 200 }),
  ]) {
    const win = fakeWindow(make);
    installBusyGuard(win, () => 1000);
    await win.fetch('/api/x');
    assert.equal(win.reloads, 0);
  }
});

test('a 503 Busy from somewhere that is not our API is ignored', async () => {
  const win = fakeWindow(() => busy());
  installBusyGuard(win, () => 1000);
  await win.fetch('https://example.test/thing');
  assert.equal(win.reloads, 0);
});

test('a window with no sessionStorage still works (reloads once per guard)', async () => {
  const win = fakeWindow(() => busy());
  win.sessionStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  installBusyGuard(win, () => 1000);
  await win.fetch('/api/a');
  await win.fetch('/api/b');
  assert.equal(win.reloads, 1);
});
