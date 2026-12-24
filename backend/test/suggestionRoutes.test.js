// Sentinel ZZZSGR. The route is built with an injected clock and fetch: no network, no waiting.
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const pool = require('../database/db');
const { createApp } = require('../app');
const { suggestionsConfigProblem } = require('../routes/suggestions');

const P = 'ZZZSGR';
const ENV = { TURNSTILE_SECRET: 'ts-secret-ZZZ', TURNSTILE_SITE_KEY: 'site-key-ZZZ', SUGGESTIONS_SIGNING_SECRET: 's'.repeat(40) };
let clock = Date.UTC(2026, 11, 16, 12, 0, 0);
let turnstile = 'pass'; // pass | fail | reject | hang
const fetchImpl = async () => {
  if (turnstile === 'hang') return new Promise(() => {});
  if (turnstile === 'reject') throw new Error('network down');
  return { ok: true, status: 200, json: async () => ({ success: turnstile === 'pass' }) };
};

let servers = [];
async function serve(opts = {}, limits = { submit: { max: 100000 }, general: { max: 100000 } }) {
  const app = createApp({
    admin: false, limits,
    suggestions: opts === false ? false : { env: ENV, fetchImpl, now: () => clock, turnstileTimeoutMs: 40, ...opts },
  });
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  servers.push(server);
  return `http://127.0.0.1:${server.address().port}`;
}
const json = async (r) => { try { return await r.json(); } catch { return null; } };

// Loads the form (a token), waits the 5 seconds a person would, and posts.
async function send(base, body, { token, ts = 'tok', wait = 5000 } = {}) {
  let t = token;
  if (t === undefined) {
    t = (await json(await fetch(base + '/api/suggestions/start'))).token;
    clock += wait;
  }
  const r = await fetch(base + '/api/suggestions', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, form_token: t, cf_turnstile_response: ts }),
  });
  return { status: r.status, json: await json(r) };
}
const rows = async () => (await pool.query(`SELECT * FROM visitor_suggestions WHERE title LIKE $1 OR note LIKE $1`, [`${P}%`])).rows;
const newSong = (over = {}) => ({ kind: 'new_song', title: `${P} Song`, artist_name: `${P} Band`, ...over });

async function cleanup() {
  await pool.query(`DELETE FROM visitor_suggestions WHERE title LIKE $1 OR note LIKE $1`, [`${P}%`]);
  await pool.query(`DELETE FROM song_artists WHERE song_id IN (SELECT id FROM songs WHERE title LIKE $1)`, [`${P}%`]);
  await pool.query(`DELETE FROM songs WHERE title LIKE $1`, [`${P}%`]);
  await pool.query(`DELETE FROM artists WHERE name LIKE $1`, [`${P}%`]);
}
let liveSong; let pendingSong; let liveArtist;
before(async () => {
  await cleanup();
  liveArtist = (await pool.query(`INSERT INTO artists (name, data_source) VALUES ($1,'manual') RETURNING id`, [`${P} LiveArtist`])).rows[0].id;
  liveSong = (await pool.query(`INSERT INTO songs (title, status, published, data_source) VALUES ($1,'included',true,'manual') RETURNING id`, [`${P} Live`])).rows[0].id;
  pendingSong = (await pool.query(`INSERT INTO songs (title, status, published, data_source) VALUES ($1,'pending',false,'manual') RETURNING id`, [`${P} Pending`])).rows[0].id;
  await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [liveSong, liveArtist]);
});
beforeEach(() => { turnstile = 'pass'; });
after(async () => {
  await cleanup();
  await Promise.all(servers.map((s) => new Promise((r) => s.close(r))));
  await pool.end();
});

test('a good suggestion stores one row and the reply is exactly { ok: true }', async () => {
  const base = await serve();
  const before = (await rows()).length;
  const r = await send(base, newSong({ album: `${P} Album`, release_year: '1999', link: 'https://a.example/x' }));
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(r.json, { ok: true });
  const stored = await rows();
  assert.strictEqual(stored.length, before + 1);
  assert.strictEqual(stored[stored.length - 1].release_year, 1999);
});

