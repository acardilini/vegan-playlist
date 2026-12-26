const { test, before, after } = require('node:test');
const assert = require('node:assert');
const express = require('express');

// Test-only admin password, set before the router is required (never the real one).
const PW = 'ZZZSCK-test-pw';
process.env.ADMIN_PASSWORD = PW;
const pool = require('../database/db');
const adminRouter = require('../routes/admin');
const artists = require('../services/artists');
const bandCheck = require('../services/bandCheck');
const { createBandcampAdapter } = require('../services/bandCheck/bandcamp');
const songCheck = require('../services/bandCheck/songCheck');

// Fixture sentinel for this file: ZZZSCK (artists, songs, albums).
async function mkArtist(name, { bandcamp_url = null } = {}) {
  return (await pool.query(`INSERT INTO artists (name, data_source, bandcamp_url) VALUES ($1,'manual',$2) RETURNING id`, [name, bandcamp_url])).rows[0].id;
}
async function mkAlbum(name, date) {
  return (await pool.query(`INSERT INTO albums (name, release_date, data_source) VALUES ($1,$2,'manual') RETURNING id`, [name, date])).rows[0].id;
}
async function mkSong(artistId, title, { album = null, status = 'included', published = status === 'included' } = {}) {
  const id = (await pool.query(`INSERT INTO songs (title, status, published, album_id, data_source) VALUES ($1,$2,$3,$4,'manual') RETURNING id`,
    [title, status, published, album])).rows[0].id;
  await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [id, artistId]);
  return id;
}
async function clean() {
  await pool.query(`DELETE FROM song_artists WHERE song_id IN (SELECT id FROM songs WHERE title LIKE 'ZZZSCK%')`);
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZSCK%'`);
  await pool.query(`DELETE FROM albums WHERE name LIKE 'ZZZSCK%'`);
  await pool.query(`DELETE FROM artists WHERE name LIKE 'ZZZSCK%'`);
}
test('pre-clean leftovers from a crashed run', clean);
let server, base;
before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/admin', adminRouter);
  await new Promise((r) => { server = app.listen(0, '127.0.0.1', r); });
  base = `http://127.0.0.1:${server.address().port}/api/admin`;
});
after(async () => { await clean(); await new Promise((r) => server.close(r)); await pool.end(); });

// A fake Bandcamp site behind the real reader. releases: { '/album/x': [release name, [track titles]] }.
const page = (body) => ({ ok: true, status: 200, text: async () => body });
const ld = (obj) => `<html><script type="application/ld+json">${JSON.stringify(obj)}</script></html>`;
const album = (name, tracks) => ld({ '@type': 'MusicAlbum', name, track: { itemListElement: tracks.map((t) => ({ item: { name: t } })) } });
function site(origin, releases, music) {
  const urls = [];
  const map = { [origin + '/music']: page(music || Object.keys(releases).map((p) => `<a href="${p}">x</a>`).join('')) };
  for (const [p, [name, tracks]] of Object.entries(releases)) map[origin + p] = page(album(name, tracks));
  const adapter = createBandcampAdapter({
    fetch: async (url) => { urls.push(url); return map[url] || { ok: false, status: 404, text: async () => '' }; },
    sleep: async () => {},
  });
  return { adapter, urls };
}
const code = (c) => (e) => e.code === c;

test('the artist read lists its published songs, oldest release first', async () => {
  const me = await mkArtist('ZZZSCK List');
  const blood = await mkAlbum('ZZZSCK Blood', '2019-03-01');
  const noCure = await mkAlbum('ZZZSCK No Cure', '2017-05-01');
  const likeAnimals = await mkSong(me, 'ZZZSCK Like Animals', { album: blood });
  const transaction = await mkSong(me, 'ZZZSCK Transaction', { album: noCure });
  const loose = await mkSong(me, 'ZZZSCK Loose');
  await mkSong(me, 'ZZZSCK Waiting', { status: 'pending' });
  await mkSong(me, 'ZZZSCK Turned Down', { status: 'rejected' });
  await mkSong(me, 'ZZZSCK Not Yet Shown', { published: false });
  assert.deepEqual((await artists.get(pool, me)).playlist_songs, [
    { id: transaction, title: 'ZZZSCK Transaction', release: 'ZZZSCK No Cure', year: 2017 },
    { id: likeAnimals, title: 'ZZZSCK Like Animals', release: 'ZZZSCK Blood', year: 2019 },
    { id: loose, title: 'ZZZSCK Loose', release: null, year: null },
  ]);
});

