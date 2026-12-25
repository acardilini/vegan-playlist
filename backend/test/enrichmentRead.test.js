const { test, after } = require('node:test');
const assert = require('node:assert');
const { randomUUID } = require('node:crypto');
const pool = require('../database/db');
const svc = require('../services/artistEnrichment');

// Fixture sentinel for this file: ZZZENR. Proposal and review rows cascade from the sentinel artists.
async function mkArtist(name, f = {}) {
  return (await pool.query(
    `INSERT INTO artists (name, data_source, musicbrainz_id, bandcamp_url, country, country_source, formed_year, formed_source,
                          disbanded_year, disbanded_source, last_release_year, last_release_source, first_release_year, first_release_source)
     VALUES ($1,'manual',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
    [name, f.musicbrainz_id || null, f.bandcamp_url || null, f.country || null, f.country ? 'Added by curator' : null,
     f.formed_year || null, f.formed_year ? 'Added by curator' : null, f.disbanded_year || null, f.disbanded_year ? 'Added by curator' : null,
     f.last_release_year || null, f.last_release_year ? 'Added by curator' : null,
     f.first_release_year || null, f.first_release_year ? 'Added by curator' : null])).rows[0].id;
}
async function mkProposal(artistId, p = {}) {
  await pool.query(
    `INSERT INTO artist_enrichment_proposals (artist_id, proposed_musicbrainz_id, mbid_match_method, mbid_confidence, artist_type,
       proposed_country, country_source, country_confidence, proposed_formed_year, formed_source, formed_confidence,
       proposed_disbanded_year, disbanded_source, disbanded_confidence, proposed_last_release_year, last_release_source,
       last_release_confidence, proposed_bandcamp_url, proposed_members, layers_completed, review_status, updated_at,
       proposed_first_release_year, first_release_source, first_release_confidence, field_conflicts)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,'{}','pending',CURRENT_TIMESTAMP,$20,$21,$22,$23)`,
    [artistId, p.mbid || null, p.method || (p.mbid ? 'MB_SPOTIFY_URL' : null), p.confidence || (p.mbid ? 'EXACT_ID' : null), p.artist_type || null,
     p.country || null, p.country_source || null, p.country_confidence || null,
     p.formed || null, p.formed_source || null, p.formed_confidence || null,
     p.disbanded || null, p.disbanded_source || null, p.disbanded_confidence || null,
     p.last || null, p.last_source || null, p.last_confidence || null,
     p.bandcamp || null, p.members === undefined ? null : JSON.stringify(p.members),
     p.first || null, p.first_source || null, p.first_confidence || null,
     p.conflicts === undefined ? null : JSON.stringify(p.conflicts)]);
}
async function mkReview(artistId, { decision = null, mbid = null, finished = false } = {}) {
  await pool.query(`INSERT INTO artist_enrichment_review (artist_id, match_decision, matched_mbid, finished_at) VALUES ($1,$2,$3,$4)`,
    [artistId, decision, mbid, finished ? new Date() : null]);
}
async function mkSong(artistId, title, { year = null } = {}) {
  let albumId = null;
  if (year) albumId = (await pool.query(`INSERT INTO albums (name, release_date, data_source) VALUES ($1,$2,'manual') RETURNING id`,
    [`${title} album`, `${year}-06-01`])).rows[0].id;
  const id = (await pool.query(`INSERT INTO songs (title, status, published, album_id, data_source) VALUES ($1,'included',true,$2,'manual') RETURNING id`,
    [title, albumId])).rows[0].id;
  await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [id, artistId]);
  return id;
}
async function clean() {
  await pool.query(`DELETE FROM song_artists WHERE song_id IN (SELECT id FROM songs WHERE title LIKE 'ZZZENR%')`);
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZENR%'`);
  await pool.query(`DELETE FROM albums WHERE name LIKE 'ZZZENR%'`);
  await pool.query(`DELETE FROM artists WHERE name LIKE 'ZZZENR%'`);
}
test('pre-clean leftovers from a crashed run', clean);
after(async () => { await clean(); await pool.end(); });
const isCode = (code) => (e) => e.code === code;
const field = (r, f) => r.fields.find((x) => x.field === f);

