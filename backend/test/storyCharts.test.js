const { test } = require('node:test');
const assert = require('node:assert');
const charts = require('../services/storyCharts');

// Sentinel ZZZSC2: this file is pure (hand-made cohorts, no database), so there is nothing to clean up.
let id = 0;
function song(over = {}) {
  id += 1;
  return { id, title: `Song ${id}`, artists: 'Band', year: 2000 + (id % 20), genre: 'punk', persp: null, tone: null, emo: [], vocals: [], bpm: null, hasLyric: true, hasAudio: true, ...over };
}
const many = (n, over) => Array.from({ length: n }, () => song(over));

const LABELS = {
  perspective: { CAPTIVE_ANIMAL: 'Captive Animal', CRITIC_PHILOSOPHER: 'Third-Person Critic', OPPRESSOR: 'Oppressor Persona', ANIMAL_REVOLUTIONARY: 'Animal Revolutionary' },
  lyrical_tone: { SATIRICAL: 'Satire', LAMENTATION: 'Lamentation' },
  emotions: { GRIEF: 'Grief', OUTRAGE: 'Outrage' },
  vocal_style: { CLEAN_MELODIC: 'Clean singing', HARSH_SCREAMED_GROWL: 'Screamed / Growled' },
};

function cohort() {
  return { labels: LABELS, songs: [
    // 12 captive animals, all with audio: 6 clean, 6 growl; grief on 8, outrage on 4; tone lamentation; bpm 120
    ...many(12, { persp: 'CAPTIVE_ANIMAL', tone: 'LAMENTATION', vocals: ['CLEAN_MELODIC'], emo: ['GRIEF'], bpm: 120, genre: 'punk' }).slice(0, 6),
    ...many(6, { persp: 'CAPTIVE_ANIMAL', tone: 'LAMENTATION', vocals: ['HARSH_SCREAMED_GROWL'], emo: ['OUTRAGE'], bpm: 120, genre: 'metal' }),
    ...many(2, { persp: 'CAPTIVE_ANIMAL', tone: 'LAMENTATION', vocals: ['HARSH_SCREAMED_GROWL'], emo: ['GRIEF'], bpm: 120, genre: 'punk' }),
    // 20 critics, 15 with audio (all growl), outrage on all
    ...many(15, { persp: 'CRITIC_PHILOSOPHER', tone: 'SATIRICAL', vocals: ['HARSH_SCREAMED_GROWL'], emo: ['OUTRAGE'], bpm: 150, genre: 'metal' }),
    ...many(5, { persp: 'CRITIC_PHILOSOPHER', tone: 'SATIRICAL', emo: ['OUTRAGE'], hasAudio: false, genre: 'metal' }),
    // 3 oppressors (small), one coded song with an invented perspective (no group), one audio-only song
    ...many(3, { persp: 'OPPRESSOR', vocals: ['CLEAN_MELODIC'], emo: [], bpm: 100 }),
    song({ persp: null, hasLyric: true, hasAudio: false }),
    song({ hasLyric: false, hasAudio: true, vocals: ['CLEAN_MELODIC'], bpm: 90 }),
  ] };
}

const DOT_KEYS = ['artists', 'code', 'genre', 'id', 'title', 'tone', 'vocals', 'year'];
const EXAMPLE_KEYS = ['artists', 'bpm', 'genre', 'id', 'title', 'year'];

test('unit-field: groups by size, highlight flags, public dots only', () => {
  const c = charts.buildUnitField(cohort(), { dimension: 'perspective', highlights: ['CAPTIVE_ANIMAL'] });
  assert.strictEqual(c.variant, 'unit-field');
  assert.strictEqual(c.total, 38, 'total = every lyric-coded song, including the one with no usable perspective');
  assert.deepStrictEqual(c.groups.map((g) => [g.code, g.count, g.isHighlight]), [
    ['CRITIC_PHILOSOPHER', 20, false], ['CAPTIVE_ANIMAL', 14, true], ['OPPRESSOR', 3, false],
  ]);
  assert.strictEqual(c.dots.length, 37, 'the song with no perspective group is not a dot');
  for (const d of c.dots) assert.deepStrictEqual(Object.keys(d).sort(), DOT_KEYS);
  const dot = c.dots.find((d) => d.code === 'CAPTIVE_ANIMAL');
  assert.strictEqual(dot.tone, 'Lamentation');
  assert.ok(Array.isArray(dot.vocals));
  assert.ok(/\b38\b/.test(c.caption));
});

test('profile-shift: percentages use the right basis and small bases are null', () => {
  const c = charts.buildProfileShift(cohort(), { dimension: 'perspective', codes: ['CAPTIVE_ANIMAL', 'CRITIC_PHILOSOPHER', 'OPPRESSOR'], defaultCode: 'CAPTIVE_ANIMAL', compareCode: 'CRITIC_PHILOSOPHER' });
  assert.strictEqual(c.defaultCode, 'CAPTIVE_ANIMAL');
  assert.strictEqual(c.compareCode, 'CRITIC_PHILOSOPHER');
  assert.deepStrictEqual(c.metrics.map((m) => m.key), ['cleanPct', 'harshPct', 'outragePct', 'griefPct', 'medianBpm']);
  const cap = c.profiles.find((p) => p.code === 'CAPTIVE_ANIMAL');
  assert.strictEqual(cap.n, 14);
  assert.strictEqual(cap.na, 14);
  assert.strictEqual(cap.values.cleanPct, Math.round((6 / 14) * 1000) / 10);
  assert.strictEqual(cap.values.griefPct, Math.round((8 / 14) * 1000) / 10);
  assert.strictEqual(cap.values.medianBpm, 120);
  const crit = c.profiles.find((p) => p.code === 'CRITIC_PHILOSOPHER');
  assert.strictEqual(crit.n, 20);
  assert.strictEqual(crit.na, 15);
  assert.strictEqual(crit.values.harshPct, 100);
  assert.strictEqual(crit.values.outragePct, 100, 'lyric metrics use all 20 coded songs');
  const opp = c.profiles.find((p) => p.code === 'OPPRESSOR');
  assert.strictEqual(opp.n, 3);
  assert.deepStrictEqual(opp.values, { cleanPct: null, harshPct: null, outragePct: null, griefPct: null, medianBpm: null });
  assert.strictEqual(opp.topTone, null);
  assert.deepStrictEqual(opp.topGenres, []);
});

