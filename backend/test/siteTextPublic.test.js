const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const pool = require('../database/db');
const { createApp } = require('../app');
const { publicTexts } = require('../services/siteText');

// Fixture sentinel for this file: ZZZTXS (site_text keys). The route test only reads, and the REAL registry keys are
// never written: the service test injects a registry, the route test checks only that an unregistered sentinel row is hidden.
let server; let base;
const get = async (p) => { const r = await fetch(base + p); let json = null; try { json = await r.json(); } catch { /* none */ } return { status: r.status, json }; };
const clean = () => pool.query(`DELETE FROM site_text WHERE text_key LIKE 'ZZZTXS%'`);
before(async () => {
  await clean();
  const app = createApp({ limits: { general: { max: 100000 } } });
  server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { await clean(); await new Promise((r) => server.close(r)); await pool.end(); });

test('publicTexts returns only registry keys with non-blank text', async () => {
  await clean();
  await pool.query(`INSERT INTO site_text (text_key, text) VALUES ('ZZZTXS.a','Alpha'), ('ZZZTXS.b','Beta'), ('ZZZTXS.stray','Hidden')`);
  const out = await publicTexts(pool, { 'ZZZTXS.a': 'x', 'ZZZTXS.b': 'y', 'ZZZTXS.missing': 'z' });
  assert.deepStrictEqual(out, { 'ZZZTXS.a': 'Alpha', 'ZZZTXS.b': 'Beta' });
});

test('an inherited object key in the registry is never matched', async () => {
  await pool.query(`INSERT INTO site_text (text_key, text) VALUES ('ZZZTXS.c','Gamma')`);
  assert.deepStrictEqual(await publicTexts(pool, {}), {});
  assert.strictEqual(Object.getPrototypeOf(await publicTexts(pool, {})), Object.prototype);
});

test('GET /api/content/text answers { texts } without the unregistered sentinel rows, and the page routes still work', async () => {
  await pool.query(`INSERT INTO site_text (text_key, text) VALUES ('ZZZTXS.d','Delta')`);
  const r = await get('/api/content/text');
  assert.strictEqual(r.status, 200);
  assert.ok(r.json && typeof r.json.texts === 'object');
  assert.ok(!Object.keys(r.json.texts).some((k) => k.startsWith('ZZZTXS')));
  assert.strictEqual((await get('/api/content/about')).status, 200);
  assert.strictEqual((await get('/api/content/nope')).status, 404);
});

const registry = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'site_text_keys.json'), 'utf8'));
const src = (p) => fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'src', p), 'utf8');

test('drift guard: every registry key is used by the frontend with the registry text as its fallback', () => {
  const options = src('utils/exploreOptions.js');
  const landing = src('pages/ExploreLanding.jsx');
  const nudge = src('utils/suggestNudge.js');
  assert.ok(/text\('footer\.feedback'/.test(src('components/SuggestNudge.jsx')), 'footer.feedback is read through text()');
  assert.ok(nudge.includes(`'${registry['footer.feedback']}'`), 'the footer fallback in code equals the registry');
  assert.ok(landing.includes("text('explore.lead'"), 'explore.lead is read through text()');
  assert.ok(landing.includes(registry['explore.lead']), 'the lead fallback in code equals the registry');
  assert.ok(landing.includes('text(`explore.hint.${o.key}`'), 'the hints are read through text()');
  for (const [key, fallback] of Object.entries(registry).filter(([k]) => k.startsWith('explore.hint.'))) {
    const optionKey = key.slice('explore.hint.'.length);
    assert.ok(options.includes(`key: '${optionKey}'`), `${key}: option exists`);
    assert.ok(options.includes(`hint: '${fallback}'`), `${key}: hint equals the registry`);
  }
  assert.strictEqual(Object.keys(registry).length, 7);
});
