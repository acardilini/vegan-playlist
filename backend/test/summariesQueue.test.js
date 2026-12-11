const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const curation = require('../services/curation');

// Unique fixture sentinel for this file: ZZZSUME. Deleting a song cascades its analysis and summary rows.

async function mkSong(title, { status = 'included', published = true } = {}) {
  return (await pool.query(
    `INSERT INTO songs (title, status, published, data_source) VALUES ($1,$2,$3,'manual') RETURNING id`,
    [title, status, published])).rows[0].id;
}
async function addLyric(id, summary) {
  await pool.query(
    `INSERT INTO song_lyric_analysis (song_id, model_used, analyzed_at, lyrical_tone, themes, topics, advocacy, tactics, moral_frames, lyric_summary)
     VALUES ($1,'zzzsume-lyric','2026-11-01 10:00:00','angry','[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,$2)`, [id, summary]);
}
async function addAudio(id, summary) {
  await pool.query(
    `INSERT INTO song_audio_analysis (song_id, model_used, audio_status, analyzed_at, musical_mood, sonic_intensity, audio_samples, sonic_summary)
     VALUES ($1,'zzzsume-audio','OK','2026-11-01 10:00:00',ARRAY['DARK_OMINOUS'],'HEAVY_INTENSE','{}'::text[],$2)`, [id, summary]);
}
const queueIds = async () => (await curation.listCurationQueue(pool, { queue: 'polish-summaries' })).rows.map((r) => r.id);
const decide = (id, side, action, text) => curation.setSummary(pool, id, { side, action, text });

after(async () => {
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZSUME%'`);
  await pool.end();
});

test('a live song with an AI summary on either side is listed; a pending or unpublished song is not', async () => {
  const lyricsOnly = await mkSong('ZZZSUME LyricsOnly');
  await addLyric(lyricsOnly, 'AI lyrics.');
  const soundOnly = await mkSong('ZZZSUME SoundOnly');
  await addAudio(soundOnly, 'AI sound.');
  const pending = await mkSong('ZZZSUME Pending', { status: 'pending', published: false });
  await addLyric(pending, 'AI lyrics.');
  const unpublished = await mkSong('ZZZSUME Unpublished', { published: false });
  await addLyric(unpublished, 'AI lyrics.');
  const bare = await mkSong('ZZZSUME NoAnalysis');

  const ids = await queueIds();
  assert.ok(ids.includes(lyricsOnly) && ids.includes(soundOnly));
  for (const id of [pending, unpublished, bare]) assert.ok(!ids.includes(id), `song ${id} is not queued`);
});

test('a song with both sides leaves only when both are decided (save or accept), and a revert brings it back', async () => {
  const id = await mkSong('ZZZSUME Both');
  await addLyric(id, 'AI lyrics.');
  await addAudio(id, 'AI sound.');
  assert.ok((await queueIds()).includes(id));
  await decide(id, 'lyrics', 'save', 'Mine.');
  assert.ok((await queueIds()).includes(id), 'one side still undecided');
  await decide(id, 'sound', 'accept');
  assert.ok(!(await queueIds()).includes(id), 'both decided');
  await decide(id, 'lyrics', 'revert');
  assert.ok((await queueIds()).includes(id), 'a revert returns it');
});

test('a side with a blank AI summary does not queue the song by itself', async () => {
  const id = await mkSong('ZZZSUME Blank');
  await addLyric(id, '  ');
  await addAudio(id, '');
  assert.ok(!(await queueIds()).includes(id));
});

test('a lyric analysis hidden as junk does not queue the lyrics side', async () => {
  const id = await mkSong('ZZZSUME Junk');
  await addLyric(id, 'AI lyrics.');
  await pool.query(`INSERT INTO song_lyrics (song_id, lyrics, junk_kind) VALUES ($1, 'words', 'placeholder')`, [id]);
  assert.ok(!(await queueIds()).includes(id));
});

test('the rail count equals the list length and the queue name is registered', async () => {
  assert.ok(curation.QUEUE_NAMES.includes('polish-summaries'));
  const counts = await curation.queueCounts(pool);
  assert.strictEqual(counts['polish-summaries'], (await queueIds()).length);
});
