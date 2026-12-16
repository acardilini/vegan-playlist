const { test, before, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { saveCountries, MAX_COUNTRY_SAVES } = require('../services/artistEnrichment');

// Fixture sentinel for this file: ZZZCTS (artist names, song titles). Proposal and review rows cascade from the artists.
const MBID = '22222222-aaaa-4bbb-8ccc-000000000001';

async function mkArtist(name, country = null) {
  return (await pool.query(`INSERT INTO artists (name, data_source, country, country_source) VALUES ($1,'manual',$2,$3) RETURNING id`,
    [name, country, country ? 'Added by curator' : null])).rows[0].id;
}
async function mkProposal(artistId, p = {}) {
  await pool.query(
    `INSERT INTO artist_enrichment_proposals (artist_id, proposed_musicbrainz_id, mbid_match_method, mbid_confidence,
       proposed_country, country_source, country_confidence, layers_completed, review_status, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'{}','pending',CURRENT_TIMESTAMP)`,
    [artistId, p.mbid || null, p.mbid ? 'MB_SPOTIFY_URL' : null, p.mbid ? 'EXACT_ID' : null,
     p.country || null, p.source || null, p.confidence || null]);
}
async function mkSong(artistId, title, { status = 'included', published = true } = {}) {
  const id = (await pool.query(`INSERT INTO songs (title, status, published, data_source) VALUES ($1,$2,$3,'manual') RETURNING id`,
    [title, status, published])).rows[0].id;
  await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [id, artistId]);
}
async function clean() {
  await pool.query(`DELETE FROM song_artists WHERE song_id IN (SELECT id FROM songs WHERE title LIKE 'ZZZCTS%')`);
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZCTS%'`);
  await pool.query(`DELETE FROM artists WHERE name LIKE 'ZZZCTS%'`);
}
// A live artist with no country and an optional proposal.
async function live(name, proposal, country = null) {
  const id = await mkArtist(name, country);
  if (proposal) await mkProposal(id, proposal);
  await mkSong(id, `${name} song`);
  return id;
}
const stored = async (id) => (await pool.query(`SELECT country, country_source, musicbrainz_id FROM artists WHERE id = $1`, [id])).rows[0];
const FR = { country: 'France', source: 'MusicBrainz', confidence: 'EXACT_ID' };

before(clean);
after(async () => { await clean(); await pool.end(); });

test('saving the proposal as it is keeps the proposal source', async () => {
  await clean();
  const id = await live('ZZZCTS A', FR);
  const r = await saveCountries(pool, [{ artistId: id, country: 'France' }]);
  assert.deepEqual(r, { saved: 1, skipped: [] });
  const a = await stored(id);
  assert.equal(a.country, 'France');
  assert.equal(a.country_source, 'MusicBrainz');
  await clean();
});

test('an item with no country uses the proposal', async () => {
  await clean();
  const id = await live('ZZZCTS B', FR);
  assert.equal((await saveCountries(pool, [{ artistId: id }])).saved, 1);
  assert.equal((await stored(id)).country, 'France');
  await clean();
});

test('a country that differs from the proposal is saved as Added by curator', async () => {
  await clean();
  const id = await live('ZZZCTS C', FR);
  assert.equal((await saveCountries(pool, [{ artistId: id, country: 'Spain' }])).saved, 1);
  const a = await stored(id);
  assert.deepEqual([a.country, a.country_source], ['Spain', 'Added by curator']);
  await clean();
});

test('a Gemini proposal accepted unchanged keeps its source', async () => {
  await clean();
  const id = await live('ZZZCTS D', { country: 'France', source: 'Gemini Web Search', confidence: 'MEDIUM' });
  assert.equal((await saveCountries(pool, [{ artistId: id, country: 'France' }])).saved, 1);
  assert.equal((await stored(id)).country_source, 'Gemini Web Search');
  await clean();
});

test('a name that is not on the list is skipped and nothing is written', async () => {
  await clean();
  const id = await live('ZZZCTS E', FR);
  for (const bad of ['USA', 'france', 'Narnia', 5]) {
    const r = await saveCountries(pool, [{ artistId: id, country: bad }]);
    assert.deepEqual(r, { saved: 0, skipped: [{ artistId: id, reason: 'bad_name' }] }, String(bad));
  }
  assert.equal((await stored(id)).country, null);
  await clean();
});

test('no proposal and no country is skipped no_country; an unlisted proposal needs a picked country', async () => {
  await clean();
  const none = await live('ZZZCTS F1', null);
  assert.deepEqual((await saveCountries(pool, [{ artistId: none }])).skipped, [{ artistId: none, reason: 'no_country' }]);
  const gbr = await live('ZZZCTS F2', { country: 'GBR', source: 'MusicBrainz', confidence: 'EXACT_ID' });
  assert.deepEqual((await saveCountries(pool, [{ artistId: gbr }])).skipped, [{ artistId: gbr, reason: 'bad_name' }]);
  assert.equal((await stored(gbr)).country, null);
  assert.equal((await saveCountries(pool, [{ artistId: gbr, country: 'United Kingdom' }])).saved, 1);
  const a = await stored(gbr);
  assert.deepEqual([a.country, a.country_source], ['United Kingdom', 'Added by curator']);
  await clean();
});

