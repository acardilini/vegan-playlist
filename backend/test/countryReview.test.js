const { test, before, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { tierOf, TIERS, countryQueue, countryCounts } = require('../services/artistEnrichment');
const { COUNTRY_CHOICES } = require('../utils/countryNames');

// Fixture sentinel for this file: ZZZCTQ (artist names, song titles). Proposal rows cascade from the sentinel artists.
// The live database holds real rows, so every assertion looks only at the sentinel rows (by name) or at a delta.
const MB1 = '11111111-aaaa-4bbb-8ccc-000000000001';
const MB2 = '11111111-aaaa-4bbb-8ccc-000000000002';

async function mkArtist(name, country = null) {
  return (await pool.query(`INSERT INTO artists (name, data_source, country, country_source) VALUES ($1,'manual',$2,$3) RETURNING id`,
    [name, country, country && country.trim() ? 'Added by curator' : null])).rows[0].id;
}
async function mkProposal(artistId, p = {}) {
  await pool.query(
    `INSERT INTO artist_enrichment_proposals (artist_id, proposed_musicbrainz_id, mbid_match_method, mbid_confidence,
       proposed_country, country_source, country_confidence, field_conflicts, layers_completed, review_status, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'{}','pending',CURRENT_TIMESTAMP)`,
    [artistId, p.mbid || null, p.mbid ? 'MB_SPOTIFY_URL' : null, p.mbid ? 'EXACT_ID' : null,
     p.country || null, p.source || null, p.confidence || null, p.conflicts === undefined ? null : JSON.stringify(p.conflicts)]);
}
async function mkSong(artistId, title, { status = 'included', published = true } = {}) {
  const id = (await pool.query(`INSERT INTO songs (title, status, published, data_source) VALUES ($1,$2,$3,'manual') RETURNING id`,
    [title, status, published])).rows[0].id;
  await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [id, artistId]);
  return id;
}
async function clean() {
  await pool.query(`DELETE FROM song_artists WHERE song_id IN (SELECT id FROM songs WHERE title LIKE 'ZZZCTQ%')`);
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZCTQ%'`);
  await pool.query(`DELETE FROM artists WHERE name LIKE 'ZZZCTQ%'`);
}
// A live artist with an optional proposal; returns the id.
async function live(name, proposal, { country = null, songs = 1 } = {}) {
  const id = await mkArtist(name, country);
  if (proposal) await mkProposal(id, proposal);
  for (let i = 0; i < songs; i++) await mkSong(id, `${name} song ${i}`);
  return id;
}
const rowsOf = async (tier) => (await countryQueue(pool, { tier })).rows.filter((r) => r.name.startsWith('ZZZCTQ'));
const find = (rows, name) => rows.find((r) => r.name === name);

before(clean);
after(async () => { await clean(); await pool.end(); });

test('TIERS lists the five tiers in tab order', () => {
  assert.deepEqual(TIERS, ['exact', 'likely', 'guess', 'conflict', 'none']);
});

test('tierOf classifies a proposal', () => {
  const t = (o) => tierOf({ proposed: 'Germany', source: 'MusicBrainz', confidence: 'EXACT_ID', wrongId: false, shared: false, ...o });
  assert.equal(t({}), 'exact');
  assert.equal(t({ source: 'Wikidata' }), 'exact');
  assert.equal(t({ shared: true }), 'likely');
  assert.equal(t({ wrongId: true }), 'likely');
  assert.equal(t({ source: 'Wikidata', shared: true }), 'likely');
  assert.equal(t({ confidence: 'HIGH' }), 'likely');
  assert.equal(t({ confidence: 'MEDIUM' }), 'likely');
  assert.equal(t({ source: 'Wikidata', confidence: 'MEDIUM' }), 'likely');
  assert.equal(t({ source: 'Bandcamp', confidence: 'MEDIUM' }), 'likely');
  assert.equal(t({ source: 'Bandcamp', confidence: 'EXACT_ID' }), 'likely');
  assert.equal(t({ source: 'Gemini Web Search', confidence: 'MEDIUM' }), 'guess');
  assert.equal(t({ source: 'Gemini Web Search', confidence: 'EXACT_ID' }), 'guess');
  assert.equal(t({ confidence: 'CONFLICT' }), 'conflict');
  assert.equal(t({ source: 'Gemini Web Search', confidence: 'CONFLICT' }), 'conflict');
  assert.equal(t({ proposed: null }), 'none');
  assert.equal(t({ proposed: null, confidence: 'CONFLICT' }), 'none');
  assert.equal(t({ source: 'Some Blog', confidence: 'EXACT_ID' }), 'none');
  assert.equal(t({ source: null }), 'none');
  assert.equal(t({ confidence: null }), 'likely');
  assert.equal(t({ confidence: undefined }), 'likely');
});