const ORIGIN = 'https://zzzsck.bandcamp.com';

test('each song says whether it is on the page, and whether on a release of the same name', async () => {
  const me = await mkArtist('ZZZSCK Saved', { bandcamp_url: ORIGIN });
  const noCure = await mkAlbum('ZZZSCK No Cure', '2017-05-01');
  const blood = await mkAlbum('ZZZSCK Blood', '2019-03-01');
  const transaction = await mkSong(me, 'ZZZSCK Transaction', { album: noCure });
  const likeAnimals = await mkSong(me, 'ZZZSCK Like Animals', { album: blood });
  const loose = await mkSong(me, 'ZZZSCK Gone Missing');
  const { adapter } = site(ORIGIN, {
    '/album/zzzsck-no-cure': ['ZZZSCK No Cure', ['ZZZSCK Transaction']],
    '/album/zzzsck-other': ['ZZZSCK Other', ['ZZZSCK Like Animals']],
  });
  const r = await songCheck.checkSongs(pool, me, ORIGIN + '/music', { adapter });
  assert.deepEqual(r.songs, [
    { id: transaction, found: true, same_release: true },
    { id: likeAnimals, found: true, same_release: false },
    { id: loose, found: false, same_release: false },
  ]);
  assert.deepEqual([r.url, r.total, r.label_no_match, r.partial], [ORIGIN, 3, false, false]);
});

test('apostrophes and "(Remastered)" do not stop a title matching', async () => {
  const me = await mkArtist('ZZZSCK Apostrophe', { bandcamp_url: ORIGIN });
  await mkSong(me, 'ZZZSCK Don’t Stop (Remastered)');
  await mkSong(me, 'ZZZSCK Café Müller');
  const { adapter } = site(ORIGIN, { '/album/one': ['One', ['ZZZSCK Dont Stop', 'ZZZSCK Cafe Muller']] });
  assert.deepEqual((await songCheck.checkSongs(pool, me, ORIGIN, { adapter })).songs.map((s) => s.found), [true, true]);
});

test('a suggested page is read, album-named releases first, stopping once every song is found', async () => {
  const me = await mkArtist('ZZZSCK Suggested');
  const magma = await mkAlbum('ZZZSCK Magma', '2016-06-17');
  await mkSong(me, 'ZZZSCK Silvera', { album: magma });
  const { adapter, urls } = site(ORIGIN, {
    '/album/first': ['First', ['Nothing']],
    '/album/zzzsck-magma': ['ZZZSCK Magma', ['ZZZSCK Silvera']],
  });
  const r = await songCheck.checkSongs(pool, me, ORIGIN, { adapter, suggested: [ORIGIN] });
  assert.deepEqual(r.songs.map((x) => [x.found, x.same_release]), [[true, true]]);
  assert.deepEqual(urls, [ORIGIN + '/music', ORIGIN + '/album/zzzsck-magma']);
});

test('a label page with nothing credited to the artist says so', async () => {
  const me = await mkArtist('ZZZSCK Label', { bandcamp_url: ORIGIN });
  await mkSong(me, 'ZZZSCK Signed');
  const item = (p, who) => `<li data-item-id="x"><a href="${p}">x</a><span class="artist-override">${who}</span></li>`;
  const { adapter } = site(ORIGIN, {}, item('/album/one', 'Other One') + item('/album/two', 'Other Two'));
  const r = await songCheck.checkSongs(pool, me, ORIGIN, { adapter });
  assert.equal(r.label_no_match, true);
  assert.equal(r.songs[0].found, false);
});