test('no proposal -> has_proposal false', async () => {
  const id = await mkArtist('ZZZENR None');
  assert.deepEqual(await svc.getReview(pool, id), { has_proposal: false, finished_at: null, links: { bandcamp: [], website: [], wikipedia: null, location: null } });
  await assert.rejects(svc.getReview(pool, -1), isCode('NOT_FOUND'));
});

test('no proposal but a finished review row: finished_at is returned', async () => {
  const id = await mkArtist('ZZZENR NoneFinished');
  await mkReview(id, { finished: true });
  const r = await svc.getReview(pool, id);
  assert.equal(r.has_proposal, false);
  assert.ok(r.finished_at instanceof Date);
});

test('match.wrong_identity is true only for a WRONG_MBID_IDENTITY_CORRECTED verdict', async () => {
  const wrong = await mkArtist('ZZZENR WrongFlag');
  await mkProposal(wrong, { mbid: randomUUID(), conflicts: { l4c2_resolution: { status: 'WRONG_MBID_IDENTITY_CORRECTED' } } });
  const gap = await mkArtist('ZZZENR GapFlag');
  await mkProposal(gap, { mbid: randomUUID(), conflicts: { l4c2_resolution: { status: 'GAP_FILLED' } } });
  const none = await mkArtist('ZZZENR NoFlag');
  await mkProposal(none, { mbid: randomUUID() });
  assert.equal((await svc.getReview(pool, wrong)).match.wrong_identity, true);
  assert.equal((await svc.getReview(pool, gap)).match.wrong_identity, false);
  assert.equal((await svc.getReview(pool, none)).match.wrong_identity, false);
});

test('equal values are omitted, different shown with current and proposed', async () => {
  const id = await mkArtist('ZZZENR Equal', { country: 'USA', formed_year: 1990, last_release_year: 2010, bandcamp_url: 'https://zzzenr-eq.bandcamp.com' });
  await mkProposal(id, { country: 'United States', country_source: 'Wikidata', country_confidence: 'HIGH',
    formed: 1990, formed_source: 'Wikidata', last: 2012, last_source: 'Catalogue Albums',
    bandcamp: 'https://ZZZENR-eq.bandcamp.com/music' });
  const r = await svc.getReview(pool, id);
  assert.equal(r.has_proposal, true);
  assert.deepEqual(r.fields.map((f) => f.field), ['country', 'last_release_year']);
  const c = field(r, 'country');
  assert.equal(c.current, 'USA'); assert.equal(c.proposed, 'United States');
  assert.equal(c.source, 'Wikidata'); assert.equal(c.confidence, 'HIGH'); assert.equal(c.label, 'Country');
  assert.equal(field(r, 'last_release_year').current, 2010);
  assert.equal(field(r, 'last_release_year').proposed, 2012);
  assert.deepEqual(r.links.bandcamp, []);
});

test('unknown or null source drops that row but keeps the others', async () => {
  const id = await mkArtist('ZZZENR Source');
  await mkProposal(id, { country: 'Germany', country_source: 'Some Blog', formed: 2001, formed_source: null,
    disbanded: 2015, disbanded_source: 'MusicBrainz', bandcamp: 'https://zzzenr-src.bandcamp.com' });
  const r = await svc.getReview(pool, id);
  assert.deepEqual(r.fields.map((f) => f.field), ['disbanded_year']);
  assert.equal(r.links.bandcamp[0].url, 'https://zzzenr-src.bandcamp.com');
});

test('members: new, status change, and an identical member omitted; malformed entry dropped; vegan never in the result', async () => {
  const id = await mkArtist('ZZZENR Members');
  const kept = (await pool.query(`INSERT INTO artist_members (artist_id, name, is_current, vegan, source) VALUES ($1,'Ann Ex',true,true,'Added by curator') RETURNING id`, [id])).rows[0].id;
  await pool.query(`INSERT INTO artist_members (artist_id, name, is_current, vegan, source) VALUES ($1,'Bob Same',false,false,'MusicBrainz')`, [id]);
  await mkProposal(id, { members: [
    { name: 'ann ex', is_current: false, source: 'MusicBrainz', vegan: false },
    { name: 'Bob Same', is_current: false, source: 'MusicBrainz' },
    { name: 'Cleo New', is_current: true, source: 'Gemini Web Search', vegan: true, evidence_note: 'x' },
    { name: '', is_current: true, source: 'MusicBrainz' },
    { name: 'No Status', source: 'MusicBrainz' },
    'just a string',
  ] });
  const r = await svc.getReview(pool, id);
  assert.deepEqual(r.members.map((m) => [m.name, m.change]), [['ann ex', 'status'], ['Cleo New', 'new']]);
  assert.deepEqual(r.members[0].existing, { id: kept, is_current: true, vegan: true, role: null });
  assert.equal(r.members[1].existing, null);
  for (const m of r.members) assert.ok(!('vegan' in m), 'proposed vegan flag must not pass through');
  assert.equal(r.members[1].source, 'Gemini Web Search');
});

