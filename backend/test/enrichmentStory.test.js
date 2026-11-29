const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const svc = require('../services/artistEnrichment');
const artists = require('../services/artists');

// Fixture sentinel for this file: ZZZENS. Proposal and review rows cascade from the sentinel artists.
async function mkArtist(name, f = {}) {
  return (await pool.query(`INSERT INTO artists (name, data_source, bio, vegan_advocacy_notes, vegan_stance) VALUES ($1,'manual',$2,$3,$4) RETURNING id`,
    [name, f.bio || null, f.notes || null, f.stance || null])).rows[0].id;
}
async function mkStory(artistId, p = {}) {
  await pool.query(
    `INSERT INTO artist_enrichment_proposals (artist_id, layers_completed, review_status, updated_at, proposed_bio, proposed_vegan_notes,
       artist_vegan_stance, advocacy_confidence, evidence_snippets, evidence_urls)
     VALUES ($1,'{}','pending',CURRENT_TIMESTAMP,$2,$3,$4,$5,$6,$7)`,
    [artistId, p.bio || null, p.notes || null, p.stance || null, p.confidence || null,
     p.snippets === undefined ? null : JSON.stringify(p.snippets), p.urls === undefined ? null : p.urls]);
}
async function clean() { await pool.query(`DELETE FROM artists WHERE name LIKE 'ZZZENS%'`); }
test('pre-clean leftovers from a crashed run', clean);
after(async () => { await clean(); await pool.end(); });

// ---- cleanEvidence (pure) ----
test('cleanEvidence keeps only real http(s) sources: drops javascript:, ftp: and the placeholder link, dedupes', () => {
  const rows = svc.cleanEvidence(
    [{ url: 'https://a.example/x', claim: 'c1', snippet: 's1' }, { url: 'javascript:alert(1)', claim: 'bad' }, { url: 'ftp://a.example/f' },
      { url: 'https://www.youtube.com/watch?v=placeholder_from_search', claim: 'fake' }, { url: 'https://a.example/x', claim: 'dup' }],
    ['https://a.example/x', 'https://b.example/y']);
  assert.deepEqual(rows, [{ url: 'https://a.example/x', claim: 'c1', snippet: 's1' }, { url: 'https://b.example/y', claim: null, snippet: null }]);
});

test('cleanEvidence trims long text, caps the rows at 20 and never throws on malformed input', () => {
  const long = svc.cleanEvidence([{ url: 'https://a.example/x', claim: 'c'.repeat(1000), snippet: 's'.repeat(1000) }], []);
  assert.equal(long[0].claim.length, 400);
  assert.equal(long[0].snippet.length, 600);
  const many = svc.cleanEvidence(Array.from({ length: 30 }, (_, i) => ({ url: `https://a.example/${i}`, claim: 'c', snippet: 's' })), []);
  assert.equal(many.length, 20);
  assert.deepEqual(svc.cleanEvidence(null, undefined), []);
  assert.deepEqual(svc.cleanEvidence('x', 5), []);
  assert.deepEqual(svc.cleanEvidence([null, 3, { url: 5 }], []), []);
});

// ---- buildStory (pure) ----
const proposal = (o = {}) => ({ proposed_bio: null, proposed_vegan_notes: null, artist_vegan_stance: null, advocacy_confidence: null, evidence_snippets: null, evidence_urls: null, ...o });
const stored = (o = {}) => ({ bio: null, vegan_advocacy_notes: null, vegan_stance: null, ...o });

test('buildStory offers a staged text only when it is non-empty and differs from the stored one', () => {
  assert.equal(svc.buildStory(proposal({ proposed_bio: 'A band.' }), stored()).bio, 'A band.');
  assert.equal(svc.buildStory(proposal({ proposed_bio: '  A band.  ' }), stored({ bio: 'A band.' })).bio, null); // equal ignoring whitespace
  assert.equal(svc.buildStory(proposal({ proposed_bio: '   ' }), stored()).bio, null);
  assert.equal(svc.buildStory(proposal({ proposed_bio: 'New text' }), stored({ bio: 'Old text' })).bio, 'New text');
  assert.equal(svc.buildStory(proposal({ proposed_vegan_notes: 'Notes.' }), stored()).advocacy_notes, 'Notes.');
  assert.equal(svc.buildStory(proposal({ proposed_vegan_notes: 'Notes.' }), stored({ vegan_advocacy_notes: 'Notes.' })).advocacy_notes, null);
});

test('buildStory offers a stance only when it is one of the six, not NOT_SEARCHED, and not already stored; confidence rides with it', () => {
  assert.equal(svc.buildStory(proposal({ artist_vegan_stance: 'UNVERIFIED', advocacy_confidence: 'LOW' }), stored()).stance, null);
  assert.equal(svc.buildStory(proposal({ artist_vegan_stance: 'NOT_SEARCHED' }), stored()).stance, null);
  assert.equal(svc.buildStory(proposal({ artist_vegan_stance: 'VEGAN_MEMBERS' }), stored({ vegan_stance: 'VEGAN_MEMBERS' })).stance, null);
  assert.equal(svc.buildStory(proposal({ artist_vegan_stance: 'constructor' }), stored()).stance, null);
  const s = svc.buildStory(proposal({ artist_vegan_stance: 'EXPLICIT_VEGAN_BAND', advocacy_confidence: 'HIGH' }), stored());
  assert.equal(s.stance, 'EXPLICIT_VEGAN_BAND');
  assert.equal(s.stance_confidence, 'HIGH');
  assert.equal(svc.buildStory(proposal({ advocacy_confidence: 'HIGH' }), stored()).stance_confidence, null); // no stance, no confidence
});

