const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const dataset = require('../services/dataset');
const { getParentGenre } = require('../utils/genreMapping');

// Unique fixture sentinel per test file: ZZZDSET.
const P = 'ZZZDSET';
let albumId;

async function mkSong(title, { published = true, status = 'included', genre = null, album = true } = {}) {
  if (album && !albumId) {
    albumId = (await pool.query(
      `INSERT INTO albums (name, release_date, data_source) VALUES ($1, '1994-05-01', 'manual') RETURNING id`,
      [`${P} Album`])).rows[0].id;
  }
  return (await pool.query(
    `INSERT INTO songs (title, status, published, data_source, genre, album_id)
     VALUES ($1,$2,$3,'manual',$4,$5) RETURNING id`,
    [`${P} ${title}`, status, published, genre, album ? albumId : null])).rows[0].id;
}
async function mkAudio(songId, { genre = 'metal', bpm = 120, stability = 'STABLE', lufs = -9,
  intensity = null, texture = null, mood = null } = {}) {
  await pool.query(
    `INSERT INTO song_audio_analysis (song_id, model_used, audio_status, analyzed_at, tempo_bpm, tempo_stability,
       loudness_lufs, inferred_parent_genre, sonic_intensity, production_texture, musical_mood)
     VALUES ($1, 'ZZZ-model', 'OK', now(), $2, $3, $4, $5, $6, $7, $8::text[])`,
    [songId, bpm, stability, lufs, genre, intensity, texture, mood]);
}
async function mkLyric(songId, tone) {
  await pool.query(
    `INSERT INTO song_lyric_analysis (song_id, model_used, analyzed_at, lyrical_tone, themes, topics, advocacy, tactics, moral_frames)
     VALUES ($1, 'ZZZ-model', now(), $2, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb)`, [songId, tone]);
}

after(async () => {
  const ids = (await pool.query(`SELECT id FROM songs WHERE title LIKE $1`, [`${P}%`])).rows.map(r => r.id);
  if (ids.length) {
    await pool.query(`DELETE FROM song_audio_analysis WHERE song_id = ANY($1)`, [ids]);
    await pool.query(`DELETE FROM song_lyric_analysis WHERE song_id = ANY($1)`, [ids]);
    await pool.query(`DELETE FROM songs WHERE id = ANY($1)`, [ids]);
  }
  await pool.query(`DELETE FROM albums WHERE name LIKE $1`, [`${P}%`]);
  await pool.end();
});

const find = (d, title) => d.songs.find(s => s.t === `${P} ${title}`);

test('a song with its own genre is placed under that genre\'s parent', async () => {
  await mkSong('own', { genre: 'Hardcore Punk' });
  const d = await dataset.buildDataset(pool);
  assert.equal(find(d, 'own').g, getParentGenre('hardcore punk'));
  assert.equal(find(d, 'own').y, 1994);
});

test('a song with no catalogue genre falls back to the audio parent genre in the same field', async () => {
  const id = await mkSong('audiogenre');
  await mkAudio(id, { genre: 'metal' });
  const d = await dataset.buildDataset(pool);
  assert.equal(find(d, 'audiogenre').g, 'metal');
  assert.equal(find(d, 'audiogenre').ha, true);
});

test('an unpublished or non-included song is absent', async () => {
  await mkSong('hidden', { published: false });
  await mkSong('pending', { status: 'pending', published: false });
  const d = await dataset.buildDataset(pool);
  assert.equal(find(d, 'hidden'), undefined);
  assert.equal(find(d, 'pending'), undefined);
});

test('tone is gated by the codebook; legacy and error codes become null', async () => {
  const bad = await mkSong('badtone'); await mkLyric(bad, 'ERROR');
  const good = await mkSong('goodtone'); await mkLyric(good, 'INDICTMENT');
  const d = await dataset.buildDataset(pool);
  assert.equal(find(d, 'badtone').tone, null);
  assert.equal(find(d, 'goodtone').tone, 'INDICTMENT');
  assert.equal(find(d, 'goodtone').hl, true);
  assert.ok(d.labels.tone.INDICTMENT);
});

test('a song with no album has a null year', async () => {
  await mkSong('noalbum', { album: false });
  const d = await dataset.buildDataset(pool);
  assert.equal(find(d, 'noalbum').y, null);
});

