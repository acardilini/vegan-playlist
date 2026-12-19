const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const cohort = require('../services/storyCohort');
const stories = require('../services/stories');

// Unique fixture sentinel per test file: ZZZSD1. Fixtures sit in album year 1853 (the 1850s are this story's) and
// every read passes `songIds`, so the live catalogue cannot change a count.
const P = 'ZZZSD1';

let nextId = 1000;
function song(over = {}) {
  return {
    id: (nextId += 1), title: 't', artists: 'a', year: 2000, genre: 'punk',
    persp: null, tone: null, emo: [], adv: [], frames: [], ani: [], ind: [], focus: null, vocals: [], bpm: null,
    hasLyric: true, hasAudio: false, ...over,
  };
}
const many = (n, over) => Array.from({ length: n }, () => song(over));
const withFocus = (over) => {
  const s = song(over);
  s.focus = s.ani.length && s.ind.length ? 'both' : s.ani.length ? 'animal_only' : s.ind.length ? 'industry_only' : null;
  return s;
};

test('TARGET_KIND and WORLD_OF follow the taxonomy', () => {
  assert.strictEqual(cohort.TARGET_KIND('cows'), 'animal');
  assert.strictEqual(cohort.TARGET_KIND('vivisection'), 'industry');
  assert.strictEqual(cohort.TARGET_KIND('speciesism'), null, 'a systemic actor is neither');
  assert.strictEqual(cohort.TARGET_KIND('zzz'), null);
  assert.strictEqual(cohort.TARGET_KIND('constructor'), null, 'inherited object keys are never codes');
  assert.strictEqual(cohort.WORLD_OF('rabbits_hares'), 'farmed');
  assert.strictEqual(cohort.WORLD_OF('dogs'), 'companions');
  assert.strictEqual(cohort.WORLD_OF('whales_dolphins'), 'ocean');
  assert.strictEqual(cohort.WORLD_OF('fish_marine_life'), 'ocean');
  assert.strictEqual(cohort.WORLD_OF('foxes'), 'wild_land');
  assert.strictEqual(cohort.WORLD_OF('hunting'), 'entertainment');
  assert.strictEqual(cohort.WORLD_OF('slaughterhouses'), 'agriculture');
  assert.strictEqual(cohort.WORLD_OF('speciesism'), null);
});

test('there are 22 animal codes and 22 industry codes, each in one of the four worlds', () => {
  assert.strictEqual(cohort.targetCodes('animal').length, 22);
  assert.strictEqual(cohort.targetCodes('industry').length, 22);
  assert.deepStrictEqual(cohort.ANIMAL_WORLDS.map((w) => w.key), ['farmed', 'companions', 'wild_land', 'ocean']);
  assert.deepStrictEqual(cohort.INDUSTRY_WORLDS.map((w) => w.key), ['agriculture', 'entertainment', 'testing', 'materials']);
  const animalKeys = new Set(cohort.ANIMAL_WORLDS.map((w) => w.key));
  for (const c of cohort.targetCodes('animal')) assert.ok(animalKeys.has(cohort.WORLD_OF(c)), c);
  const industryKeys = new Set(cohort.INDUSTRY_WORLDS.map((w) => w.key));
  for (const c of cohort.targetCodes('industry')) assert.ok(industryKeys.has(cohort.WORLD_OF(c)), c);
  assert.throws(() => cohort.targetCodes('zzz'));
});

test('focusSongs splits songs by what they name; naming neither is left out', () => {
  const c = { songs: [
    withFocus({ ani: ['cows'] }), withFocus({ ind: ['vivisection'] }), withFocus({ ani: ['dogs'], ind: ['vivisection'] }),
    withFocus({}), // names neither
  ], labels: {} };
  assert.deepStrictEqual(cohort.FOCUS_GROUPS, ['animal_only', 'both', 'industry_only']);
  assert.strictEqual(cohort.focusSongs(c, 'animal_only').length, 1);
  assert.strictEqual(cohort.focusSongs(c, 'both').length, 1);
  assert.strictEqual(cohort.focusSongs(c, 'industry_only').length, 1);
  assert.strictEqual(cohort.nTotal(c, 'targets'), 4, 'the song naming neither still counts in the total');
  assert.throws(() => cohort.focusSongs(c, 'zzz'));
});