test('state: EXACT_ID pretrusted, HIGH needs-approval, stored equal approved, decision for another id ignored, rejected', async () => {
  const [x, y] = [randomUUID(), randomUUID()];
  assert.equal(svc.matchState({ proposed_musicbrainz_id: null }, null, null), 'none');
  assert.equal(svc.matchState({ proposed_musicbrainz_id: x, mbid_confidence: 'EXACT_ID' }, null, null), 'pretrusted');
  assert.equal(svc.matchState({ proposed_musicbrainz_id: x, mbid_confidence: 'HIGH' }, null, null), 'needs-approval');
  assert.equal(svc.matchState({ proposed_musicbrainz_id: x, mbid_confidence: 'HIGH' }, null, x.toUpperCase()), 'approved');
  // the state follows the id stored NOW: an approval whose id was cleared or replaced under Links no longer counts
  assert.equal(svc.matchState({ proposed_musicbrainz_id: x, mbid_confidence: 'HIGH' }, { match_decision: 'approved', matched_mbid: x }, null), 'needs-approval');
  assert.equal(svc.matchState({ proposed_musicbrainz_id: x, mbid_confidence: 'EXACT_ID' }, { match_decision: 'approved', matched_mbid: x }, null), 'needs-approval');
  assert.equal(svc.matchState({ proposed_musicbrainz_id: x, mbid_confidence: 'HIGH' }, { match_decision: 'approved', matched_mbid: x }, y), 'needs-approval');
  // a different id stored now is never pretrusted; neither is an EXISTING match whose id is not the stored one
  assert.equal(svc.matchState({ proposed_musicbrainz_id: x, mbid_confidence: 'EXACT_ID' }, null, y), 'needs-approval');
  assert.equal(svc.matchState({ proposed_musicbrainz_id: x, mbid_confidence: 'EXACT_ID', mbid_match_method: 'EXISTING' }, null, null), 'needs-approval');
  assert.equal(svc.matchState({ proposed_musicbrainz_id: x, mbid_confidence: 'EXACT_ID', mbid_match_method: 'EXISTING' }, null, x), 'approved');
  assert.equal(svc.matchState({ proposed_musicbrainz_id: x, mbid_confidence: 'HIGH' }, { match_decision: 'rejected', matched_mbid: x }, y), 'rejected');
  assert.equal(svc.matchState({ proposed_musicbrainz_id: x, mbid_confidence: 'HIGH' }, { match_decision: 'approved', matched_mbid: y }, null), 'needs-approval');
  assert.equal(svc.matchState({ proposed_musicbrainz_id: x, mbid_confidence: 'HIGH' }, { match_decision: 'rejected', matched_mbid: x }, null), 'rejected');
  assert.equal(svc.matchState({ proposed_musicbrainz_id: x, mbid_confidence: 'EXACT_ID' }, { match_decision: 'rejected', matched_mbid: y }, null), 'pretrusted');
  // and through the DB
  const id = await mkArtist('ZZZENR State');
  await mkProposal(id, { mbid: x, confidence: 'HIGH', method: 'MB_TITLE_VERIFIED' });
  await mkReview(id, { decision: 'rejected', mbid: x });
  const r = await svc.getReview(pool, id);
  assert.equal(r.match.state, 'rejected');
  assert.equal(r.match.proposed_mbid, x); assert.equal(r.match.stored_mbid, null);
  assert.equal(r.match.method, 'MB_TITLE_VERIFIED'); assert.equal(r.match.confidence, 'HIGH');
  assert.equal(r.match.url, `https://musicbrainz.org/artist/${x}`);
});

