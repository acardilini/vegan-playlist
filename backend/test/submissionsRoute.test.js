const { test, before, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { createApp } = require('../app');

// Sentinel ZZZSUB: submitter_name, the duplicate-target song and its artist all start with it.
const P = 'ZZZSUB';
let server; let base;

const post = async (body) => {
  const r = await fetch(base + '/api/submissions/submit', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  let json = null; try { json = await r.json(); } catch { /* none */ }
  return { status: r.status, json };
};
const rows = async () => (await pool.query(`SELECT * FROM song_submissions WHERE submitter_name LIKE $1`, [`${P}%`])).rows;
const valid = (over = {}) => ({ song_title: `${P} Song`, artist_name: `${P} Artist`, submitter_name: `${P} Tester`, ...over });

async function cleanup() {
  await pool.query(`DELETE FROM song_submissions WHERE submitter_name LIKE $1`, [`${P}%`]);
  const ids = (await pool.query(`SELECT id FROM songs WHERE title LIKE $1`, [`${P}%`])).rows.map((r) => r.id);
  if (ids.length) {
    await pool.query(`DELETE FROM song_artists WHERE song_id = ANY($1)`, [ids]);
    await pool.query(`DELETE FROM songs WHERE id = ANY($1)`, [ids]);
  }
  await pool.query(`DELETE FROM artists WHERE name LIKE $1`, [`${P}%`]);
}

before(async () => {
  await cleanup();
  const app = createApp({ limits: { submit: { max: 100000 }, general: { max: 100000 } } });
  server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await cleanup();
  await new Promise((r) => server.close(r));
  await pool.end();
});

test('a valid suggestion is stored and only the safe fields come back', async () => {
  const r = await post(valid({ album_name: `${P} Album`, release_year: '1999', youtube_url: 'https://youtu.be/abc', lyrics_excerpt: 'a short line' }));
  assert.strictEqual(r.status, 201);
  assert.ok(r.json.message);
  assert.deepStrictEqual(Object.keys(r.json.submission).sort(),
    ['already_exists', 'artist_name', 'created_at', 'id', 'song_title', 'status']);
  assert.strictEqual(r.json.submission.already_exists, false);
  const stored = await rows();
  assert.strictEqual(stored.length, 1);
  assert.strictEqual(stored[0].release_year, 1999);
  assert.strictEqual(stored[0].lyrics_excerpt, 'a short line');
});

test('over-long, unsafe and wrongly typed fields are rejected before anything is stored', async () => {
  const before = (await rows()).length;
  const cases = [
    valid({ lyrics_excerpt: 'x'.repeat(501) }),
    valid({ song_title: 'x'.repeat(201) }),
    valid({ youtube_url: 'javascript:alert(1)' }),
    valid({ album_name: 5 }),
    valid({ release_year: 'abc' }),
    { song_title: `${P} no artist`, submitter_name: `${P} Tester` },
  ];
  for (const c of cases) {
    const r = await post(c);
    assert.strictEqual(r.status, 400, JSON.stringify(c).slice(0, 80));
    assert.ok(typeof r.json.error === 'string');
  }
  assert.strictEqual((await rows()).length, before, 'nothing was stored');
});

test('a bad email gets the friendly message from the database check', async () => {
  const r = await post(valid({ submitter_email: 'not-an-email' }));
  assert.strictEqual(r.status, 400);
  assert.match(r.json.error, /email/i);
});

test('a suggestion for a song that is already live says so', async () => {
  const artistId = (await pool.query(`INSERT INTO artists (name, data_source) VALUES ($1,'manual') RETURNING id`, [`${P} Dup Artist`])).rows[0].id;
  const songId = (await pool.query(
    `INSERT INTO songs (title, status, published, data_source) VALUES ($1,'included',true,'manual') RETURNING id`, [`${P} Dup Song`])).rows[0].id;
  await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [songId, artistId]);
  const r = await post(valid({ song_title: `${P} Dup Song`, artist_name: `${P} Dup Artist` }));
  assert.strictEqual(r.status, 201);
  assert.strictEqual(r.json.submission.already_exists, true);
});
