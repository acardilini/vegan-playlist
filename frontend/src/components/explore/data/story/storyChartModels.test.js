import test from 'node:test';
import assert from 'node:assert/strict';
import {
  unitFieldRows, unitFieldTable, dotLayout, profileRows, profileTable, mirrorBars, mirrorTable, valueText,
} from './storyChartModels.js';
import { colourSlots } from './storyModel.js';

const dot = (id, code) => ({ id, title: `T${id}`, artists: 'A', year: 2000, genre: null, code, tone: null, vocals: [] });
const field = {
  variant: 'unit-field', total: 12, highlights: ['B'],
  groups: [
    { code: 'A', label: 'Alpha', count: 8, isHighlight: false },
    { code: 'B', label: 'Beta', count: 3, isHighlight: true },
    { code: 'C', label: 'Gamma', count: 0, isHighlight: false },
  ],
  dots: [...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => dot(i, 'A')), ...[9, 10, 11].map((i) => dot(i, 'B'))],
};

test('unitFieldRows gives each group its dots, largest first, with a whole-percent share of the total', () => {
  const rows = unitFieldRows(field);
  assert.deepEqual(rows.map((r) => r.code), ['A', 'B', 'C']);
  assert.deepEqual(rows.map((r) => r.sharePct), [67, 25, 0]);
  assert.deepEqual(rows.map((r) => r.songs.length), [8, 3, 0]);
  assert.equal(rows[1].isHighlight, true);
});

test('unitFieldRows leaves the share null when the total is under 10 and copes with no groups', () => {
  assert.deepEqual(unitFieldRows({ ...field, total: 9 }).map((r) => r.sharePct), [null, null, null]);
  assert.deepEqual(unitFieldRows({ ...field, groups: [], dots: [] }), []);
  assert.deepEqual(unitFieldRows({}), []);
});

test('unitFieldTable lists Perspective, Songs and Share, with a dash where the share is withheld', () => {
  const t = unitFieldTable(field);
  assert.deepEqual(t.head, ['Perspective', 'Songs', 'Share']);
  assert.deepEqual(t.rows[0], ['Alpha', '8', '67%']);
  assert.deepEqual(unitFieldTable({ ...field, total: 5 }).rows[0], ['Alpha', '8', '–']);
});

test('dotLayout is a row-major grid, empty for zero songs', () => {
  assert.deepEqual(dotLayout(0, 4), []);
  assert.deepEqual(dotLayout(5, 2), [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 0, y: 2 }]);
  assert.equal(dotLayout(3, 0).length, 3, 'a bad column count is treated as one column');
});

const profile = {
  variant: 'profile-shift', defaultCode: 'P', compareCode: 'Q',
  metrics: [
    { key: 'cleanPct', label: 'Clean singing', unit: '%', note: 'sound', min: 0, max: 100 },
    { key: 'medianBpm', label: 'Median speed', unit: ' BPM', note: 'sound', min: 100, max: 160 },
  ],
  catalogueAverage: { n: 100, na: 60, cleanPct: 40, medianBpm: 130 },
  profiles: [
    { code: 'P', label: 'Pee', n: 30, values: { cleanPct: 52.4, medianBpm: 120 } },
    { code: 'Q', label: 'Queue', n: 40, values: { cleanPct: 20, medianBpm: 145 } },
    { code: 'R', label: 'Are', n: 4, values: { cleanPct: null, medianBpm: null } },
  ],
};

test('profileRows reads value, compare and average, with a bar width from the axis and a delta sentence', () => {
  const rows = profileRows(profile, 'P', 'Q');
  assert.equal(rows[0].key, 'cleanPct');
  assert.equal(rows[0].value, 52.4);
  assert.equal(rows[0].compare, 20);
  assert.equal(rows[0].average, 40);
  assert.equal(rows[0].pct, 52.4);
  assert.equal(rows[0].deltaText, '+12 points vs the average');
  assert.equal(rows[1].pct, 33.3);
  assert.equal(rows[1].deltaText, '-10 BPM vs the average');
});

