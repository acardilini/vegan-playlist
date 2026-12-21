const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const express = require('express');

const PW = 'ZZZTXP-test-pw';
process.env.ADMIN_PASSWORD = PW;
const pool = require('../database/db');
const { createApp } = require('../app');
const adminRouter = require('../routes/admin');
const pages = require('../services/contentPages');

// Fixture sentinel for this file: ZZZTXP. Every write goes to a temp directory copy; the real backend/data/*.md files are never written.
const REAL = path.join(__dirname, '..', 'data');
let dir; let server; let base; let adminServer; let adminBase;
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ZZZTXP-'));
  fs.writeFileSync(path.join(dir, 'about.md'), 'ZZZTXP about\r\nline two\r\n');
  fs.writeFileSync(path.join(dir, 'analysis.md'), 'ZZZTXP analysis\nline two\n');
  fs.writeFileSync(path.join(dir, 'accessibility.md'), 'ZZZTXP access\r\n');
  // a stories folder holding copies of the real stories (so a save is checked against real data) and one broken-able fixture
  fs.mkdirSync(path.join(dir, 'stories'));
  for (const f of fs.readdirSync(path.join(REAL, 'stories'))) fs.copyFileSync(path.join(REAL, 'stories', f), path.join(dir, 'stories', f));
  const app = createApp({ admin: true, limits: { general: { max: 100000 } } });
  server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  base = `http://127.0.0.1:${server.address().port}`;
  const admin = express();
  admin.use(express.json());
  admin.use('/api/admin', adminRouter);
  adminServer = await new Promise((resolve) => { const s = admin.listen(0, '127.0.0.1', () => resolve(s)); });
  adminBase = `http://127.0.0.1:${adminServer.address().port}`;
});
after(async () => { fs.rmSync(dir, { recursive: true, force: true }); await new Promise((r) => server.close(r)); await new Promise((r) => adminServer.close(r)); await pool.end(); });

test('list names the three pages with titles', () => {
  const pagesOnly = pages.list().filter((p) => p.group === 'pages');
  assert.deepStrictEqual(pagesOnly.map((p) => p.slug), ['about', 'analysis', 'accessibility']);
  assert.ok(pages.list().every((p) => p.title && typeof p.title === 'string'));
});

test('list also names the stories, with their own titles, under their own group', () => {
  const list = pages.list(dir).filter((p) => p.group === 'stories');
  assert.strictEqual(list.length, fs.readdirSync(path.join(REAL, 'stories')).filter((f) => f.endsWith('.md')).length);
  assert.ok(list.every((p) => p.slug.startsWith('story:') && p.title));
  assert.ok(list.some((p) => p.slug === 'story:from-shouts-to-growls' && p.title === 'From shouts to growls'));
});

test('readPage returns the markdown; an unknown slug is NOT_FOUND', async () => {
  assert.strictEqual((await pages.readPage(dir, 'about')).markdown, 'ZZZTXP about\nline two\n');
  for (const slug of ['nope', 'constructor', '__proto__', '../x', '..\\about', 'about.md', '', undefined, 5]) {
    await assert.rejects(pages.readPage(dir, slug), (e) => e.code === 'NOT_FOUND', String(slug));
    await assert.rejects(pages.writePage(dir, slug, 'x'), (e) => e.code === 'NOT_FOUND', String(slug));
  }
});

test('bad text is BAD_INPUT and writes nothing', async () => {
  const before = fs.readFileSync(path.join(dir, 'about.md'), 'utf8');
  for (const bad of ['', '   \n ', 5, null, undefined, {}, 'has\0nul', 'x'.repeat(100001)]) {
    await assert.rejects(pages.writePage(dir, 'about', bad), (e) => e.code === 'BAD_INPUT', String(bad).slice(0, 12));
  }
  assert.strictEqual(fs.readFileSync(path.join(dir, 'about.md'), 'utf8'), before);
  assert.deepStrictEqual(fs.readdirSync(dir).sort(), ['about.md', 'accessibility.md', 'analysis.md', 'stories']);
});

test('the file keeps its line endings', async () => {
  await pages.writePage(dir, 'about', 'New one\nNew two\n');
  assert.strictEqual(fs.readFileSync(path.join(dir, 'about.md'), 'utf8'), 'New one\r\nNew two\r\n');
  await pages.writePage(dir, 'analysis', 'A\r\nB\r\n');
  assert.strictEqual(fs.readFileSync(path.join(dir, 'analysis.md'), 'utf8'), 'A\nB\n');
  // what the editor reads back is LF, whatever the file holds
  assert.strictEqual((await pages.readPage(dir, 'about')).markdown, 'New one\nNew two\n');
});

