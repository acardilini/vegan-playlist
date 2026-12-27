const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const pool = require('../database/db');
const { createApp } = require('../app');

// Sentinel ZZZSEP (songs and the artist are named with it; cleanup is by that prefix).
const P = 'ZZZSEP';
let dist; let live; let hidden; let band;
const open = [];

async function serve(app) {
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  open.push(server);
  return { base: `http://127.0.0.1:${server.address().port}` };
}
const make = (opts) => serve(createApp({ admin: false, staticDir: dist, ...opts }));

async function cleanup() {
  await pool.query(`DELETE FROM songs WHERE title LIKE $1`, [`${P}%`]);
  await pool.query(`DELETE FROM artists WHERE name LIKE $1`, [`${P}%`]);
}
const id = async (sql, params) => (await pool.query(`${sql} RETURNING id`, params)).rows[0].id;

before(async () => {
  dist = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-pages-'));
  fs.copyFileSync(path.join(__dirname, '..', '..', 'frontend', 'index.html'), path.join(dist, 'index.html'));
  await cleanup();
  band = await id(`INSERT INTO artists (name, data_source) VALUES ($1,'manual')`, [`${P} Band`]);
  live = await id(`INSERT INTO songs (title, status, published, data_source) VALUES ($1,'included',true,'manual')`, [`${P} Live`]);
  hidden = await id(`INSERT INTO songs (title, status, published, data_source) VALUES ($1,'included',false,'manual')`, [`${P} Hidden`]);
  for (const song of [live, hidden]) await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [song, band]);
});
after(async () => {
  for (const server of open) server.close();
  await cleanup();
  fs.rmSync(dist, { recursive: true, force: true });
  await pool.end();
});

test('a listed song arrives filled in; an unlisted one is not found and unnamed', async () => {
  const s = await make();
  const ok = await fetch(`${s.base}/song/${live}`);
  const html = await ok.text();
  assert.equal(ok.status, 200);
  assert.match(html, /<title>ZZZSEP Live - ZZZSEP Band - The Vegan Playlist<\/title>/);
  assert.match(html, /class="server-text"/);
  assert.match(html, new RegExp(`property="og:url" content="https://veganplaylist.org/song/${live}"`));
  assert.ok((ok.headers.get('cache-control') || '').includes('no-cache'));
  assert.ok(!html.includes('ZZZSEP Hidden'));
  const no = await fetch(`${s.base}/song/${hidden}`);
  const noHtml = await no.text();
  assert.equal(no.status, 404);
  assert.ok(!noHtml.includes('ZZZSEP Hidden'));
  assert.match(noHtml, /name="robots" content="noindex"/);
  assert.equal((await fetch(`${s.base}/song/${hidden}`, { method: 'HEAD' })).status, 404);
  assert.equal((await fetch(s.base + '/nope')).status, 404);
  const artist = await (await fetch(`${s.base}/artist/${band}`)).text();
  assert.ok(artist.includes(`href="/song/${live}"`) && !artist.includes('ZZZSEP Hidden'));
  const artists = await (await fetch(`${s.base}/artists`)).text();
  assert.ok(artists.includes(`<a href="/artist/${band}">ZZZSEP Band</a>`), 'the artists page links the artist');
});

test('robots and sitemap', async () => {
  const s = await make();
  const robots = await (await fetch(s.base + '/robots.txt')).text();
  assert.match(robots, /Sitemap: https:\/\/veganplaylist\.org\/sitemap\.xml/);
  assert.ok(!robots.includes('Disallow: /api'));
  const r = await fetch(s.base + '/sitemap.xml');
  const xml = await r.text();
  assert.match(r.headers.get('content-type'), /xml/);
  for (const loc of ['/', '/about', `/song/${live}`, `/artist/${band}`, '/?parent_genres=punk', '/?targets=cows',
    '/explore/stories/who-gets-named']) {
    assert.ok(xml.includes(`<loc>https://veganplaylist.org${loc}</loc>`), loc);
  }
  assert.ok(!xml.includes(`/song/${hidden}<`));
  for (const loc of ['/my-playlist', '/search', '/admin', '/playlists']) assert.ok(!xml.includes(`org${loc}<`), loc);
});

test('over the limit, or with a dead database, the plain page is sent', async () => {
  const limited = await make({ limits: { pages: { max: 1 } } });
  await fetch(`${limited.base}/song/${live}`);
  const second = await fetch(`${limited.base}/song/${live}`);
  assert.equal(second.status, 200);
  assert.ok(!(await second.text()).includes('server-text'));

  const dead = { query: async () => { throw Object.assign(new Error('x'), { code: 'ECONNREFUSED' }); } };
  const down = await make({ pages: { db: dead } });
  const r = await fetch(`${down.base}/song/${live}`);
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.ok(!html.includes('noindex') && !html.includes('server-text'));
  assert.equal((await fetch(down.base + '/sitemap.xml')).status, 503);
});

test('with page text switched off, addresses answer as before', async () => {
  const s = await make({ pages: false });
  const r = await fetch(s.base + '/nope');
  assert.equal(r.status, 200);
  assert.ok((await r.text()).includes('<title>The Vegan Playlist</title>'));
  assert.equal((await fetch(s.base + '/sitemap.xml')).status, 404);
});