test('focusSongs on the sound basis keeps only songs with an audio row', () => {
  const c = { songs: [withFocus({ ani: ['cows'], hasAudio: true }), withFocus({ ani: ['cows'] })], labels: {} };
  assert.strictEqual(cohort.focusSongs(c, 'animal_only', 'lyric').length, 2);
  assert.strictEqual(cohort.focusSongs(c, 'animal_only', 'sound').length, 1);
});

test('worldShare counts a song once however many of the world it names', () => {
  const c = { songs: [
    withFocus({ ind: ['slaughterhouses', 'mass_slaughter', 'dairy_farming'] }),
    withFocus({ ind: ['vivisection'] }), withFocus({}), withFocus({ ani: ['cows'] }),
  ], labels: {} };
  assert.strictEqual(cohort.worldShare(c, 'agriculture'), 0.25);
  assert.strictEqual(cohort.worldShare(c, 'testing'), 0.25);
  assert.strictEqual(cohort.worldShare(c, 'farmed'), 0.25);
  assert.strictEqual(cohort.worldShare({ songs: [], labels: {} }, 'farmed'), null);
  assert.strictEqual(cohort.worldShare(c, 'zzz'), null, 'an unknown world has no share');
});

test('pairCount counts songs naming both codes', () => {
  const c = { songs: [
    withFocus({ ani: ['cows'], ind: ['dairy_farming'] }), withFocus({ ani: ['cows', 'pigs'], ind: ['dairy_farming', 'slaughterhouses'] }),
    withFocus({ ani: ['cows'] }), withFocus({ ind: ['dairy_farming'] }),
  ], labels: {} };
  assert.strictEqual(cohort.pairCount(c, 'cows', 'dairy_farming'), 2);
  assert.strictEqual(cohort.pairCount(c, 'pigs', 'dairy_farming'), 1);
  assert.strictEqual(cohort.pairCount(c, 'dogs', 'dairy_farming'), 0);
});

test('shareInFocus is null under 10 songs and uses the sound basis for vocal style', () => {
  const nine = { songs: many(9, { ani: ['cows'], focus: 'animal_only', emo: ['COMPASSION'] }), labels: {} };
  assert.strictEqual(cohort.shareInFocus(nine, 'animal_only', 'emotions', 'COMPASSION'), null);
  const ten = { songs: [
    ...many(4, { ani: ['cows'], focus: 'animal_only', emo: ['COMPASSION'] }),
    ...many(6, { ani: ['cows'], focus: 'animal_only', emo: [] }),
  ], labels: {} };
  assert.strictEqual(cohort.shareInFocus(ten, 'animal_only', 'emotions', 'COMPASSION'), 0.4);
  assert.strictEqual(cohort.shareInFocus(ten, 'both', 'emotions', 'COMPASSION'), null, 'an empty group has no share');
  // vocal style: the denominator is the group's songs with a sound row, not every lyric song
  const mixed = { songs: [
    ...many(10, { ani: ['cows'], focus: 'animal_only', hasAudio: true, vocals: ['CLEAN_MELODIC'] }),
    ...many(30, { ani: ['cows'], focus: 'animal_only', hasAudio: false }),
  ], labels: {} };
  assert.strictEqual(cohort.shareInFocus(mixed, 'animal_only', 'vocal_style', 'CLEAN_MELODIC'), 1);
  assert.throws(() => cohort.shareInFocus(mixed, 'zzz', 'emotions', 'GRIEF'));
});

