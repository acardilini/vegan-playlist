const { test, before, after } = require('node:test');
const assert = require('node:assert');
const express = require('express');

// Test-only admin password, set before the router is required (never the real one).
const PW = 'ZZZOVW-test-pw';
process.env.ADMIN_PASSWORD = PW;
const pool = require('../database/db');
const adminRouter = require('../routes/admin');
const overviewSvc = require('../services/overview');
const leads = require('../services/leads');

// Fixture sentinel for this file: ZZZOVW (playlist names and song titles).
let server, base;
const H = { 'X-Admin-Password': PW };

async function clean() {
  await pool.query(`DELETE FROM playlists WHERE name LIKE 'ZZZOVW%'`);
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZOVW%'`);
}

before(async () => {
  await clean();
  const app = express();
  app.use(express.json());
  app.use('/api/admin', adminRouter);
  await new Promise((r) => { server = app.listen(0, '127.0.0.1', r); });
  base = `http://127.0.0.1:${server.address().port}/api/admin`;
});
after(async () => { await clean(); await new Promise((r) => server.close(r)); await pool.end(); });

test('the overview route needs the admin header', async () => {
  assert.equal((await fetch(`${base}/curation/overview`)).status, 401);
  assert.equal((await fetch(`${base}/curation/overview`, { headers: H })).status, 200);
});

test('the payload has every area and integer counts', async () => {
  const o = await (await fetch(`${base}/curation/overview`, { headers: H })).json();
  assert.deepEqual(Object.keys(o).sort(), ['artists', 'leads', 'platformLinks', 'playlists', 'songs']);
  for (const n of [o.songs.stats.total, o.songs.queues['needs-lyrics'], o.songs.queues.inbox, o.songs.queues.featured,
    o.artists.total, o.artists.queues['enr-review'], o.artists.queues['needs-identity'],
    o.leads.new, o.playlists.total, o.playlists.empty, o.platformLinks.proposed]) {
    assert.ok(Number.isInteger(n), `expected an integer, got ${n}`);
  }
  assert.equal(o.artists.total, o.artists.queues.all);
  assert.ok(o.songs.stats.total >= o.songs.stats.live);
  assert.deepEqual(Object.keys(o.platformLinks.confirmed).sort(), ['apple_music', 'deezer', 'tidal']);
});

test('playlist counts follow the data', async () => {
  const before = (await overviewSvc.overview(pool)).playlists;
  await pool.query(`INSERT INTO playlists (name) VALUES ('ZZZOVW empty')`);
  const full = (await pool.query(`INSERT INTO playlists (name) VALUES ('ZZZOVW full') RETURNING id`)).rows[0].id;
  const song = (await pool.query(`INSERT INTO songs (title, status, published, data_source) VALUES ('ZZZOVW song','pending',false,'manual') RETURNING id`)).rows[0].id;
  await pool.query(`INSERT INTO playlist_songs (playlist_id, song_id) VALUES ($1,$2)`, [full, song]);
  const after = (await overviewSvc.overview(pool)).playlists;
  assert.equal(after.total, before.total + 2);
  assert.equal(after.empty, before.empty + 1);
});

test('leadCounts matches the counts listLeads reports', async () => {
  const c = await leads.leadCounts(pool);
  assert.deepEqual(c, (await leads.listLeads(pool, { status: 'all' })).counts);
  assert.deepEqual(Object.keys(c).sort(), ['checked', 'dismissed', 'new']);
});