test('MusicBrainz and Wikidata rows are locked until approved; Bandcamp and Catalogue Albums rows never locked', async () => {
  for (const s of ['MusicBrainz', 'Wikidata']) {
    assert.equal(svc.isLocked(s, 'needs-approval'), true);
    assert.equal(svc.isLocked(s, 'rejected'), true);
    assert.equal(svc.isLocked(s, 'none'), true);
    assert.equal(svc.isLocked(s, 'pretrusted'), false);
    assert.equal(svc.isLocked(s, 'approved'), false);
  }
  for (const s of ['Bandcamp', 'Catalogue Albums', 'Gemini Web Search']) assert.equal(svc.isLocked(s, 'needs-approval'), false);
  const mb = randomUUID();
  const id = await mkArtist('ZZZENR Locks');
  await mkProposal(id, { mbid: mb, confidence: 'HIGH', country: 'France', country_source: 'MusicBrainz', formed: 2000, formed_source: 'Wikidata',
    last: 2020, last_source: 'Catalogue Albums', bandcamp: 'https://zzzenr-lock.bandcamp.com', members: [{ name: 'Mo', is_current: true, source: 'MusicBrainz' }] });
  let r = await svc.getReview(pool, id);
  assert.deepEqual(r.fields.map((f) => [f.field, f.locked]), [['country', true], ['formed_year', true], ['last_release_year', false]]);
  assert.equal(r.members[0].locked, true);
  assert.equal(field(r, 'country').link, `https://musicbrainz.org/artist/${mb}`);
  assert.equal(field(r, 'formed_year').link, null);
  await mkReview(id, { decision: 'approved', mbid: mb });
  r = await svc.getReview(pool, id);
  assert.equal(r.match.state, 'needs-approval', 'an approval without the id stored does not unlock');
  assert.equal(field(r, 'country').locked, true);
  await pool.query(`UPDATE artists SET musicbrainz_id = $2 WHERE id = $1`, [id, mb]);
  r = await svc.getReview(pool, id);
  assert.equal(r.match.state, 'approved');
  assert.ok(r.fields.every((f) => !f.locked)); assert.equal(r.members[0].locked, false);
});

test('an EXISTING match whose id is not stored now needs approval', async () => {
  const id = await mkArtist('ZZZENR Existing');
  await mkProposal(id, { mbid: randomUUID(), confidence: 'EXACT_ID', method: 'EXISTING', country: 'Iceland', country_source: 'MusicBrainz' });
  const r = await svc.getReview(pool, id);
  assert.equal(r.match.state, 'needs-approval');
  assert.equal(field(r, 'country').locked, true);
});

test('a later check that found the MusicBrainz id belongs to someone else is never pretrusted: locked, warned, and in Match to approve', async () => {
  const id = await mkArtist('ZZZENR WrongId');
  await mkProposal(id, { mbid: randomUUID(), confidence: 'EXACT_ID', country: 'United Kingdom', country_source: 'MusicBrainz', country_confidence: 'EXACT_ID',
    conflicts: { l4c2_resolution: { status: 'WRONG_MBID_IDENTITY_CORRECTED', rationale: 'ZZZENR rationale text that must never be read' } } });
  const r = await svc.getReview(pool, id);
  assert.equal(r.match.state, 'needs-approval');
  assert.equal(field(r, 'country').locked, true);
  const w = r.warnings.filter((x) => x.field === 'match');
  assert.equal(w.length, 1);
  assert.match(w[0].text, /different act|someone else|wrong/i);
  assert.ok(!JSON.stringify(r).includes('rationale text'), 'the free-text rationale is never read');
  const m = await svc.list(pool, { queue: 'enr-match', q: 'ZZZENR WrongId' });
  assert.deepEqual(m.rows.map((x) => x.id), [id]);
});

test('other level-4 resolutions leave an exact match pretrusted', async () => {
  const id = await mkArtist('ZZZENR GapFilled');
  await mkProposal(id, { mbid: randomUUID(), confidence: 'EXACT_ID', country: 'Iceland', country_source: 'MusicBrainz',
    conflicts: { l4c2_resolution: { status: 'GAP_FILLED' } } });
  assert.equal((await svc.getReview(pool, id)).match.state, 'pretrusted');
  const m = await svc.list(pool, { queue: 'enr-match', q: 'ZZZENR GapFilled' });
  assert.deepEqual(m.rows.map((x) => x.id), []);
});