test('coverage counts agree with the songs array', async () => {
  const d = await dataset.buildDataset(pool);
  assert.equal(d.coverage.live, d.songs.length);
  assert.equal(d.coverage.dated, d.songs.filter(s => s.y != null).length);
  assert.equal(d.coverage.genre, d.songs.filter(s => s.g).length);
  assert.equal(d.coverage.audio, d.songs.filter(s => s.ha).length);
  assert.equal(d.coverage.lyric, d.songs.filter(s => s.hl).length);
});

test('the payload carries no provenance, text or sample fields', async () => {
  const d = await dataset.buildDataset(pool);
  const json = JSON.stringify(d).toLowerCase();
  for (const word of ['inferred', 'lyrics', 'transcript', 'samples', 'provenance']) {
    assert.ok(!json.includes(`"${word}`) && !json.includes(`${word}"`), `payload must not mention ${word}`);
  }
  assert.deepEqual(Object.keys(d.songs[0]).sort(),
    ['a', 'act', 'aint', 'amood', 'atex', 'aud', 'avoc', 'bpm', 'emo', 'frm', 'g', 'ha', 'hl', 'id', 'lufs', 'persp', 't', 'tgt', 'thm', 'tone', 'y']);
  assert.deepEqual(Object.keys(d).sort(), ['coverage', 'labels', 'meta', 'songs']);
});

test('getDataset is cached until cleared', async () => {
  dataset._clearCache();
  const a = await dataset.getDataset(pool);
  const b = await dataset.getDataset(pool);
  assert.strictEqual(a, b);
  dataset._clearCache();
  const c = await dataset.getDataset(pool);
  assert.notStrictEqual(a, c);
});

// ---- Arguments fields (aud, frm, act, emo, avoc, thm) ----
const analysis = require('../services/analysis');
const tx = analysis.taxonomy;
const T0 = tx.themes[0].id, T1 = tx.themes[1].id;
const A0 = tx.actions[0].id;
const F0 = tx.moral_frames[0].id, F1 = tx.moral_frames[1].id;
const ev = (codes) => JSON.stringify(codes.map(code => ({ code, evidence: 'ZZZ evidence text' })));

async function mkLyricFull(songId, { tone = null, themes = [], advocacy = [], moralFrames = [], emotions = [], audience = null,
  topics = [], perspective = null } = {}) {
  await pool.query(
    `INSERT INTO song_lyric_analysis (song_id, model_used, analyzed_at, lyrical_tone, themes, topics, advocacy, tactics,
       moral_frames, emotions, target_audience, perspective)
     VALUES ($1, 'ZZZ-model', now(), $2, $3::jsonb, $8::jsonb, $4::jsonb, '[]'::jsonb, $5::jsonb, $6::text[], $7, $9)`,
    [songId, tone, ev(themes), ev(advocacy), ev(moralFrames), emotions, audience, ev(topics), perspective]);
}
async function mkVocal(songId, vocal) {
  await pool.query(
    `INSERT INTO song_audio_analysis (song_id, model_used, audio_status, analyzed_at, vocal_style)
     VALUES ($1, 'ZZZ-model', 'OK', now(), $2::text[])`, [songId, vocal]);
}

test('thm keeps listed order, drops unknown codes and duplicates', async () => {
  const id = await mkSong('thm'); await mkLyricFull(id, { themes: [T0, 'zzz_bogus', T1, T0] });
  const d = await dataset.buildDataset(pool);
  assert.deepEqual(find(d, 'thm').thm, [T0, T1]);
});

test('frm and act keep every valid code in listed order, deduplicated', async () => {
  const id = await mkSong('frmact');
  await mkLyricFull(id, { moralFrames: ['zzz_bogus', F0, F1, F0], advocacy: [A0] });
  const none = await mkSong('noact'); await mkLyricFull(none, { advocacy: [] });
  const d = await dataset.buildDataset(pool);
  assert.deepEqual(find(d, 'frmact').frm, [F0, F1]);
  assert.deepEqual(find(d, 'frmact').act, [A0]);
  assert.deepEqual(find(d, 'noact').act, []);
});

