const { test } = require('node:test');
const assert = require('node:assert');
const { createPageResolver } = require('../services/pageResolver');

const ORIGIN = 'https://veganplaylist.org';
const SONG = { id: 1, title: 'S', artists: [{ id: 2, name: 'A' }], genre: 'punk', parentGenre: 'punk', subjects: [] };
const fake = {
  songData: async (db, id) => (id === '1' ? { ...SONG } : null),
  artistData: async () => null,
  listIndex: async () => ({ songs: 20, artists: 3, genres: [{ value: 'punk', count: 12 }], subjects: [] }),
  listSongs: async () => ({ total: 12, songs: [{ id: 1, title: 'S', artists: 'A' }] }),
  storyData: async () => null,
  listArtists: async () => [{ id: 2, name: 'A' }],
};
const make = (over = {}, more = {}) => createPageResolver({ db: {}, origin: ORIGIN, data: { ...fake, ...over }, ...more });
const go = (r, url) => { const u = new URL(url, ORIGIN); return r.resolve(u.pathname, u.searchParams); };

test('a song page', async () => {
  const { status, meta } = await go(make(), '/song/1?utm=x');
  assert.equal(status, 200);
  assert.equal(meta.title, 'S - A - The Vegan Playlist');
  assert.equal(meta.description, 'S by A, punk. A song on The Vegan Playlist.');
  assert.equal(meta.canonical, ORIGIN + '/song/1');
  assert.equal(meta.jsonLd['@type'], 'MusicRecording');
  assert.match(meta.body, /class="server-text"/);
  assert.ok(meta.body.includes('More punk songs'));
});

test('a song with little on record says only what it has', async () => {
  const bare = make({ songData: async () => ({ id: 1, title: 'S', artists: [], genre: null, parentGenre: null, subjects: [] }) });
  const { meta } = await go(bare, '/song/1');
  assert.equal(meta.title, 'S - The Vegan Playlist');
  assert.equal(meta.description, 'S. A song on The Vegan Playlist.');
  assert.ok(!/null|undefined/.test(JSON.stringify(meta)));
  const told = make({ songData: async () => ({ ...SONG, summary: 'About a pig.' }) });
  assert.equal((await go(told, '/song/1')).meta.description, 'About a pig.');
});

test('an artist page', async () => {
  const r = make({ artistData: async () => ({ id: 2, name: 'A', country: 'Germany', genres: ['punk', 'metal', 'folk', 'pop'],
    factsLine: 'Germany · 1 song', songs: [{ id: 1, title: 'S', year: 1999 }] }) });
  const { meta } = await go(r, '/artist/2');
  assert.equal(meta.title, 'A - songs about animals - The Vegan Playlist');
  assert.equal(meta.description, '1 song by A on The Vegan Playlist. Germany, punk, metal, folk.');
  assert.equal(meta.canonical, ORIGIN + '/artist/2');
  assert.equal(meta.jsonLd['@type'], 'MusicGroup');
});

test('home, list, story and fixed pages', async () => {
  const r = make({ storyData: async () => ({ title: 'Who?', subtitle: null }) });
  const home = (await go(r, '/')).meta;
  assert.equal(home.description, 'A searchable database of 20 songs about animals, veganism and animal liberation by 3 artists.');
  assert.equal(home.jsonLd['@type'], 'WebSite');
  assert.ok(home.body.includes('/?parent_genres=punk'));
  const punk = (await go(r, '/?parent_genres=punk')).meta;
  assert.equal(punk.title, 'Vegan and animal rights punk songs - The Vegan Playlist');
  assert.equal(punk.description, '12 punk songs about animals, veganism and animal liberation.');
  assert.ok(punk.body.includes('<h1>Vegan and animal rights punk songs</h1>'));
  const story = (await go(r, '/explore/stories/who')).meta;
  assert.deepEqual([story.title, story.description, story.body], ['Who? - The Vegan Playlist', 'A data story from The Vegan Playlist.', undefined]);
  const about = (await go(r, '/About/')).meta;
  assert.deepEqual([about.title, about.canonical, about.noindex, about.body], ['About - The Vegan Playlist', ORIGIN + '/about', undefined, undefined]);
});

