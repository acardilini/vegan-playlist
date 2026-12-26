const { test, before, after } = require('node:test');
const assert = require('node:assert');
const express = require('express');

const PW = 'ZZZPLX-pw';
process.env.ADMIN_PASSWORD = PW;
const pool = require('../database/db');
const platformLinks = require('../services/platformLinks');
const ONLY = { titleLike: 'ZZZPLX%' };

// Fixture sentinel for this file: ZZZPLX (song titles, artist names). Every confirmExact call here is confined to the fixture
// songs with opts.titleLike, and the route is tested with a stubbed service, so a test run can never confirm a real link. Songs are LIVE while the file runs (the confirm only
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
// Waiting links of the fixtures only: other test files add and remove their own while this one runs.
const waiting = async () => (await pool.query(`SELECT COUNT(*)::int AS n FROM song_platform_links l JOIN songs s ON s.id = l.song_id
  WHERE s.title LIKE 'ZZZPLX%' AND l.status = 'proposed'`)).rows[0].n;
// Songs are found by their fixture artist as well as by title: one fixture is titled '(((' on purpose, and a title-only
// clean-up left a live, artist-less song behind on every run. Songs go first, while the artist link still finds them.
async function clean() {
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZPLX%' OR id IN (
    SELECT sa.song_id FROM song_artists sa JOIN artists a ON a.id = sa.artist_id WHERE a.name LIKE 'ZZZPLX%')`);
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
  const exact = await mkSong('ZZZPLX Exact Song (Live)', 'ZZZPLX Exact Band');
  await link(exact, 'proposed', 'zzzplx exact song (live)', 'ZZZPLX EXACT band');   // brackets equal on both sides: exact
  const bracket = await mkSong('ZZZPLX Bracket Song', 'ZZZPLX Bracket Band');
  await link(bracket, 'proposed', 'ZZZPLX Bracket Song (Live)', 'ZZZPLX Bracket Band');   // Apple's has a bracket yours lacks: not exact
  const suffix = await mkSong('ZZZPLX Suffix Song', 'ZZZPLX Suffix Band');
  await link(suffix, 'proposed', 'ZZZPLX Suffix Song - Remastered 2011', 'ZZZPLX Suffix Band');   // version suffix counts too
  const accents = await mkSong('ZZZPLX Café Song', 'ZZZPLX Accent Band');
  await link(accents, 'proposed', 'zzzplx cafe song!', 'ZZZPLX Accent Band');   // case, accents, punctuation still fold: exact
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

  const before = await platformLinks.counts(pool, ONLY);
  const waitingBefore = await waiting();
  const res = await platformLinks.confirmExact(pool, ONLY);
  assert.ok(res.confirmed >= 3);
  assert.strictEqual(await status(exact), 'confirmed');
  assert.strictEqual(await status(accents), 'confirmed');
  assert.strictEqual(await status(bracket), 'proposed');
  assert.strictEqual(await status(suffix), 'proposed');
  assert.strictEqual(await status(same), 'confirmed');
  assert.strictEqual(await status(diff), 'proposed');
  assert.strictEqual(await status(rej), 'rejected');
  assert.strictEqual(await status(done), 'confirmed');
  assert.strictEqual(await status(pend), 'proposed');
  assert.ok(res.left >= 1);
  assert.strictEqual(before.exactProposed, res.confirmed);
  assert.strictEqual(await waiting(), waitingBefore - res.confirmed);
});

test('a title that folds to nothing never matches', async () => {
  const id = await mkSong('(((', 'ZZZPLX Blank Band');
  await link(id, 'proposed', '(((', 'ZZZPLX Blank Band');
  await platformLinks.confirmExact(pool, ONLY);
  assert.strictEqual(await status(id), 'proposed');
});

test('running it twice confirms nothing the second time', async () => {
  const id = await mkSong('ZZZPLX Twice', 'ZZZPLX Twice Band');
  await link(id, 'proposed', 'ZZZPLX Twice', 'ZZZPLX Twice Band');
  assert.ok((await platformLinks.confirmExact(pool, ONLY)).confirmed >= 1);
  assert.strictEqual((await platformLinks.confirmExact(pool, ONLY)).confirmed, 0);
  assert.strictEqual((await platformLinks.counts(pool, ONLY)).exactProposed, 0);
});

test('an exact YouTube Music match is confirmed too, one platform at a time', async () => {
  const exact = await mkSong('ZZZPLX Tube Song', 'ZZZPLX Tube Band');
  await link(exact, 'proposed', 'zzzplx tube SONG', 'ZZZPLX Tube Band', 'youtube_music');
  const mixed = await mkSong('ZZZPLX Tube Mixed', 'ZZZPLX Tube Band');
  await link(mixed, 'proposed', 'ZZZPLX Tube Mixed', 'ZZZPLX Tube Band');
  await link(mixed, 'proposed', 'ZZZPLX Tube Mixed (Live)', 'ZZZPLX Tube Band', 'youtube_music');
  const before = await platformLinks.counts(pool, ONLY);
  const res = await platformLinks.confirmExact(pool, ONLY);
  assert.strictEqual(res.confirmed, before.exactProposed);
  const of = async (id) => (await pool.query('SELECT platform, status FROM song_platform_links WHERE song_id=$1 ORDER BY platform', [id])).rows.map((r) => `${r.platform}:${r.status}`);
  assert.deepStrictEqual(await of(exact), ['youtube_music:confirmed']);
  assert.deepStrictEqual(await of(mixed), ['apple_music:confirmed', 'youtube_music:proposed']);
});

test('a Deezer or Tidal link is never confirmed in bulk', async () => {
  const id = await mkSong('ZZZPLX Deezer', 'ZZZPLX Deezer Band');
  await link(id, 'proposed', 'ZZZPLX Deezer', 'ZZZPLX Deezer Band', 'deezer');
  await platformLinks.confirmExact(pool, ONLY);
  assert.strictEqual(await status(id), 'proposed');
});

test('the route requires the admin header and answers {confirmed, left} (service stubbed: the route takes no filter)', async () => {
  const none = await fetch(`${base}/platform-links/confirm-exact`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.strictEqual(none.status, 401);
  const real = platformLinks.confirmExact;
  platformLinks.confirmExact = async (db, ...rest) => { assert.strictEqual(db, pool); assert.strictEqual(rest.length, 0); return { confirmed: 3, left: 1 }; };
  try {
    const ok = await fetch(`${base}/platform-links/confirm-exact`, { method: 'POST', headers: H, body: '{}' });
    assert.strictEqual(ok.status, 200);
    assert.deepStrictEqual(await ok.json(), { confirmed: 3, left: 1 });
    platformLinks.confirmExact = async () => { throw new Error('secret detail'); };
    const bad = await fetch(`${base}/platform-links/confirm-exact`, { method: 'POST', headers: H, body: '{}' });
    assert.strictEqual(bad.status, 500);
    assert.ok(!JSON.stringify(await bad.json()).includes('secret detail'));
  } finally { platformLinks.confirmExact = real; }
});

test('cleanup removes every fixture song, whatever its title', async () => {
  const id = await mkSong('(((', 'ZZZPLX Cleanup Band');
  try {
    await clean();
    assert.strictEqual((await pool.query('SELECT 1 FROM songs WHERE id = $1', [id])).rowCount, 0);
  } finally {
    await pool.query('DELETE FROM songs WHERE id = $1', [id]);
  }
});
