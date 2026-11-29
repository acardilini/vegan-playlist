const { test, after } = require('node:test');
const assert = require('node:assert');
const { randomUUID } = require('node:crypto');
const pool = require('../database/db');
const svc = require('../services/artistEnrichment');

// Fixture sentinel for this file: ZZZENO. Proposal and member rows cascade from the sentinel artists.
async function mkArtist(name) {
  return (await pool.query(`INSERT INTO artists (name, data_source) VALUES ($1,'manual') RETURNING id`, [name])).rows[0].id;
}
async function mkProposal(artistId, members, mbid = randomUUID()) {
  await pool.query(
    `INSERT INTO artist_enrichment_proposals (artist_id, proposed_musicbrainz_id, mbid_match_method, mbid_confidence, proposed_members,
       layers_completed, review_status, updated_at)
     VALUES ($1,$2,'MB_SPOTIFY_URL','EXACT_ID',$3,'{}','pending',TIMESTAMP '2026-01-01 00:00:00')`,
    [artistId, mbid, JSON.stringify(members)]);
}
async function clean() { await pool.query(`DELETE FROM artists WHERE name LIKE 'ZZZENO%'`); }
test('pre-clean leftovers from a crashed run', clean);
after(async () => { await clean(); await pool.end(); });
const membersOf = async (id) => (await pool.query(`SELECT name, role, is_current, vegan FROM artist_members WHERE artist_id = $1 ORDER BY name`, [id])).rows;
const mem = (name, extra = {}) => ({ name, is_current: true, source: 'MusicBrainz', ...extra });

test('read: a new member carries its staged role (trimmed); a role over 80 chars or not text becomes null', async () => {
  const id = await mkArtist('ZZZENO Read');
  await mkProposal(id, [mem('Ann', { role: '  guitar  ' }), mem('Bob', { role: 'x'.repeat(81) }), mem('Cy', { role: 7 }), mem('Di')]);
  const r = await svc.getReview(pool, id);
  assert.deepEqual(r.members.map((m) => [m.name, m.change, m.role]), [['Ann', 'new', 'guitar'], ['Bob', 'new', null], ['Cy', 'new', null], ['Di', 'new', null]]);
});

test('read: a stored member with an empty role and a staged role is a role change; a typed role is never offered a replacement', async () => {
  const id = await mkArtist('ZZZENO Fill');
  await pool.query(`INSERT INTO artist_members (artist_id, name, is_current, vegan, source) VALUES ($1,'Empty Role',true,true,'Added by curator'), ($1,'Typed',true,false,'Added by curator')`, [id]);
  await pool.query(`UPDATE artist_members SET role = 'drums' WHERE artist_id = $1 AND name = 'Typed'`, [id]);
  await mkProposal(id, [mem('Empty Role', { role: 'bass' }), mem('Typed', { role: 'vocals' }), mem('No Role Staged')]);
  const r = await svc.getReview(pool, id);
  assert.deepEqual(r.members.filter((m) => m.name !== 'No Role Staged').map((m) => [m.name, m.change, m.role]), [['Empty Role', 'role', 'bass']]);
  assert.equal(r.members.find((m) => m.name === 'Empty Role').existing.role, null);
  for (const m of r.members) assert.ok(!('vegan' in m), 'staged vegan flag never passes through');
});

test('acceptMember: a new member is added with its role; a role change fills only the empty role and leaves vegan and status alone', async () => {
  const id = await mkArtist('ZZZENO Accept');
  await pool.query(`INSERT INTO artist_members (artist_id, name, is_current, vegan, source) VALUES ($1,'Empty Role',false,true,'Added by curator')`, [id]);
  await mkProposal(id, [mem('Newbie', { role: 'guitar, lead vocals' }), mem('Empty Role', { is_current: false, role: 'bass' })]);
  await svc.acceptMember(pool, id, 'Newbie');
  await svc.acceptMember(pool, id, 'Empty Role');
  const m = await membersOf(id);
  assert.deepEqual(m.find((x) => x.name === 'Newbie'), { name: 'Newbie', role: 'guitar, lead vocals', is_current: true, vegan: false });
  assert.deepEqual(m.find((x) => x.name === 'Empty Role'), { name: 'Empty Role', role: 'bass', is_current: false, vegan: true });
});