test('a catalogue read only in part says so when a song is missing, and not otherwise', async () => {
  const many = Object.fromEntries(Array.from({ length: 41 }, (_, i) => ['/album/a' + i, ['A' + i, ['ZZZSCK T' + i]]]));
  const missing = await mkArtist('ZZZSCK Big Missing', { bandcamp_url: ORIGIN });
  await mkSong(missing, 'ZZZSCK Nowhere');
  assert.equal((await songCheck.checkSongs(pool, missing, ORIGIN, { adapter: site(ORIGIN, many).adapter })).partial, true);
  const found = await mkArtist('ZZZSCK Big Found', { bandcamp_url: ORIGIN });
  await mkSong(found, 'ZZZSCK T0');
  assert.equal((await songCheck.checkSongs(pool, found, ORIGIN, { adapter: site(ORIGIN, many).adapter })).partial, false);
});

test('only a saved or suggested page is read', async () => {
  const me = await mkArtist('ZZZSCK Refused', { bandcamp_url: ORIGIN });
  await mkSong(me, 'ZZZSCK Guarded');
  const { adapter, urls } = site(ORIGIN, {});
  for (const bad of ['https://zzzsck-other.bandcamp.com', 'https://example.com']) {
    await assert.rejects(songCheck.checkSongs(pool, me, bad, { adapter, suggested: [ORIGIN] }), code('NOT_FOUND'), bad);
  }
  await assert.rejects(songCheck.checkSongs(pool, me, 42, { adapter }), code('BAD_INPUT'));
  await assert.rejects(songCheck.checkSongs(pool, 999999999, ORIGIN, { adapter }), code('NOT_FOUND'));
  assert.deepEqual(urls, []);
});

test('an artist with no published songs reads nothing', async () => {
  const me = await mkArtist('ZZZSCK Empty', { bandcamp_url: ORIGIN });
  await mkSong(me, 'ZZZSCK Pending Only', { status: 'pending' });
  const { adapter, urls } = site(ORIGIN, {});
  await assert.rejects(songCheck.checkSongs(pool, me, ORIGIN, { adapter }), code('BAD_INPUT'));
  assert.deepEqual(urls, []);
});

test('the catalogue the Catalogue tab just read is used as it is', async () => {
  const me = await mkArtist('ZZZSCK Cached', { bandcamp_url: ORIGIN });
  await mkSong(me, 'ZZZSCK Held');
  const { adapter, urls } = site(ORIGIN, { '/album/one': ['One', ['ZZZSCK Held']] });
  await bandCheck.checkBand(pool, me, { adapters: { bandcamp: adapter } });
  const before = urls.length;
  assert.equal((await songCheck.checkSongs(pool, me, ORIGIN, { adapter })).songs[0].found, true);
  assert.equal(urls.length, before);
});

test('a page that cannot be reached is a coded error with no address in it', async () => {
  const me = await mkArtist('ZZZSCK Down', { bandcamp_url: ORIGIN });
  await mkSong(me, 'ZZZSCK Unreachable');
  const adapter = createBandcampAdapter({ fetch: async () => { throw new Error('ECONNRESET ' + ORIGIN); }, sleep: async () => {} });
  await assert.rejects(songCheck.checkSongs(pool, me, ORIGIN, { adapter }), (e) => e.code === 'UPSTREAM' && !/bandcamp|http/.test(e.message));
});