test('an artist that already has a country is never overwritten, and a second save saves nothing', async () => {
  await clean();
  const had = await live('ZZZCTS G1', FR, 'Italy');
  const r = await saveCountries(pool, [{ artistId: had, country: 'France' }]);
  assert.deepEqual(r, { saved: 0, skipped: [{ artistId: had, reason: 'has_country' }] });
  assert.equal((await stored(had)).country, 'Italy');

  const id = await live('ZZZCTS G2', FR);
  assert.equal((await saveCountries(pool, [{ artistId: id }])).saved, 1);
  const again = await saveCountries(pool, [{ artistId: id }]);
  assert.deepEqual(again, { saved: 0, skipped: [{ artistId: id, reason: 'has_country' }] });

  const racer = await live('ZZZCTS G3', FR);
  const both = await Promise.all([saveCountries(pool, [{ artistId: racer }]), saveCountries(pool, [{ artistId: racer, country: 'Spain' }])]);
  assert.equal(both[0].saved + both[1].saved, 1);
  await clean();
});

test('a blank stored country counts as no country', async () => {
  await clean();
  const id = await live('ZZZCTS H0', FR, '  ');
  assert.equal((await saveCountries(pool, [{ artistId: id }])).saved, 1);
  assert.equal((await stored(id)).country, 'France');
  await clean();
});

test('an artist with no live song is skipped not_live; bad ids are skipped not_found', async () => {
  await clean();
  const pend = await mkArtist('ZZZCTS H1'); await mkProposal(pend, FR); await mkSong(pend, 'ZZZCTS H1 song', { status: 'pending', published: false });
  const unpub = await mkArtist('ZZZCTS H2'); await mkProposal(unpub, FR); await mkSong(unpub, 'ZZZCTS H2 song', { published: false });
  const nosong = await mkArtist('ZZZCTS H3'); await mkProposal(nosong, FR);
  const r = await saveCountries(pool, [{ artistId: pend }, { artistId: unpub }, { artistId: nosong }]);
  assert.equal(r.saved, 0);
  assert.deepEqual(r.skipped.map((s) => s.reason), ['not_live', 'not_live', 'not_live']);
  for (const id of [pend, unpub, nosong]) assert.equal((await stored(id)).country, null);

  const bad = [{ artistId: 999999999 }, { artistId: 0 }, { artistId: -3 }, { artistId: 'x' }, { artistId: 1.5 }, { artistId: null },
    { artistId: '12' }, {}, null, 'text', 7];
  const r2 = await saveCountries(pool, bad);
  assert.equal(r2.saved, 0);
  assert.deepEqual(r2.skipped.map((s) => s.reason), bad.map(() => 'not_found'));
  await clean();
});

test('duplicate ids in one request save once', async () => {
  await clean();
  const id = await live('ZZZCTS I0', FR);
  const r = await saveCountries(pool, [{ artistId: id }, { artistId: id }]);
  assert.equal(r.saved, 1);
  assert.deepEqual(r.skipped, [{ artistId: id, reason: 'has_country' }]);
  await clean();
});

test('a non-array, or more than the cap, throws BAD_INPUT before writing', async () => {
  await clean();
  assert.equal(MAX_COUNTRY_SAVES, 300);
  const id = await live('ZZZCTS I1', FR);
  for (const bad of ['x', {}, null, undefined, 5]) {
    await assert.rejects(saveCountries(pool, bad), (e) => e.code === 'BAD_INPUT');
  }
  const items = [{ artistId: id }, ...Array.from({ length: MAX_COUNTRY_SAVES }, () => ({ artistId: 999999999 }))];
  assert.equal(items.length, 301);
  await assert.rejects(saveCountries(pool, items), (e) => e.code === 'BAD_INPUT');
  assert.equal((await stored(id)).country, null);
  assert.equal((await saveCountries(pool, [])).saved, 0);
  await clean();
});

test('a client-supplied source is ignored', async () => {
  await clean();
  const id = await live('ZZZCTS I2', FR);
  const r = await saveCountries(pool, [{ artistId: id, country: 'France', source: 'Some Blog', country_source: 'Wikidata' }]);
  assert.equal(r.saved, 1);
  assert.equal((await stored(id)).country_source, 'MusicBrainz');
  const id2 = await live('ZZZCTS I3', FR);
  await saveCountries(pool, [{ artistId: id2, country: 'Spain', source: 'MusicBrainz', country_source: 'MusicBrainz' }]);
  assert.equal((await stored(id2)).country_source, 'Added by curator');
  await clean();
});

test('saving leaves the identity, the proposal and the review table untouched', async () => {
  await clean();
  const id = await live('ZZZCTS J', { ...FR, mbid: MBID });
  await pool.query(`INSERT INTO artist_enrichment_review (artist_id, match_decision, matched_mbid) VALUES ($1,'rejected',$2)`, [id, MBID]);
  const snap = async () => ({
    proposal: (await pool.query(`SELECT * FROM artist_enrichment_proposals WHERE artist_id = $1`, [id])).rows[0],
    review: (await pool.query(`SELECT * FROM artist_enrichment_review WHERE artist_id = $1`, [id])).rows[0],
  });
  const before = JSON.stringify(await snap());
  assert.equal((await saveCountries(pool, [{ artistId: id }])).saved, 1);
  assert.equal(JSON.stringify(await snap()), before);
  assert.equal((await stored(id)).musicbrainz_id, null);
  await clean();
});

test('International can be saved as the country, only with that exact spelling, and is credited to the curator', async () => {
  await clean();
  const id = await live('ZZZCTS Intl', { country: 'Spain', source: 'Gemini Web Search', confidence: 'MEDIUM' });
  for (const bad of ['international', 'INTERNATIONAL', 'Multiple']) {
    assert.deepEqual((await saveCountries(pool, [{ artistId: id, country: bad }])).skipped, [{ artistId: id, reason: 'bad_name' }], bad);
  }
  assert.equal((await stored(id)).country, null);
  assert.deepEqual(await saveCountries(pool, [{ artistId: id, country: 'International' }]), { saved: 1, skipped: [] });
  const a = await stored(id);
  assert.deepEqual([a.country, a.country_source], ['International', 'Added by curator']);
  await clean();
});
