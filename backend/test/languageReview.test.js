const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const curation = require('../services/curation');

// Unique fixture sentinel for this file: ZZZLNR (song titles, artist names). Fixture songs are live while the file runs
// (the review is for live songs only) and every row is removed in after().

async function mkSong(title, { language = null, status = 'included', published = true, artist = 'ZZZLNR Artist' } = {}) {
  const id = (await pool.query(
    `INSERT INTO songs (title, status, published, language, data_source) VALUES ($1,$2,$3,$4,'manual') RETURNING id`,
    [title, status, published, language])).rows[0].id;
  let a = (await pool.query(`SELECT id FROM artists WHERE name=$1`, [artist])).rows[0];
  if (!a) a = (await pool.query(`INSERT INTO artists (name, data_source) VALUES ($1,'manual') RETURNING id`, [artist])).rows[0];
  await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [id, a.id]);
  return id;
}
async function addAnalysis(songId, { langs = ['English'], conf = 'HIGH', at = '2026-11-01 10:00:00' } = {}) {
  await pool.query(
    `INSERT INTO song_lyric_analysis (song_id, model_used, perspective, themes, topics, advocacy, tactics, moral_frames,
       detected_languages, language_confidence, analyzed_at)
     VALUES ($1,'zzzlnr-model','CRITIC_PHILOSOPHER','[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,$2::text[],$3,$4)`,
    [songId, langs, conf, at]);
}
const dbLang = async (id) => (await pool.query('SELECT language FROM songs WHERE id=$1', [id])).rows[0].language;
const listed = async (tier) => (await curation.languageReviewRows(pool, { tier })).map((r) => r.id);

after(async () => {
  await pool.query(`DELETE FROM song_lyric_analysis WHERE song_id IN (SELECT id FROM songs WHERE title LIKE 'ZZZLNR%')`);
  await pool.query(`DELETE FROM youtube_videos WHERE song_id IN (SELECT id FROM songs WHERE title LIKE 'ZZZLNR%')`);
  await pool.query(`DELETE FROM song_artists WHERE song_id IN (SELECT id FROM songs WHERE title LIKE 'ZZZLNR%')`);
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZLNR%'`);
  await pool.query(`DELETE FROM artists WHERE name LIKE 'ZZZLNR%'`);
  await pool.end();
});

test('a live song with a HIGH English suggestion is listed in the english tier with the allowed keys only', async () => {
  const id = await mkSong('ZZZLNR english');
  await addAnalysis(id, { langs: ['English'], conf: 'HIGH' });
  const rows = await curation.languageReviewRows(pool, { tier: 'english' });
  const row = rows.find((r) => r.id === id);
  assert.ok(row);
  assert.deepStrictEqual(Object.keys(row).sort(), ['artist', 'confidence', 'id', 'languages', 'source', 'tier', 'title', 'youtube_id']);
  assert.deepStrictEqual(row.languages, ['English']);
  assert.strictEqual(row.source, 'analysis');
  assert.strictEqual(row.tier, 'english');
  assert.strictEqual(row.artist, 'ZZZLNR Artist');
  assert.strictEqual(row.youtube_id, null);
});

test('the row carries the video the audio analysis hears: the chosen one, else the primary', async () => {
  const id = await mkSong('ZZZLNR video'); await addAnalysis(id);
  const add = async (yid, primary) => (await pool.query(`INSERT INTO youtube_videos (song_id, youtube_id, is_primary) VALUES ($1,$2,$3) RETURNING id`, [id, yid, primary])).rows[0].id;
  await add('AAAAAAAAAAA', false);
  const primary = await add('BBBBBBBBBBB', true);
  const find = async () => (await curation.languageReviewRows(pool, { tier: 'english' })).find((r) => r.id === id);
  assert.strictEqual((await find()).youtube_id, 'BBBBBBBBBBB');
  assert.ok(primary);
  const other = (await pool.query(`SELECT id FROM youtube_videos WHERE song_id=$1 AND youtube_id='AAAAAAAAAAA'`, [id])).rows[0].id;
  await pool.query(`UPDATE songs SET audio_video_id=$2 WHERE id=$1`, [id, other]);
  assert.strictEqual((await find()).youtube_id, 'AAAAAAAAAAA');
});

test('other and low tiers list their own songs; an unknown tier lists english', async () => {
  const sp = await mkSong('ZZZLNR spanish'); await addAnalysis(sp, { langs: ['Spanish'], conf: 'HIGH' });
  const lo = await mkSong('ZZZLNR lowconf'); await addAnalysis(lo, { langs: ['English'], conf: 'LOW' });
  assert.ok((await listed('other')).includes(sp));
  assert.ok(!(await listed('english')).includes(sp));
  assert.ok((await listed('low')).includes(lo));
  const en = await mkSong('ZZZLNR bogus-tier'); await addAnalysis(en);
  assert.ok((await listed('bogus')).includes(en));
});