test('the route needs the admin header and refuses an address the artist does not have', async () => {
  const me = await mkArtist('ZZZSCK Route');
  await mkSong(me, 'ZZZSCK Routed');
  const post = (body, headers = { 'X-Admin-Password': PW }) => fetch(`${base}/artists/${me}/check-songs`,
    { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  assert.equal((await post({ url: ORIGIN }, {})).status, 401);
  assert.equal((await post({ url: ORIGIN })).status, 404);
  assert.equal((await post({})).status, 400);
});

test('a missing song says how many releases could not be read; a full answer does not', async () => {
  const missing = await mkArtist('ZZZSCK Unread Missing', { bandcamp_url: ORIGIN });
  await mkSong(missing, 'ZZZSCK Hidden');
  const music = '<a href="/album/broken">x</a><a href="/album/other">y</a>';
  const releases = { '/album/other': ['Other', ['ZZZSCK Elsewhere']] };
  const r = await songCheck.checkSongs(pool, missing, ORIGIN, { adapter: site(ORIGIN, releases, music).adapter });
  assert.deepEqual([r.songs[0].found, r.unread], [false, 1]);
  const found = await mkArtist('ZZZSCK Unread Found', { bandcamp_url: ORIGIN });
  await mkSong(found, 'ZZZSCK Elsewhere');
  assert.equal((await songCheck.checkSongs(pool, found, ORIGIN, { adapter: site(ORIGIN, releases, music).adapter })).unread, 0);
});

test('a release named after the song itself is not "same release"', async () => {
  const me = await mkArtist('ZZZSCK Single', { bandcamp_url: ORIGIN });
  const single = await mkAlbum('ZZZSCK Animals', '2020-01-01');
  await mkSong(me, 'ZZZSCK Animals', { album: single });
  const { adapter } = site(ORIGIN, { '/album/zzzsck-animals': ['ZZZSCK Animals', ['ZZZSCK Animals']] });
  const r = await songCheck.checkSongs(pool, me, ORIGIN, { adapter });
  assert.deepEqual([r.songs[0].found, r.songs[0].same_release], [true, false]);
});

test('reading goes on past a first title hit until the song is found on its own release', async () => {
  const me = await mkArtist('ZZZSCK Editions', { bandcamp_url: ORIGIN });
  const blood = await mkAlbum('ZZZSCK Blood', '2019-03-01');
  await mkSong(me, 'ZZZSCK Howl', { album: blood });
  const editionFirst = { '/album/zzzsck-blood-live': ['ZZZSCK Blood Live', ['ZZZSCK Howl']], '/album/zzzsck-blood': ['ZZZSCK Blood', ['ZZZSCK Howl']] };
  const oddSlug = { '/album/sampler': ['Sampler', ['ZZZSCK Howl']], '/album/x9': ['ZZZSCK Blood', ['ZZZSCK Howl']] };
  for (const releases of [editionFirst, oddSlug]) {
    const r = await songCheck.checkSongs(pool, me, ORIGIN, { adapter: site(ORIGIN, releases).adapter });
    assert.equal(r.songs[0].same_release, true, Object.keys(releases)[0]);
  }
});

test('a song on an album the front page links elsewhere is found', async () => {
  const me = await mkArtist('ZZZSCK Front Page', { bandcamp_url: ORIGIN });
  const noCure = await mkAlbum('ZZZSCK Cure', '2017-05-01');
  await mkSong(me, 'ZZZSCK Over There', { album: noCure });
  const other = 'https://zzzscksl.bandcamp.com';
  const releasePage = (who, name, track) => page(ld({ '@type': 'MusicAlbum', name, byArtist: { name: who }, track: { itemListElement: [{ item: { name: track } }] } }));
  const map = {
    [ORIGIN + '/music']: { ok: false, status: 303, headers: { get: () => '/album/own' }, text: async () => '' },
    [ORIGIN + '/album/own']: releasePage('ZZZSCK Front Page', 'Own', 'ZZZSCK Something Else'),
    [ORIGIN + '/']: page(`<div id="indexpage"><a href="/album/own">a</a><a href="${other}/album/zzzsck-cure">b</a></div>`),
    [other + '/album/zzzsck-cure']: releasePage('ZZZSCK Front Page', 'ZZZSCK Cure', 'ZZZSCK Over There'),
  };
  const adapter = createBandcampAdapter({ fetch: async (url) => map[url] || { ok: false, status: 404, text: async () => '' }, sleep: async () => {} });
  const r = await songCheck.checkSongs(pool, me, ORIGIN, { adapter });
  assert.deepEqual(r.songs.map((x) => [x.found, x.same_release]), [[true, true]]);
});
