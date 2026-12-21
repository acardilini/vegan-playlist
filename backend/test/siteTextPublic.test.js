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
const pagesConfig = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'site_text_pages.json'), 'utf8'));

function frontendSource() {
  const root = path.join(__dirname, '..', '..', 'frontend', 'src');
  const out = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(jsx?|mjs)$/.test(e.name) && !/\.test\.js$/.test(e.name)) out.push(fs.readFileSync(p, 'utf8'));
    }
  };
  walk(root);
  return out.join('\n');
}

test('drift guard: the registry and the page list name exactly the same keys', () => {
  const onPages = pagesConfig.flatMap((p) => p.fields.map((f) => f.key));
  assert.strictEqual(new Set(onPages).size, onPages.length, 'a key appears on two pages');
  assert.deepStrictEqual([...onPages].sort(), Object.keys(registry).sort());
  for (const p of pagesConfig) for (const f of p.fields) assert.ok(f.label && f.label.length < 80, `${f.key} has a short label`);
});

test('drift guard: every key is read by the frontend with the registry text as its fallback', () => {
  const src = frontendSource();
  for (const [key, fallback] of Object.entries(registry)) {
    const prefix = key.replace(/[^.]+$/, '');
    const direct = src.includes(`text('${key}'`);
    const templated = ['explore.hint.', 'data.hint.'].includes(prefix) && src.includes(`text(\`${prefix}$\{`);
    assert.ok(direct || templated, `${key} is read through text()`);
    assert.ok(src.includes(fallback), `${key}: the text in the code equals the registry`);
  }
});