test('every kind can be sent against a live target', async () => {
  const base = await serve();
  const sent = [
    { kind: 'broken_link', song_id: liveSong, field: 'spotify', note: `${P} broken` },
    { kind: 'song_details', song_id: liveSong, field: 'year', note: `${P} year` },
    { kind: 'artist_details', artist_id: liveArtist, field: 'country', note: `${P} country` },
    { kind: 'vegan_stance', artist_id: liveArtist, field: 'band_vegan', evidence_url: 'https://a.example/i', note: `${P} stance` },
  ];
  for (const b of sent) assert.deepStrictEqual((await send(base, b)).json, { ok: true }, b.kind);
});

test('a filled honeypot gets a success reply and stores nothing', async () => {
  const base = await serve();
  const before = (await rows()).length;
  const r = await send(base, { ...newSong({ title: `${P} Honey` }), website: 'http://spam.example' });
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(r.json, { ok: true });
  assert.strictEqual((await rows()).length, before);
});

test('a missing, forged, too-young or expired form token is refused and stores nothing', async () => {
  const base = await serve();
  const before = (await rows()).length;
  const fresh = (await json(await fetch(base + '/api/suggestions/start'))).token;
  const tries = [
    await send(base, newSong(), { token: '' }),
    await send(base, newSong(), { token: 'forged.' + 'a'.repeat(64) }),
    await send(base, newSong(), { token: fresh }), // no wait: a bot posting instantly
  ];
  clock += 3 * 3600 * 1000;
  tries.push(await send(base, newSong(), { token: fresh })); // expired
  for (const r of tries) {
    assert.strictEqual(r.status, 400);
    assert.deepStrictEqual(r.json, { error: 'Please reload the page and try again.' });
  }
  assert.strictEqual((await rows()).length, before);
});

test('Turnstile saying no, failing or hanging refuses the suggestion', async () => {
  const base = await serve();
  const before = (await rows()).length;
  for (const mode of ['fail', 'reject', 'hang']) {
    turnstile = mode;
    const r = await send(base, newSong());
    assert.strictEqual(r.status, 400, mode);
    assert.deepStrictEqual(r.json, { error: 'The check did not pass. Please try again.' });
  }
  const none = await send(base, newSong(), { ts: '' });
  assert.strictEqual(none.status, 400);
  assert.strictEqual((await rows()).length, before);
});

test('the daily cap and the waiting cap refuse with 503 and store nothing', async () => {
  const daily = await serve({ caps: { daily: 2, waiting: 500 } });
  const before = (await rows()).length;
  assert.strictEqual((await send(daily, newSong({ title: `${P} d1` }))).status, 200);
  assert.strictEqual((await send(daily, newSong({ title: `${P} d2` }))).status, 200);
  const third = await send(daily, newSong({ title: `${P} d3` }));
  assert.strictEqual(third.status, 503);
  assert.deepStrictEqual(third.json, { error: 'Suggestions are paused, please try again later.' });
  assert.strictEqual((await rows()).length, before + 2);

  const full = await serve({ caps: { daily: 100, waiting: 0 } });
  const r = await send(full, newSong({ title: `${P} full` }));
  assert.strictEqual(r.status, 503);
  assert.strictEqual((await rows()).length, before + 2);
});

test('a target that is not live or does not exist is refused', async () => {
  const base = await serve();
  const before = (await rows()).length;
  const bad = [
    { kind: 'broken_link', song_id: pendingSong, field: 'spotify', note: `${P} x` },
    { kind: 'broken_link', song_id: 2147483000, field: 'spotify', note: `${P} x` },
    { kind: 'artist_details', artist_id: 2147483000, field: 'country', note: `${P} x` },
  ];
  for (const b of bad) {
    const r = await send(base, b);
    assert.strictEqual(r.status, 400, JSON.stringify(b));
  }
  assert.deepStrictEqual((await send(base, bad[0])).json, { error: 'That song or artist could not be found.' });
  assert.strictEqual((await rows()).length, before);
});