test('targets and moral_frames are cohort dimensions on the lyric basis', () => {
  const c = { songs: [withFocus({ ani: ['cows'], ind: ['vivisection'], frames: ['care_ethics'] }), withFocus({})], labels: {} };
  assert.strictEqual(cohort.nCode(c, 'targets', 'cows'), 1);
  assert.strictEqual(cohort.nCode(c, 'targets', 'vivisection'), 1);
  assert.strictEqual(cohort.nCode(c, 'moral_frames', 'care_ethics'), 1);
});

// ---------------------------------------------------------------------------------------------------------------
// Tokens (pure, over a hand-made cohort)
// ---------------------------------------------------------------------------------------------------------------
function tokenCohort() {
  return { songs: [
    ...many(4, { ani: ['cows'], ind: ['dairy_farming'], focus: 'both', emo: ['OUTRAGE'], persp: 'STORYTELLER', frames: ['care_ethics'], tone: 'INDICTMENT' }),
    ...many(6, { ani: ['cows'], focus: 'animal_only', emo: ['COMPASSION'], persp: 'STORYTELLER', frames: ['care_ethics'] }),
    ...many(10, { ind: ['vivisection'], focus: 'industry_only', emo: ['OUTRAGE'], tone: 'INDICTMENT', hasAudio: true, vocals: ['HARSH_SCREAMED_GROWL'] }),
    ...many(5, { focus: null }),
  ], labels: {} };
}
const tok = (name, args) => stories.resolveCohortToken(tokenCohort(), name, args);

test('Story 2 tokens print counts and whole percentages', () => {
  assert.strictEqual(tok('n_total', ['targets']), '25');
  assert.strictEqual(tok('n_overlap', []), '10');
  assert.strictEqual(tok('n_codes', ['animal']), '22');
  assert.strictEqual(tok('n_codes', ['industry']), '22');
  assert.strictEqual(tok('pct_world', ['agriculture']), '16%');
  assert.strictEqual(tok('pct_world', ['testing']), '40%');
  assert.strictEqual(tok('n_pair', ['cows', 'dairy_farming']), '4');
  assert.strictEqual(tok('n_focus', ['animal_only']), '6');
  assert.strictEqual(tok('n_focus', ['both']), '4');
  assert.strictEqual(tok('n_focus', ['industry_only']), '10');
  assert.strictEqual(tok('pct_focus', ['industry_only', 'emotions', 'OUTRAGE']), '100%');
  assert.strictEqual(tok('pct_focus', ['industry_only', 'vocal_style', 'HARSH_SCREAMED_GROWL']), '100%');
  assert.strictEqual(tok('pct_focus', ['industry_only', 'lyrical_tone', 'INDICTMENT']), '100%');
});

test('Story 2 tokens refuse what they cannot quote or understand', () => {
  assert.throws(() => tok('pct_focus', ['both', 'emotions', 'OUTRAGE']), { code: 'BAD_TOKEN' }, 'a 4-song group has no share');
  assert.throws(() => tok('pct_focus', ['zzz', 'emotions', 'OUTRAGE']), { code: 'BAD_TOKEN' });
  assert.throws(() => tok('pct_focus', ['industry_only', 'emotions', 'ZZZ']), { code: 'BAD_TOKEN' });
  assert.throws(() => tok('pct_focus', ['industry_only', 'zzz', 'OUTRAGE']), { code: 'BAD_TOKEN' });
  assert.throws(() => tok('pct_world', ['zzz']), { code: 'BAD_TOKEN' });
  assert.throws(() => tok('pct_world', []), { code: 'BAD_TOKEN' });
  assert.throws(() => tok('n_pair', ['dairy_farming', 'cows']), { code: 'BAD_TOKEN' }, 'animal first, industry second');
  assert.throws(() => tok('n_pair', ['cows', 'pigs']), { code: 'BAD_TOKEN' });
  assert.throws(() => tok('n_pair', ['cows', 'zzz']), { code: 'BAD_TOKEN' });
  assert.throws(() => tok('n_focus', ['zzz']), { code: 'BAD_TOKEN' });
  assert.throws(() => tok('n_codes', ['zzz']), { code: 'BAD_TOKEN' });
  assert.throws(() => tok('n_overlap', ['x']), { code: 'BAD_TOKEN' });
  assert.throws(() => tok('n_code', ['targets', 'speciesism']), { code: 'BAD_TOKEN' }, 'a systemic actor is not a target');
  assert.strictEqual(tok('n_code', ['targets', 'cows']), '10');
  assert.strictEqual(tok('n_code', ['moral_frames', 'care_ethics']), '10');
});