test('emo and avoc keep every codebook-valid value, deduplicated; aud stays the first valid code', async () => {
  const id = await mkSong('scalars');
  await mkLyricFull(id, { emotions: ['ZZZ_BOGUS', 'GRIEF', 'OUTRAGE', 'GRIEF'], audience: 'COMPLACENT_AND_INDIFFERENT_PUBLIC' });
  await mkVocal(id, ['ZZZ_BOGUS', 'RAW_SHOUTED', 'CLEAN_MELODIC', 'RAW_SHOUTED']);
  const d = await dataset.buildDataset(pool);
  assert.deepEqual(find(d, 'scalars').emo, ['GRIEF', 'OUTRAGE']);
  assert.equal(find(d, 'scalars').aud, 'COMPLACENT_AND_INDIFFERENT_PUBLIC');
  assert.deepEqual(find(d, 'scalars').avoc, ['RAW_SHOUTED', 'CLEAN_MELODIC']);
});

test('a song with no lyric analysis has a null aud and empty code arrays', async () => {
  await mkSong('nolyric');
  const d = await dataset.buildDataset(pool);
  const s = find(d, 'nolyric');
  assert.equal(s.aud, null);
  for (const k of ['frm', 'act', 'emo', 'avoc', 'thm']) assert.deepEqual(s[k], [], k);
});

test('labels cover every code, not just the first', async () => {
  const id = await mkSong('alllabels');
  await mkLyricFull(id, { moralFrames: [F0, F1], emotions: ['GRIEF', 'OUTRAGE'] });
  await mkVocal(id, ['RAW_SHOUTED', 'CLEAN_MELODIC']);
  const d = await dataset.buildDataset(pool);
  for (const [k, codes] of [['frm', [F0, F1]], ['emo', ['GRIEF', 'OUTRAGE']], ['avoc', ['RAW_SHOUTED', 'CLEAN_MELODIC']]]) {
    for (const c of codes) assert.ok(d.labels[k][c], `${k}.${c}`);
  }
});

test('labels do not include codes carried only by non-live songs', async () => {
  const live = await mkSong('livecodes'); await mkLyricFull(live, { themes: [T0] });
  const hidden = await mkSong('hiddencodes', { published: false });
  await mkLyricFull(hidden, { themes: [T1], moralFrames: [F1], emotions: ['OUTRAGE'] });
  const d = await dataset.buildDataset(pool);
  // Invariant: every label key is carried by at least one live song, so the unpublished song's codes can only
  // appear if a live song also has them (the live catalogue may).
  for (const k of ['thm', 'frm', 'emo']) {
    const carried = new Set(d.songs.flatMap(s => s[k]));
    for (const code of Object.keys(d.labels[k])) assert.ok(carried.has(code), `${k}.${code} is labelled but no live song carries it`);
  }
  assert.ok(d.labels.thm[T0]);
});

test('labels carry a label for each code that appears', async () => {
  const id = await mkSong('labels');
  await mkLyricFull(id, { themes: [T0], advocacy: [A0], moralFrames: [F0], emotions: ['GRIEF'], audience: 'COMPLACENT_AND_INDIFFERENT_PUBLIC' });
  await mkVocal(id, ['RAW_SHOUTED']);
  const d = await dataset.buildDataset(pool);
  const pairs = [['thm', T0], ['frm', F0], ['act', A0], ['emo', 'GRIEF'], ['aud', 'COMPLACENT_AND_INDIFFERENT_PUBLIC'], ['avoc', 'RAW_SHOUTED']];
  for (const [k, code] of pairs) {
    assert.ok(typeof d.labels[k][code] === 'string' && d.labels[k][code].length > 0, `${k}.${code}`);
  }
});

test('no song object carries an evidence key', async () => {
  const id = await mkSong('noevtext'); await mkLyricFull(id, { themes: [T0], advocacy: [A0], moralFrames: [F0] });
  const d = await dataset.buildDataset(pool);
  assert.equal(JSON.stringify(d.songs).includes('evidence'), false);
});

// ---- Sound, perspective and target fields (Explore > Data sketchbook, Phase 1) ----
const TG0 = analysis.taxonomy.targets[0].id, TG1 = analysis.taxonomy.targets[1].id;

test('bpm and lufs come from the OK audio row, rounded', async () => {
  const id = await mkSong('rounded'); await mkAudio(id, { bpm: 120, lufs: -9.456 });
  const d = await dataset.buildDataset(pool);
  assert.equal(find(d, 'rounded').bpm, 120);
  assert.equal(find(d, 'rounded').lufs, -9.46);
});

