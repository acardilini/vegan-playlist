const { test } = require('node:test');
const assert = require('node:assert');
const cohort = require('../services/storyCohort');
const charts = require('../services/storyTargetCharts');

// Sentinel ZZZSD3: pure tests over hand-made cohorts (no database).
let nextId = 5000;
function song(over = {}) {
  const s = {
    id: (nextId += 1), title: `Song ${nextId}`, artists: `Artist ${nextId}`, year: 2000, genre: 'punk',
    persp: null, tone: null, emo: [], adv: [], frames: [], ani: [], ind: [], focus: null, vocals: [], bpm: null,
    hasLyric: true, hasAudio: false, ...over,
  };
  s.focus = over.focus !== undefined ? over.focus : (s.ani.length && s.ind.length ? 'both' : s.ani.length ? 'animal_only' : s.ind.length ? 'industry_only' : null);
  return s;
}
const many = (n, over) => Array.from({ length: n }, () => song(over));
const co = (songs) => ({ songs, labels: { targets: {}, perspective: {}, lyrical_tone: {}, emotions: {}, vocal_style: {}, moral_frames: {} } });

const KEYS = (o) => Object.keys(o).sort();
const EXAMPLE_KEYS = ['artists', 'genre', 'id', 'title', 'year'];

// ---------------------------------------------------------------------------------------------------------------
// focus-shift
// ---------------------------------------------------------------------------------------------------------------
function focusCohort() {
  return co([
    ...many(10, { ani: ['cows'], emo: ['COMPASSION'], persp: 'STORYTELLER', frames: ['care_ethics'], hasAudio: true, vocals: ['CLEAN_MELODIC'] }),
    ...many(10, { ani: ['cows'], ind: ['dairy_farming'], emo: ['OUTRAGE'], tone: 'INDICTMENT', hasAudio: true, vocals: ['HARSH_SCREAMED_GROWL'] }),
    ...many(12, { ind: ['vivisection'], emo: ['OUTRAGE'], tone: 'INDICTMENT', hasAudio: true, vocals: ['HARSH_SCREAMED_GROWL'] }),
    ...many(3, { focus: null }),
  ]);
}

test('focus-shift groups, metric order and values match the shared share function', () => {
  const c = focusCohort();
  const p = charts.buildFocusShift(c, {});
  assert.strictEqual(p.variant, 'focus-shift');
  assert.deepStrictEqual(p.groups.map((g) => [g.key, g.label, g.n, g.na]), [
    ['animal_only', 'Animal-focused', 10, 10], ['both', 'Both', 10, 10], ['industry_only', 'Industry-focused', 12, 12],
  ]);
  assert.deepStrictEqual(p.metrics.map((m) => [m.key, m.cat, m.dir]), [
    ['clean', 'sound', 'down'], ['compassion', 'care', 'down'], ['storyteller', 'care', 'down'], ['care_ethics', 'care', 'down'],
    ['outrage', 'outrage', 'up'], ['harsh', 'sound', 'up'], ['indictment', 'outrage', 'up'],
  ]);
  const by = Object.fromEntries(p.metrics.map((m) => [m.key, m]));
  assert.deepStrictEqual(by.clean.values, [100, 0, 0]);
  assert.deepStrictEqual(by.compassion.values, [100, 0, 0]);
  assert.deepStrictEqual(by.outrage.values, [0, 100, 100]);
  assert.deepStrictEqual(by.harsh.values, [0, 100, 100]);
  for (const m of p.metrics) {
    m.values.forEach((v, i) => {
      const g = cohort.FOCUS_GROUPS[i];
      const dim = { clean: ['vocal_style', 'CLEAN_MELODIC'], harsh: ['vocal_style', 'HARSH_SCREAMED_GROWL'], compassion: ['emotions', 'COMPASSION'],
        storyteller: ['perspective', 'STORYTELLER'], care_ethics: ['moral_frames', 'care_ethics'], outrage: ['emotions', 'OUTRAGE'],
        indictment: ['lyrical_tone', 'INDICTMENT'] }[m.key];
      const x = cohort.shareInFocus(c, g, dim[0], dim[1]);
      assert.strictEqual(v, x === null ? null : Math.round(x * 1000) / 10, `${m.key} ${g}`);
    });
  }
});

test('focus-shift leaves songs that name neither out of every group', () => {
  const p = charts.buildFocusShift(focusCohort(), {});
  assert.strictEqual(p.groups.reduce((a, g) => a + g.n, 0), 32);
  assert.ok(/neither/i.test(p.caption), p.caption);
});

test('focus-shift withholds a group of 9 or fewer songs', () => {
  const c = co([...many(9, { ani: ['cows'], emo: ['COMPASSION'] }), ...many(12, { ind: ['vivisection'], emo: ['OUTRAGE'] })]);
  const p = charts.buildFocusShift(c, {});
  assert.deepStrictEqual(p.groups.map((g) => g.n), [9, 0, 12]);
  for (const m of p.metrics) {
    assert.strictEqual(m.values[0], null, m.key);
    assert.strictEqual(m.values[1], null, m.key);
  }
  assert.strictEqual(p.metrics.find((m) => m.key === 'outrage').values[2], 100);
  assert.deepStrictEqual(p.examples.animal_only.length, 1, 'examples still come from the small pole');
});

