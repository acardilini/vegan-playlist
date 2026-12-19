const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const cohort = require('../services/storyCohort');

// Unique fixture sentinel per test file: ZZZSC1. Fixtures sit in the 1930s and every read passes `songIds`, so the live
// catalogue cannot change a count.
const P = 'ZZZSC1';

// ---------------------------------------------------------------------------------------------------------------
// Pure functions over hand-made cohorts
// ---------------------------------------------------------------------------------------------------------------
let nextId = 1;
function song(over = {}) {
  return {
    id: nextId += 1, title: 't', artists: 'a', year: 2000, genre: 'punk',
    persp: null, tone: null, emo: [], vocals: [], bpm: null, hasLyric: false, hasAudio: false, ...over,
  };
}
const many = (n, over) => Array.from({ length: n }, () => song(over));

test('nTotal and nCode count only the basis songs of the dimension', () => {
  const c = { songs: [
    ...many(3, { persp: 'A', hasLyric: true }),
    ...many(2, { persp: 'B', hasLyric: true, hasAudio: true, vocals: ['CLEAN_MELODIC'] }),
    song({ hasAudio: true, vocals: ['CLEAN_MELODIC'] }), // audio only: no lyric coding
    song({ persp: 'A' }),                                 // a code without a coding pass: never counted
  ], labels: {} };
  assert.strictEqual(cohort.nTotal(c, 'perspective'), 5);
  assert.strictEqual(cohort.nCode(c, 'perspective', 'A'), 3);
  assert.strictEqual(cohort.nTotal(c, 'vocal_style'), 3);
  assert.strictEqual(cohort.nCode(c, 'vocal_style', 'CLEAN_MELODIC'), 3);
});

test('share is the code count over the basis songs, null for an empty basis', () => {
  const c = { songs: [...many(1, { persp: 'A', hasLyric: true }), ...many(3, { persp: 'B', hasLyric: true })], labels: {} };
  assert.strictEqual(cohort.share(c, 'perspective', 'A'), 0.25);
  assert.strictEqual(cohort.share({ songs: [], labels: {} }, 'perspective', 'A'), null);
});

test('emotions is a multi-value lyric dimension: a song counts once per code it carries', () => {
  const c = { songs: [
    song({ hasLyric: true, persp: 'A', emo: ['GRIEF', 'OUTRAGE'] }),
    song({ hasLyric: true, persp: 'A', emo: ['GRIEF'] }),
  ], labels: {} };
  assert.strictEqual(cohort.nCode(c, 'emotions', 'GRIEF'), 2);
  assert.strictEqual(cohort.nCode(c, 'emotions', 'OUTRAGE'), 1);
});

test('shareIn uses the group songs that have the TARGET basis, and is null under MIN_N of them', () => {
  const lyricOnly = many(20, { persp: 'A', hasLyric: true, emo: ['GRIEF'] });
  const nine = many(9, { persp: 'A', hasLyric: true, hasAudio: true, vocals: ['CLEAN_MELODIC'] });
  const c9 = { songs: [...lyricOnly, ...nine], labels: {} };
  assert.strictEqual(cohort.shareIn(c9, 'perspective', 'A', 'vocal_style', 'CLEAN_MELODIC'), null, '9 sound songs is too few');
  assert.strictEqual(cohort.shareIn(c9, 'perspective', 'A', 'emotions', 'GRIEF'), 20 / 29, 'lyric basis counts all 29');

  const ten = [...nine, song({ persp: 'A', hasLyric: true, hasAudio: true, vocals: ['RAW_SHOUTED'] })];
  const c10 = { songs: ten, labels: {} };
  assert.strictEqual(cohort.shareIn(c10, 'perspective', 'A', 'vocal_style', 'CLEAN_MELODIC'), 0.9);
});

test('medianBpm ignores missing tempos, needs MIN_N values and rounds half up', () => {
  const bpms = (list) => list.map((bpm) => song({ bpm }));
  assert.strictEqual(cohort.medianBpm(bpms([100, 110, 120, 130, 140, 150, 160, 170, 180])), null, '9 values');
  assert.strictEqual(cohort.medianBpm([...bpms([100, 110, 120, 130, 140, 150, 160, 170, 180]), song({ bpm: null })]), null, 'a null is not a value');
  assert.strictEqual(cohort.medianBpm(bpms([100, 110, 120, 130, 140, 150, 160, 170, 180, 190])), 145);
  assert.strictEqual(cohort.medianBpm(bpms([100, 100, 100, 100, 100, 101, 101, 101, 101, 101])), 101, '100.5 rounds half up');
});

test('medianIn takes the BPM of the group songs that have one', () => {
  const g = many(10, { persp: 'A', hasLyric: true, hasAudio: true, bpm: 120 });
  const other = many(10, { persp: 'B', hasLyric: true, hasAudio: true, bpm: 200 });
  const c = { songs: [...g, ...other], labels: {} };
  assert.strictEqual(cohort.medianIn(c, 'perspective', 'A'), 120);
  assert.strictEqual(cohort.medianIn({ songs: g.slice(0, 9), labels: {} }, 'perspective', 'A'), null);
});

