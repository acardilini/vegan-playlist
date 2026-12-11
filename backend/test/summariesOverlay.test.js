const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const overlay = require('../services/summaryOverlay');
const analysis = require('../services/analysis');
const audio = require('../services/audioAnalysis');
const words = require('../services/words');

// Unique fixture sentinel for this file: ZZZSUMB. Deleting a song cascades its summary and analysis rows.

async function mkSong(title) {
  return (await pool.query(
    `INSERT INTO songs (title, status, published, data_source) VALUES ($1,'included',true,'manual') RETURNING id`,
    [title])).rows[0].id;
}
const put = (id, side, text) =>
  pool.query('INSERT INTO song_summaries (song_id, side, text) VALUES ($1,$2,$3)', [id, side, text]);

after(async () => {
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZSUMB%'`);
  await pool.end();
});

test('curatorText is null for both sides when the song has no rows', async () => {
  const id = await mkSong('ZZZSUMB None');
  assert.deepStrictEqual(await overlay.curatorText(pool, id), { lyrics: null, sound: null });
});

test('curatorText returns the text of each side and ignores an accepted (NULL-text) row', async () => {
  const id = await mkSong('ZZZSUMB Sides');
  await put(id, 'lyrics', '  Mine on the lyrics.  ');
  await put(id, 'sound', null);
  assert.deepStrictEqual(await overlay.curatorText(pool, id), { lyrics: 'Mine on the lyrics.', sound: null });
});

test('curatorText does not mix songs', async () => {
  const a = await mkSong('ZZZSUMB A');
  const b = await mkSong('ZZZSUMB B');
  await put(a, 'sound', 'Only A.');
  assert.strictEqual((await overlay.curatorText(pool, b)).sound, null);
  assert.strictEqual((await overlay.curatorText(pool, a)).sound, 'Only A.');
});

// ---- Task 3: the public reads show the curator's text ----

async function addLyric(id, summary, at = '2026-11-01 10:00:00', model = 'zzzsumb-lyric') {
  await pool.query(
    `INSERT INTO song_lyric_analysis (song_id, model_used, analyzed_at, lyrical_tone, themes, topics, advocacy, tactics, moral_frames, lyric_summary)
     VALUES ($1,$2,$3,'angry','[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,$4)`, [id, model, at, summary]);
}
async function addAudio(id, summary, { at = '2026-11-01 10:00:00', status = 'OK', model = 'zzzsumb-audio' } = {}) {
  await pool.query(
    `INSERT INTO song_audio_analysis (song_id, model_used, audio_status, analyzed_at, musical_mood, sonic_intensity, audio_samples, sonic_summary)
     VALUES ($1,$2,$3,$4,ARRAY['DARK_OMINOUS'],'HEAVY_INTENSE','{}'::text[],$5)`, [id, model, status, at, summary]);
}

test('lyrics: the curator text replaces the AI summary; an accepted (NULL) row keeps the AI text', async () => {
  const id = await mkSong('ZZZSUMB LyricsRead');
  await addLyric(id, 'AI lyrics summary.');
  assert.strictEqual((await analysis.getSongAnalysis(pool, id)).summary, 'AI lyrics summary.');
  await put(id, 'lyrics', null);
  assert.strictEqual((await analysis.getSongAnalysis(pool, id)).summary, 'AI lyrics summary.');
  await pool.query(`UPDATE song_summaries SET text = 'Curator lyrics.' WHERE song_id = $1 AND side = 'lyrics'`, [id]);
  assert.strictEqual((await analysis.getSongAnalysis(pool, id)).summary, 'Curator lyrics.');
});

test('sound: the curator text replaces the AI summary in both the public and the admin audio block', async () => {
  const id = await mkSong('ZZZSUMB SoundRead');
  await addAudio(id, 'AI sound summary.');
  assert.strictEqual((await audio.getSongAudio(pool, id)).summary, 'AI sound summary.');
  await put(id, 'sound', 'Curator sound.');
  assert.strictEqual((await audio.getSongAudio(pool, id)).summary, 'Curator sound.');
  assert.strictEqual((await audio.getAdminAudio(pool, id)).summary, 'Curator sound.');
});

