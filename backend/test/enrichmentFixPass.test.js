const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const svc = require('../services/artistEnrichment');

// Fixture sentinel for this file: ZZZENF. Proposal rows cascade from the sentinel artists.
async function mkArtist(name) {
  return (await pool.query(`INSERT INTO artists (name, data_source) VALUES ($1,'manual') RETURNING id`, [name])).rows[0].id;
}
async function mkProposal(artistId, p = {}) {
  await pool.query(
    `INSERT INTO artist_enrichment_proposals (artist_id, proposed_country, country_source, country_confidence,
       proposed_formed_year, formed_source, formed_confidence, proposed_first_release_year, first_release_source, first_release_confidence,
       proposed_bio, bio_grounded, field_conflicts, layers_completed, review_status, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'{}','pending',TIMESTAMP '2026-01-01 00:00:00')`,
    [artistId, p.country || null, p.country ? 'Gemini Web Search' : null, p.country_confidence || null,
     p.formed || null, p.formed ? 'Gemini Web Search' : null, p.formed ? 'HIGH' : null,
     p.first || null, p.first ? 'Gemini Web Search' : null, p.first ? 'MEDIUM' : null,
     p.bio || null, p.grounded === undefined ? null : p.grounded,
     p.conflicts === undefined ? null : JSON.stringify(p.conflicts)]);
}
async function clean() { await pool.query(`DELETE FROM artists WHERE name LIKE 'ZZZENF%'`); }
test('pre-clean leftovers from a crashed run', clean);
after(async () => { await clean(); await pool.end(); });
const artistRow = async (id) => (await pool.query(`SELECT country, formed_year, first_release_year FROM artists WHERE id = $1`, [id])).rows[0];

test('a fact the analysis flagged in field_conflicts is warned, and Accept all leaves it for the curator', async () => {
  const id = await mkArtist('ZZZENF Conflict');
  await mkProposal(id, { country: 'Norway', country_confidence: 'HIGH', formed: 1995, first: 1996,
    conflicts: { first_release_year: { status: 'CONFLICT', candidates: [] }, l4c2_resolution: { status: 'RESOLVED', rationale: 'x' } } });
  const review = await svc.getReview(pool, id);
  const warned = review.warnings.filter((w) => w.field === 'first_release_year');
  assert.equal(warned.length, 1);
  assert.match(warned[0].text, /conflict|disagree/i);
  assert.ok(!review.warnings.some((w) => w.field === 'country' || w.field === 'l4c2_resolution'));
  const r = await svc.acceptAll(pool, id);
  assert.ok(r.applied.includes('country') && r.applied.includes('formed_year'));
  assert.ok(r.skipped.some((s) => s.field === 'first_release_year' && s.reason === 'warning'));
  const a = await artistRow(id);
  assert.deepEqual([a.country, a.formed_year, a.first_release_year], ['Norway', 1995, null]);
});

test('a fact whose own confidence is CONFLICT is warned and not accepted in bulk even with no field_conflicts entry', async () => {
  const id = await mkArtist('ZZZENF Confidence');
  await mkProposal(id, { country: 'Chile', country_confidence: 'CONFLICT', formed: 2001 });
  const review = await svc.getReview(pool, id);
  assert.equal(review.warnings.filter((w) => w.field === 'country').length, 1);
  const r = await svc.acceptAll(pool, id);
  assert.ok(r.skipped.some((s) => s.field === 'country' && s.reason === 'warning'));
  assert.equal((await artistRow(id)).country, null);
  await svc.acceptField(pool, id, 'country'); // the per-row Accept is still the curator's explicit choice
  assert.equal((await artistRow(id)).country, 'Chile');
});

test('story: a bio the analysis could not ground is flagged; a grounded or unknown one is not', async () => {
  const [bad, good, unknown, none] = [await mkArtist('ZZZENF Bio Bad'), await mkArtist('ZZZENF Bio Good'), await mkArtist('ZZZENF Bio Unknown'), await mkArtist('ZZZENF Bio None')];
  await mkProposal(bad, { bio: 'A short summary.', grounded: false });
  await mkProposal(good, { bio: 'A short summary.', grounded: true });
  await mkProposal(unknown, { bio: 'A short summary.' });
  await mkProposal(none, { grounded: false });
  assert.equal((await svc.getReview(pool, bad)).story.bio_ungrounded, true);
  assert.equal((await svc.getReview(pool, good)).story.bio_ungrounded, false);
  assert.equal((await svc.getReview(pool, unknown)).story.bio_ungrounded, false);
  assert.equal((await svc.getReview(pool, none)).story.bio_ungrounded, false); // no bio offered, nothing to flag
});