test('UNMETERED tempo and a missing tempo give a null bpm', async () => {
  const a = await mkSong('unmetered'); await mkAudio(a, { stability: 'UNMETERED', bpm: 90 });
  const b = await mkSong('notempo'); await mkAudio(b, { bpm: null });
  await mkSong('noaudio');
  const d = await dataset.buildDataset(pool);
  assert.equal(find(d, 'unmetered').bpm, null);
  assert.equal(find(d, 'notempo').bpm, null);
  const none = find(d, 'noaudio');
  for (const k of ['bpm', 'lufs', 'aint', 'atex']) assert.equal(none[k], null, k);
  assert.deepEqual(none.amood, []);
});

test('aint, atex and amood are codebook-gated; amood is deduplicated', async () => {
  const id = await mkSong('acoustic');
  await mkAudio(id, { intensity: 'HEAVY_INTENSE', texture: 'HEAVY_DISTORTED', mood: ['UPBEAT_JOYFUL', 'ZZZ_BOGUS', 'UPBEAT_JOYFUL'] });
  const bad = await mkSong('badacoustic'); await mkAudio(bad, { intensity: 'ZZZ_BOGUS', texture: 'ZZZ_BOGUS' });
  const d = await dataset.buildDataset(pool);
  assert.equal(find(d, 'acoustic').aint, 'HEAVY_INTENSE');
  assert.equal(find(d, 'acoustic').atex, 'HEAVY_DISTORTED');
  assert.deepEqual(find(d, 'acoustic').amood, ['UPBEAT_JOYFUL']);
  assert.equal(find(d, 'badacoustic').aint, null);
  assert.equal(find(d, 'badacoustic').atex, null);
  assert.ok(d.labels.aint.HEAVY_INTENSE && d.labels.atex.HEAVY_DISTORTED && d.labels.amood.UPBEAT_JOYFUL);
});

test('persp is the codebook-valid perspective; legacy codes give null', async () => {
  const ok = await mkSong('persp'); await mkLyricFull(ok, { perspective: 'STORYTELLER' });
  const err = await mkSong('perspbad'); await mkLyricFull(err, { perspective: 'ERROR' });
  const none = await mkSong('perspnull'); await mkLyricFull(none, { perspective: null });
  const d = await dataset.buildDataset(pool);
  assert.equal(find(d, 'persp').persp, 'STORYTELLER');
  assert.equal(find(d, 'perspbad').persp, null);
  assert.equal(find(d, 'perspnull').persp, null);
  assert.equal(d.labels.persp.STORYTELLER, 'Personal Storyteller');
  assert.equal('ERROR' in d.labels.persp, false);
});

test('tgt keeps listed order, drops unknown codes and duplicates', async () => {
  const id = await mkSong('tgt'); await mkLyricFull(id, { topics: [TG1, 'zzz_bogus', TG0, TG1] });
  const d = await dataset.buildDataset(pool);
  assert.deepEqual(find(d, 'tgt').tgt, [TG1, TG0]);
  assert.ok(typeof d.labels.tgt[TG0] === 'string' && d.labels.tgt[TG0].length > 0);
});

test('buildMeta counts and year range', () => {
  assert.deepEqual(
    dataset.buildMeta([{ ha: true, hl: false, y: 1990 }, { ha: true, hl: true, y: 2005 }, { ha: false, hl: true, y: null }]),
    { total: 3, audio: 2, lyric: 2, both: 1, years: [1990, 2005] });
  assert.deepEqual(dataset.buildMeta([]), { total: 0, audio: 0, lyric: 0, both: 0, years: [null, null] });
});

// ---- Lens groupings and the reviewed label set ----
test('payload carries the lens groupings', async () => {
  const d = await dataset.buildDataset(pool);
  assert.deepEqual(d.labels.target_groups.cows, { kind: 'animal', group: 'farmed' });
  assert.equal(d.labels.target_group_names.farmed, 'Farmed Animals');
  assert.equal(d.labels.target_group_names.other_ind, 'Fashion, Hunting & Captivity');
  assert.equal(d.labels.thm_group[T0], tx.themes[0].sub_dimension);
  assert.ok(d.labels.thm_group_names[tx.themes[0].sub_dimension]);
});

test('labels keys are exactly the reviewed set', async () => {
  const d = await dataset.buildDataset(pool);
  assert.deepEqual(Object.keys(d.labels).sort(), [
    'act', 'aint', 'amood', 'atex', 'aud', 'avoc', 'emo', 'frm', 'genres', 'persp',
    'target_group_names', 'target_groups', 'tgt', 'thm', 'thm_group', 'thm_group_names', 'tone',
  ]);
});
