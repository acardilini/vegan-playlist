const { test, after } = require('node:test');
const assert = require('node:assert');
const express = require('express');
const pool = require('../database/db');
const { cdnCache, cdnCacheFromEnv, CDN_PATHS } = require('../middleware/cdnCache');

after(() => pool.end());

async function listen(app) {
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => server.close(r)) };
}
const BROWSER = 'public, max-age=60';
const EDGE = 'max-age=300';

// Fixture routes standing in for the real ones, behind the same mounting createApp uses.
function fixtureApp() {
  const app = express();
  app.get(CDN_PATHS, cdnCache());
  app.get('/api/analytics/dataset', (req, res) => res.json({ ok: 1 }));
  app.post('/api/analytics/dataset', (req, res) => res.json({ ok: 1 }));
  app.get('/api/analytics/words', (req, res) => res.status(500).json({ error: 'Server error' }));
  app.get('/api/stories/:slug', (req, res) => res.status(404).json({ error: 'No such story' }));
  app.get('/api/spotify/search', (req, res) => res.json({ songs: [] }));
  app.get('/api/spotify/songs/:id', (req, res) => res.json({ id: 1 }));
  return app;
}

test('the paths are exactly the public read-only payloads, none of them per-visitor', () => {
  assert.deepStrictEqual([...CDN_PATHS].sort(), [
    '/api/analysis/codebook',
    '/api/analysis/explore/points',
    '/api/analytics/dataset',
    '/api/analytics/words',
    '/api/analytics/world',
    '/api/content/:slug',
    '/api/content/text',
    '/api/stories',
    '/api/stories/:slug',
  ]);
});

test('a 200 GET on a listed path carries the browser and the edge cache headers', async () => {
  const s = await listen(fixtureApp());
  try {
    const r = await fetch(s.base + '/api/analytics/dataset');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.headers.get('cache-control'), BROWSER);
    assert.strictEqual(r.headers.get('cloudflare-cdn-cache-control'), EDGE);
  } finally { await s.close(); }
});

test('an error or a missing story is never given cache headers (a cached failure would last five minutes)', async () => {
  const s = await listen(fixtureApp());
  try {
    for (const p of ['/api/analytics/words', '/api/stories/zzz']) {
      const r = await fetch(s.base + p);
      assert.ok(r.status >= 400, p);
      assert.strictEqual(r.headers.get('cloudflare-cdn-cache-control'), null, p);
      assert.ok(!(r.headers.get('cache-control') || '').includes('max-age=60'), p);
    }
  } finally { await s.close(); }
});

test('paths that are not listed, and non-GET methods, get no cache headers', async () => {
  const s = await listen(fixtureApp());
  try {
    for (const p of ['/api/spotify/search', '/api/spotify/songs/1']) {
      const r = await fetch(s.base + p);
      assert.strictEqual(r.status, 200, p);
      assert.strictEqual(r.headers.get('cloudflare-cdn-cache-control'), null, p);
    }
    const post = await fetch(s.base + '/api/analytics/dataset', { method: 'POST' });
    assert.strictEqual(post.status, 200);
    assert.strictEqual(post.headers.get('cloudflare-cdn-cache-control'), null);
  } finally { await s.close(); }
});

test('cdnCacheFromEnv is true only for the exact word true', () => {
  assert.strictEqual(cdnCacheFromEnv({ CDN_CACHE: 'true' }), true);
  for (const v of [undefined, '', 'false', 'TRUE', 'True', '1', 'true ', ' true']) assert.strictEqual(cdnCacheFromEnv({ CDN_CACHE: v }), false, JSON.stringify(v));
  assert.strictEqual(cdnCacheFromEnv({}), false);
});

test('createApp wiring: off by default; on, a real 200 gets the headers and a real 404 and /api/test do not', async () => {
  const { createApp } = require('../app');
  const off = await listen(createApp({ admin: false }));
  try {
    const r = await fetch(off.base + '/api/stories');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.headers.get('cloudflare-cdn-cache-control'), null);
  } finally { await off.close(); }
  const on = await listen(createApp({ admin: false, cdnCache: true }));
  try {
    const ok = await fetch(on.base + '/api/stories');
    assert.strictEqual(ok.status, 200);
    assert.strictEqual(ok.headers.get('cache-control'), BROWSER);
    assert.strictEqual(ok.headers.get('cloudflare-cdn-cache-control'), EDGE);
    const missing = await fetch(on.base + '/api/stories/zzz-no-such-story');
    assert.strictEqual(missing.status, 404);
    assert.strictEqual(missing.headers.get('cloudflare-cdn-cache-control'), null);
    assert.strictEqual((await fetch(on.base + '/api/test')).headers.get('cloudflare-cdn-cache-control'), null);
  } finally { await on.close(); }
});