test('songs that are not live are never listed and never saved', async () => {
  const pending = await mkSong('ZZZLNR pending', { status: 'pending', published: false }); await addAnalysis(pending);
  const rejected = await mkSong('ZZZLNR rejected', { status: 'rejected', published: false }); await addAnalysis(rejected);
  const unpub = await mkSong('ZZZLNR unpublished', { published: false }); await addAnalysis(unpub);
  for (const t of ['english', 'other', 'low']) {
    const ids = await listed(t);
    for (const id of [pending, rejected, unpub]) assert.ok(!ids.includes(id), `${t} ${id}`);
  }
  const res = await curation.saveLanguageChoices(pool, [{ songId: pending }, { songId: rejected }, { songId: unpub }]);
  assert.strictEqual(res.saved, 0);
  assert.deepStrictEqual(res.skipped.map((s) => s.reason), ['not_live', 'not_live', 'not_live']);
  for (const id of [pending, rejected, unpub]) assert.strictEqual(await dbLang(id), null);
});

test('a song that already has a language is not listed and is skipped has_language', async () => {
  const id = await mkSong('ZZZLNR haslang', { language: ['French'] }); await addAnalysis(id);
  assert.ok(!(await listed('english')).includes(id));
  const res = await curation.saveLanguageChoices(pool, [{ songId: id }]);
  assert.deepStrictEqual(res, { saved: 0, skipped: [{ songId: id, reason: 'has_language' }] });
  assert.deepStrictEqual(await dbLang(id), ['French']);
});

test('a song with no suggestion counts in none, is not listed, and is skipped no_suggestion', async () => {
  const before = (await curation.languageReviewCounts(pool)).none;
  const id = await mkSong('ZZZLNR nosuggestion');
  assert.strictEqual((await curation.languageReviewCounts(pool)).none, before + 1);
  for (const t of ['english', 'other', 'low']) assert.ok(!(await listed(t)).includes(id));
  const res = await curation.saveLanguageChoices(pool, [{ songId: id }]);
  assert.deepStrictEqual(res, { saved: 0, skipped: [{ songId: id, reason: 'no_suggestion' }] });
});

test('saving writes exactly what chooseLanguage writes, and a second save changes nothing', async () => {
  const a = await mkSong('ZZZLNR save-a'); await addAnalysis(a, { langs: ['English', 'Jamaican Patois'], conf: 'HIGH' });
  const b = await mkSong('ZZZLNR save-b', { artist: 'ZZZLNR Artist B' }); await addAnalysis(b, { langs: ['English', 'Jamaican Patois'], conf: 'HIGH' });
  await curation.chooseLanguage(pool, b, { source: 'analysis' });
  const reference = await dbLang(b);
  const res = await curation.saveLanguageChoices(pool, [{ songId: a }]);
  assert.deepStrictEqual(res, { saved: 1, skipped: [] });
  assert.deepStrictEqual(await dbLang(a), reference);
  const again = await curation.saveLanguageChoices(pool, [{ songId: a }]);
  assert.deepStrictEqual(again, { saved: 0, skipped: [{ songId: a, reason: 'has_language' }] });
});

test('two saves racing for one song write once', async () => {
  const id = await mkSong('ZZZLNR race'); await addAnalysis(id);
  const [x, y] = await Promise.all([
    curation.saveLanguageChoices(pool, [{ songId: id }]),
    curation.saveLanguageChoices(pool, [{ songId: id }]),
  ]);
  assert.strictEqual(x.saved + y.saved, 1);
  assert.deepStrictEqual(await dbLang(id), ['English']);
});

test('an unknown or malformed song id is not_found; too many items or a non-array is BAD_INPUT', async () => {
  const res = await curation.saveLanguageChoices(pool, [{ songId: 2147483000 }, { songId: 'x' }, {}, null]);
  assert.strictEqual(res.saved, 0);
  assert.deepStrictEqual(res.skipped.map((s) => s.reason), ['not_found', 'not_found', 'not_found', 'not_found']);
  await assert.rejects(() => curation.saveLanguageChoices(pool, Array.from({ length: 301 }, (_, i) => ({ songId: i + 1 }))), { code: 'BAD_INPUT' });
  await assert.rejects(() => curation.saveLanguageChoices(pool, 'nope'), { code: 'BAD_INPUT' });
  await assert.rejects(() => curation.saveLanguageChoices(pool, undefined), { code: 'BAD_INPUT' });
});

test('counts report the three tiers and none as numbers', async () => {
  const c = await curation.languageReviewCounts(pool);
  assert.deepStrictEqual(Object.keys(c).sort(), ['english', 'low', 'none', 'other']);
  for (const v of Object.values(c)) assert.strictEqual(typeof v, 'number');
});
