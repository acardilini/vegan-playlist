const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const world = require('../services/world');
const worldAtlas = require('../services/worldAtlas');

// Fixture sentinel for this file: ZZZWLD (artist names, song titles). The pure tests create nothing.
const song = (id, extra = {}) => ({ id, t: `T${id}`, a: 'A', y: 2000, g: 'punk', ha: false, hl: false, bpm: null, lufs: null, avoc: [], tone: null, ...extra });
const credit = (song_id, artist_id, name, country, extra = {}) => ({ song_id, artist_id, name, country, ...extra });
const labels = { genres: { punk: 'Punk' }, avoc: { RAW_SHOUTED: 'Raw shouted' }, tone: { angry: 'Angry' } };
const build = (songs, credits, opts = {}) => world.buildWorld({ songs, labels, credits, atlas: worldAtlas.loadAtlas(), ...opts });

test('a collaboration counts once as a mapped song and once in each of its countries', () => {
  const p = build([song(1)], [credit(1, 10, 'Ann', 'Canada'), credit(1, 11, 'Bob', 'United States')]);
  assert.deepStrictEqual(p.songs[0].aids, [10, 11]);
  assert.deepStrictEqual(p.songs[0].cs, ['124', '840']);
  assert.strictEqual(p.meta.mappedSongs, 1);
  assert.deepStrictEqual(p.meta.placedByCountry['124'], { songs: 1, artists: 1 });
  assert.deepStrictEqual(p.meta.placedByCountry['840'], { songs: 1, artists: 1 });
});

test('International, blank and unknown countries are not placed; USA resolves', () => {
  const p = build([song(1), song(2), song(3)], [
    credit(1, 10, 'Ann', 'International'), credit(2, 11, 'Bob', ''), credit(3, 12, 'Cy', 'USA')]);
  assert.deepStrictEqual(p.artists.map(a => a.c), [null, null, '840']);
  assert.deepStrictEqual(p.songs.map(s => s.cs), [[], [], ['840']]);
  assert.strictEqual(p.meta.mappedSongs, 1);
  assert.strictEqual(p.meta.unmappedSongs, 2);
  assert.strictEqual(p.meta.mappedArtists, 1);
  assert.strictEqual(p.meta.unmappedArtists, 2);
  assert.strictEqual(p.meta.countryCount, 1);
});

test('meta carries totals, the year range and the atlas stamp', () => {
  const p = build([song(1, { y: 1999 }), song(2, { y: null }), song(3, { y: 2021 })], [credit(1, 10, 'Ann', 'Canada')]);
  assert.strictEqual(p.meta.totalSongs, 3);
  assert.strictEqual(p.meta.totalArtists, 1);
  assert.deepStrictEqual(p.meta.yearRange, [1999, 2021]);
  assert.strictEqual(p.meta.atlasGenerated, worldAtlas.loadAtlas().generated_at);
});

test('labels carry genres, vocals and tones; stance is absent while the gate is off', () => {
  const p = build([song(1)], [credit(1, 10, 'Ann', 'Canada', { stance: 'EXPLICIT_VEGAN_BAND' })]);
  assert.deepStrictEqual(Object.keys(p.labels).sort(), ['genres', 'tones', 'vocals']);
  assert.ok(!('st' in p.artists[0]));
  assert.ok(!JSON.stringify(p).includes('EXPLICIT_VEGAN_BAND'));
});

test('with the stance gate on, artists carry their stance and labels list them', () => {
  const p = build([song(1)], [credit(1, 10, 'Ann', 'Canada', { stance: 'EXPLICIT_VEGAN_BAND' })], { stance: true });
  assert.strictEqual(p.artists[0].st, 'EXPLICIT_VEGAN_BAND');
  assert.ok(p.labels.stances.EXPLICIT_VEGAN_BAND);
});

test('the payload carries no private text', () => {
  const p = build([song(1)], [credit(1, 10, 'Ann', 'Canada')]);
  const text = JSON.stringify(p).toLowerCase();
  for (const k of ['proposed', 'evidence', 'lyric_summary', 'sonic_evidence']) assert.ok(!text.includes(k), k);
  assert.deepStrictEqual(Object.keys(p).sort(), ['artists', 'cartograms', 'geo', 'labels', 'meta', 'songs']);
});

// A country the atlas holds an outline for but no hexes (the atlas's own zero-song nations).
const NO_HEX = worldAtlas.countries().find(c => !worldAtlas.packs().songs.active[c.id] && !worldAtlas.packs().artists.active[c.id]);