test('shared id with another proposal and with a stored id both appear in shared_with and warn', async () => {
  const mb = randomUUID();
  const a = await mkArtist('ZZZENR Share A');
  const b = await mkArtist('ZZZENR Share B');
  const c = await mkArtist('ZZZENR Share C', { musicbrainz_id: mb });
  await mkSong(b, 'ZZZENR share b song');
  await mkProposal(a, { mbid: mb });
  await mkProposal(b, { mbid: mb });
  const r = await svc.getReview(pool, a);
  assert.deepEqual(r.match.shared_with.map((s) => s.id).sort(), [b, c].sort());
  assert.equal(r.match.shared_with.find((s) => s.id === b).songs, 1);
  assert.equal(r.match.shared_with.find((s) => s.id === b).name, 'ZZZENR Share B');
  const w = r.warnings.filter((x) => x.field === 'match');
  assert.equal(w.length, 1);
  assert.match(w[0].text, /ZZZENR Share B/); assert.match(w[0].text, /ZZZENR Share C/);
  // the list flags it too
  const row = (await svc.list(pool, { queue: 'enr-dupes', q: 'ZZZENR Share', limit: 200 })).rows.find((x) => x.id === a);
  assert.equal(row.enrichment.shared, true);
});

test('warnings: last release before catalogue album year, disbanded before last release, formed after first catalogue release, Person with members', async () => {
  const id = await mkArtist('ZZZENR Warn');
  await mkSong(id, 'ZZZENR warn one', { year: 2005 });
  await mkSong(id, 'ZZZENR warn two', { year: 2018 });
  await mkSong(id, 'ZZZENR warn three');
  await mkProposal(id, { artist_type: 'Person', formed: 2008, formed_source: 'Wikidata', disbanded: 2014, disbanded_source: 'Wikidata',
    last: 2016, last_source: 'MusicBrainz', members: [{ name: 'Solo Self', is_current: true, source: 'MusicBrainz' }] });
  const r = await svc.getReview(pool, id);
  assert.equal(r.match.catalogue.songs, 3); assert.equal(r.match.catalogue.live_songs, 3);
  assert.equal(r.match.catalogue.first_year, 2005); assert.equal(r.match.catalogue.last_year, 2018);
  assert.deepEqual(r.match.catalogue.albums, [{ name: 'ZZZENR warn one album', year: 2005 }, { name: 'ZZZENR warn two album', year: 2018 }]);
  const byField = Object.fromEntries(r.warnings.map((w) => [w.field, w.text]));
  assert.deepEqual(Object.keys(byField).sort(), ['disbanded_year', 'formed_year', 'last_release_year', 'members']);
  assert.match(byField.last_release_year, /2016/); assert.match(byField.last_release_year, /2018/);
  assert.match(byField.disbanded_year, /2014/); assert.match(byField.disbanded_year, /2016/);
  assert.match(byField.formed_year, /2008/); assert.match(byField.formed_year, /2005/);
  assert.match(byField.members, /Person/);
  // disbanded is checked against the stored last release when none is proposed
  const id2 = await mkArtist('ZZZENR Warn Two', { last_release_year: 2012 });
  await mkProposal(id2, { disbanded: 2010, disbanded_source: 'MusicBrainz' });
  const r2 = await svc.getReview(pool, id2);
  assert.deepEqual(r2.warnings.map((w) => w.field), ['disbanded_year']);
  assert.match(r2.warnings[0].text, /2012/);
});

test('first release year: shown with current and proposed, equal omitted, unknown source dropped', async () => {
  const id = await mkArtist('ZZZENR First', { first_release_year: 1999 });
  await mkProposal(id, { first: 1996, first_source: 'MusicBrainz', first_confidence: 'EXACT_ID' });
  const r = await svc.getReview(pool, id);
  const f = field(r, 'first_release_year');
  assert.equal(f.label, 'First release'); assert.equal(f.current, 1999); assert.equal(f.proposed, 1996);
  assert.equal(f.source, 'MusicBrainz'); assert.equal(f.confidence, 'EXACT_ID');
  const same = await mkArtist('ZZZENR First Same', { first_release_year: 2001 });
  await mkProposal(same, { first: 2001, first_source: 'MusicBrainz' });
  assert.deepEqual((await svc.getReview(pool, same)).fields, []);
  const odd = await mkArtist('ZZZENR First Odd');
  await mkProposal(odd, { first: 2001, first_source: 'Some Blog' });
  assert.deepEqual((await svc.getReview(pool, odd)).fields, []);
});

