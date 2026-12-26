const test = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../database/db');
const browse = require('../services/browseFilters');
const { browseFacets, remember, FILTERS } = require('../services/facetIndex');

const P = 'ZZZFIX';
const made = { songs: [], artists: [] };

async function mkSong(title, { published = true, language = ['English'], duration = 60000, spotify = null } = {}) {
  const r = await pool.query(
    `INSERT INTO songs (title, status, published, language, duration_ms, spotify_id, data_source)
     VALUES ($1, 'included', $2, $3, $4, $5, 'manual') RETURNING id`,
    [`${P} ${title}`, published, language, duration, spotify]);
  made.songs.push(r.rows[0].id);
  return r.rows[0].id;
}
async function mkArtist(songId, country = null) {
  const r = await pool.query(`INSERT INTO artists (name, country, data_source) VALUES ($1, $2, 'manual') RETURNING id`, [`${P} artist ${songId}`, country]);
  made.artists.push(r.rows[0].id);
  await pool.query('INSERT INTO song_artists (song_id, artist_id) VALUES ($1, $2)', [songId, r.rows[0].id]);
  return r.rows[0].id;
}
async function cleanup() {
  await pool.query(`DELETE FROM youtube_videos WHERE song_id IN (SELECT id FROM songs WHERE title LIKE '${P}%')`);
  await pool.query(`DELETE FROM song_artists WHERE song_id IN (SELECT id FROM songs WHERE title LIKE '${P}%')`);
  await pool.query(`DELETE FROM artists WHERE name LIKE '${P}%'`);
  await pool.query(`DELETE FROM songs WHERE title LIKE '${P}%'`);
}

// The database, noting every statement that is not one of the two "has anything changed?" checks.
function watched() {
  const db = {
    asked: [],
    query(sql, params) {
      if (!/pg_current_snapshot|hashtextextended|information_schema/.test(sql)) db.asked.push(sql);
      return pool.query(sql, params);
    },
  };
  return db;
}
const db = watched();
const facets = (filters = {}) => browseFacets(db, { q: P, ...filters });
const languages = (f) => Object.fromEntries(f.languages.map((l) => [l.value, l.count]));
const lengths = (f) => Object.fromEntries(f.length_buckets.map((b) => [b.value, b.count]));

let english; let spanish; let hidden; let artist;
test.before(async () => {
  await cleanup();
  english = await mkSong('English short', { spotify: 'zzzfix-sp-1' });
  spanish = await mkSong('Spanish medium', { language: ['Spanish'], duration: 200000 });
  hidden = await mkSong('Hidden', { published: false });
  artist = await mkArtist(english, 'Fiji');
  await mkArtist(spanish, 'Fiji'); // a text search only matches songs that have an artist
  await mkArtist(hidden, 'Fiji');
});
test.after(async () => { await cleanup(); await pool.end(); });

test('every request key the filter builder reads belongs to a filter here, and the other way round', () => {
  const read = new Set();
  browse.buildWhere(new Proxy({}, { get: (_, key) => { read.add(key); return undefined; } }));
  assert.deepEqual([...read].sort(), Object.values(FILTERS).flat().sort());
});

test('a filter narrows the other counts but not its own', async () => {
  const all = await facets();
  assert.deepEqual(languages(all), { English: 1, Spanish: 1 });
  assert.deepEqual(lengths(all), { short: 1, medium: 1, long: 0 });
  assert.equal(all.availability.on_spotify, 1);

  const picked = await facets({ languages: 'English' });
  assert.deepEqual(languages(picked), { English: 1, Spanish: 1 });
  assert.deepEqual(lengths(picked), { short: 1, medium: 0, long: 0 });
  assert.deepEqual(picked.countries, [{ value: 'Fiji', count: 1 }]);
  assert.equal(picked.no_country, 0);

  const both = await facets({ languages: 'English', lengths: 'medium' });
  assert.deepEqual(languages(both), { Spanish: 1 });
  assert.deepEqual(lengths(both), { short: 1, medium: 0, long: 0 });
  assert.equal(both.availability.on_spotify, 0);
});

test('a request seen before asks the database for no counts, and combining seen filters asks for none either', async () => {
  await facets({ lengths: 'short' });
  await facets({ languages: 'Spanish' });
  db.asked.length = 0;
  await facets({ lengths: 'short' });
  await facets({ lengths: 'short', languages: 'Spanish' });
  assert.deepEqual(db.asked, []);

  await facets({ lengths: 'long' });
  assert.equal(db.asked.length, 1, 'one new filter value is one query: which songs it matches');
});

test('changes are counted at once: a published song, an artist\'s country and a new video', async () => {
  assert.deepEqual(languages(await facets()), { English: 1, Spanish: 1 });

  await pool.query('UPDATE songs SET published = true WHERE id = $1', [hidden]);
  assert.deepEqual(languages(await facets()), { English: 2, Spanish: 1 });

  await pool.query(`UPDATE artists SET country = 'Chile' WHERE id = $1`, [artist]);
  assert.deepEqual((await facets()).countries, [{ value: 'Fiji', count: 2 }, { value: 'Chile', count: 1 }]);

  assert.equal((await facets()).availability.has_youtube, 0);
  await pool.query(`INSERT INTO youtube_videos (song_id, youtube_id) VALUES ($1, 'zzzfix00001')`, [spanish]);
  assert.equal((await facets()).availability.has_youtube, 1);
});

test('remember keeps the most recently used answers and forgets a failed one', async () => {
  const map = new Map();
  const get = (key) => remember(map, key, async () => key, 2);
  await get('a'); await get('b'); await get('a'); await get('c');
  assert.deepEqual([...map.keys()], ['a', 'c']);

  await assert.rejects(remember(map, 'bad', async () => { throw new Error('down'); }), /down/);
  await null;
  assert.ok(!map.has('bad'));
});
