const { test, before, after } = require('node:test');
const assert = require('node:assert');
const express = require('express');

// Test-only admin password, set before the router is required (never the real one).
const PW = 'ZZZLNQ-test-pw';
process.env.ADMIN_PASSWORD = PW;
const pool = require('../database/db');
const adminRouter = require('../routes/admin');

// Fixture sentinel for this file: ZZZLNQ (song titles).
let server, base, songId;
const H = { 'X-Admin-Password': PW, 'Content-Type': 'application/json' };
const call = (method, p, body, headers = H) => fetch(base + p, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });

async function clean() {
  await pool.query(`DELETE FROM song_lyric_analysis WHERE song_id IN (SELECT id FROM songs WHERE title LIKE 'ZZZLNQ%')`);
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZLNQ%'`);
}

before(async () => {
  await clean();
  const app = express();
  app.use(express.json());
  app.use('/api/admin', adminRouter);
  await new Promise((r) => { server = app.listen(0, '127.0.0.1', r); });
  base = `http://127.0.0.1:${server.address().port}/api/admin`;
  songId = (await pool.query(`INSERT INTO songs (title, status, published, data_source) VALUES ('ZZZLNQ song','included',true,'manual') RETURNING id`)).rows[0].id;
  await pool.query(
    `INSERT INTO song_lyric_analysis (song_id, model_used, perspective, themes, topics, advocacy, tactics, moral_frames, detected_languages, language_confidence, analyzed_at)
     VALUES ($1,'zzzlnq','CRITIC_PHILOSOPHER','[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'{English}','HIGH','2026-11-01')`, [songId]);
});
after(async () => { await clean(); await new Promise((r) => server.close(r)); await pool.end(); });

const ROUTES = [
  ['GET', '/language-review/counts'],
  ['GET', '/language-review?tier=english'],
  ['POST', '/language-review/save', { items: [] }],
];

test('every language review route requires the admin header', async () => {
  for (const [m, p, b] of ROUTES) {
    const none = await call(m, p, b, { 'Content-Type': 'application/json' });
    assert.equal(none.status, 401, `${m} ${p}`);
    const wrong = await call(m, p, b, { 'X-Admin-Password': 'nope', 'Content-Type': 'application/json' });
    assert.equal(wrong.status, 401, `${m} ${p} wrong password`);
  }
});

test('counts returns the three tiers and none', async () => {
  const c = await (await call('GET', '/language-review/counts')).json();
  assert.deepEqual(Object.keys(c).sort(), ['english', 'low', 'none', 'other']);
  assert.ok(c.english >= 1);
});

test('the list answers the asked tier; an unknown or missing tier is english', async () => {
  const en = await (await call('GET', '/language-review?tier=english')).json();
  assert.equal(en.tier, 'english');
  assert.ok(en.rows.some((r) => r.id === songId && r.title === 'ZZZLNQ song'));
  const low = await (await call('GET', '/language-review?tier=low')).json();
  assert.equal(low.tier, 'low');
  assert.ok(!low.rows.some((r) => r.id === songId));
  for (const q of ['?tier=bogus', '']) {
    const r = await (await call('GET', `/language-review${q}`)).json();
    assert.equal(r.tier, 'english');
  }
});

test('save refuses a bad body with a fixed message and saves a good one', async () => {
  const bad = await call('POST', '/language-review/save', { items: 'nope' });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error, 'BAD_INPUT');
  const none = await call('POST', '/language-review/save', {});
  assert.equal(none.status, 400);
  const ok = await call('POST', '/language-review/save', { items: [{ songId }] });
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { saved: 1, skipped: [] });
  assert.deepEqual((await pool.query('SELECT language FROM songs WHERE id=$1', [songId])).rows[0].language, ['English']);
});