// ---------------------------------------------------------------------------------------------------------------
// The live read
// ---------------------------------------------------------------------------------------------------------------
async function mkAlbum(year) {
  return (await pool.query(
    `INSERT INTO albums (name, release_date, images, data_source) VALUES ($1, $2, '[]'::jsonb, 'manual') RETURNING id`,
    [`${P} Album ${year}`, `${year}-06-01`])).rows[0].id;
}
async function mkSong(title, albumId, { published = true, status = 'included' } = {}) {
  return (await pool.query(
    `INSERT INTO songs (title, status, published, data_source, album_id) VALUES ($1, $2, $3, 'manual', $4) RETURNING id`,
    [`${P} ${title}`, status, published, albumId])).rows[0].id;
}
async function mkLyric(songId, { topics = [], frames = [] }) {
  await pool.query(
    `INSERT INTO song_lyric_analysis (song_id, model_used, analyzed_at, perspective, lyrical_tone, emotions, themes, topics, advocacy, tactics, moral_frames)
     VALUES ($1, 'ZZZ-model', now(), 'STORYTELLER', null, '{}'::text[], '[]'::jsonb, $2::jsonb, '[]'::jsonb, '[]'::jsonb, $3::jsonb)`,
    [songId, JSON.stringify(topics.map((code) => ({ code, evidence: 'x' }))), JSON.stringify(frames.map((code) => ({ code, evidence: 'x' })))]);
}

after(async () => {
  await pool.query(`DELETE FROM songs WHERE title LIKE '${P}%'`);
  await pool.query(`DELETE FROM albums WHERE name LIKE '${P}%'`);
  await pool.end();
});

test('loadCohort reads named animals and industries, drops invented and non-target codes, and sets the focus', async () => {
  const album = await mkAlbum(1853);
  const a = await mkSong('both', album);
  await mkLyric(a, { topics: ['cows', 'zzz_fake', 'cows', 'vivisection', 'speciesism'], frames: ['care_ethics', 'zzz_fake'] });
  const b = await mkSong('animal only', album);
  await mkLyric(b, { topics: ['dogs'] });
  const c = await mkSong('neither', album);
  await mkLyric(c, { topics: ['speciesism'] });
  const d = await mkSong('unpublished', album, { published: false });
  await mkLyric(d, { topics: ['cows'] });
  const e = await mkSong('pending', album, { status: 'pending', published: false });
  await mkLyric(e, { topics: ['cows'] });

  const coh = await cohort.loadCohort(pool, { songIds: [a, b, c, d, e] });
  const byId = new Map(coh.songs.map((x) => [x.id, x]));
  assert.strictEqual(coh.songs.length, 3, 'unpublished and non-included songs are absent');
  assert.deepStrictEqual(byId.get(a).ani, ['cows']);
  assert.deepStrictEqual(byId.get(a).ind, ['vivisection']);
  assert.deepStrictEqual(byId.get(a).frames, ['care_ethics']);
  assert.strictEqual(byId.get(a).focus, 'both');
  assert.strictEqual(byId.get(b).focus, 'animal_only');
  assert.strictEqual(byId.get(c).focus, null, 'a systemic actor is not an animal or an industry');
  assert.strictEqual(coh.labels.targets.cows, 'Cows');
  assert.ok(!('zzz_fake' in coh.labels.targets));
  assert.ok(!('speciesism' in coh.labels.targets), 'only animals and industries are labelled');
  assert.strictEqual(coh.labels.moral_frames.care_ethics, 'Care Ethics');
});
