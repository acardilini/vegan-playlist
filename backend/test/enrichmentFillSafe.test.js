const { test, after } = require('node:test');
const assert = require('node:assert');
const { randomUUID } = require('node:crypto');
const pool = require('../database/db');
const svc = require('../services/artistEnrichment');

// Fixture sentinel for this file: ZZZEFS. Every run is restricted to the sentinel artists through _deps.nameLike, so a test
// can never write to a real artist. Proposal, review and member rows cascade from the sentinel artists.
const NAME = 'ZZZEFS%';
const only = (extra = {}) => ({ ...extra, _deps: { nameLike: NAME, ...(extra._deps || {}) } });

async function mkArtist(name, f = {}) {
  return (await pool.query(
    `INSERT INTO artists (name, data_source, musicbrainz_id, first_release_year, first_release_source)
     VALUES ($1,'manual',$2,$3,$4) RETURNING id`,
    [name, f.musicbrainz_id || null, f.first || null, f.first ? 'Added by curator' : null])).rows[0].id;
}
async function mkProposal(artistId, p = {}) {
  await pool.query(
    `INSERT INTO artist_enrichment_proposals (artist_id, proposed_musicbrainz_id, mbid_match_method, mbid_confidence, artist_type,
       proposed_first_release_year, first_release_source, proposed_members, layers_completed, review_status, updated_at,
       field_conflicts, proposed_bio, proposed_vegan_notes, artist_vegan_stance)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'{}','pending',TIMESTAMP '2026-01-01 00:00:00',$9,$10,$11,$12)`,
    [artistId, p.mbid || null, p.mbid ? 'MB_SPOTIFY_URL' : null, p.mbid ? 'EXACT_ID' : null, p.type || null,
     p.first || null, p.first ? 'MusicBrainz' : null,
     p.members === undefined ? null : JSON.stringify(p.members),
     p.conflicts === undefined ? null : JSON.stringify(p.conflicts), p.bio || null, p.notes || null, p.stance || null]);
}
async function clean() {
  await pool.query(`DELETE FROM artists WHERE name LIKE 'ZZZEFS%'`);
}
test('pre-clean leftovers from a crashed run', clean);
after(async () => { await clean(); await pool.end(); });

const row = async (id) => (await pool.query(
  `SELECT musicbrainz_id, first_release_year, first_release_source, bio, discography_review_notes, vegan_stance FROM artists WHERE id=$1`, [id])).rows[0];
const members = async (id) => (await pool.query(`SELECT name FROM artist_members WHERE artist_id=$1 ORDER BY id`, [id])).rows.map((r) => r.name);
const fillable = async (name, p = {}) => {
  const id = await mkArtist(name, p.artist || {});
  await mkProposal(id, { mbid: randomUUID(), first: 1999, members: [{ name: `${name} Person`, is_current: true, source: 'MusicBrainz' }], ...p.proposal });
  return id;
};

test('a dry run reports what would be filled and writes nothing; dryRun defaults to true', async () => {
  const id = await fillable('ZZZEFS Dry');
  const res = await svc.fillSafe(pool, only());
  assert.equal(res.dryRun, true);
  assert.equal(res.artists, 1);
  assert.equal(res.applied.first_release_year, 1);
  assert.equal(res.applied.match, 1);
  assert.equal(res.members, 1);
  assert.equal(res.failed, 0);
  assert.equal(res.remaining, 0);
  const a = await row(id);
  assert.equal(a.first_release_year, null);
  assert.equal(a.musicbrainz_id, null);
  assert.deepEqual(await members(id), []);
  await pool.query('DELETE FROM artists WHERE id=$1', [id]); // keep later runs about their own artists
});

test('dryRun:false fills the empty year with its source, approves the pre-trusted match and adds the new member', async () => {
  const id = await fillable('ZZZEFS Apply');
  const res = await svc.fillSafe(pool, only({ dryRun: false }));
  assert.equal(res.dryRun, false);
  assert.equal(res.artists, 1);
  assert.equal(res.applied.first_release_year, 1);
  assert.equal(res.members, 1);
  const a = await row(id);
  assert.equal(a.first_release_year, 1999);
  assert.equal(a.first_release_source, 'MusicBrainz');
  assert.ok(a.musicbrainz_id);
  assert.deepEqual(await members(id), ['ZZZEFS Apply Person']);
});

