// Sentinel ZZZSGS.
const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const store = require('../services/suggestions');

async function mkSong({ title, status = 'included', published = true, artistId }) {
  const s = (await pool.query(`INSERT INTO songs (title, status, published, data_source) VALUES ($1,$2,$3,'manual') RETURNING id`, [title, status, published])).rows[0];
  if (artistId) await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [s.id, artistId]);
  return s.id;
}
async function mkArtist(name) {
  return (await pool.query(`INSERT INTO artists (name, data_source) VALUES ($1,'manual') RETURNING id`, [name])).rows[0].id;
}
const value = (over = {}) => ({
  kind: 'new_song', song_id: null, artist_id: null, title: 'ZZZSGS t', artist_name: 'ZZZSGS a', album: null,
  release_year: null, field: null, link: null, evidence_url: null, note: null, ...over,
});

after(async () => {
  await pool.query(`DELETE FROM visitor_suggestions WHERE title LIKE 'ZZZSGS%' OR note LIKE 'ZZZSGS%'`);
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZSGS%'`);
  await pool.query(`DELETE FROM artists WHERE name LIKE 'ZZZSGS%'`);
  await pool.end();
});

test('insertSuggestion stores exactly the value and waitingCount counts it', async () => {
  const c = await pool.connect();
  try {
    await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
    const before = await store.waitingCount(c);
    await store.insertSuggestion(c, value({ album: 'ZZZSGS al', release_year: 1999, link: 'https://a.example/x', note: 'ZZZSGS note' }));
    assert.strictEqual(await store.waitingCount(c), before + 1);
    const r = (await c.query(`SELECT * FROM visitor_suggestions WHERE title = 'ZZZSGS t'`)).rows[0];
    assert.strictEqual(r.kind, 'new_song');
    assert.strictEqual(r.artist_name, 'ZZZSGS a');
    assert.strictEqual(r.album, 'ZZZSGS al');
    assert.strictEqual(r.release_year, 1999);
    assert.strictEqual(r.link, 'https://a.example/x');
    assert.strictEqual(r.note, 'ZZZSGS note');
  } finally { await c.query('ROLLBACK'); c.release(); }
});

test('insertSuggestion uses parameters, so quotes and SQL text are stored as plain text', async () => {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const evil = "ZZZSGS'); DROP TABLE visitor_suggestions; --";
    await store.insertSuggestion(c, value({ note: evil }));
    const r = (await c.query(`SELECT note FROM visitor_suggestions WHERE title = 'ZZZSGS t'`)).rows[0];
    assert.strictEqual(r.note, evil);
  } finally { await c.query('ROLLBACK'); c.release(); }
});

test('targetExists: a live song, a live-song artist, and no others', async () => {
  const a1 = await mkArtist('ZZZSGS Live Artist');
  const liveSong = await mkSong({ title: 'ZZZSGS live', artistId: a1 });
  const a2 = await mkArtist('ZZZSGS Hidden Artist');
  const hiddenSong = await mkSong({ title: 'ZZZSGS hidden', published: false, artistId: a2 });
  const pending = await mkSong({ title: 'ZZZSGS pending', status: 'pending', published: false });

  assert.strictEqual(await store.targetExists(pool, value({ kind: 'broken_link', song_id: liveSong })), true);
  assert.strictEqual(await store.targetExists(pool, value({ kind: 'broken_link', song_id: hiddenSong })), false);
  assert.strictEqual(await store.targetExists(pool, value({ kind: 'song_details', song_id: pending })), false);
  assert.strictEqual(await store.targetExists(pool, value({ kind: 'song_details', song_id: 2147483000 })), false);
  assert.strictEqual(await store.targetExists(pool, value({ kind: 'artist_details', artist_id: a1 })), true);
  assert.strictEqual(await store.targetExists(pool, value({ kind: 'vegan_stance', artist_id: a2 })), false);
  assert.strictEqual(await store.targetExists(pool, value({ kind: 'vegan_stance', artist_id: 2147483000 })), false);
  assert.strictEqual(await store.targetExists(pool, value({ kind: 'new_song' })), true, 'a new song needs no target');
  assert.strictEqual(await store.targetExists(pool, value({ kind: 'broken_link', song_id: liveSong, artist_id: a1 })), false, 'both ids is wrong');
  assert.strictEqual(await store.targetExists(pool, value({ kind: 'broken_link' })), false, 'a song kind with no id');
});

test('findExistingSong finds exact, remaster and literal-percent titles, and null otherwise', async () => {
  const a = await mkArtist('ZZZSGS Match Band');
  const exact = await mkSong({ title: 'ZZZSGS Exact Song', artistId: a });
  const rem = await mkSong({ title: 'ZZZSGS Other Song - 2011 Remaster', artistId: a });
  assert.strictEqual(await store.findExistingSong(pool, 'ZZZSGS Exact Song', 'zzzsgs match band'), exact);
  assert.strictEqual(await store.findExistingSong(pool, 'ZZZSGS Other Song', 'ZZZSGS Match Band'), rem);
  assert.strictEqual(await store.findExistingSong(pool, 'ZZZSGS No Such Song', 'ZZZSGS Match Band'), null);
  assert.strictEqual(await store.findExistingSong(pool, 'ZZZSGS Exact Song', 'ZZZSGS Someone Else'), null);
  assert.strictEqual(await store.findExistingSong(pool, '%', 'ZZZSGS Match Band'), null, 'a percent sign is literal');
  assert.strictEqual(await store.findExistingSong(pool, 'ZZZSGS _xact Song', 'ZZZSGS Match Band'), null, 'an underscore is literal');
});