test('a failed rename leaves the old file and no temp file', async () => {
  const before = fs.readFileSync(path.join(dir, 'accessibility.md'), 'utf8');
  await assert.rejects(pages.writePage(dir, 'accessibility', 'Changed', { rename: async () => { throw new Error('boom'); } }));
  assert.strictEqual(fs.readFileSync(path.join(dir, 'accessibility.md'), 'utf8'), before);
  assert.deepStrictEqual(fs.readdirSync(dir).sort(), ['about.md', 'accessibility.md', 'analysis.md', 'stories']);
});

test('a story saves when it still loads, and is refused (file untouched) when it would not', async () => {
  const slug = 'story:from-shouts-to-growls';
  const file = path.join(dir, 'stories', 'from-shouts-to-growls.md');
  const original = fs.readFileSync(file, 'utf8');
  const lf = original.replace(/\r\n/g, '\n');
  // unchanged text saves (and keeps its line endings)
  await pages.writePage(dir, slug, lf, { db: pool });
  assert.strictEqual(fs.readFileSync(file, 'utf8'), original);
  // a typed number in prose is refused by the story parser
  await assert.rejects(pages.writePage(dir, slug, lf + '\nThis is 45% of songs.\n', { db: pool }), (e) => e.code === 'BAD_INPUT' && /story/i.test(e.message));
  // an unresolvable token is refused
  await assert.rejects(pages.writePage(dir, slug, lf + '\n{{pct nonsense x 1990}}\n', { db: pool }), (e) => e.code === 'BAD_INPUT');
  assert.strictEqual(fs.readFileSync(file, 'utf8'), original);
  assert.deepStrictEqual(fs.readdirSync(path.join(dir, 'stories')).filter((f) => !f.endsWith('.md')), []);
});

test('unknown story ids are NOT_FOUND', async () => {
  for (const id of ['story:nope', 'story:../about', 'story:', 'story:constructor']) {
    await assert.rejects(pages.readPage(dir, id), (e) => e.code === 'NOT_FOUND', id);
  }
});

const api = async (method, p, body, headers = {}, root = base) => {
  const r = await fetch(root + p, { method, headers: { 'content-type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined });
  let json = null; try { json = await r.json(); } catch { /* none */ }
  return { status: r.status, json };
};

// The admin routes use the REAL data directory, so this file only reads through them, and every write it tries is refused
// before a file is touched (an unknown slug, or blank text). The writes themselves are tested against the temp directory above.
const AUTH = { 'X-Admin-Password': PW };
test('the admin routes need the admin password', async () => {
  for (const [m, p, b] of [['GET', '/api/admin/pages'], ['GET', '/api/admin/pages/about'], ['PUT', '/api/admin/pages/about', { markdown: 'x' }]]) {
    assert.strictEqual((await api(m, p, b, {}, adminBase)).status, 401, `${m} ${p}`);
    assert.strictEqual((await api(m, p, b, { 'X-Admin-Password': 'nope' }, adminBase)).status, 401, `${m} ${p} wrong`);
  }
});

test('the admin routes list and read the real pages and refuse bad writes', async () => {
  const list = await api('GET', '/api/admin/pages', undefined, AUTH, adminBase);
  assert.strictEqual(list.status, 200);
  assert.deepStrictEqual(list.json.filter((p) => p.group === 'pages').map((p) => p.slug), ['about', 'analysis', 'accessibility']);
  assert.ok(list.json.some((p) => p.group === 'stories'));
  const one = await api('GET', '/api/admin/pages/about', undefined, AUTH, adminBase);
  assert.strictEqual(one.status, 200);
  assert.strictEqual(one.json.slug, 'about');
  assert.ok(one.json.markdown.length > 100 && !one.json.markdown.includes('\r'));
  assert.strictEqual((await api('GET', '/api/admin/pages/constructor', undefined, AUTH, adminBase)).status, 404);
  assert.strictEqual((await api('PUT', '/api/admin/pages/constructor', { markdown: 'x' }, AUTH, adminBase)).status, 404);
  const blank = await api('PUT', '/api/admin/pages/about', { markdown: '   ' }, AUTH, adminBase);
  assert.strictEqual(blank.status, 400);
  assert.strictEqual((await api('PUT', '/api/admin/pages/about', {}, AUTH, adminBase)).status, 400);
});

test('the public route still serves the real page text', async () => {
  const r = await api('GET', '/api/content/about');
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.json.markdown, fs.readFileSync(path.join(REAL, 'about.md'), 'utf8'));
  assert.strictEqual((await api('GET', '/api/content/constructor')).status, 404);
});