// ---- getReview ----
test('getReview carries the story block, drops it once the stored text matches, and has none without a proposal', async () => {
  const id = await mkArtist('ZZZENS rich');
  await mkStory(id, { bio: 'Staged bio', notes: 'Staged notes', stance: 'EXPLICIT_VEGAN_BAND', confidence: 'MEDIUM',
    snippets: [{ url: 'https://a.example/1', claim: 'c', snippet: 's' }], urls: ['https://a.example/1', 'https://a.example/2'] });
  let r = await svc.getReview(pool, id);
  assert.equal(r.story.bio, 'Staged bio');
  assert.equal(r.story.advocacy_notes, 'Staged notes');
  assert.equal(r.story.stance, 'EXPLICIT_VEGAN_BAND');
  assert.equal(r.story.stance_confidence, 'MEDIUM');
  assert.deepEqual(r.story.evidence.map((e) => e.url), ['https://a.example/1', 'https://a.example/2']);
  await artists.update(pool, id, { bio: 'Staged bio' });
  r = await svc.getReview(pool, id);
  assert.equal(r.story.bio, null);
  assert.equal(r.story.advocacy_notes, 'Staged notes');

  const none = await mkArtist('ZZZENS none');
  const n = await svc.getReview(pool, none);
  assert.equal(n.has_proposal, false);
  assert.equal('story' in n, false);
});

// ---- acceptStory ----
const stateOf = async (id) => (await pool.query(`SELECT bio, vegan_advocacy_notes, vegan_stance FROM artists WHERE id = $1`, [id])).rows[0];

test('acceptStory writes the server-read staged value for bio, advocacy notes and stance, and the suggestion goes', async () => {
  const id = await mkArtist('ZZZENS accept');
  await mkStory(id, { bio: 'Staged bio', notes: 'Staged notes', stance: 'VEGAN_MEMBERS', confidence: 'HIGH' });
  let r = await svc.acceptStory(pool, id, 'bio');
  assert.equal(r.story.bio, null);
  assert.equal((await stateOf(id)).bio, 'Staged bio');
  r = await svc.acceptStory(pool, id, 'advocacy_notes');
  assert.equal(r.story.advocacy_notes, null);
  assert.equal((await stateOf(id)).vegan_advocacy_notes, 'Staged notes');
  r = await svc.acceptStory(pool, id, 'stance');
  assert.equal(r.story.stance, null);
  assert.equal((await stateOf(id)).vegan_stance, 'VEGAN_MEMBERS');
});

test('acceptStory replaces a different stored text (the explicit Replace with this)', async () => {
  const id = await mkArtist('ZZZENS replace', { bio: 'Curator wrote this', stance: 'THEMATIC_OR_SINGLE_SONG' });
  await mkStory(id, { bio: 'Staged bio', stance: 'EXPLICIT_VEGAN_BAND' });
  await svc.acceptStory(pool, id, 'bio');
  await svc.acceptStory(pool, id, 'stance');
  const s = await stateOf(id);
  assert.equal(s.bio, 'Staged bio');
  assert.equal(s.vegan_stance, 'EXPLICIT_VEGAN_BAND');
});

test('acceptStory with nothing to offer is NOT_FOUND and changes nothing; an unknown field is BAD_INPUT; no proposal is NOT_FOUND', async () => {
  const id = await mkArtist('ZZZENS nothing', { bio: 'Mine' });
  await mkStory(id, { bio: 'Mine', stance: 'UNVERIFIED' });
  await assert.rejects(() => svc.acceptStory(pool, id, 'bio'), { code: 'NOT_FOUND' });        // equal to the stored text
  await assert.rejects(() => svc.acceptStory(pool, id, 'advocacy_notes'), { code: 'NOT_FOUND' }); // nothing staged
  await assert.rejects(() => svc.acceptStory(pool, id, 'stance'), { code: 'NOT_FOUND' });      // UNVERIFIED is no suggestion
  assert.deepEqual(await stateOf(id), { bio: 'Mine', vegan_advocacy_notes: null, vegan_stance: null });
  for (const bad of ['website', 'country', '', 'constructor', 7, null, undefined]) {
    await assert.rejects(() => svc.acceptStory(pool, id, bad), { code: 'BAD_INPUT' }, String(bad));
  }
  const bare = await mkArtist('ZZZENS bare');
  await assert.rejects(() => svc.acceptStory(pool, bare, 'bio'), { code: 'NOT_FOUND' });
  await assert.rejects(() => svc.acceptStory(pool, 2147483000, 'bio'), { code: 'NOT_FOUND' });
});

test('acceptAll never takes Story: bio, notes and stance stay as they were and are still offered', async () => {
  const id = await mkArtist('ZZZENS all');
  await pool.query(`INSERT INTO artist_enrichment_proposals (artist_id, proposed_country, country_source, layers_completed, review_status, updated_at,
      proposed_bio, proposed_vegan_notes, artist_vegan_stance, advocacy_confidence)
    VALUES ($1,'Italy','Gemini Web Search','{}','pending',CURRENT_TIMESTAMP,'Staged bio','Staged notes','EXPLICIT_VEGAN_BAND','HIGH')`, [id]);
  const res = await svc.acceptAll(pool, id);
  assert.ok(res.applied.length > 0, 'the unrelated country was filled, so accept-all really ran');
  assert.deepEqual(await stateOf(id), { bio: null, vegan_advocacy_notes: null, vegan_stance: null });
  assert.deepEqual([res.review.story.bio, res.review.story.advocacy_notes, res.review.story.stance], ['Staged bio', 'Staged notes', 'EXPLICIT_VEGAN_BAND']);
});
