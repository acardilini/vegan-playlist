// Sentinel ZZZSGP. The "hosted" side is a scratch table (zzzsgp_hosted) with ids from 900000001 up, reached through a
// wrapper that renames visitor_suggestions, so this file never touches the real suggestions box or other test files.
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { pullSuggestions, hostedPoolFromEnv } = require('../services/suggestionPull');
const inbox = require('../services/inbox');

const P = 'ZZZSGP';
const BASE = 900000000;
let nextId = BASE;

const hosted = { query: (sql, params) => pool.query(String(sql).replace(/visitor_suggestions/g, 'zzzsgp_hosted'), params) };
const failingDelete = { query: (sql, params) => (/^\s*DELETE/i.test(sql) ? Promise.reject(new Error('host went away')) : hosted.query(sql, params)) };

async function put(over) {
  const id = ++nextId;
  const row = { kind: 'new_song', song_id: null, artist_id: null, title: null, artist_name: null, album: null, release_year: null,
    field: null, link: null, evidence_url: null, note: null, ...over };
  await pool.query(
    `INSERT INTO zzzsgp_hosted (id, kind, song_id, artist_id, title, artist_name, album, release_year, field, link, evidence_url, note, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, now())`,
    [id, row.kind, row.song_id, row.artist_id, row.title, row.artist_name, row.album, row.release_year, row.field, row.link, row.evidence_url, row.note]);
  return id;
}
const hostedCount = async () => (await pool.query('SELECT count(*)::int n FROM zzzsgp_hosted')).rows[0].n;
const localCounts = async () => ({
  subs: (await pool.query('SELECT count(*)::int n FROM song_submissions WHERE hosted_suggestion_id >= $1', [BASE])).rows[0].n,
  reports: (await pool.query('SELECT count(*)::int n FROM suggestion_reports WHERE hosted_id >= $1', [BASE])).rows[0].n,
});

async function cleanup() {
  await pool.query('DELETE FROM song_submissions WHERE hosted_suggestion_id >= $1 OR song_title LIKE $2', [BASE, `${P}%`]);
  await pool.query('DELETE FROM suggestion_reports WHERE hosted_id >= $1', [BASE]);
  await pool.query(`DELETE FROM song_artists WHERE song_id IN (SELECT id FROM songs WHERE title LIKE '${P}%')`);
  await pool.query(`DELETE FROM songs WHERE title LIKE '${P}%'`);
  await pool.query(`DELETE FROM artists WHERE name LIKE '${P}%'`);
}
before(async () => {
  await pool.query('DROP TABLE IF EXISTS zzzsgp_hosted');
  await pool.query('CREATE TABLE zzzsgp_hosted (LIKE visitor_suggestions INCLUDING CONSTRAINTS)');
  await cleanup();
});
beforeEach(async () => { await pool.query('DELETE FROM zzzsgp_hosted'); await cleanup(); });
after(async () => { await cleanup(); await pool.query('DROP TABLE IF EXISTS zzzsgp_hosted'); await pool.end(); });

test('a mixed batch lands in the right local tables and the hosted rows are deleted', async () => {
  await put({ kind: 'new_song', title: `${P} Song`, artist_name: `${P} Band`, album: `${P} Album`, release_year: 1999, link: 'https://a.example/v', note: `${P} why` });
  await put({ kind: 'broken_link', song_id: 5, field: 'spotify', note: `${P} dead link`, link: 'https://a.example/new' });
  await put({ kind: 'song_details', song_id: 5, field: 'year', note: `${P} year` });
  await put({ kind: 'artist_details', artist_id: 6, field: 'country', note: `${P} country` });
  await put({ kind: 'vegan_stance', artist_id: 6, field: 'band_vegan', evidence_url: 'https://a.example/i' });
  const r = await pullSuggestions({ hosted, local: pool });
  assert.deepStrictEqual(r.imported, { new_song: 1, broken_link: 1, song_details: 1, artist_details: 1, vegan_stance: 1 });
  assert.strictEqual(r.dropped, 0);
  assert.strictEqual(r.deleted, 5);
  assert.strictEqual(await hostedCount(), 0);
  assert.deepStrictEqual(await localCounts(), { subs: 1, reports: 4 });
  const sub = (await pool.query('SELECT * FROM song_submissions WHERE song_title = $1', [`${P} Song`])).rows[0];
  assert.strictEqual(sub.album_name, `${P} Album`);
  assert.strictEqual(sub.release_year, 1999);
  assert.strictEqual(sub.youtube_url, 'https://a.example/v');
  assert.strictEqual(sub.submission_reason, `${P} why`);
  assert.strictEqual(sub.submitter_email, null);
  const rep = (await pool.query(`SELECT * FROM suggestion_reports WHERE kind = 'broken_link' AND hosted_id >= $1`, [BASE])).rows[0];
  assert.strictEqual(rep.song_id, 5); assert.strictEqual(rep.field, 'spotify'); assert.strictEqual(rep.link, 'https://a.example/new');
  assert.strictEqual(rep.status, 'pending');
});

