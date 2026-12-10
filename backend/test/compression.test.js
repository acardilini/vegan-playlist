const { test, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const zlib = require('node:zlib');
const pool = require('../database/db');
const { createApp } = require('../app');

// Fixture prefix ZZZCMP is reserved for this file; it creates no rows (it reads the live dataset response).
let server;
async function start() {
  if (server) return server.address().port;
  const app = createApp({ admin: false, limits: { general: { max: 100000 } } });
  server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  return server.address().port;
}
function get(port, path, headers) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path, headers }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({ headers: res.headers, body: Buffer.concat(chunks) }));
    }).on('error', reject);
  });
}

after(async () => {
  if (server) await new Promise(r => server.close(r));
  await pool.end();
});

test('the dataset response is gzipped when the client accepts gzip', async () => {
  const port = await start();
  const res = await get(port, '/api/analytics/dataset', { 'Accept-Encoding': 'gzip' });
  assert.equal(res.headers['content-encoding'], 'gzip');
  const json = JSON.parse(zlib.gunzipSync(res.body).toString('utf8'));
  assert.ok(Array.isArray(json.songs) && json.songs.length > 0);
});

test('a client that does not accept gzip gets the plain body', async () => {
  const port = await start();
  const res = await get(port, '/api/analytics/dataset', { 'Accept-Encoding': 'identity' });
  assert.equal(res.headers['content-encoding'], undefined);
  assert.ok(Array.isArray(JSON.parse(res.body.toString('utf8')).songs));
});