test('profile-shift: tone, genres, examples and the catalogue average', () => {
  const c = charts.buildProfileShift(cohort(), { dimension: 'perspective', codes: ['CAPTIVE_ANIMAL', 'CRITIC_PHILOSOPHER'], defaultCode: 'CAPTIVE_ANIMAL', compareCode: 'CRITIC_PHILOSOPHER' });
  const cap = c.profiles.find((p) => p.code === 'CAPTIVE_ANIMAL');
  assert.strictEqual(cap.topTone, 'Lamentation');
  assert.deepStrictEqual(cap.topGenres, ['Punk (57%)', 'Metal (43%)']);
  assert.strictEqual(cap.examples.length, 2);
  for (const e of cap.examples) assert.deepStrictEqual(Object.keys(e).sort(), EXAMPLE_KEYS);
  assert.ok(cap.examples[0].id < cap.examples[1].id, 'deterministic: lowest ids first');
  assert.strictEqual(c.catalogueAverage.n, 38);
  assert.strictEqual(c.catalogueAverage.na, 14 + 15 + 3);
  assert.ok(Number.isFinite(c.catalogueAverage.outragePct));
  const bpm = c.metrics.find((m) => m.key === 'medianBpm');
  assert.ok(bpm.min < 120 && bpm.max > 150, 'the BPM axis brackets the shown medians (120 and 150) and follows the data');
});

test('contrast-mirror: cards with compare values, small cards null, caution caption', () => {
  const c = charts.buildContrastMirror(cohort(), { dimension: 'perspective', codes: ['CAPTIVE_ANIMAL', 'OPPRESSOR'], compareCode: 'CRITIC_PHILOSOPHER' });
  assert.strictEqual(c.variant, 'contrast-mirror');
  assert.strictEqual(c.compareLabel, 'Third-Person Critic');
  const [cap, opp] = c.cards;
  assert.strictEqual(cap.code, 'CAPTIVE_ANIMAL');
  assert.strictEqual(cap.n, 14);
  const grief = cap.bars.find((b) => b.label === 'Grief');
  assert.strictEqual(grief.value, Math.round((8 / 14) * 1000) / 10);
  assert.strictEqual(grief.compareValue, 0);
  assert.strictEqual(opp.n, 3);
  assert.ok(opp.bars.every((b) => b.value === null));
  assert.ok(/small/i.test(c.caption) && /Oppressor Persona \(3 songs\)/.test(c.caption));
  for (const card of c.cards) assert.ok(!/\d/.test(card.premise + card.kicker), 'fixed copy holds no figures');
});

test('contrast-mirror: a code with no written copy still renders', () => {
  const c = charts.buildContrastMirror(cohort(), { dimension: 'perspective', codes: ['CRITIC_PHILOSOPHER'], compareCode: 'CAPTIVE_ANIMAL' });
  assert.strictEqual(c.cards[0].kicker, '');
  assert.strictEqual(c.cards[0].premise, '');
});

test('every builder rejects bad arguments with BAD_ARGS', () => {
  const k = cohort();
  const bad = { code: 'BAD_ARGS' };
  assert.throws(() => charts.buildUnitField(k, { dimension: 'nope', highlights: [] }), bad);
  assert.throws(() => charts.buildUnitField(k, { dimension: 'perspective', highlights: ['ZZZ_FAKE'] }), bad);
  assert.throws(() => charts.buildProfileShift(k, { dimension: 'perspective', codes: [], defaultCode: 'CAPTIVE_ANIMAL', compareCode: 'CRITIC_PHILOSOPHER' }), bad);
  assert.throws(() => charts.buildProfileShift(k, { dimension: 'perspective', codes: ['CAPTIVE_ANIMAL'], defaultCode: 'ZZZ_FAKE', compareCode: 'CRITIC_PHILOSOPHER' }), bad);
  assert.throws(() => charts.buildProfileShift(k, { dimension: 'perspective', codes: ['CAPTIVE_ANIMAL'], defaultCode: 'CAPTIVE_ANIMAL', compareCode: 'ZZZ_FAKE' }), bad);
  assert.throws(() => charts.buildContrastMirror(k, { dimension: 'perspective', codes: ['ZZZ_FAKE'], compareCode: 'CRITIC_PHILOSOPHER' }), bad);
  assert.throws(() => charts.buildContrastMirror(k, { dimension: 'lyrical_tone', codes: ['SATIRICAL'], compareCode: 'LAMENTATION' }), bad, 'only perspective is supported');
});