test('a second pull imports nothing', async () => {
  await put({ kind: 'song_details', song_id: 5, field: 'year', note: `${P} once` });
  await pullSuggestions({ hosted, local: pool });
  const again = await pullSuggestions({ hosted, local: pool });
  assert.deepStrictEqual(again.imported, {});
  assert.strictEqual(again.deleted, 0);
  assert.deepStrictEqual(await localCounts(), { subs: 0, reports: 1 });
});

test('a failed hosted delete loses nothing and the rerun neither duplicates nor leaves the rows', async () => {
  await put({ kind: 'new_song', title: `${P} Crash`, artist_name: `${P} Band` });
  await put({ kind: 'artist_details', artist_id: 6, field: 'country', note: `${P} crash` });
  await assert.rejects(pullSuggestions({ hosted: failingDelete, local: pool }));
  assert.strictEqual(await hostedCount(), 2, 'the hosted rows survive');
  assert.deepStrictEqual(await localCounts(), { subs: 1, reports: 1 }, 'the local rows were committed first');
  const rerun = await pullSuggestions({ hosted, local: pool });
  assert.deepStrictEqual(rerun.imported, {});
  assert.strictEqual(rerun.alreadyImported, 2);
  assert.strictEqual(rerun.deleted, 2);
  assert.strictEqual(await hostedCount(), 0);
  assert.deepStrictEqual(await localCounts(), { subs: 1, reports: 1 });
});

test('a failed local import deletes nothing on the host', async () => {
  await put({ kind: 'song_details', song_id: 5, field: 'year', note: `${P} keep` });
  const brokenLocal = { connect: async () => { throw new Error('local down'); }, query: async () => { throw new Error('local down'); } };
  await assert.rejects(pullSuggestions({ hosted, local: brokenLocal }));
  assert.strictEqual(await hostedCount(), 1);
});

test('a malformed hosted row is dropped, counted and still deleted from the host', async () => {
  await put({ kind: 'new_song', title: `${P} Evil`, artist_name: `${P} Band`, link: 'javascript:alert(1)' });
  await put({ kind: 'song_details', song_id: 5, field: 'constructor', note: `${P} bad field` });
  await put({ kind: 'song_details', song_id: 5, field: 'year', note: `${P} fine` });
  const r = await pullSuggestions({ hosted, local: pool });
  assert.strictEqual(r.dropped, 2);
  assert.strictEqual(r.deleted, 3);
  assert.deepStrictEqual(await localCounts(), { subs: 0, reports: 1 });
});

test('a dry run reads and counts but writes and deletes nothing', async () => {
  await put({ kind: 'new_song', title: `${P} Dry`, artist_name: `${P} Band` });
  await put({ kind: 'song_details', song_id: 5, field: 'year', note: `${P} dry` });
  const r = await pullSuggestions({ hosted, local: pool, dryRun: true });
  assert.strictEqual(r.dryRun, true);
  assert.deepStrictEqual(r.imported, { new_song: 1, song_details: 1 });
  assert.strictEqual(r.deleted, 0);
  assert.strictEqual(await hostedCount(), 2);
  assert.deepStrictEqual(await localCounts(), { subs: 0, reports: 0 });
});