test('profileRows places the average and compare ticks on the same axis, null when missing', () => {
  const rows = profileRows(profile, 'P', 'Q');
  assert.equal(rows[0].averagePct, 40);
  assert.equal(rows[0].comparePct, 20);
  assert.equal(rows[1].averagePct, 50);
  assert.equal(rows[1].comparePct, 75);
  const nul = profileRows(profile, 'R', 'R');
  assert.equal(nul[0].comparePct, null);
  assert.equal(profileRows({ ...profile, catalogueAverage: {} }, 'P', 'Q')[0].averagePct, null);
});

test('profileRows words no difference, and gives null delta and a zero bar when a side is missing', () => {
  const same = profileRows({ ...profile, catalogueAverage: { ...profile.catalogueAverage, cleanPct: 52 } }, 'P', 'Q');
  assert.equal(same[0].deltaText, 'same as the average');
  const nul = profileRows(profile, 'R', 'Q');
  assert.equal(nul[0].value, null);
  assert.equal(nul[0].pct, 0);
  assert.equal(nul[0].deltaText, null);
  const noAvg = profileRows({ ...profile, catalogueAverage: {} }, 'P', 'Q');
  assert.equal(noAvg[0].average, null);
  assert.equal(noAvg[0].deltaText, null);
});

test('profileRows clamps the bar into 0..100 and survives an unknown code', () => {
  const wide = { ...profile, profiles: [{ code: 'P', label: 'Pee', n: 30, values: { cleanPct: 5, medianBpm: 190 } }] };
  assert.equal(profileRows(wide, 'P', 'Z')[1].pct, 100);
  assert.deepEqual(profileRows(profile, 'ZZZ', 'Q').map((r) => r.value), [null, null]);
});

test('profileTable has one row per profile and says "too few songs" for a withheld value', () => {
  const t = profileTable(profile);
  assert.deepEqual(t.head, ['Point of view', 'Songs', 'Clean singing', 'Median speed']);
  assert.deepEqual(t.rows[0], ['Pee', '30', '52%', '120 BPM']);
  assert.deepEqual(t.rows[2], ['Are', '4', 'too few songs', 'too few songs']);
});

const mirror = {
  variant: 'contrast-mirror', compareLabel: 'Critic',
  cards: [
    { code: 'X', label: 'Ex', n: 71, medianBpm: 110, topGenres: ['Folk'], bars: [
      { label: 'Grief', value: 70.4, compareValue: 20 },
      { label: 'Outrage', value: null, compareValue: 55 },
    ] },
  ],
};

test('mirrorBars gives bar widths and words, null becoming 0 width and "too few songs"', () => {
  const bars = mirrorBars(mirror.cards[0]);
  assert.deepEqual(bars[0], { label: 'Grief', pct: 70.4, comparePct: 20, valueText: '70%', compareText: '20%' });
  assert.deepEqual(bars[1], { label: 'Outrage', pct: 0, comparePct: 55, valueText: 'too few songs', compareText: '55%' });
  assert.deepEqual(mirrorBars({}), []);
});

test('mirrorTable has a row per card plus the comparison voice', () => {
  const t = mirrorTable(mirror);
  assert.deepEqual(t.head, ['Point of view', 'Songs', 'Grief', 'Outrage', 'Median speed']);
  assert.deepEqual(t.rows[0], ['Ex', '71', '70%', 'too few songs', '110 BPM']);
  assert.deepEqual(t.rows[1], ['Critic', '', '20%', '55%', '']);
});

test('valueText', () => {
  assert.equal(valueText(66.6, '%'), '67%');
  assert.equal(valueText(125, ' BPM'), '125 BPM');
  assert.equal(valueText(125, 'BPM'), '125 BPM');
  assert.equal(valueText(null, '%'), 'too few songs');
  assert.equal(valueText(undefined, '%'), 'too few songs');
  assert.equal(valueText(0, '%'), '0%');
});

test('colourSlots skips the Story 1 chart variants and still slots decade-bars codes', () => {
  const blocks = [
    { type: 'chart', variant: 'unit-field', groups: [], dots: [] },
    { type: 'chart', variant: 'profile-shift', profiles: [] },
    { type: 'chart', variant: 'contrast-mirror', cards: [] },
    { type: 'chart', variant: 'decade-bars', bars: [{ code: 'X' }, { code: 'Y' }] },
  ];
  const slots = colourSlots(blocks);
  assert.deepEqual([...slots.keys()], ['X', 'Y']);
});
