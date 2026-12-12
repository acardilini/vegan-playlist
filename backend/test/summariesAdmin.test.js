const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const curation = require('../services/curation');

// Unique fixture sentinel for this file: ZZZSUMC. Deleting a song cascades its analysis and summary rows.

async function mkSong(title) {
  return (await pool.query(
    `INSERT INTO songs (title, status, published, data_source) VALUES ($1,'included',true,'manual') RETURNING id`,
    [title])).rows[0].id;
}
async function addLyric(id, summary) {
  await pool.query(
    `INSERT INTO song_lyric_analysis (song_id, model_used, analyzed_at, lyrical_tone, themes, topics, advocacy, tactics, moral_frames, lyric_summary)
     VALUES ($1,'zzzsumc-lyric','2026-11-01 10:00:00','angry','[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,$2)`, [id, summary]);
}
async function addAudio(id, summary, status = 'OK') {
  await pool.query(
    `INSERT INTO song_audio_analysis (song_id, model_used, audio_status, analyzed_at, musical_mood, sonic_intensity, audio_samples, sonic_summary)
     VALUES ($1,'zzzsumc-audio',$2,'2026-11-01 10:00:00',ARRAY['DARK_OMINOUS'],'HEAVY_INTENSE','{}'::text[],$3)`, [id, status, summary]);
}
async function mkBoth(title) {
  const id = await mkSong(title);
  await addLyric(id, 'AI lyrics summary.');
  await addAudio(id, 'AI sound summary.');
  return id;
}
const rows = async (id) => (await pool.query('SELECT side, text FROM song_summaries WHERE song_id=$1 ORDER BY side', [id])).rows;
const save = (id, side, text) => curation.setSummary(pool, id, { side, action: 'save', text });
const badInput = (e) => e.code === 'BAD_INPUT';

after(async () => {
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZSUMC%'`);
  await pool.end();
});

test('the workbench shows the AI text of each side and no decision until the curator acts', async () => {
  const id = await mkBoth('ZZZSUMC Initial');
  const s = (await curation.getWorkbench(pool, id)).summaries;
  assert.deepStrictEqual(s.lyrics, { available: true, ai: 'AI lyrics summary.', curator: null, decision: null });
  assert.deepStrictEqual(s.sound, { available: true, ai: 'AI sound summary.', curator: null, decision: null });
});

test('save stores the curator text and the workbench shows decision "edited" with the AI text beside it', async () => {
  const id = await mkBoth('ZZZSUMC Save');
  const wb = await save(id, 'lyrics', 'My lyrics wording.');
  assert.deepStrictEqual(wb.summaries.lyrics, { available: true, ai: 'AI lyrics summary.', curator: 'My lyrics wording.', decision: 'edited' });
  assert.strictEqual(wb.summaries.sound.decision, null, 'the other side is untouched');
});

test('text is plain: angle brackets are kept as typed, tabs and line breaks collapse to single spaces, ends are trimmed', async () => {
  const id = await mkBoth('ZZZSUMC Plain');
  await save(id, 'lyrics', '  <b>Bold</b>\n\n a\tb   c  ');
  assert.deepStrictEqual(await rows(id), [{ side: 'lyrics', text: '<b>Bold</b> a b c' }]);
});

test('exactly 300 characters saves; 301, empty, whitespace-only, undefined and non-strings are BAD_INPUT and change nothing', async () => {
  const id = await mkBoth('ZZZSUMC Limits');
  await save(id, 'lyrics', 'x'.repeat(300));
  for (const bad of ['x'.repeat(301), '', '   \n ', undefined, null, 5, {}, ['a']]) {
    await assert.rejects(() => save(id, 'sound', bad), badInput, `rejects ${JSON.stringify(bad)}`);
  }
  assert.deepStrictEqual((await rows(id)).map((r) => r.side), ['lyrics'], 'a rejected save wrote nothing');
});

