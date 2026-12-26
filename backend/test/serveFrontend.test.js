const { test, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const pool = require('../database/db');
const { resolveStaticDir } = require('../middleware/serveFrontend');

const make = (opts) => require('../app').createApp(opts);
async function serve(app) {
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  return { port: server.address().port, base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => server.close(r)) };
}
// A raw request: fetch() would normalise '..' and '%2e%2e' segments away before they reach the server.
function raw(port, rawPath, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: rawPath, method }, (res) => {
      let body = '';
      res.on('data', (d) => { body += d; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

const INDEX = '<!doctype html><title>t</title>';
const SECRET = 'TOP-SECRET-OUTSIDE-DIST';
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-static-'));
const dist = path.join(root, 'dist');
fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
fs.writeFileSync(path.join(dist, 'index.html'), INDEX);
fs.writeFileSync(path.join(dist, 'assets', 'app-abc123.js'), 'console.log(1)');
fs.writeFileSync(path.join(dist, 'vite.svg'), '<svg/>');
fs.writeFileSync(path.join(root, 'secret.txt'), SECRET);

after(async () => { fs.rmSync(root, { recursive: true, force: true }); await pool.end(); });

test('page routes and refreshes get index.html with 200 and are not cached', async () => {
  const s = await serve(make({ admin: false, staticDir: dist, pages: false }));
  try {
    for (const p of ['/', '/song/12', '/explore/map?space=x']) {
      const r = await fetch(s.base + p);
      assert.strictEqual(r.status, 200, p);
      assert.ok((r.headers.get('content-type') || '').includes('text/html'), p);
      assert.strictEqual(await r.text(), INDEX, p);
      assert.ok((r.headers.get('cache-control') || '').includes('no-cache'), `${p}: ${r.headers.get('cache-control')}`);
    }
  } finally { await s.close(); }
});

test('hashed assets are cached for a year and immutable; other files are not', async () => {
  const s = await serve(make({ admin: false, staticDir: dist, pages: false }));
  try {
    const a = await fetch(s.base + '/assets/app-abc123.js');
    assert.strictEqual(a.status, 200);
    assert.strictEqual(await a.text(), 'console.log(1)');
    const cc = a.headers.get('cache-control');
    assert.ok(cc.includes('max-age=31536000') && cc.includes('immutable'), cc);
    const f = await fetch(s.base + '/vite.svg');
    assert.strictEqual(f.status, 200);
    assert.ok((f.headers.get('cache-control') || '').includes('no-cache'), f.headers.get('cache-control'));
  } finally { await s.close(); }
});

test('a missing asset is a 404, never the page (a blank-page bug otherwise)', async () => {
  const s = await serve(make({ admin: false, staticDir: dist, pages: false }));
  try {
    const r = await fetch(s.base + '/assets/nope.js');
    assert.strictEqual(r.status, 404);
    assert.ok(!(await r.text()).includes('<title>t</title>'));
  } finally { await s.close(); }
});

test('only GET and HEAD fall back to the page; POST is 404', async () => {
  const s = await serve(make({ admin: false, staticDir: dist, pages: false }));
  try {
    assert.strictEqual((await fetch(s.base + '/song/12', { method: 'HEAD' })).status, 200);
    assert.strictEqual((await fetch(s.base + '/song/12', { method: 'POST' })).status, 404);
  } finally { await s.close(); }
});

test('an unknown /api path is a JSON 404, and /api/admin is 404 JSON when the admin is not mounted', async () => {
  const s = await serve(make({ admin: false, staticDir: dist, pages: false }));
  try {
    for (const p of ['/api/nope', '/api/admin/anything', '/api/admin/session']) {
      const r = await fetch(s.base + p);
      assert.strictEqual(r.status, 404, p);
      assert.ok((r.headers.get('content-type') || '').includes('application/json'), p);
      assert.deepStrictEqual(await r.json(), { error: 'Not found' }, p);
    }
    assert.strictEqual((await fetch(s.base + '/api/test')).status, 200); // real API routes still win
  } finally { await s.close(); }
});

test('path traversal never returns a file outside the built site', async () => {
  const s = await serve(make({ admin: false, staticDir: dist, pages: false }));
  try {
    for (const p of ['/..%2fsecret.txt', '/%2e%2e/secret.txt', '/assets/..%2f..%2fsecret.txt', '/../secret.txt', '/assets/../../secret.txt', '/..%5csecret.txt']) {
      const r = await raw(s.port, p);
      assert.ok(!r.body.includes(SECRET), `${p} leaked the file`);
      assert.notStrictEqual(r.status, 200, `${p} answered 200`);
    }
  } finally { await s.close(); }
});

test('without staticDir nothing is served and the API is unchanged', async () => {
  const s = await serve(make({ admin: false }));
  try {
    assert.strictEqual((await fetch(s.base + '/')).status, 404);
    assert.strictEqual((await fetch(s.base + '/song/12')).status, 404);
    assert.strictEqual((await fetch(s.base + '/api/test')).status, 200);
  } finally { await s.close(); }
});

test('resolveStaticDir is off unless the value is exactly true', () => {
  for (const v of [undefined, '', 'false', 'TRUE', 'True', '1', 'true ']) {
    assert.strictEqual(resolveStaticDir({ SERVE_FRONTEND: v }, '/does/not/matter'), null, JSON.stringify(v));
  }
});

test('resolveStaticDir with true stops with a clear message when frontend/dist/index.html is missing', () => {
  const r = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-root-'));
  try {
    const backendDir = path.join(r, 'backend');
    fs.mkdirSync(backendDir, { recursive: true });
    assert.throws(
      () => resolveStaticDir({ SERVE_FRONTEND: 'true' }, backendDir),
      { message: 'SERVE_FRONTEND is true but frontend/dist/index.html is missing. Run the frontend build first. Not starting.' },
    );
  } finally { fs.rmSync(r, { recursive: true, force: true }); }
});

test('resolveStaticDir with true returns the absolute frontend/dist path when it exists', () => {
  const r = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-root-'));
  try {
    const backendDir = path.join(r, 'backend');
    fs.mkdirSync(backendDir, { recursive: true });
    fs.mkdirSync(path.join(r, 'frontend', 'dist'), { recursive: true });
    fs.writeFileSync(path.join(r, 'frontend', 'dist', 'index.html'), INDEX);
    assert.strictEqual(resolveStaticDir({ SERVE_FRONTEND: 'true' }, backendDir), path.join(r, 'frontend', 'dist'));
  } finally { fs.rmSync(r, { recursive: true, force: true }); }
});

test('a page names its own address in og:url, so a shared link previews as that page', async () => {
  const dir = path.join(root, 'tagged');
  fs.mkdirSync(dir);
  const home = '<meta property="og:url" content="https://veganplaylist.org/" />';
  fs.writeFileSync(path.join(dir, 'index.html'), home);
  const s = await serve(make({ admin: false, staticDir: dir, pages: false }));
  try {
    const named = async (p) => (await raw(s.port, p)).body.match(/content="([^"]*)"/)[1];
    assert.strictEqual(await named('/'), 'https://veganplaylist.org/');
    assert.strictEqual(await named('/song/12'), 'https://veganplaylist.org/song/12');
    assert.strictEqual(await named('/my-playlist?songs=1,2,3'), 'https://veganplaylist.org/my-playlist?songs=1,2,3');
    assert.strictEqual(await named('/?countries=Australia&sort=year'), 'https://veganplaylist.org/?countries=Australia&amp;sort=year');
    // An address that could break out of the tag is not copied into the page.
    assert.strictEqual((await raw(s.port, '/song/"><script>alert(1)</script>')).body, home);
    const head = await raw(s.port, '/song/12', 'HEAD');
    assert.strictEqual(head.status, 200);
    assert.strictEqual(head.body, '');
  } finally { await s.close(); }
});
