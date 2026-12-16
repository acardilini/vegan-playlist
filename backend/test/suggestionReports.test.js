// Sentinel ZZZSGQ. Report rows use hosted ids from 910000000 so they cannot collide with real pulled reports.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const express = require('express');

const PW = 'ZZZSGQ-test-pw';
process.env.ADMIN_PASSWORD = PW;
const pool = require('../database/db');
const adminRouter = require('../routes/admin');
const reports = require('../services/suggestionReports');
const curation = require('../services/curation');

const BASE = 910000000;
let nextId = BASE;
let server; let base; let songId; let artistId; let albumId;
const H = { 'X-Admin-Password': PW, 'Content-Type': 'application/json' };
const call = (method, p, body, headers = H) => fetch(base + p, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });

async function addReport(over = {}) {
  const id = ++nextId;
  await pool.query(
    `INSERT INTO suggestion_reports (hosted_id, kind, song_id, artist_id, field, note, link, evidence_url, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8, now() - interval '1 hour' + ($1::int - $9) * interval '1 second')`,
    [id, over.kind || 'song_details', over.song_id === undefined ? songId : over.song_id, over.artist_id === undefined ? null : over.artist_id,
      over.field || 'title', over.note === undefined ? 'ZZZSGQ note' : over.note, over.link || null, over.evidence_url || null, BASE]);
  return (await pool.query('SELECT id FROM suggestion_reports WHERE hosted_id = $1', [id])).rows[0].id;
}
async function clean() {
  await pool.query('DELETE FROM suggestion_reports WHERE hosted_id >= $1 AND hosted_id < $2', [BASE, BASE + 1000]);
  await pool.query(`DELETE FROM artist_members WHERE artist_id IN (SELECT id FROM artists WHERE name LIKE 'ZZZSGQ%')`);
  await pool.query(`DELETE FROM song_artists WHERE song_id IN (SELECT id FROM songs WHERE title LIKE 'ZZZSGQ%')`);
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZSGQ%'`);
  await pool.query(`DELETE FROM albums WHERE name LIKE 'ZZZSGQ%'`);
  await pool.query(`DELETE FROM artists WHERE name LIKE 'ZZZSGQ%'`);
}
before(async () => {
  await clean();
  const app = express(); app.use(express.json()); app.use('/api/admin', adminRouter);
  await new Promise((r) => { server = app.listen(0, '127.0.0.1', r); });
  base = `http://127.0.0.1:${server.address().port}/api/admin`;
  artistId = (await pool.query(`INSERT INTO artists (name, country, formed_year, website_url, vegan_stance, data_source)
    VALUES ('ZZZSGQ Band','Norway',1996,'https://band.example','EXPLICIT_VEGAN_BAND','manual') RETURNING id`)).rows[0].id;
  albumId = (await pool.query(`INSERT INTO albums (name, release_date, data_source) VALUES ('ZZZSGQ Album','2001-05-01','manual') RETURNING id`)).rows[0].id;
  songId = (await pool.query(`INSERT INTO songs (title, album_id, genre, language, status, published, data_source)
    VALUES ('ZZZSGQ Song', $1, 'Punk', '{English}', 'included', true, 'manual') RETURNING id`, [albumId])).rows[0].id;
  await pool.query('INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)', [songId, artistId]);
  await pool.query(`INSERT INTO artist_members (artist_id, name) VALUES ($1,'ZZZSGQ Ann'), ($1,'ZZZSGQ Bob')`, [artistId]);
});
after(async () => { await clean(); await new Promise((r) => server.close(r)); await pool.end(); });

const mine = (rows) => rows.filter((r) => String(r.note || '').startsWith('ZZZSGQ'));

test('a pending report lists oldest first with its target and what the site says now', async () => {
  const a = await addReport({ field: 'title', note: 'ZZZSGQ first' });
  const b = await addReport({ kind: 'artist_details', song_id: null, artist_id: artistId, field: 'country', note: 'ZZZSGQ second' });
  const rows = mine(await reports.listReports(pool));
  assert.deepStrictEqual(rows.map((r) => r.id).slice(0, 2), [a, b]);
  assert.deepStrictEqual(rows[0].target, { type: 'song', id: songId, name: 'ZZZSGQ Song' });
  assert.strictEqual(rows[0].current, 'ZZZSGQ Song');
  assert.deepStrictEqual(rows[1].target, { type: 'artist', id: artistId, name: 'ZZZSGQ Band' });
  assert.strictEqual(rows[1].current, 'Norway');
});