test('hostile input is a 400, never stored and never a 500', async () => {
  const base = await serve();
  const before = (await rows()).length;
  const hostile = [
    { kind: 'vegan_stance', artist_id: liveArtist, field: 'band_vegan' }, // no evidence link
    { kind: 'vegan_stance', artist_id: liveArtist, field: 'band_vegan', evidence_url: 'javascript:alert(1)' },
    { kind: 'song_details', song_id: '1 OR 1=1', field: 'year', note: `${P}` },
    { kind: 'song_details', song_id: liveSong, field: 'year', note: `${P}` + 'x'.repeat(600) },
    { kind: 'nope' }, { kind: ['new_song'] }, {}, { kind: 'new_song', title: { $gt: '' }, artist_name: 'b' },
  ];
  for (const b of hostile) assert.strictEqual((await send(base, b)).status, 400, JSON.stringify(b));
  assert.strictEqual((await rows()).length, before);
});

test('markup in a note is stored as the literal text', async () => {
  const base = await serve();
  const note = `${P} <img src=x onerror=alert(1)>`;
  assert.strictEqual((await send(base, { kind: 'song_details', song_id: liveSong, field: 'other', note })).status, 200);
  assert.ok((await rows()).some((r) => r.note === note));
});

test('replies never contain a secret, a token or an error message', async () => {
  const base = await serve();
  const texts = [];
  turnstile = 'fail';
  const bad = await send(base, newSong());
  texts.push(JSON.stringify(bad.json));
  texts.push(JSON.stringify((await send(base, {}))));
  texts.push(JSON.stringify(await json(await fetch(base + '/api/suggestions/start'))).replace(/"token":"[^"]*"/, ''));
  const all = texts.join(' ');
  for (const secret of [ENV.TURNSTILE_SECRET, ENV.SUGGESTIONS_SIGNING_SECRET]) assert.ok(!all.includes(secret));
});

test('the sixth request in an hour from one address is limited', async () => {
  const base = await serve({}, { submit: { max: 5 }, general: { max: 100000 } });
  const codes = [];
  for (let i = 0; i < 6; i++) codes.push((await send(base, newSong({ title: `${P} rl${i}` }))).status);
  assert.deepStrictEqual(codes, [200, 200, 200, 200, 200, 429]);
});

test('a database failure is a plain 500 and logs no SQL or message', async () => {
  const boom = { query: async () => { throw Object.assign(new Error('SELECT secret_column FROM visitor_suggestions'), { code: 'XX000' }); } };
  const base = await serve({ db: boom });
  const seen = []; const orig = console.error; console.error = (...a) => seen.push(a.join(' '));
  let r;
  try { r = await send(base, newSong()); } finally { console.error = orig; }
  assert.strictEqual(r.status, 500);
  assert.deepStrictEqual(r.json, { error: 'Server error' });
  assert.deepStrictEqual(seen.filter((s) => /SELECT|secret_column|visitor_suggestions/.test(s)), []);
});

test('with suggestions off, the route is 404 and the status says so', async () => {
  const base = await serve(false);
  const r = await fetch(base + '/api/suggestions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.strictEqual(r.status, 404);
  assert.deepStrictEqual(await json(await fetch(base + '/api/suggestions/status')), { enabled: false });
  assert.strictEqual((await fetch(base + '/api/suggestions/start')).status, 404);
});

test('with suggestions on, the status carries the public site key and nothing else', async () => {
  const base = await serve();
  assert.deepStrictEqual(await json(await fetch(base + '/api/suggestions/status')), { enabled: true, siteKey: ENV.TURNSTILE_SITE_KEY });
});

test('the old submit route is gone', async () => {
  const base = await serve();
  const r = await fetch(base + '/api/submissions/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.strictEqual(r.status, 404);
  assert.ok(!fs.existsSync(path.join(__dirname, '..', 'routes', 'submissions.js')));
});

test('startup refuses without the three settings, and a short signing secret', () => {
  assert.strictEqual(suggestionsConfigProblem(ENV), null);
  for (const key of Object.keys(ENV)) assert.ok(suggestionsConfigProblem({ ...ENV, [key]: '' }), `${key} missing`);
  assert.ok(suggestionsConfigProblem({ ...ENV, SUGGESTIONS_SIGNING_SECRET: 'short' }));
  const src = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.match(src, /process\.env\.SUGGESTIONS_ENABLED === 'true'/);
  assert.match(src, /suggestionsConfigProblem/);
  const bat = fs.readFileSync(path.join(__dirname, '..', '..', 'start-vegan-playlist.bat'), 'utf8');
  assert.ok(!bat.includes('SUBMISSIONS_ENABLED') && !bat.includes('SUGGESTIONS_ENABLED'));
});