test('first release year sits between the formed row and the last release row', async () => {
  const id = await mkArtist('ZZZENR First Order');
  await mkProposal(id, { country: 'Peru', country_source: 'Wikidata', formed: 1990, formed_source: 'Wikidata', first: 1992, first_source: 'MusicBrainz', last: 2010, last_source: 'MusicBrainz' });
  assert.deepEqual((await svc.getReview(pool, id)).fields.map((f) => f.field), ['country', 'formed_year', 'first_release_year', 'last_release_year']);
});

test('warning: proposed first release later than the catalogue earliest album; an earlier one is not a warning', async () => {
  const id = await mkArtist('ZZZENR FirstWarn');
  await mkSong(id, 'ZZZENR fw one', { year: 2005 });
  await mkProposal(id, { first: 2012, first_source: 'MusicBrainz' });
  const r = await svc.getReview(pool, id);
  assert.deepEqual(r.warnings.map((w) => w.field), ['first_release_year']);
  assert.match(r.warnings[0].text, /2012/); assert.match(r.warnings[0].text, /2005/);
  const ok = await mkArtist('ZZZENR FirstWarn Ok');
  await mkSong(ok, 'ZZZENR fw two', { year: 2005 });
  await mkProposal(ok, { first: 1999, first_source: 'MusicBrainz' });
  assert.deepEqual((await svc.getReview(pool, ok)).warnings, []);
});

test('an artist whose only difference is the first release year is in the review queue', async () => {
  const id = await mkArtist('ZZZENR FirstQ', { first_release_year: 2000 });
  await mkProposal(id, { first: 1998, first_source: 'MusicBrainz' });
  const rows = (await svc.list(pool, { queue: 'enr-review', q: 'ZZZENR FirstQ', limit: 50 })).rows;
  assert.ok(rows.some((x) => x.id === id));
});

test('counts equal list totals for every queue', async () => {
  const done = await mkArtist('ZZZENR Done');
  await mkProposal(done, { country: 'Spain', country_source: 'Wikidata' });
  await mkReview(done, { finished: true });
  const nothing = await mkArtist('ZZZENR Nothing', { country: 'Peru' });
  await mkProposal(nothing, { country: 'Peru', country_source: 'Wikidata' });
  const c = await svc.counts(pool);
  assert.deepEqual(Object.keys(c).sort(), svc.QUEUES.map((q) => q.key).sort());
  for (const q of svc.QUEUES) assert.equal((await svc.list(pool, { queue: q.key, limit: 1 })).total, c[q.key], q.key);
  const ids = async (queue) => (await svc.list(pool, { queue, q: 'ZZZENR', limit: 200 })).rows.map((r) => r.id);
  assert.ok((await ids('enr-done')).includes(done));
  assert.ok(!(await ids('enr-review')).includes(done));
  assert.ok(!(await ids('enr-review')).includes(nothing), 'nothing to review stays out');
});

test('enr-review order: undecided HIGH, then shared, then songs desc', async () => {
  const shared = randomUUID();
  const plain = await mkArtist('ZZZENR Ord Plain');
  const many = await mkArtist('ZZZENR Ord Many');
  const sh = await mkArtist('ZZZENR Ord Shared');
  await mkArtist('ZZZENR Ord Holder', { musicbrainz_id: shared });
  const high = await mkArtist('ZZZENR Ord High');
  const decided = await mkArtist('ZZZENR Ord Decided');
  await mkSong(many, 'ZZZENR ord m1'); await mkSong(many, 'ZZZENR ord m2');
  await mkSong(decided, 'ZZZENR ord d1'); await mkSong(decided, 'ZZZENR ord d2'); await mkSong(decided, 'ZZZENR ord d3');
  await mkProposal(plain, { country: 'Chile', country_source: 'Wikidata' });
  await mkProposal(many, { country: 'Chile', country_source: 'Wikidata' });
  await mkProposal(sh, { mbid: shared });
  const hId = randomUUID(), dId = randomUUID();
  await mkProposal(high, { mbid: hId, confidence: 'HIGH', method: 'MB_TITLE_VERIFIED' });
  await mkProposal(decided, { mbid: dId, confidence: 'HIGH', method: 'MB_TITLE_VERIFIED' });
  await mkReview(decided, { decision: 'rejected', mbid: dId });
  const r = await svc.list(pool, { queue: 'enr-review', q: 'ZZZENR Ord', limit: 200 });
  assert.deepEqual(r.rows.map((x) => x.id), [high, sh, decided, many, plain]);
  assert.equal(r.total, 5);
  const h = r.rows[0];
  assert.deepEqual(h.enrichment, { method: 'MB_TITLE_VERIFIED', confidence: 'HIGH', shared: false });
  assert.deepEqual(Object.keys(h).sort(), ['enrichment', 'id', 'live_songs', 'name', 'songs']);
  const m = await svc.list(pool, { queue: 'enr-match', q: 'ZZZENR Ord', limit: 200 });
  assert.deepEqual(m.rows.map((x) => x.id), [high]);
});