test('acceptMember: a status change also fills an empty role, but never replaces a typed one', async () => {
  const id = await mkArtist('ZZZENO Status');
  await pool.query(`INSERT INTO artist_members (artist_id, name, role, is_current, vegan, source) VALUES ($1,'Blank',NULL,true,false,'MusicBrainz'), ($1,'Typed','drums',true,false,'MusicBrainz')`, [id]);
  await mkProposal(id, [mem('Blank', { is_current: false, role: 'bass' }), mem('Typed', { is_current: false, role: 'vocals' })]);
  await svc.acceptMember(pool, id, 'Blank');
  await svc.acceptMember(pool, id, 'Typed');
  const m = await membersOf(id);
  assert.deepEqual([m[0].name, m[0].role, m[0].is_current], ['Blank', 'bass', false]);
  assert.deepEqual([m[1].name, m[1].role, m[1].is_current], ['Typed', 'drums', false]);
});

test('acceptAll adds new members with their role and fills an empty role, but leaves a status change and a typed role alone', async () => {
  const id = await mkArtist('ZZZENO All');
  await pool.query(`INSERT INTO artist_members (artist_id, name, role, is_current, vegan, source) VALUES
    ($1,'Stored',NULL,true,false,'Added by curator'), ($1,'Typed','drums',true,false,'Added by curator'), ($1,'Moved',NULL,true,false,'Added by curator')`, [id]);
  await mkProposal(id, [mem('Fresh', { role: 'keys' }), mem('Stored', { role: 'bass' }), mem('Typed', { role: 'vocals' }), mem('Moved', { is_current: false, role: 'guitar' })]);
  const r = await svc.acceptAll(pool, id);
  const m = await membersOf(id);
  assert.equal(m.find((x) => x.name === 'Fresh').role, 'keys');
  assert.equal(m.find((x) => x.name === 'Stored').role, 'bass');
  assert.equal(m.find((x) => x.name === 'Typed').role, 'drums');
  assert.deepEqual([m.find((x) => x.name === 'Moved').role, m.find((x) => x.name === 'Moved').is_current], [null, true]);
  assert.ok(r.applied.includes('member:Stored'));
  assert.ok(r.skipped.some((s) => /Moved/.test(s.field) && s.reason === 'replace'));
});

test('queue: an artist whose only pending update is filling an empty role is in the review queue; a filled role is not', async () => {
  const id = await mkArtist('ZZZENO Queue');
  const done = await mkArtist('ZZZENO Queue Done');
  await pool.query(`INSERT INTO artist_members (artist_id, name, role, is_current, vegan, source) VALUES ($1,'Gil',NULL,true,false,'MusicBrainz'), ($2,'Gil','bass',true,false,'MusicBrainz')`, [id, done]);
  const staged = [mem('Gil', { role: 'bass' })];
  const mbid = randomUUID();
  await mkProposal(id, staged, mbid);
  await mkProposal(done, staged, randomUUID());
  // make the id equal so only the role could put them in the queue
  await pool.query(`UPDATE artists SET musicbrainz_id = $2 WHERE id = $1`, [id, mbid]);
  await pool.query(`UPDATE artists SET musicbrainz_id = proposed.proposed_musicbrainz_id FROM artist_enrichment_proposals proposed WHERE proposed.artist_id = artists.id AND artists.id = $1`, [done]);
  const rows = (await svc.list(pool, { queue: 'enr-review', q: 'ZZZENO Queue', limit: 50 })).rows.map((r) => r.id);
  assert.ok(rows.includes(id));
  assert.ok(!rows.includes(done));
});