test('the current value is read for every allow-listed field and is null for the others', async () => {
  const want = [
    ['song_details', 'artist', 'ZZZSGQ Band'], ['song_details', 'album', 'ZZZSGQ Album'], ['song_details', 'year', '2001'],
    ['song_details', 'genre', 'Punk'], ['song_details', 'language', 'English'], ['song_details', 'other', null],
    ['broken_link', 'spotify', null],
  ];
  for (const [kind, field, expected] of want) {
    const id = await addReport({ kind, field, note: 'ZZZSGQ f' });
    const r = (await reports.listReports(pool)).find((x) => x.id === id);
    assert.strictEqual(r.current, expected, `${kind}:${field}`);
  }
  const artistWant = [['formed_year', '1996'], ['website', 'https://band.example'], ['members', 'ZZZSGQ Ann, ZZZSGQ Bob'], ['other', null]];
  for (const [field, expected] of artistWant) {
    const id = await addReport({ kind: 'artist_details', song_id: null, artist_id: artistId, field, note: 'ZZZSGQ a' });
    assert.strictEqual((await reports.listReports(pool)).find((x) => x.id === id).current, expected, field);
  }
  const stance = await addReport({ kind: 'vegan_stance', song_id: null, artist_id: artistId, field: 'band_vegan', note: 'ZZZSGQ s', evidence_url: 'https://e.example' });
  assert.strictEqual((await reports.listReports(pool)).find((x) => x.id === stance).current, 'EXPLICIT_VEGAN_BAND');
});

test('a report whose song was deleted lists with no target and no current value', async () => {
  const id = await addReport({ song_id: 2147483000, field: 'title', note: 'ZZZSGQ gone' });
  const r = (await reports.listReports(pool)).find((x) => x.id === id);
  assert.strictEqual(r.target, null);
  assert.strictEqual(r.current, null);
});

test('a row has exactly the listed keys, an unsafe link is dropped, and visitor text never appears in current', async () => {
  const id = await addReport({ kind: 'broken_link', field: 'spotify', link: 'javascript:alert(1)', note: 'ZZZSGQ SECRETWORDS' });
  const r = (await reports.listReports(pool)).find((x) => x.id === id);
  assert.deepStrictEqual(Object.keys(r).sort(), ['created_at', 'current', 'evidence_url', 'field', 'id', 'kind', 'link', 'note', 'target']);
  assert.strictEqual(r.link, null);
  assert.ok(!String(r.current).includes('SECRETWORDS'));
});

test('Done and Dismiss change only the status and each works once', async () => {
  const song0 = (await pool.query('SELECT * FROM songs WHERE id = $1', [songId])).rows[0];
  const art0 = (await pool.query('SELECT * FROM artists WHERE id = $1', [artistId])).rows[0];
  const d = await addReport({ note: 'ZZZSGQ done' });
  const x = await addReport({ note: 'ZZZSGQ dismiss' });
  await reports.setReportStatus(pool, d, 'done');
  await reports.setReportStatus(pool, x, 'dismissed');
  const st = (id) => pool.query('SELECT status FROM suggestion_reports WHERE id = $1', [id]).then((r) => r.rows[0].status);
  assert.strictEqual(await st(d), 'done');
  assert.strictEqual(await st(x), 'dismissed');
  assert.deepStrictEqual((await pool.query('SELECT * FROM songs WHERE id = $1', [songId])).rows[0], song0);
  assert.deepStrictEqual((await pool.query('SELECT * FROM artists WHERE id = $1', [artistId])).rows[0], art0);
  await assert.rejects(reports.setReportStatus(pool, d, 'done'), { code: 'NOT_PENDING' });
  await assert.rejects(reports.setReportStatus(pool, d, 'dismissed'), { code: 'NOT_PENDING' });
  await assert.rejects(reports.setReportStatus(pool, 2147483000, 'done'), { code: 'NOT_FOUND' });
  await assert.rejects(reports.setReportStatus(pool, x, 'applied'), { code: 'BAD_INPUT' });
  assert.ok(!(await reports.listReports(pool)).some((r) => r.id === d || r.id === x), 'resolved rows leave the queue');
});

test('reportCounts and the curation counts carry the pending number', async () => {
  const before = (await reports.reportCounts(pool)).pending;
  const id = await addReport({ note: 'ZZZSGQ count' });
  assert.strictEqual((await reports.reportCounts(pool)).pending, before + 1);
  assert.strictEqual((await curation.queueCounts(pool)).reports, before + 1);
  await reports.setReportStatus(pool, id, 'dismissed');
});

test('the report routes need the admin header and work with it', async () => {
  for (const [m, p] of [['GET', '/curation/reports'], ['POST', '/curation/reports/1/done'], ['POST', '/curation/reports/1/dismiss']]) {
    assert.strictEqual((await call(m, p, m === 'POST' ? {} : undefined, { 'Content-Type': 'application/json' })).status, 401, `${m} ${p}`);
  }
  const id = await addReport({ note: 'ZZZSGQ route' });
  const list = await (await call('GET', '/curation/reports')).json();
  assert.ok(list.rows.some((r) => r.id === id));
  assert.strictEqual((await call('POST', `/curation/reports/${id}/done`, {})).status, 200);
  assert.strictEqual((await call('POST', `/curation/reports/${id}/done`, {})).status, 409);
  assert.strictEqual((await call('POST', '/curation/reports/2147483000/dismiss', {})).status, 404);
  assert.strictEqual((await call('POST', '/curation/reports/abc/dismiss', {})).status, 404);
});
