const { test, before, after } = require('node:test');
const assert = require('node:assert');
const express = require('express');

// Test-only admin password, set before the router is required (never the real one).
const PW = 'ZZZCTR-test-pw';
process.env.ADMIN_PASSWORD = PW;
const pool = require('../database/db');
const adminRouter = require('../routes/admin');

// Fixture sentinel for this file: ZZZCTR (artist names, song titles). Proposal rows cascade from the artists.
let server, base, liveId;
const H = { 'X-Admin-Password': PW, 'Content-Type': 'application/json' };
const call = (method, p, body, headers = H) => fetch(base + p, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });

async function clean() {
  await pool.query(`DELETE FROM song_artists WHERE song_id IN (SELECT id FROM songs WHERE title LIKE 'ZZZCTR%')`);
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZCTR%'`);
  await pool.query(`DELETE FROM artists WHERE name LIKE 'ZZZCTR%'`);
}

before(async () => {
  await clean();
  const app = express();
  app.use(express.json());
  app.use('/api/admin', adminRouter);
  await new Promise((r) => { server = app.listen(0, '127.0.0.1', r); });
  base = `http://127.0.0.1:${server.address().port}/api/admin`;
  liveId = (await pool.query(`INSERT INTO artists (name, data_source) VALUES ('ZZZCTR Live','manual') RETURNING id`)).rows[0].id;
  await pool.query(
    `INSERT INTO artist_enrichment_proposals (artist_id, proposed_country, country_source, country_confidence, layers_completed, review_status, updated_at)
     VALUES ($1,'Norway','Gemini Web Search','MEDIUM','{}','pending',CURRENT_TIMESTAMP)`, [liveId]);
  const songId = (await pool.query(`INSERT INTO songs (title, status, published, data_source) VALUES ('ZZZCTR song','included',true,'manual') RETURNING id`)).rows[0].id;
  await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [songId, liveId]);
});
after(async () => { await clean(); await new Promise((r) => server.close(r)); await pool.end(); });

const ROUTES = [
  ['GET', '/countries/counts'],
  ['GET', '/countries?tier=exact'],
  ['POST', '/countries/save', { items: [] }],
];

test('every country route requires the admin header', async () => {
  for (const [m, p, b] of ROUTES) {
    const none = await call(m, p, b, { 'Content-Type': 'application/json' });
    assert.equal(none.status, 401, `${m} ${p}`);
    const wrong = await call(m, p, b, { 'X-Admin-Password': 'nope', 'Content-Type': 'application/json' });
    assert.equal(wrong.status, 401, `${m} ${p} wrong password`);
  }
});

test('counts returns the five tiers and a total', async () => {
  const r = await call('GET', '/countries/counts');
  assert.equal(r.status, 200);
  const c = await r.json();
  assert.deepEqual(Object.keys(c).sort(), ['conflict', 'exact', 'guess', 'likely', 'none', 'total']);
  for (const v of Object.values(c)) assert.equal(typeof v, 'number');
  assert.ok(c.guess >= 1);
});

test('the queue answers the asked tier with the country list; an unknown tier is exact', async () => {
  const guess = await (await call('GET', '/countries?tier=guess')).json();
  assert.equal(guess.tier, 'guess');
  assert.ok(guess.countries.includes('Germany'));
  assert.ok(guess.rows.some((x) => x.name === 'ZZZCTR Live' && x.proposed === 'Norway'));
  const bogus = await (await call('GET', '/countries?tier=bogus')).json();
  assert.equal(bogus.tier, 'exact');
  const none = await (await call('GET', '/countries')).json();
  assert.equal(none.tier, 'exact');
});

test('save writes the chosen country; a second save skips it', async () => {
  const r = await call('POST', '/countries/save', { items: [{ artistId: liveId, country: 'Sweden' }] });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { saved: 1, skipped: [] });
  const a = (await pool.query(`SELECT country, country_source FROM artists WHERE id = $1`, [liveId])).rows[0];
  assert.deepEqual([a.country, a.country_source], ['Sweden', 'Added by curator']);
  const again = await (await call('POST', '/countries/save', { items: [{ artistId: liveId, country: 'Sweden' }] })).json();
  assert.deepEqual(again, { saved: 0, skipped: [{ artistId: liveId, reason: 'has_country' }] });
});

test('bad bodies answer 400 and an unknown artist answers 200 with a skipped reason', async () => {
  const notList = await call('POST', '/countries/save', { items: 'x' });
  assert.equal(notList.status, 400);
  assert.equal((await notList.json()).error, 'BAD_INPUT');
  const tooMany = await call('POST', '/countries/save', { items: Array.from({ length: 301 }, () => ({ artistId: 999999999 })) });
  assert.equal(tooMany.status, 400);
  assert.equal((await call('POST', '/countries/save', {})).status, 400);
  const noBody = await fetch(base + '/countries/save', { method: 'POST', headers: { 'X-Admin-Password': PW } });
  assert.equal(noBody.status, 400);
  const unknown = await call('POST', '/countries/save', { items: [{ artistId: 999999999, country: 'Sweden' }] });
  assert.equal(unknown.status, 200);
  assert.deepEqual(await unknown.json(), { saved: 0, skipped: [{ artistId: 999999999, reason: 'not_found' }] });
});

test('no country response carries evidence or stance', async () => {
  for (const p of ['/countries/counts', '/countries?tier=guess', '/countries?tier=none']) {
    const text = await (await call('GET', p)).text();
    assert.ok(!text.includes('evidence'), p);
    assert.ok(!text.includes('vegan_stance'), p);
  }
});