test('an exact MusicBrainz proposal lists in the exact tier with its proposal fields', async () => {
  await clean();
  const id = await live('ZZZCTQ Exact', { country: 'Germany', source: 'MusicBrainz', confidence: 'EXACT_ID' });
  const row = find(await rowsOf('exact'), 'ZZZCTQ Exact');
  assert.deepEqual(row, { id, name: 'ZZZCTQ Exact', live_songs: 1, proposed: 'Germany', source: 'MusicBrainz', confidence: 'EXACT_ID', flagged: false });
  await clean();
});

test('a shared id sends an exact proposal to likely, flagged', async () => {
  await clean();
  const p = { country: 'Germany', source: 'MusicBrainz', confidence: 'EXACT_ID', mbid: MB1 };
  await live('ZZZCTQ Shared A', p);
  await live('ZZZCTQ Shared B', p);
  assert.equal(find(await rowsOf('exact'), 'ZZZCTQ Shared A'), undefined);
  for (const n of ['ZZZCTQ Shared A', 'ZZZCTQ Shared B']) {
    const row = find(await rowsOf('likely'), n);
    assert.ok(row, n);
    assert.equal(row.flagged, true);
  }
  await clean();
});

test('a wrong-id verdict sends an exact proposal to likely, flagged', async () => {
  await clean();
  await live('ZZZCTQ Wrong', { country: 'Germany', source: 'MusicBrainz', confidence: 'EXACT_ID', mbid: MB2,
    conflicts: { l4c2_resolution: { status: 'WRONG_MBID_IDENTITY_CORRECTED' } } });
  assert.equal(find(await rowsOf('exact'), 'ZZZCTQ Wrong'), undefined);
  const row = find(await rowsOf('likely'), 'ZZZCTQ Wrong');
  assert.ok(row);
  assert.equal(row.flagged, true);
  await clean();
});

test('guess, conflict and none rows land in their tiers', async () => {
  await clean();
  await live('ZZZCTQ Gem', { country: 'France', source: 'Gemini Web Search', confidence: 'MEDIUM' });
  await live('ZZZCTQ Con', { country: 'France', source: 'MusicBrainz', confidence: 'CONFLICT' });
  await live('ZZZCTQ NoProp', null);
  await live('ZZZCTQ NoCountry', { source: 'MusicBrainz' });
  await live('ZZZCTQ BlogSrc', { country: 'France', source: 'Some Blog', confidence: 'HIGH' });
  const gem = find(await rowsOf('guess'), 'ZZZCTQ Gem');
  assert.equal(gem.proposed, 'France');
  assert.equal(gem.flagged, false);
  const con = find(await rowsOf('conflict'), 'ZZZCTQ Con');
  assert.equal(con.flagged, true);
  const none = await rowsOf('none');
  const noProp = find(none, 'ZZZCTQ NoProp');
  assert.deepEqual([noProp.proposed, noProp.source, noProp.confidence, noProp.flagged], [null, null, null, false]);
  assert.ok(find(none, 'ZZZCTQ NoCountry'));
  assert.ok(find(none, 'ZZZCTQ BlogSrc'));
  await clean();
});

test('a proposal that is not a standard name comes back as proposed null in its tier', async () => {
  await clean();
  await live('ZZZCTQ Gbr', { country: 'GBR', source: 'MusicBrainz', confidence: 'EXACT_ID' });
  const row = find(await rowsOf('exact'), 'ZZZCTQ Gbr');
  assert.ok(row);
  assert.equal(row.proposed, null);
  assert.equal(row.source, 'MusicBrainz');
  await clean();
});