test('the artists page links the artists, and keeps its title when they cannot be read', async () => {
  const found = (await go(make(), '/artists')).meta;
  assert.ok(found.body.includes('<a href="/artist/2">A</a>'), found.body);
  for (const listArtists of [async () => { throw new Error('down'); }, () => new Promise(() => {})]) {
    const { status, meta } = await go(make({ listArtists }, { timeoutMs: 200 }), '/artists');
    assert.deepEqual([status, meta.title, meta.canonical, meta.body],
      [200, 'Artists - The Vegan Playlist', ORIGIN + '/artists', undefined]);
  }
});

test('list, filtered home, private and missing pages', async () => {
  const r = make();
  assert.equal((await go(r, '/?parent_genres=punk')).meta.canonical, ORIGIN + '/?parent_genres=punk');
  assert.equal((await go(r, '/?parent_genres=punk&page=2')).meta.canonical, ORIGIN + '/');
  assert.equal((await go(r, '/?parent_genres=folk')).meta.canonical, ORIGIN + '/'); // below the minimum
  assert.equal((await go(r, '/my-playlist?songs=1')).meta.noindex, true);
  assert.equal((await go(r, '/suggest?song=1')).meta.canonical, ORIGIN + '/suggest');
  for (const url of ['/song/2', '/artist/9', '/explore/stories/none', '/nope', '/admin']) {
    const x = await go(r, url);
    assert.deepEqual([x.status, x.meta.noindex], [404, true], url);
  }
  assert.equal(await go(r, '/playlists'), null);
});

test('a failing or slow database sends the plain page, never "not found"', async () => {
  const broken = make({ songData: async () => { throw Object.assign(new Error('secret'), { code: '57014' }); } });
  assert.equal(await go(broken, '/song/1'), null);
  const slow = make({ songData: () => new Promise(() => {}) }, { timeoutMs: 20 });
  assert.equal(await go(slow, '/song/1'), null);
});

test('the genre and subject list is read once an hour, and an old copy outlives a failure', async () => {
  let reads = 0; let fail = false; let clock = 0;
  const r = make({ listIndex: async () => { reads += 1; if (fail) throw new Error('down'); return fake.listIndex(); } },
    { now: () => clock });
  await Promise.all([go(r, '/'), go(r, '/'), go(r, '/?parent_genres=punk')]);
  assert.equal(reads, 1);
  clock = 3600001; fail = true;
  assert.equal((await go(r, '/')).status, 200);
  assert.equal(reads, 2);
  await go(r, '/'); // not asked again straight away
  assert.equal(reads, 2);
  clock += 11000; fail = false;
  await go(r, '/');
  assert.equal(reads, 3);
});

const soon = (work) => Promise.race([work, new Promise((resolve) => setTimeout(() => resolve('still waiting'), 500))]);
const never = () => new Promise(() => {});

test('once there is a copy of the list, no page waits for a new one', async () => {
  let clock = 0; let stuck = false;
  const r = make({ listIndex: () => (stuck ? never() : fake.listIndex()) }, { now: () => clock, timeoutMs: 200 });
  await go(r, '/');
  clock = 3600001; stuck = true;
  assert.ok((await go(r, '/'))?.meta.body.includes('/?parent_genres=punk'), 'home');
  assert.ok((await go(r, '/song/1'))?.meta.body.includes('More punk songs'), 'song');
});

test('a song page does not depend on the list of genre and subject pages', async () => {
  for (const listIndex of [async () => { throw new Error('down'); }, never]) {
    const found = await go(make({ listIndex }, { timeoutMs: 200 }), '/song/1');
    assert.equal(found?.meta.title, 'S - A - The Vegan Playlist');
    assert.ok(!found.meta.body.includes('More punk songs'));
  }
});

test('an old sitemap is handed out while a new one is built', async () => {
  let clock = 0; let stuck = false;
  const r = make({ sitemapPaths: () => (stuck ? never() : Promise.resolve(['/about'])) }, { now: () => clock });
  const first = await r.sitemap();
  clock = 3600001; stuck = true;
  assert.equal(await soon(r.sitemap()), first);
});
