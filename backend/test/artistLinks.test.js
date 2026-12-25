const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const links = require('../services/artistLinks');

// Fixture sentinel for this file: ZZZALK.
async function mkArtist(name, { bandcamp_url = null } = {}) {
  return (await pool.query(`INSERT INTO artists (name, data_source, bandcamp_url) VALUES ($1,'manual',$2) RETURNING id`, [name, bandcamp_url])).rows[0].id;
}
async function mkSong(artistId, title, bandcamp, status = 'included') {
  const id = (await pool.query(`INSERT INTO songs (title, status, published, bandcamp_url, data_source) VALUES ($1,$2,$3,$4,'manual') RETURNING id`,
    [title, status, status === 'included', bandcamp])).rows[0].id;
  await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [id, artistId]);
}
async function clean() {
  await pool.query(`DELETE FROM song_artists WHERE song_id IN (SELECT id FROM songs WHERE title LIKE 'ZZZALK%')`);
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZALK%'`);
  await pool.query(`DELETE FROM artists WHERE name LIKE 'ZZZALK%'`);
}
test('pre-clean leftovers from a crashed run', clean);
after(async () => { await clean(); await pool.end(); });

const who = (id, o = {}) => ({ id, bandcamp_url: null, website_url: null, ...o });
const staged = (o = {}) => ({ bandcamp: null, website: null, wikipedia: null, location: null, unsure: false, ...o });
const page = (url, from, also_used_by = 0, unsure = false) => ({ url, from, also_used_by, unsure });

test('sameSite ignores scheme, www, host case and a closing slash, but not a different path', () => {
  assert.equal(links.sameSite('http://www.Band.com/', 'https://band.com'), true);
  assert.equal(links.sameSite('https://band.com/music', 'https://band.com'), false);
  assert.equal(links.sameSite('not a url', 'https://band.com'), false);
});

test('an analysis page the song links agree with is one suggestion; other song pages follow', async () => {
  const id = await mkArtist('ZZZALK Agree');
  await mkSong(id, 'ZZZALK a1', 'https://zzzalk-agree.bandcamp.com/track/x');
  await mkSong(id, 'ZZZALK a2', 'https://zzzalk-other.bandcamp.com/album/y');
  await mkSong(id, 'ZZZALK a3', 'https://zzzalk-rejected.bandcamp.com', 'rejected');
  await mkSong(id, 'ZZZALK a4', 'https://label.example.com/track/z');
  const r = await links.linkSuggestions(pool, who(id), staged({ bandcamp: 'https://ZZZALK-agree.bandcamp.com/music', unsure: true }));
  assert.deepEqual(r.bandcamp, [
    page('https://zzzalk-agree.bandcamp.com', ['analysis', 'songs']),
    page('https://zzzalk-other.bandcamp.com', ['songs']),
  ]);
});

test('a page other artists use says how many, saved on them or on their songs', async () => {
  const me = await mkArtist('ZZZALK Label Me');
  await mkArtist('ZZZALK Label Saved', { bandcamp_url: 'https://zzzalk-label.bandcamp.com' });
  const viaSong = await mkArtist('ZZZALK Label Song');
  await mkSong(viaSong, 'ZZZALK l1', 'https://zzzalk-label.bandcamp.com/track/1');
  await mkSong(me, 'ZZZALK l2', 'https://zzzalk-label.bandcamp.com/track/2');
  const r = await links.linkSuggestions(pool, who(me), null);
  assert.deepEqual(r.bandcamp, [page('https://zzzalk-label.bandcamp.com', ['songs'], 2)]);
});

test('with a page saved, only a different analysis page is offered and song links are ignored', async () => {
  const id = await mkArtist('ZZZALK Saved', { bandcamp_url: 'https://zzzalk-mine.bandcamp.com' });
  await mkSong(id, 'ZZZALK s1', 'https://zzzalk-song.bandcamp.com');
  const a = who(id, { bandcamp_url: 'https://zzzalk-mine.bandcamp.com' });
  assert.deepEqual((await links.linkSuggestions(pool, a, staged({ bandcamp: 'https://zzzalk-mine.bandcamp.com/music' }))).bandcamp, []);
  assert.deepEqual((await links.linkSuggestions(pool, a, staged({ bandcamp: 'https://zzzalk-new.bandcamp.com', unsure: true }))).bandcamp,
    [page('https://zzzalk-new.bandcamp.com', ['analysis'], 0, true)]);
});

test('website, Wikipedia and location: only usable values; a website that matches the saved one is not offered', async () => {
  const id = await mkArtist('ZZZALK Web');
  let r = await links.linkSuggestions(pool, who(id), staged({ website: ' http://zzzalk.example.com/ ',
    wikipedia: 'https://en.wikipedia.org/wiki/Zzzalk', location: '  Berlin, Germany ', unsure: true }));
  assert.deepEqual(r.website, [{ url: 'http://zzzalk.example.com/', from: ['analysis'], unsure: true }]);
  assert.deepEqual(r.wikipedia, { url: 'https://en.wikipedia.org/wiki/Zzzalk', unsure: true });
  assert.deepEqual(r.location, { text: 'Berlin, Germany', unsure: true });
  r = await links.linkSuggestions(pool, who(id, { website_url: 'https://www.ZZZALK.example.com' }), staged({ website: 'http://zzzalk.example.com/' }));
  assert.deepEqual(r.website, []);
  r = await links.linkSuggestions(pool, who(id), staged({ website: 'javascript:alert(1)', wikipedia: 'not a url', location: '   ' }));
  assert.deepEqual([r.website, r.wikipedia, r.location], [[], null, null]);
  r = await links.linkSuggestions(pool, who(id), staged({ website: `https://zzzalk.example.com/${'a'.repeat(500)}` }));
  assert.deepEqual(r.website, []);
});

test('the location is not doubted when its page is the saved one or the song links confirm it', async () => {
  const id = await mkArtist('ZZZALK Loc');
  await mkSong(id, 'ZZZALK loc1', 'https://zzzalk-loc.bandcamp.com/track/1');
  const st = staged({ bandcamp: 'https://zzzalk-loc.bandcamp.com', location: 'Leeds', unsure: true });
  assert.deepEqual((await links.linkSuggestions(pool, who(id), st)).location, { text: 'Leeds', unsure: false });
  const saved = who(id, { bandcamp_url: 'https://zzzalk-loc.bandcamp.com' });
  assert.deepEqual((await links.linkSuggestions(pool, saved, st)).location, { text: 'Leeds', unsure: false });
});