test('search is literal: a name containing % does not act as a wildcard', async () => {
  const pct = await mkArtist('ZZZENR 100% Pure');
  const other = await mkArtist('ZZZENR 100x Pure');
  const und = await mkArtist('ZZZENR a_b');
  const und2 = await mkArtist('ZZZENR axb');
  for (const id of [pct, other, und, und2]) await mkProposal(id, { country: 'Japan', country_source: 'Wikidata' });
  let r = await svc.list(pool, { queue: 'enr-review', q: 'ZZZENR 100%' });
  assert.deepEqual(r.rows.map((x) => x.id), [pct]); assert.equal(r.total, 1);
  r = await svc.list(pool, { queue: 'enr-review', q: 'ZZZENR a_b' });
  assert.deepEqual(r.rows.map((x) => x.id), [und]); assert.equal(r.total, 1);
});

// Global constraint: Wikidata ids, Wikipedia extracts, raw Bandcamp bio text, the bio source and the no-notes suggestion
// are neither read nor stored. The staged website, Wikipedia address and Bandcamp location are read by design since the
// links table (2026-12-25). The six story columns (bio, notes, stance, confidence, evidence) are read by
// design since the Story slice (spec section 3, relaxed read rule). Scan the service source so a later edit cannot
// quietly start selecting more.
const EXCLUDED_PROPOSAL_COLS = ['bio_source', 'propose_no_advocacy_notes', 'proposed_wikidata_qid',
  'wikipedia_extract', 'bandcamp_bio_raw'];
function proposalReadViolations(src) {
  const bad = [];
  if (/SELECT\s+\*/i.test(src)) bad.push('SELECT *');
  if (/\b[a-z_][a-z0-9_]*\.\*/i.test(src)) bad.push('<alias>.*');
  for (const c of EXCLUDED_PROPOSAL_COLS) if (new RegExp(`\\b${c}\\b`, 'i').test(src)) bad.push(c);
  return bad;
}
test('the service never selects * nor names an excluded proposals column (bio source, Wikidata, Wikipedia extract, raw Bandcamp bio)', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../services/artistEnrichment.js'), 'utf8');
  assert.deepEqual(proposalReadViolations(src), []);
  // the scan itself catches the patterns it is meant to catch
  assert.deepEqual(proposalReadViolations('SELECT * FROM artist_enrichment_proposals'), ['SELECT *']);
  assert.deepEqual(proposalReadViolations('SELECT p.* FROM x p'), ['<alias>.*']);
  assert.deepEqual(proposalReadViolations('SELECT p.wikipedia_extract'), ['wikipedia_extract']);
});

test('unknown queue is BAD_INPUT', async () => {
  await assert.rejects(svc.list(pool, { queue: 'nope' }), isCode('BAD_INPUT'));
  await assert.rejects(svc.list(pool, { queue: 'constructor' }), isCode('BAD_INPUT'));
});