test('text that is only invisible characters, or holds a control character or a lone surrogate, is BAD_INPUT', async () => {
  const id = await mkBoth('ZZZSUMC Invisible');
  for (const bad of ['\u200b', ' \u200b\u2060 ', '\ufeff', 'has\u0000nul', 'bell\u0007', 'lone\ud800surrogate']) {
    await assert.rejects(() => save(id, 'lyrics', bad), badInput, `rejects ${JSON.stringify(bad)}`);
  }
  await save(id, 'lyrics', 'Family \u{1F468}\u200D\u{1F469} emoji joiner stays');
  assert.deepStrictEqual((await rows(id)).length, 1, 'a zero-width joiner inside real text is fine');
});

test('accept stores a NULL-text row (decision "kept"); it is BAD_INPUT when the AI summary is blank', async () => {
  const id = await mkBoth('ZZZSUMC Accept');
  const wb = await curation.setSummary(pool, id, { side: 'sound', action: 'accept' });
  assert.strictEqual(wb.summaries.sound.decision, 'kept');
  assert.deepStrictEqual(await rows(id), [{ side: 'sound', text: null }]);

  const blank = await mkSong('ZZZSUMC BlankAI');
  await addLyric(blank, '   ');
  await assert.rejects(() => curation.setSummary(pool, blank, { side: 'lyrics', action: 'accept' }), badInput);
  assert.deepStrictEqual(await rows(blank), []);
});

test('save twice leaves one row with the newer text; accept after save keeps the AI text; revert deletes; revert with no row is fine', async () => {
  const id = await mkBoth('ZZZSUMC Sequence');
  await save(id, 'lyrics', 'First.');
  await save(id, 'lyrics', 'Second.');
  assert.deepStrictEqual(await rows(id), [{ side: 'lyrics', text: 'Second.' }]);
  await curation.setSummary(pool, id, { side: 'lyrics', action: 'accept' });
  assert.deepStrictEqual(await rows(id), [{ side: 'lyrics', text: null }]);
  const wb = await curation.setSummary(pool, id, { side: 'lyrics', action: 'revert' });
  assert.strictEqual(wb.summaries.lyrics.decision, null);
  assert.deepStrictEqual(await rows(id), []);
  await curation.setSummary(pool, id, { side: 'lyrics', action: 'revert' }); // no row: no error
});

test('a side that is not on the page is not available, and save and accept are BAD_INPUT', async () => {
  const id = await mkSong('ZZZSUMC NoAnalysis');
  const wb = await curation.getWorkbench(pool, id);
  assert.deepStrictEqual(wb.summaries.lyrics, { available: false, ai: null, curator: null, decision: null });
  assert.strictEqual(wb.summaries.sound.available, false);
  await assert.rejects(() => save(id, 'lyrics', 'Mine.'), badInput);
  await assert.rejects(() => save(id, 'sound', 'Mine.'), badInput);
  await assert.rejects(() => curation.setSummary(pool, id, { side: 'lyrics', action: 'accept' }), badInput);
  const failed = await mkSong('ZZZSUMC FailedAudio');
  await addAudio(failed, 'AI.', 'UNAVAILABLE');
  assert.strictEqual((await curation.getWorkbench(pool, failed)).summaries.sound.available, false);
});

test('a blank AI summary on an available side can still be written by the curator', async () => {
  const id = await mkSong('ZZZSUMC WriteMissing');
  await addLyric(id, '');
  const wb = await save(id, 'lyrics', 'Written from scratch.');
  assert.deepStrictEqual(wb.summaries.lyrics, { available: true, ai: null, curator: 'Written from scratch.', decision: 'edited' });
});

test('a bad side, a bad action and an unknown song are rejected', async () => {
  const id = await mkBoth('ZZZSUMC Bad');
  await assert.rejects(() => curation.setSummary(pool, id, { side: 'other', action: 'save', text: 'x' }), badInput);
  await assert.rejects(() => curation.setSummary(pool, id, { side: 'lyrics', action: 'delete' }), badInput);
  await assert.rejects(() => curation.setSummary(pool, id, {}), badInput);
  await assert.rejects(() => curation.setSummary(pool, 999999999, { side: 'lyrics', action: 'save', text: 'x' }), (e) => e.code === 'NOT_FOUND');
  assert.deepStrictEqual(await rows(id), []);
});