test('atlasDrift lists countries whose live count differs from the hexes, sorted by the gap', () => {
  const atlas = worldAtlas.loadAtlas();
  const usHexes = atlas.hex_atlas.songs.active['840'].hexes.length;
  const payload = {
    meta: { placedByCountry: { '840': { songs: usHexes - 5, artists: atlas.hex_atlas.artists.active['840'].hexes.length }, [NO_HEX.id]: { songs: 8, artists: 3 } } },
    cartograms: worldAtlas.packs(atlas),
    geo: { countries: worldAtlas.countries(atlas).map(c => ({ id: c.id, name: c.name })) },
  };
  const drift = world.atlasDrift(payload).filter(r => r.id === '840' || r.id === NO_HEX.id);
  assert.deepStrictEqual(drift.find(r => r.id === NO_HEX.id && r.mode === 'songs'), { id: NO_HEX.id, name: NO_HEX.name, mode: 'songs', live: 8, hexes: 0 });
  assert.deepStrictEqual(drift.find(r => r.id === '840' && r.mode === 'songs'), { id: '840', name: 'United States', mode: 'songs', live: usHexes - 5, hexes: usHexes });
  assert.ok(!drift.find(r => r.id === '840' && r.mode === 'artists'));
  const all = world.atlasDrift(payload);
  for (let i = 1; i < all.length; i += 1) assert.ok(Math.abs(all[i - 1].live - all[i - 1].hexes) >= Math.abs(all[i].live - all[i].hexes));
});

test('atlasDrift is empty when every count matches', () => {
  const atlas = worldAtlas.loadAtlas();
  const placedByCountry = {};
  for (const [id, info] of Object.entries(atlas.hex_atlas.songs.active)) placedByCountry[id] = { songs: info.hexes.length, artists: atlas.hex_atlas.artists.active[id] ? atlas.hex_atlas.artists.active[id].hexes.length : 0 };
  for (const [id, info] of Object.entries(atlas.hex_atlas.artists.active)) if (!placedByCountry[id]) placedByCountry[id] = { songs: 0, artists: info.hexes.length };
  const payload = { meta: { placedByCountry }, cartograms: worldAtlas.packs(atlas), geo: { countries: [] } };
  assert.deepStrictEqual(world.atlasDrift(payload), []);
});

test('meta.atlasDrift counts distinct countries out of step', () => {
  const p = build([song(1)], [credit(1, 10, 'Ann', NO_HEX.name)]);
  const ids = new Set(world.atlasDrift(p).map(r => r.id));
  assert.strictEqual(p.meta.atlasDrift, ids.size);
  assert.ok(ids.has(NO_HEX.id));
});

// ---- database ----
async function clean() {
  await pool.query(`DELETE FROM song_artists WHERE song_id IN (SELECT id FROM songs WHERE title LIKE 'ZZZWLD%')`);
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZWLD%'`);
  await pool.query(`DELETE FROM artists WHERE name LIKE 'ZZZWLD%'`);
}
before(clean);
beforeEach(() => world._clearCache());
after(async () => { await clean(); await pool.end(); });

async function mkSong(title, artists, { status = 'included', published = true } = {}) {
  const id = (await pool.query(`INSERT INTO songs (title, status, published, data_source) VALUES ($1,$2,$3,'manual') RETURNING id`, [title, status, published])).rows[0].id;
  for (const a of artists) await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [id, a]);
  return id;
}
async function mkArtist(name, country) {
  return (await pool.query(`INSERT INTO artists (name, data_source, country) VALUES ($1,'manual',$2) RETURNING id`, [name, country])).rows[0].id;
}

test('the live payload places a live song on its artist country and skips unpublished songs', async () => {
  await clean();
  const a = await mkArtist('ZZZWLD Ann', 'Canada');
  const hidden = await mkArtist('ZZZWLD Hidden', 'Canada');
  const liveSong = await mkSong('ZZZWLD live', [a]);
  const draft = await mkSong('ZZZWLD draft', [hidden], { status: 'pending', published: false });
  const p = await world.getWorldPayload(pool, { log: () => {} });
  const s = p.songs.find(x => x.id === liveSong);
  assert.deepStrictEqual(s.cs, ['124']);
  assert.deepStrictEqual(s.aids, [a]);
  assert.ok(!p.songs.find(x => x.id === draft));
  assert.ok(!p.artists.find(x => x.id === hidden));
  assert.strictEqual(p.artists.find(x => x.id === a).c, '124');
  assert.ok(!('st' in p.artists.find(x => x.id === a)));
});

test('the route answers a fixed error and no message when the build fails', async () => {
  const express = require('express');
  const original = world.getWorldPayload;
  world.getWorldPayload = async () => { throw new Error('secret detail'); };
  const quietErr = console.error;
  console.error = () => {};
  const app = express();
  app.use('/api/analytics', require('../routes/analytics'));
  const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  try {
    const r = await fetch(`http://127.0.0.1:${server.address().port}/api/analytics/world`);
    assert.strictEqual(r.status, 500);
    const text = await r.text();
    assert.deepStrictEqual(JSON.parse(text), { error: 'Failed to load the world map' });
    assert.ok(!text.includes('secret'));
  } finally {
    world.getWorldPayload = original;
    console.error = quietErr;
    await new Promise(r => server.close(r));
  }
});

test('the payload is cached for 60 s', async () => {
  const one = await world.getWorldPayload(pool, { log: () => {} });
  const two = await world.getWorldPayload(pool, { log: () => {} });
  assert.strictEqual(one, two);
});