test('a newer analysis row from a re-run does not displace the curator text (both sides)', async () => {
  const id = await mkSong('ZZZSUMB Rerun');
  await addLyric(id, 'Old AI lyrics.');
  await addAudio(id, 'Old AI sound.');
  await put(id, 'lyrics', 'Curator lyrics.');
  await put(id, 'sound', 'Curator sound.');
  await addLyric(id, 'New AI lyrics.', '2026-12-01 10:00:00', 'zzzsumb-lyric-2');
  await addAudio(id, 'New AI sound.', { at: '2026-12-01 10:00:00', model: 'zzzsumb-audio-2' });
  assert.strictEqual((await analysis.getSongAnalysis(pool, id)).summary, 'Curator lyrics.');
  assert.strictEqual((await audio.getSongAudio(pool, id)).summary, 'Curator sound.');
});

test('a lyric analysis hidden as junk never shows the curator lyrics text', async () => {
  const id = await mkSong('ZZZSUMB Junk');
  await addLyric(id, 'AI lyrics.');
  await addAudio(id, 'AI sound.'); // keeps the payload non-null so the lyric summary field can be checked
  await pool.query(`INSERT INTO song_lyrics (song_id, lyrics, junk_kind) VALUES ($1, 'words', 'placeholder')`, [id]);
  await put(id, 'lyrics', 'Curator lyrics.');
  const a = await analysis.getSongAnalysis(pool, id);
  assert.strictEqual(a.summary, null);
});

test('a sound row on a song with no OK audio row creates no audio block', async () => {
  const none = await mkSong('ZZZSUMB NoAudio');
  await put(none, 'sound', 'Curator sound.');
  assert.strictEqual(await audio.getSongAudio(pool, none), null);
  const failed = await mkSong('ZZZSUMB FailedAudio');
  await addAudio(failed, 'AI.', { status: 'UNAVAILABLE' });
  await put(failed, 'sound', 'Curator sound.');
  assert.strictEqual(await audio.getSongAudio(pool, failed), null);
});

test('the public payloads gain no new keys', async () => {
  const plain = await mkSong('ZZZSUMB KeysPlain');
  const edited = await mkSong('ZZZSUMB KeysEdited');
  for (const id of [plain, edited]) { await addLyric(id, 'AI lyrics.'); await addAudio(id, 'AI sound.'); }
  await put(edited, 'lyrics', 'Mine.');
  await put(edited, 'sound', 'Mine.');
  const keys = (o) => Object.keys(o).sort();
  const a1 = await analysis.getSongAnalysis(pool, plain);
  const a2 = await analysis.getSongAnalysis(pool, edited);
  assert.deepStrictEqual(keys(a2), keys(a1));
  assert.deepStrictEqual(keys(a2.audio), keys(a1.audio));
});

test('Explore > Words blurb uses the curator text', async () => {
  const w = (await pool.query('SELECT word, lexicon_version FROM word_cloud_words LIMIT 1')).rows[0];
  assert.ok(w, 'the dev database holds the analysis word tables');
  const id = await mkSong('ZZZSUMB Words');
  await addLyric(id, 'AI lyrics blurb.');
  await pool.query(
    `INSERT INTO song_word_cloud (song_id, words, word_counts, source_kind, lexicon_version) VALUES ($1, ARRAY[$2]::text[], $3::jsonb, 'lyrics', $4)`,
    [id, w.word, JSON.stringify({ [w.word]: 1 }), w.lexicon_version]);
  const blurb = async () => {
    const { payload } = await words.buildWordsPayload(pool, { log: () => {} });
    return payload.songs.find((s) => s.id === id).s;
  };
  assert.strictEqual(await blurb(), 'AI lyrics blurb.');
  await put(id, 'lyrics', 'Curator blurb.');
  assert.strictEqual(await blurb(), 'Curator blurb.');
});
