const { test, before, after } = require('node:test');
const assert = require('node:assert');
const express = require('express');

const PW = 'ZZZPLX-pw';
process.env.ADMIN_PASSWORD = PW;
const pool = require('../database/db');
const platformLinks = require('../services/platformLinks');

// Fixture sentinel for this file: ZZZPLX (song titles, artist names). Songs are LIVE while the file runs (the confirm only
// touches live songs) and are removed in after().

let server, base, n = 0;
const H = { 'X-Admin-Password': PW, 'Content-Type': 'application/json' };

async function mkSong(title, artist, { status = 'included', published = true } = {}) {
  const id = (await pool.query(
    `INSERT INTO songs (title, status, published, data_source) VALUES ($1,$2,$3,'manual') RETURNING id`, [title, status, published])).rows[0].id;
  let a = (await pool.query(`SELECT id FROM artists WHERE name=$1`, [artist])).rows[0];
  if (!a) a = (await pool.query(`INSERT INTO artists (name, data_source) VALUES ($1,'manual') RETURNING id`, [artist])).rows[0];
  await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [id, a.id]);
  return id;
}
const link = (id, status, matchTitle, matchArtist, platform = 'apple_music') => pool.query(
  `INSERT INTO song_platform_links (song_id, platform, url, status, source, match_title, match_artist)
   VALUES ($1,$2,$3,$4,'search',$5,$6)`, [id, platform, `https://example.test/${platform}/${id}/${n++}`, status, matchTitle, matchArtist]);
const status = async (id) => (await pool.query(`SELECT status FROM song_platform_links WHERE song_id=$1`, [id])).rows[0].status;
async function clean() {
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZPLX%'`);
  await pool.query(`DELETE FROM artists WHERE name LIKE 'ZZZPLX%'`);
}

before(async () => {
  await clean();
  const app = express();
  app.use(express.json());
  app.use('/api/admin', require('../routes/admin'));
  await new Promise((r) => { server = app.listen(0, '127.0.0.1', r); });
  base = `http://127.0.0.1:${server.address().port}/api/admin`;
});
after(async () => { server.close(); await clean(); await pool.end(); });

test('an exact title and first-artist match is confirmed; a different artist stays proposed; reviewed and not-live links are untouched', async () => {
  const exact = await mkSong('ZZZPLX Exact Song (Remastered)', 'ZZZPLX Exact Band');
  await link(exact, 'proposed', 'zzzplx exact song', 'ZZZPLX EXACT band');
  const same = await mkSong('ZZZPLX Same Song', 'ZZZPLX Same Band');
  await link(same, 'proposed', 'ZZZPLX same SONG', 'zzzplx same band');
  const diff = await mkSong('ZZZPLX Diff Song', 'ZZZPLX Diff Band');
  await link(diff, 'proposed', 'ZZZPLX Diff Song', 'ZZZPLX Someone Else');
  const rej = await mkSong('ZZZPLX Rejected Song', 'ZZZPLX Rej Band');
  await link(rej, 'rejected', 'ZZZPLX Rejected Song', 'ZZZPLX Rej Band');
  const done = await mkSong('ZZZPLX Done Song', 'ZZZPLX Done Band');
  await link(done, 'confirmed', 'ZZZPLX Done Song', 'ZZZPLX Done Band');
  const pend = await mkSong('ZZZPLX Pending Song', 'ZZZPLX Pend Band', { status: 'pending', published: false });
  await link(pend, 'proposed', 'ZZZPLX Pending Song', 'ZZZPLX Pend Band');

  const before = await platformLinks.counts(pool);
  const res = await platformLinks.confirmExact(pool);
  assert.ok(res.confirmed >= 2);
  assert.strictEqual(await status(exact), 'confirmed');
  assert.strictEqual(await status(same), 'confirmed');
  assert.strictEqual(await status(diff), 'proposed');
  assert.strictEqual(await status(rej), 'rejected');
  assert.strictEqual(await status(done), 'confirmed');
  assert.strictEqual(await status(pend), 'proposed');
  assert.ok(res.left >= 1);
  assert.strictEqual(before.exactProposed, res.confirmed);
  assert.strictEqual((await platformLinks.counts(pool)).proposed, before.proposed - res.confirmed);
});

test('a title that folds to nothing never matches', async () => {
  const id = await mkSong('(((', 'ZZZPLX Blank Band');
  await link(id, 'proposed', '(((', 'ZZZPLX Blank Band');
  await platformLinks.confirmExact(pool);
  assert.strictEqual(await status(id), 'proposed');
});

test('running it twice confirms nothing the second time', async () => {
  const id = await mkSong('ZZZPLX Twice', 'ZZZPLX Twice Band');
  await link(id, 'proposed', 'ZZZPLX Twice', 'ZZZPLX Twice Band');
  assert.ok((await platformLinks.confirmExact(pool)).confirmed >= 1);
  assert.strictEqual((await platformLinks.confirmExact(pool)).confirmed, 0);
  assert.strictEqual((await platformLinks.counts(pool)).exactProposed, 0);
});

test('only an Apple Music link can be confirmed in bulk', async () => {
  const id = await mkSong('ZZZPLX Deezer', 'ZZZPLX Deezer Band');
  await link(id, 'proposed', 'ZZZPLX Deezer', 'ZZZPLX Deezer Band', 'deezer');
  await platformLinks.confirmExact(pool);
  assert.strictEqual(await status(id), 'proposed');
});

test('the route requires the admin header and answers {confirmed, left}', async () => {
  const none = await fetch(`${base}/platform-links/confirm-exact`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.strictEqual(none.status, 401);
  const id = await mkSong('ZZZPLX Route', 'ZZZPLX Route Band');
  await link(id, 'proposed', 'ZZZPLX Route', 'ZZZPLX Route Band');
  const ok = await fetch(`${base}/platform-links/confirm-exact`, { method: 'POST', headers: H, body: '{}' });
  assert.strictEqual(ok.status, 200);
  const body = await ok.json();
  assert.deepStrictEqual(Object.keys(body).sort(), ['confirmed', 'left']);
  assert.ok(body.confirmed >= 1);
  assert.strictEqual(await status(id), 'confirmed');
});