test('maxRows limits one pull and the next pull takes the rest', async () => {
  for (let i = 0; i < 3; i++) await put({ kind: 'song_details', song_id: 5, field: 'year', note: `${P} n${i}` });
  const first = await pullSuggestions({ hosted, local: pool, maxRows: 2 });
  assert.strictEqual(first.deleted, 2);
  assert.strictEqual(await hostedCount(), 1);
  const second = await pullSuggestions({ hosted, local: pool, maxRows: 2 });
  assert.strictEqual(second.deleted, 1);
  assert.deepStrictEqual(await localCounts(), { subs: 0, reports: 3 });
});

test('a new song is matched to the catalogue and shows in the Inbox; text is stored unchanged', async () => {
  const a = (await pool.query(`INSERT INTO artists (name, data_source) VALUES ($1,'manual') RETURNING id`, [`${P} Known Band`])).rows[0].id;
  const s = (await pool.query(`INSERT INTO songs (title, status, published, data_source) VALUES ($1,'included',true,'manual') RETURNING id`, [`${P} Known Song`])).rows[0].id;
  await pool.query('INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)', [s, a]);
  const note = `${P} <b>bold</b> & "quotes"`;
  await put({ kind: 'new_song', title: `${P} Known Song`, artist_name: `${P} Known Band`, note });
  await pullSuggestions({ hosted, local: pool });
  const sub = (await pool.query('SELECT * FROM song_submissions WHERE song_title = $1', [`${P} Known Song`])).rows[0];
  assert.strictEqual(sub.existing_song_id, s);
  assert.strictEqual(sub.submission_reason, note);
  const listed = (await inbox.listInbox(pool)).find((r) => r.song_title === `${P} Known Song`);
  assert.ok(listed && listed.match && listed.match.song_id === s);
});

test('a year outside what the inbox allows is left off rather than failing the batch', async () => {
  await put({ kind: 'new_song', title: `${P} Old`, artist_name: `${P} Band`, release_year: 1500 });
  await put({ kind: 'new_song', title: `${P} Fine`, artist_name: `${P} Band`, release_year: 2001 });
  const r = await pullSuggestions({ hosted, local: pool });
  assert.strictEqual(r.imported.new_song, 2);
  const old = (await pool.query('SELECT release_year FROM song_submissions WHERE song_title = $1', [`${P} Old`])).rows[0];
  assert.strictEqual(old.release_year, null);
});

test('hostedPoolFromEnv needs every credential and verifies TLS unless told otherwise, without echoing a secret', () => {
  const env = { SUGGESTIONS_PULL_DB_HOST: 'h.example', SUGGESTIONS_PULL_DB_PORT: '5432', SUGGESTIONS_PULL_DB_NAME: 'd',
    SUGGESTIONS_PULL_DB_USER: 'vegan_playlist_pull', SUGGESTIONS_PULL_DB_PASSWORD: 'SECRETPW' };
  for (const key of Object.keys(env)) {
    if (key === 'SUGGESTIONS_PULL_DB_PORT') continue;
    const bad = { ...env }; delete bad[key];
    assert.throws(() => hostedPoolFromEnv(bad), (e) => e.code === 'MISSING_CREDENTIAL' && !/SECRETPW/.test(String(e.message)), key);
  }
  const p = hostedPoolFromEnv(env);
  assert.deepStrictEqual(p.options.ssl, { rejectUnauthorized: true });
  p.end();
  const q = hostedPoolFromEnv({ ...env, SUGGESTIONS_PULL_DB_SSL: 'false' });
  assert.ok(!q.options.ssl);
  q.end();
});

test('a broken link sent before a description was required is imported, not dropped', async () => {
  await put({ kind: 'broken_link', song_id: 5, field: 'video' });
  const r = await pullSuggestions({ hosted, local: pool });
  assert.deepStrictEqual(r.imported, { broken_link: 1 });
  assert.strictEqual(r.dropped, 0);
});