test('an unknown dimension is an error, not a silent zero', () => {
  assert.throws(() => cohort.nTotal({ songs: [], labels: {} }, 'not_a_dimension'));
});

// ---------------------------------------------------------------------------------------------------------------
// The live read
// ---------------------------------------------------------------------------------------------------------------
async function mkAlbum(year) {
  return (await pool.query(
    `INSERT INTO albums (name, release_date, images, data_source) VALUES ($1, $2, '[]'::jsonb, 'manual') RETURNING id`,
    [`${P} Album ${year}`, `${year}-06-01`])).rows[0].id;
}
async function mkSong(title, albumId, { published = true } = {}) {
  return (await pool.query(
    `INSERT INTO songs (title, status, published, data_source, album_id) VALUES ($1, 'included', $2, 'manual', $3) RETURNING id`,
    [`${P} ${title}`, published, albumId])).rows[0].id;
}
async function mkLyric(songId, { perspective, tone, emotions }) {
  await pool.query(
    `INSERT INTO song_lyric_analysis (song_id, model_used, analyzed_at, perspective, lyrical_tone, emotions, themes, topics, advocacy, tactics, moral_frames)
     VALUES ($1, 'ZZZ-model', now(), $2, $3, $4::text[], '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb)`,
    [songId, perspective, tone, emotions]);
}
async function mkAudio(songId, { vocals, bpm, stability }) {
  await pool.query(
    `INSERT INTO song_audio_analysis (song_id, model_used, audio_status, analyzed_at, vocal_style, tempo_bpm, tempo_stability)
     VALUES ($1, 'ZZZ-model', 'OK', now(), $2::text[], $3, $4)`, [songId, vocals, bpm, stability]);
}

let ids;
async function seed() {
  if (ids) return ids;
  const album = await mkAlbum(1930);
  const a = await mkSong('a coded + audio', album);
  await mkLyric(a, { perspective: 'CAPTIVE_ANIMAL', tone: 'SATIRICAL', emotions: ['GRIEF', 'ZZZ_FAKE', 'OUTRAGE'] });
  await mkAudio(a, { vocals: ['CLEAN_MELODIC', 'ZZZ_FAKE'], bpm: 120, stability: 'STABLE' });
  const b = await mkSong('b coded + beatless audio', album);
  await mkLyric(b, { perspective: 'CRITIC_PHILOSOPHER', tone: null, emotions: [] });
  await mkAudio(b, { vocals: ['RAW_SHOUTED'], bpm: 99, stability: 'UNMETERED' });
  const c = await mkSong('c invented perspective', album);
  await mkLyric(c, { perspective: 'ZZZ_FAKE', tone: null, emotions: [] });
  const d = await mkSong('d unpublished', album, { published: false });
  await mkLyric(d, { perspective: 'CAPTIVE_ANIMAL', tone: null, emotions: [] });
  const e = await mkSong('e nothing coded', album);
  ids = { a, b, c, d, e };
  return ids;
}

after(async () => {
  await pool.query(`DELETE FROM songs WHERE title LIKE '${P}%'`);
  await pool.query(`DELETE FROM albums WHERE name LIKE '${P}%'`);
  await pool.end();
});

test('loadCohort reads published songs only and gates every code', async () => {
  const s = await seed();
  const c = await cohort.loadCohort(pool, { songIds: Object.values(s) });
  const byId = new Map(c.songs.map((x) => [x.id, x]));
  assert.ok(!byId.has(s.d), 'the unpublished song is not read');
  assert.strictEqual(c.songs.length, 4);

  const a = byId.get(s.a);
  assert.strictEqual(a.persp, 'CAPTIVE_ANIMAL');
  assert.strictEqual(a.tone, 'SATIRICAL');
  assert.deepStrictEqual(a.emo, ['GRIEF', 'OUTRAGE'], 'the invented emotion code is dropped');
  assert.deepStrictEqual(a.vocals, ['CLEAN_MELODIC'], 'the invented vocal code is dropped');
  assert.strictEqual(a.bpm, 120);
  assert.ok(a.hasLyric && a.hasAudio);
  assert.strictEqual(a.year, 1930);

  const b = byId.get(s.b);
  assert.strictEqual(b.bpm, null, 'a beatless tempo is hidden');
  assert.ok(b.hasLyric && b.hasAudio);

  assert.strictEqual(byId.get(s.c).persp, null, 'an invented perspective is not a group');
  assert.ok(byId.get(s.c).hasLyric, 'it still has a coding pass');

  const e = byId.get(s.e);
  assert.ok(!e.hasLyric && !e.hasAudio);
});

test('loadCohort labels only the codes that are present', async () => {
  const s = await seed();
  const c = await cohort.loadCohort(pool, { songIds: [s.a, s.b] });
  assert.ok(c.labels.perspective.CAPTIVE_ANIMAL);
  assert.ok(c.labels.perspective.CRITIC_PHILOSOPHER);
  assert.ok(!('ZZZ_FAKE' in c.labels.perspective));
  assert.ok(c.labels.emotions.GRIEF);
  assert.ok(c.labels.vocal_style.CLEAN_MELODIC);
  assert.ok(c.labels.lyrical_tone.SATIRICAL);
});
