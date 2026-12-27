const { test, before, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { createApp } = require('../app');
const data = require('../services/pageData');
const theme = require('../data/taxonomy.json').themes[0];

// Sentinel ZZZSEO (songs, artists and the album are named with it; cleanup is by that prefix).
const P = 'ZZZSEO';
let server; let base; let live; let hidden; let zed; let alpha; let quiet;

async function cleanup() {
  await pool.query(`DELETE FROM songs WHERE title LIKE $1`, [`${P}%`]); // song_artists and analysis rows cascade
  await pool.query(`DELETE FROM artists WHERE name LIKE $1`, [`${P}%`]);
  await pool.query(`DELETE FROM albums WHERE name LIKE $1`, [`${P}%`]);
}
const id = async (sql, params) => (await pool.query(`${sql} RETURNING id`, params)).rows[0].id;
const mkArtist = (name) => id(`INSERT INTO artists (name, data_source) VALUES ($1,'manual')`, [`${P} ${name}`]);
const link = (song, artist) => pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [song, artist]);

before(async () => {
  await cleanup();
  const album = await id(`INSERT INTO albums (name, release_date, data_source) VALUES ($1,'1855-05-01','manual')`, [`${P} Album`]);
  alpha = await mkArtist('Alpha');
  zed = await mkArtist('Zed');
  quiet = await mkArtist('Quiet');
  live = await id(`INSERT INTO songs (title, status, published, genre, album_id, data_source)
    VALUES ($1,'included',true,'grindcore',$2,'manual')`, [`${P} Live`, album]);
  hidden = await id(`INSERT INTO songs (title, status, published, data_source) VALUES ($1,'included',false,'manual')`, [`${P} Hidden`]);
  await link(live, zed);
  await link(live, alpha);
  await link(hidden, quiet);
  await pool.query(
    `INSERT INTO song_lyric_analysis (song_id, model_used, analyzed_at, lyrical_tone, themes, topics, advocacy, tactics, moral_frames, lyric_summary)
     VALUES ($1,'zzzseo-model','2026-11-01 10:00:00','angry','[]'::jsonb,$2::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,$3)`,
    [live, JSON.stringify([{ code: 'cows', evidence: `${P} quoted lyric` }, { code: 'apathy' }, { code: 'hunters' }]), `${P} summary`]);
  await pool.query(`UPDATE song_lyric_analysis SET themes = $2::jsonb WHERE song_id = $1`,
    [live, JSON.stringify([{ code: theme.id, evidence: `${P} quoted theme` }])]);
  await pool.query(
    `INSERT INTO song_audio_analysis (song_id, model_used, audio_status, analyzed_at, sonic_summary)
     VALUES ($1,'zzzseo-model','OK','2026-11-01 10:00:00',$2)`, [live, `${P} sounds loud`]);
  server = createApp({ limits: { general: { max: 100000 } } }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.close(); await cleanup(); await pool.end(); });

test('a live song, with public parts only', async () => {
  const s = await data.songData(pool, live);
  assert.deepEqual(s.artists.map((a) => a.name), [`${P} Zed`, `${P} Alpha`]);
  assert.deepEqual([s.title, s.year, s.genre, s.parentGenre, s.album, s.summary],
    [`${P} Live`, 1855, 'grindcore', 'metal', `${P} Album`, `${P} summary`]);
  assert.deepEqual(s.subjects, [{ code: 'cows', label: 'Cows' }]); // not the attitude or the people it also names
  assert.equal(s.sound, `${P} sounds loud`);
  assert.deepEqual(s.themes, [theme.label]);
  assert.ok(!JSON.stringify(s).includes('quoted '));
});

test('nothing for an unlisted song or a bad id', async () => {
  for (const bad of [hidden, '12abc', '0', 999999999, '99999999999']) assert.equal(await data.songData(pool, bad), null, String(bad));
  assert.equal(await data.artistData(pool, '99999999999'), null); // larger than the database's ids: not an error
});

test('an artist lists only listed songs', async () => {
  const a = await data.artistData(pool, String(zed));
  assert.deepEqual(a.songs, [{ id: live, title: `${P} Live`, year: 1855, summary: `${P} summary` }]);
  assert.equal(a.factsLine, '1 song');
  assert.equal(await data.artistData(pool, quiet), null);
  assert.equal(await data.artistData(pool, 'nope'), null);
});

test("an artist's songs carry the curator's wording of the summary when there is one", async () => {
  await pool.query(`INSERT INTO song_summaries (song_id, side, text) VALUES ($1,'lyrics',$2)`, [live, `${P} reworded`]);
  try {
    assert.equal((await data.artistData(pool, zed)).songs[0].summary, `${P} reworded`);
  } finally {
    await pool.query(`DELETE FROM song_summaries WHERE song_id = $1`, [live]);
  }
});

test('the artist list has every artist with a listed song, and no other', async () => {
  const ours = (await data.listArtists(pool)).filter((a) => a.name.startsWith(P));
  assert.deepEqual(ours, [{ id: alpha, name: `${P} Alpha` }, { id: zed, name: `${P} Zed` }]);
});

test('the facts line reads as the artist page does', () => {
  assert.equal(data.factsLine({ country: 'Germany', first_release_year: 1996, last_release_year: 2024 }, 7),
    'Germany · 7 songs · Released 1996–2024');
  assert.equal(data.factsLine({ first_release_year: 1999, last_release_year: 1999 }, 1), '1 song · Released 1999');
  assert.equal(data.factsLine({ first_release_year: 2020, last_release_year: 2001 }, 2), '2 songs · Last release 2001');
  assert.equal(data.factsLine({ first_release_year: 1999 }, 2), '2 songs · First release 1999');
  assert.equal(data.factsLine(null, 3), '3 songs');
});

test('list pages count what the search counts', async () => {
  for (const page of [{ kind: 'genre', value: 'punk' }, { kind: 'subject', value: 'cows' }]) {
    const key = page.kind === 'genre' ? 'parent_genres' : 'targets';
    const api = await (await fetch(`${base}/api/spotify/search?${key}=${page.value}&limit=1`)).json();
    const r = await data.listSongs(pool, page, 5);
    assert.equal(r.total, api.pagination.total);
    assert.equal(r.songs.length, 5);
  }
  const duet = (await data.listSongs(pool, { kind: 'subject', value: 'cows' }, 5000)).songs.find((s) => s.id === live);
  assert.deepEqual(duet, { id: live, title: `${P} Live`, artists: `${P} Zed, ${P} Alpha` });
  const index = await data.listIndex(pool);
  assert.ok(index.songs > 0 && index.artists > 0);
  assert.ok(index.genres.length > 0 && index.genres.every((g) => g.count >= 10 && g.value !== 'other'));
  assert.ok(index.subjects.every((s) => s.count >= 10 && s.value !== 'apathy'));
  assert.equal(index.subjects.find((s) => s.value === 'cows').count,
    (await data.listSongs(pool, { kind: 'subject', value: 'cows' }, 1)).total);
});

test('an unknown story is nothing; a real one has its title', async () => {
  assert.equal(await data.storyData('zzzseo-none'), null);
  assert.equal(await data.storyData('constructor'), null);
  assert.ok((await data.storyData('who-gets-named')).title);
});