test('a second run applies nothing', async () => {
  const res = await svc.fillSafe(pool, only({ dryRun: false }));
  assert.equal(res.artists, 0);
  assert.equal(res.members, 0);
  assert.deepEqual(res.applied, {});
});

test('a stored value is never replaced', async () => {
  const id = await fillable('ZZZEFS Stored', { artist: { first: 2001 }, proposal: { members: [] } });
  const res = await svc.fillSafe(pool, only({ dryRun: false }));
  assert.equal((await row(id)).first_release_year, 2001);
  assert.equal(res.applied.first_release_year || 0, 0);
});

test('a shared id or a second-pass wrong-identity verdict is never approved and its rows are skipped', async () => {
  const mb = randomUUID();
  const a = await mkArtist('ZZZEFS Twin A'); await mkProposal(a, { mbid: mb, first: 1990 });
  const b = await mkArtist('ZZZEFS Twin B'); await mkProposal(b, { mbid: mb, first: 1991 });
  const w = await mkArtist('ZZZEFS Wrong'); await mkProposal(w, { mbid: randomUUID(), first: 1992, conflicts: { l4c2_resolution: { status: 'WRONG_MBID_IDENTITY_CORRECTED' } } });
  const res = await svc.fillSafe(pool, only({ dryRun: false }));
  for (const id of [a, b, w]) {
    const r = await row(id);
    assert.equal(r.musicbrainz_id, null);
    assert.equal(r.first_release_year, null);
  }
  assert.equal(res.artists, 0);
});

test('the story fields are never written', async () => {
  const id = await fillable('ZZZEFS Story', { proposal: { bio: 'A bio', notes: 'Some notes', stance: 'ACTIVIST' } });
  await svc.fillSafe(pool, only({ dryRun: false }));
  const a = await row(id);
  assert.ok(a.first_release_year === 1999);
  assert.equal(a.bio, null);
  assert.equal(a.discography_review_notes, null);
  assert.equal(a.vegan_stance, null);
});

test('one artist that fails is counted and the others still run', async () => {
  const bad = await fillable('ZZZEFS Fail A');
  const good = await fillable('ZZZEFS Fail B');
  const res = await svc.fillSafe(pool, only({ dryRun: false, _deps: { acceptAll: async (db, id) => { if (id === bad) throw new Error('boom'); return svc.acceptAll(db, id); } } }));
  assert.equal(res.failed, 1);
  assert.equal(res.artists, 2);
  assert.equal((await row(good)).first_release_year, 1999);
  assert.equal((await row(bad)).first_release_year, null);
  await pool.query('DELETE FROM artists WHERE id=$1', [bad]); // it stays fillable; keep later tests about their own artists
});

test('limit is clamped to 1..100 and remaining counts the fillable artists beyond it', async () => {
  for (const n of ['A', 'B', 'C']) await fillable(`ZZZEFS Lim ${n}`);
  const zero = await svc.fillSafe(pool, only({ limit: 0 }));
  assert.equal(zero.artists, 1);
  assert.equal(zero.remaining, 2);
  const huge = await svc.fillSafe(pool, only({ limit: 1000 }));
  assert.ok(huge.artists >= 3);
  assert.equal(huge.remaining, 0);
  const two = await svc.fillSafe(pool, only({ limit: 2 }));
  assert.equal(two.artists, 2);
  assert.equal(two.remaining, huge.artists - 2);
});

test('a dry run predicts what the real run applies', async () => {
  await fillable('ZZZEFS Parity A');
  await fillable('ZZZEFS Parity B', { proposal: { members: [] } });
  const dry = await svc.fillSafe(pool, only());
  const real = await svc.fillSafe(pool, only({ dryRun: false }));
  assert.deepEqual(real.applied, dry.applied);
  assert.equal(real.members, dry.members);
  assert.equal(real.artists, dry.artists);
});