const vm = (name, o = {}) => ({ name, vegan: false, source: 'Gemini Web Search', is_current: true, vegan_evidence_url: null, vegan_confidence: null, ...o });
test('vegan_hints: only a staged vegan member with an http(s) evidence link', async () => {
  const id = await mkArtist('ZZZENR Hints');
  await mkProposal(id, { members: [
    vm('A', { vegan: true, vegan_evidence_url: 'https://x.example/a', vegan_confidence: 'HIGH' }),
    vm('B', { vegan: true, vegan_evidence_url: 'javascript:alert(1)' }),
    vm('C', { vegan: false, vegan_evidence_url: 'https://x.example/c' }),
    vm('D', { vegan: true }),
    vm('E', { vegan: true, vegan_evidence_url: 'ftp://x.example/e' }),
    vm('F', { vegan: true, vegan_evidence_url: 'http://x.example/f', vegan_confidence: 'MAYBE' }),
    vm('a', { vegan: true, vegan_evidence_url: 'https://x.example/dupe' }),
  ] });
  const r = await svc.getReview(pool, id);
  assert.deepEqual(r.vegan_hints, [
    { name: 'A', url: 'https://x.example/a', confidence: 'HIGH' },
    { name: 'F', url: 'http://x.example/f', confidence: null },
  ]);
});
test('vegan_hints: present for a member that is already stored with no change proposed, and never a tick', async () => {
  const id = await mkArtist('ZZZENR HintsStored');
  await pool.query(`INSERT INTO artist_members (artist_id, name, is_current, vegan, source) VALUES ($1,'Stored One',true,false,'Added by curator')`, [id]);
  await mkProposal(id, { members: [vm('stored one', { vegan: true, vegan_evidence_url: 'https://x.example/s', vegan_confidence: 'MEDIUM' })] });
  const r = await svc.getReview(pool, id);
  assert.deepEqual(r.vegan_hints, [{ name: 'stored one', url: 'https://x.example/s', confidence: 'MEDIUM' }]);
  assert.deepEqual(r.members, []); // no change proposed, and no member row carries a vegan key
  assert.equal((await pool.query(`SELECT vegan FROM artist_members WHERE artist_id = $1`, [id])).rows[0].vegan, false);
});
test('vegan_hints: no proposal has no hints; a proposal with no members has an empty list', async () => {
  const none = await mkArtist('ZZZENR HintsNone');
  assert.equal('vegan_hints' in (await svc.getReview(pool, none)), false);
  const empty = await mkArtist('ZZZENR HintsEmpty');
  await mkProposal(empty, { members: [] });
  assert.deepEqual((await svc.getReview(pool, empty)).vegan_hints, []);
});

test('links: the staged website, Wikipedia page and location are read, and say when the act is doubtful', async () => {
  const id = await mkArtist('ZZZENR Links');
  await mkProposal(id, { mbid: randomUUID(), confidence: 'HIGH', bandcamp: 'https://zzzenr-links.bandcamp.com' });
  await pool.query(`UPDATE artist_enrichment_proposals SET proposed_website_url = 'https://zzzenr-links.example.com',
    wikipedia_url = 'https://en.wikipedia.org/wiki/Zzzenr', bandcamp_location_raw = 'Berlin, Germany' WHERE artist_id = $1`, [id]);
  const r = await svc.getReview(pool, id);
  assert.deepEqual(r.links, {
    bandcamp: [{ url: 'https://zzzenr-links.bandcamp.com', from: ['analysis'], also_used_by: 0, unsure: true }],
    website: [{ url: 'https://zzzenr-links.example.com', from: ['analysis'], unsure: true }],
    wikipedia: { url: 'https://en.wikipedia.org/wiki/Zzzenr', unsure: true },
    location: { text: 'Berlin, Germany', unsure: true },
  });
});

test('linksUnsure follows the match', () => {
  const mbid = '11111111-1111-4111-8111-111111111111';
  const p = (o) => ({ proposed_musicbrainz_id: mbid, mbid_confidence: 'EXACT_ID', l4c2_status: null, ...o });
  assert.equal(svc.linksUnsure(p(), 'pretrusted', null), false);
  assert.equal(svc.linksUnsure(p({ mbid_confidence: 'HIGH' }), 'needs-approval', null), true);
  assert.equal(svc.linksUnsure(p({ mbid_confidence: 'HIGH' }), 'approved', mbid), false);
  assert.equal(svc.linksUnsure(p(), 'rejected', null), true);
  assert.equal(svc.linksUnsure(p(), 'needs-approval', '22222222-2222-4222-8222-222222222222'), true);
  assert.equal(svc.linksUnsure(p({ l4c2_status: 'WRONG_MBID_IDENTITY_CORRECTED' }), 'needs-approval', null), true);
  assert.equal(svc.linksUnsure(p({ proposed_musicbrainz_id: null, mbid_confidence: null }), 'none', null), true);
});
