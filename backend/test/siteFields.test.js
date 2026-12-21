const { test, before, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { createSiteFields } = require('../services/siteFields');

// Fixture sentinel for this file: ZZZTXF. Every test injects its own pages and registry with ZZZTXF keys; the REAL registry
// keys are never written.
const registry = { 'ZZZTXF.a': 'Alpha text', 'ZZZTXF.b': 'Beta text', 'ZZZTXF.orphan': 'Not on a page' };
const pages = [{ id: 'zzztxf', title: 'ZZZTXF page', route: '/x', fields: [{ key: 'ZZZTXF.a', label: 'A' }, { key: 'ZZZTXF.b', label: 'B' }] }];
const svc = createSiteFields({ pages, registry });
const clean = () => pool.query(`DELETE FROM site_text WHERE text_key LIKE 'ZZZTXF%'`);
before(clean);
after(async () => { await clean(); await pool.end(); });

test('list shows each field with its code text and no override at first', async () => {
  await clean();
  const out = await svc.list(pool);
  assert.strictEqual(out.pages.length, 1);
  assert.deepStrictEqual(out.pages[0].fields, [
    { key: 'ZZZTXF.a', label: 'A', fallback: 'Alpha text', value: null },
    { key: 'ZZZTXF.b', label: 'B', fallback: 'Beta text', value: null },
  ]);
});

test('save stores an override and list returns it; a trimmed copy of the code text clears it', async () => {
  await svc.save(pool, 'ZZZTXF.a', '  New alpha  ');
  assert.strictEqual((await svc.list(pool)).pages[0].fields[0].value, 'New alpha');
  assert.strictEqual((await pool.query(`SELECT text FROM site_text WHERE text_key='ZZZTXF.a'`)).rows[0].text, 'New alpha');
  await svc.save(pool, 'ZZZTXF.a', 'New again');
  assert.strictEqual((await pool.query(`SELECT count(*)::int n FROM site_text WHERE text_key='ZZZTXF.a'`)).rows[0].n, 1);
  await svc.save(pool, 'ZZZTXF.a', 'Alpha text');
  assert.strictEqual((await pool.query(`SELECT count(*)::int n FROM site_text WHERE text_key='ZZZTXF.a'`)).rows[0].n, 0);
});

test('reset removes the override and is harmless when there is none', async () => {
  await svc.save(pool, 'ZZZTXF.b', 'Changed');
  await svc.reset(pool, 'ZZZTXF.b');
  assert.strictEqual((await svc.list(pool)).pages[0].fields[1].value, null);
  await svc.reset(pool, 'ZZZTXF.b');
});

test('only keys that are on a page can be saved or reset; inherited names are refused', async () => {
  for (const k of ['ZZZTXF.orphan', 'ZZZTXF.nope', 'constructor', '__proto__', 'toString', '', undefined, 5]) {
    await assert.rejects(svc.save(pool, k, 'x'), (e) => e.code === 'NOT_FOUND', String(k));
    await assert.rejects(svc.reset(pool, k), (e) => e.code === 'NOT_FOUND', String(k));
  }
});

test('bad text is BAD_INPUT and stores nothing', async () => {
  for (const bad of ['', '   ', 5, null, undefined, {}, 'has\0nul', 'x'.repeat(501)]) {
    await assert.rejects(svc.save(pool, 'ZZZTXF.a', bad), (e) => e.code === 'BAD_INPUT', String(bad).slice(0, 10));
  }
  assert.strictEqual((await pool.query(`SELECT count(*)::int n FROM site_text WHERE text_key LIKE 'ZZZTXF%'`)).rows[0].n, 0);
});

test('a stray database row for a key not on any page is ignored by list', async () => {
  await pool.query(`INSERT INTO site_text (text_key, text) VALUES ('ZZZTXF.orphan', 'stray')`);
  const out = await svc.list(pool);
  assert.ok(out.pages[0].fields.every((f) => f.value === null));
  await clean();
});