test('only live artists with no stored country are listed; a blank country counts as none', async () => {
  await clean();
  const p = { country: 'Germany', source: 'MusicBrainz', confidence: 'EXACT_ID' };
  await live('ZZZCTQ Stored', p, { country: 'Italy' });
  await live('ZZZCTQ Blank', p, { country: '  ' });
  const pend = await mkArtist('ZZZCTQ Pending'); await mkProposal(pend, p); await mkSong(pend, 'ZZZCTQ Pending song', { status: 'pending', published: false });
  const unpub = await mkArtist('ZZZCTQ Unpub'); await mkProposal(unpub, p); await mkSong(unpub, 'ZZZCTQ Unpub song', { published: false });
  const nosong = await mkArtist('ZZZCTQ NoSong'); await mkProposal(nosong, p);
  const names = new Set();
  for (const t of TIERS) for (const r of await rowsOf(t)) names.add(r.name);
  assert.deepEqual([...names], ['ZZZCTQ Blank']);
  await clean();
});

test('rows sort by live songs, then name', async () => {
  await clean();
  const p = { country: 'Germany', source: 'MusicBrainz', confidence: 'EXACT_ID' };
  await live('ZZZCTQ b two', p, { songs: 2 });
  await live('ZZZCTQ a two', p, { songs: 2 });
  await live('ZZZCTQ c three', p, { songs: 3 });
  await live('ZZZCTQ d one', p, { songs: 1 });
  assert.deepEqual((await rowsOf('exact')).map((r) => r.name), ['ZZZCTQ c three', 'ZZZCTQ a two', 'ZZZCTQ b two', 'ZZZCTQ d one']);
  await clean();
});

test('countryCounts rises by exactly the rows added to each tier, and total is the sum', async () => {
  await clean();
  const before = await countryCounts(pool);
  const mb = { source: 'MusicBrainz', confidence: 'EXACT_ID' };
  await live('ZZZCTQ C1', { country: 'Germany', ...mb });
  await live('ZZZCTQ C2', { country: 'Germany', ...mb });
  await live('ZZZCTQ C3', { country: 'Germany', source: 'Bandcamp', confidence: 'MEDIUM' });
  await live('ZZZCTQ C4', { country: 'France', source: 'Gemini Web Search', confidence: 'MEDIUM' });
  await live('ZZZCTQ C5', { country: 'France', source: 'MusicBrainz', confidence: 'CONFLICT' });
  await live('ZZZCTQ C6', null);
  const after = await countryCounts(pool);
  assert.deepEqual(Object.keys(after).sort(), ['conflict', 'exact', 'guess', 'likely', 'none', 'total']);
  const delta = Object.fromEntries(Object.keys(after).map((k) => [k, after[k] - before[k]]));
  assert.deepEqual(delta, { exact: 2, likely: 1, guess: 1, conflict: 1, none: 1, total: 6 });
  assert.equal(after.total, TIERS.reduce((n, t) => n + after[t], 0));
  const q = await countryQueue(pool, { tier: 'exact' });
  assert.equal(q.counts.exact, after.exact);
  await clean();
});

test('a row carries only the allow-listed keys, and the result carries the country list', async () => {
  await clean();
  await live('ZZZCTQ Keys', { country: 'Germany', source: 'MusicBrainz', confidence: 'EXACT_ID' });
  const q = await countryQueue(pool, { tier: 'exact' });
  const row = find(q.rows, 'ZZZCTQ Keys');
  assert.deepEqual(Object.keys(row).sort(), ['confidence', 'flagged', 'id', 'live_songs', 'name', 'proposed', 'source']);
  assert.deepEqual(q.countries, COUNTRY_CHOICES);
  assert.equal(q.countries[0], 'International');
  assert.equal(q.tier, 'exact');
  await clean();
});

test('an unknown tier answers the exact tier', async () => {
  await clean();
  await live('ZZZCTQ Fallback', { country: 'Germany', source: 'MusicBrainz', confidence: 'EXACT_ID' });
  for (const bad of ['bogus', undefined, null, 5, '__proto__']) {
    const q = await countryQueue(pool, { tier: bad });
    assert.equal(q.tier, 'exact');
    assert.ok(find(q.rows, 'ZZZCTQ Fallback'));
  }
  assert.equal((await countryQueue(pool)).tier, 'exact');
  await clean();
});
