const { test, before, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const analysis = require('../services/analysis');

// Sentinel ZZZLFL. Public analysis reads must not touch song_lyrics (the live site's database role cannot read it);
// they read song_lyric_flags, a table of derived yes/no facts that a trigger keeps in step with song_lyrics.
const P = 'ZZZLFL';
let songId;

async function cleanup() {
  const ids = (await pool.query('SELECT id FROM songs WHERE title LIKE $1', [`${P}%`])).rows.map((r) => r.id);
  if (ids.length) {
    await pool.query('DELETE FROM song_lyric_analysis WHERE song_id = ANY($1)', [ids]);
    await pool.query('DELETE FROM song_lyrics WHERE song_id = ANY($1)', [ids]);
    await pool.query('DELETE FROM songs WHERE id = ANY($1)', [ids]);
  }
}
const flags = async () => (await pool.query('SELECT * FROM song_lyric_flags WHERE song_id = $1', [songId])).rows[0];
const setLyrics = (text, extra = '') => pool.query(
  `INSERT INTO song_lyrics (song_id, lyrics) VALUES ($1, $2)
   ON CONFLICT (song_id) DO UPDATE SET lyrics = EXCLUDED.lyrics ${extra}`, [songId, text]);
const visible = async () => (await pool.query(
  `SELECT (${analysis.hasAnalysisExists('s')}) AS has_analysis, (${analysis.hasRealLyricsExists('s')}) AS real_lyrics
     FROM songs s WHERE s.id = $1`, [songId])).rows[0];

before(async () => {
  await cleanup();
  songId = (await pool.query(
    `INSERT INTO songs (title, status, published, data_source) VALUES ($1, 'included', true, 'manual') RETURNING id`, [`${P} song`])).rows[0].id;
  await pool.query(
    `INSERT INTO song_lyric_analysis (song_id, model_used, analyzed_at, lyrical_tone, themes, topics, advocacy, tactics, moral_frames, lyric_summary)
     VALUES ($1, 'ZZZ-model', now() - interval '1 day', 'angry', '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, 'summary')`, [songId]);
});
after(async () => { await cleanup(); await pool.end(); });

test('the public fragments never name the lyrics table', () => {
  for (const sql of [analysis.LATEST_ANALYSIS, analysis.hasAnalysisExists('s'), analysis.hasRealLyricsExists('s'), analysis.hasCodesExists('s')]) {
    assert.ok(!/\bsong_lyrics\b/.test(sql), 'a public read would need SELECT on song_lyrics');
  }
});

test('the flags row follows the lyrics row: insert, edit, junk flag, delete', async () => {
  assert.strictEqual(await flags(), undefined, 'no lyrics row, no flags row');

  await setLyrics('some real words');
  let f = await flags();
  assert.deepStrictEqual([f.lyrics_present, f.lyrics_blank, f.junk_kind], [true, false, null]);

  await setLyrics('   ');
  f = await flags();
  assert.deepStrictEqual([f.lyrics_present, f.lyrics_blank], [false, true]);

  await pool.query(`UPDATE song_lyrics SET lyrics = 'words again', junk_kind = 'placeholder' WHERE song_id = $1`, [songId]);
  f = await flags();
  assert.deepStrictEqual([f.lyrics_present, f.lyrics_blank, f.junk_kind], [true, false, 'placeholder']);

  await pool.query('DELETE FROM song_lyrics WHERE song_id = $1', [songId]);
  assert.strictEqual(await flags(), undefined, 'deleting the lyrics removes the flags');
});

test('visibility is what it was: real lyrics show the analysis; junk, blank or stale lyrics hide it; no lyrics row shows it', async () => {
  // no lyrics row: nothing hides the analysis, but there are no real lyrics either
  assert.deepStrictEqual(await visible(), { has_analysis: true, real_lyrics: false });

  await setLyrics('real words');
  assert.deepStrictEqual(await visible(), { has_analysis: true, real_lyrics: true });

  await pool.query(`UPDATE song_lyrics SET junk_kind = 'error' WHERE song_id = $1`, [songId]);
  assert.deepStrictEqual(await visible(), { has_analysis: false, real_lyrics: false });

  await pool.query(`UPDATE song_lyrics SET junk_kind = NULL, lyrics = '  ' WHERE song_id = $1`, [songId]);
  assert.deepStrictEqual(await visible(), { has_analysis: false, real_lyrics: false });

  // real lyrics replaced flagged junk after the analysis was written: stale until a newer pass exists
  await pool.query(`UPDATE song_lyrics SET lyrics = 'fixed words', analysis_stale_since = now() WHERE song_id = $1`, [songId]);
  assert.deepStrictEqual(await visible(), { has_analysis: false, real_lyrics: true });

  await pool.query(`UPDATE song_lyrics SET analysis_stale_since = now() - interval '2 days' WHERE song_id = $1`, [songId]);
  assert.deepStrictEqual(await visible(), { has_analysis: true, real_lyrics: true });
});

test('every existing lyrics row has a flags row (the migration backfilled them)', async () => {
  const { rows } = await pool.query(
    `SELECT count(*)::int AS n FROM song_lyrics l LEFT JOIN song_lyric_flags f ON f.song_id = l.song_id WHERE f.song_id IS NULL`);
  assert.strictEqual(rows[0].n, 0);
  const total = (await pool.query('SELECT (SELECT count(*) FROM song_lyrics)::int AS a, (SELECT count(*) FROM song_lyric_flags)::int AS b')).rows[0];
  assert.strictEqual(total.a, total.b, 'no stray flags rows either');
});