test('focus-shift examples respect the exclusion and carry public fields only', () => {
  const c = focusCohort();
  const animal = c.songs.filter((s) => s.focus === 'animal_only');
  const first = charts.buildFocusShift(c, {}).examples;
  assert.deepStrictEqual(Object.keys(first).sort(), ['animal_only', 'industry_only']);
  assert.strictEqual(first.animal_only.length, 1);
  assert.deepStrictEqual(KEYS(first.animal_only[0]), EXAMPLE_KEYS);
  const exclude = new Set(animal.map((s) => s.id).filter((id) => id !== animal[3].id));
  const second = charts.buildFocusShift(c, { exclude }).examples;
  assert.strictEqual(second.animal_only[0].id, animal[3].id);
  const all = charts.buildFocusShift(c, { exclude: new Set(animal.map((s) => s.id)) }).examples;
  assert.deepStrictEqual(all.animal_only, [], 'no fresh example just means none');
});

test('focus-shift payload keys are an allow-list', () => {
  const p = charts.buildFocusShift(focusCohort(), {});
  assert.deepStrictEqual(KEYS(p), ['caption', 'examples', 'groups', 'metrics', 'type', 'variant']);
  assert.deepStrictEqual(KEYS(p.groups[0]), ['key', 'label', 'n', 'na']);
  assert.deepStrictEqual(KEYS(p.metrics[0]), ['basis', 'cat', 'dir', 'key', 'label', 'values']);
});

// ---------------------------------------------------------------------------------------------------------------
// genre-signature
// ---------------------------------------------------------------------------------------------------------------
function genreCohort() {
  return co([
    ...many(30, { genre: 'punk', ani: ['foxes'] }),                          // every punk song names foxes
    ...many(2, { genre: 'punk', ind: ['vivisection'] }),                      // count of 2: no lift
    ...many(3, { genre: 'punk', ind: ['hunting'] }),                          // count of 3: a lift
    ...many(29, { genre: 'folk', ani: ['whales_dolphins'] }),                 // 29 songs: no folk signature
    ...many(60, { genre: 'metal', ind: ['vivisection'] }),
    ...many(20, { genre: null, ani: ['cows'] }),                              // no genre: counts in the catalogue only
  ]);
}

test('genre-signature covers genres with enough coded songs only', () => {
  const p = charts.buildGenreSignature(genreCohort(), {});
  assert.strictEqual(p.variant, 'genre-signature');
  assert.strictEqual(p.minGenreN, 30);
  assert.strictEqual(p.catalogueN, 144);
  assert.deepStrictEqual(p.genres.map((g) => [g.code, g.label, g.n]), [['metal', 'Metal', 60], ['punk', 'Punk', 35]]);
  assert.ok(!p.genres.some((g) => g.code === 'folk'), '29 songs is under the threshold');
  assert.ok(/30/.test(p.caption), p.caption);
});

test('genre-signature subjects carry count, share and a lift only from 3 songs', () => {
  const p = charts.buildGenreSignature(genreCohort(), {});
  const punk = p.genres.find((g) => g.code === 'punk');
  const by = Object.fromEntries(punk.subjects.map((s) => [s.code, s]));
  assert.strictEqual(by.foxes.count, 30);
  assert.strictEqual(by.foxes.kind, 'animal');
  assert.strictEqual(by.foxes.pct, 85.7);
  assert.strictEqual(by.foxes.lift, 4.11, '(30/35) over (30/144), two decimals');
  assert.strictEqual(by.vivisection.lift, null, 'two songs is too few for a lift');
  assert.strictEqual(by.vivisection.count, 2);
  assert.strictEqual(by.hunting.kind, 'industry');
  assert.strictEqual(typeof by.hunting.lift, 'number');
  assert.ok(!('cows' in by), 'a subject no punk song names is absent');
});

test('genre-signature examples come from the genre, respect the exclusion and have public keys', () => {
  const c = genreCohort();
  const punkFox = c.songs.filter((s) => s.genre === 'punk' && s.ani.includes('foxes')).map((s) => s.id).sort((a, b) => a - b);
  const p = charts.buildGenreSignature(c, { exclude: new Set([punkFox[0]]) });
  const fox = p.genres.find((g) => g.code === 'punk').subjects.find((s) => s.code === 'foxes');
  assert.strictEqual(fox.examples.length, 2);
  assert.ok(!fox.examples.some((e) => e.id === punkFox[0]));
  assert.deepStrictEqual(KEYS(fox.examples[0]), EXAMPLE_KEYS);
  assert.deepStrictEqual(KEYS(fox), ['code', 'count', 'examples', 'kind', 'label', 'lift', 'pct']);
  assert.deepStrictEqual(KEYS(p), ['caption', 'catalogueN', 'genres', 'minGenreN', 'type', 'variant']);
  assert.deepStrictEqual(KEYS(p.genres[0]), ['code', 'label', 'n', 'subjects']);
});

test('genre-signature rejects a threshold that is not a positive whole number', () => {
  for (const bad of [0, -3, 2.5, NaN, 'x', null]) {
    assert.throws(() => charts.buildGenreSignature(genreCohort(), { minGenreN: bad }), { code: 'BAD_ARGS' }, String(bad));
  }
  assert.strictEqual(charts.buildGenreSignature(genreCohort(), { minGenreN: 2 }).genres.length, 3, 'folk (29) now qualifies');
});
