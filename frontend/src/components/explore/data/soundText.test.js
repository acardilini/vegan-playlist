import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatValue, measureNote, resolveLane, soundCaption, soundTable, dotTip, laneTip, soundDrawer,
} from './soundText.js';
import { GENRE_BROWSE_NOTE } from './overTimeModel.js';
import { readFilterState } from '../../../utils/browseUrlState.js';

const lane = (key, n, median, q1, q3, songs = []) => ({ key, colourIndex: 0, n, median, q1, q3, songs });
const labelOf = k => ({ gx: 'Genre X', gy: 'Genre Y', v1: 'Voice One' }[k] || k);

const genreBuilt = {
  metric: 'bpm',
  group: 'genre',
  audio: 1294,
  measured: 1282,
  placements: 1282,
  distinct: 1282,
  lanes: [
    lane('gx', 396, 142.6, 120.2, 168, [{ id: 1, t: 'A', a: 'B', y: 1990, g: 'gx', bpm: 150 }]),
    lane('gy', 1, 90, 90, 90),
  ],
};
const voiceBuilt = {
  metric: 'lufs',
  group: 'voice',
  audio: 200,
  measured: 200,
  placements: 260,
  distinct: 200,
  lanes: [lane('v1', 120, -9.876, -12.34, -8.05, [{ id: 2, t: 'C', a: 'D', y: 2001, g: 'gy', lufs: -9 }])],
};

test('formatValue rounds to the metric digits and names the unit', () => {
  assert.equal(formatValue('lufs', -9.876), '-9.9 LUFS');
  assert.equal(formatValue('bpm', 142.6), '143 BPM');
  assert.equal(formatValue('bpm', 143), '143 BPM');
  assert.equal(formatValue('lufs', -0.02), '0.0 LUFS');
});

test('resolveLane keeps a current lane and rejects anything else, including the other grouping', () => {
  assert.equal(resolveLane(genreBuilt, 'gx'), 'gx');
  assert.equal(resolveLane(genreBuilt, 'v1'), null);
  assert.equal(resolveLane(voiceBuilt, 'gx'), null);
  assert.equal(resolveLane(voiceBuilt, 'v1'), 'v1');
  assert.equal(resolveLane(genreBuilt, null), null);
  assert.equal(resolveLane(genreBuilt, 'constructor'), null);
  assert.equal(resolveLane(null, 'gx'), null);
});

test('genre caption: measured of audio with separators, the gap, one lane per song, lane count and floor', () => {
  const c = soundCaption(genreBuilt);
  assert.ok(c.includes('1,282 of 1,294 sound-analysed songs'), c);
  assert.ok(c.includes('12 songs'), c);
  assert.ok(c.includes('no steady beat'), c);
  assert.ok(c.includes('Each song is in one lane'), c);
  assert.ok(c.includes('2 lanes'), c);
  assert.ok(c.includes('at least 10'), c);
  assert.ok(!c.includes('several vocal styles'), c);
});

test('caption with nothing missing states no gap; a single lane is singular', () => {
  const c = soundCaption({ ...genreBuilt, audio: 1282, lanes: [genreBuilt.lanes[0]] });
  assert.ok(c.includes('1,282 of 1,282 sound-analysed songs'), c);
  assert.ok(!c.includes('no steady beat'), c);
  assert.ok(c.includes('1 lane'), c);
  assert.ok(!c.includes('1 lanes'), c);
});

test('voice caption: several styles appear in every lane, placements and distinct songs, loudness gap wording', () => {
  const c = soundCaption({ ...voiceBuilt, audio: 215 });
  assert.ok(c.includes('200 of 215 sound-analysed songs'), c);
  assert.ok(c.includes('15 songs'), c);
  assert.ok(!c.includes('no steady beat'), c);
  assert.ok(c.includes('several vocal styles'), c);
  assert.ok(c.includes('every lane'), c);
  assert.ok(c.includes('260'), c);
  assert.ok(c.includes('200 songs'), c);
  assert.ok(c.includes('at least 10'), c);
  assert.ok(!c.includes('Each song is in one lane'), c);
});

test('caption: a capped genre set says the N largest and counts measured songs left out', () => {
  const lanes = Array.from({ length: 7 }, (_, i) => lane(`g${i}`, 20, 100, 90, 110));
  const c = soundCaption({ ...genreBuilt, measured: 1000, audio: 1000, placements: 990, distinct: 990, lanes });
  assert.ok(c.includes('7 largest genres'), c);
  assert.ok(c.includes('at least 10'), c);
  assert.ok(c.includes('10 songs belong to smaller groups and are not drawn'), c);
  assert.ok(c.includes('Each song is in one lane'), c);
});

test('caption: singular wording for one left-out song and one unmeasured song', () => {
  const lanes = Array.from({ length: 7 }, (_, i) => lane(`g${i}`, 20, 100, 90, 110));
  const c = soundCaption({ ...genreBuilt, measured: 141, audio: 142, placements: 140, distinct: 140, lanes });
  assert.ok(c.includes('1 song has no steady beat and is not drawn'), c);
  assert.ok(c.includes('1 song belongs to smaller groups and is not drawn'), c);
});

test('caption: a floor-cut set (fewer lanes than the cap) still names the left-out songs but not "largest"', () => {
  const c = soundCaption({ ...genreBuilt, measured: 1290, audio: 1290, placements: 1282, distinct: 1282 });
  assert.ok(c.includes('8 songs belong to smaller groups and are not drawn'), c);
  assert.ok(!c.includes('largest'), c);
});

test('caption: a capped vocal-style set counts songs on no lane (distinct), not tags', () => {
  const lanes = Array.from({ length: 6 }, (_, i) => lane(`v${i}`, 30, -10, -12, -8));
  const c = soundCaption({ ...voiceBuilt, measured: 200, audio: 200, placements: 260, distinct: 190, lanes });
  assert.ok(c.includes('6 largest vocal styles'), c);
  assert.ok(c.includes('10 songs belong to smaller groups and are not drawn'), c);
  assert.ok(c.includes('several vocal styles'), c);
});

test('caption: genre with loudness and a gap says no loudness measure; nothing left out adds no left-out line', () => {
  const c = soundCaption({ ...genreBuilt, metric: 'lufs', audio: 1300 });
  assert.ok(c.includes('measured loudness'), c);
  assert.ok(c.includes('18 songs have no loudness measure and are not drawn'), c);
  assert.ok(!c.includes('smaller groups'), c);
  assert.ok(!soundCaption({ ...voiceBuilt }).includes('smaller groups'));
  assert.ok(!soundCaption({ ...voiceBuilt }).includes('not drawn'));
});

test('caption with no lanes says so', () => {
  const c = soundCaption({ ...genreBuilt, lanes: [], placements: 0, distinct: 0 });
  assert.ok(c.includes('at least 10'), c);
  assert.ok(c.includes('No group'), c);
});

test('table: head, one row per lane, middle half as q1 to q3 with the unit once, laneOf aligned', () => {
  const t = soundTable(genreBuilt, labelOf);
  assert.deepEqual(t.head, ['Group', 'Songs', 'Median', 'Middle half']);
  assert.deepEqual(t.rows, [
    ['Genre X', '396', '143 BPM', '120 to 168 BPM'],
    ['Genre Y', '1', '90 BPM', '90 to 90 BPM'],
  ]);
  assert.deepEqual(t.laneOf, ['gx', 'gy']);
  assert.equal(t.rows.length, t.laneOf.length);
  const v = soundTable(voiceBuilt, labelOf);
  assert.deepEqual(v.rows[0], ['Voice One', '120', '-9.9 LUFS', '-12.3 to -8.1 LUFS']);
  assert.equal(soundTable({ ...genreBuilt, lanes: [lane('big', 1234, 100, 90, 110)] }, labelOf).rows[0][1], '1,234');
});

test('dotTip: title, value with lane, genre and year when present, no markup interpretation', () => {
  const labels = { genres: { gy: 'Genre Y' } };
  const full = dotTip({ id: 1, t: 'Song', a: 'Band', y: 1994, g: 'gy', bpm: 142.6 }, 'Voice One', 'bpm', labels);
  assert.equal(full.title, 'Song — Band');
  assert.deepEqual(full.lines, ['143 BPM · Voice One', 'Genre Y · 1994']);
  const bare = dotTip({ id: 2, t: 'Song', a: 'Band', y: null, g: null, lufs: -9.876 }, 'Punk', 'lufs', labels);
  assert.deepEqual(bare.lines, ['-9.9 LUFS · Punk']);
  const yearOnly = dotTip({ id: 3, t: 'S', a: 'B', y: 2001, g: null, bpm: 100 }, 'Punk', 'bpm', labels);
  assert.deepEqual(yearOnly.lines, ['100 BPM · Punk', '2001']);
  const html = dotTip({ id: 4, t: '<b>Bold</b>', a: 'Band', y: 1999, g: 'gy', bpm: 100 }, 'Punk', 'bpm', labels);
  assert.equal(html.title, '<b>Bold</b> — Band');
  assert.equal(dotTip({ id: 5, t: 'Only', a: '', bpm: 100 }, 'Punk', 'bpm', labels).title, 'Only');
});

test('laneTip: the label, count with median, and the click hint', () => {
  const t = laneTip(genreBuilt.lanes[0], 'Genre X', 'bpm');
  assert.equal(t.title, 'Genre X');
  assert.deepEqual(t.lines, ['396 songs · median 143 BPM', 'Click to list them.']);
  assert.equal(laneTip(genreBuilt.lanes[1], 'Genre Y', 'bpm').lines[0], '1 song · median 90 BPM');
});

test('genre drawer: title, sub, the lane songs, a Browse link filtering by genre only, and the note', () => {
  const d = soundDrawer(genreBuilt, 'gx', labelOf);
  assert.equal(d.title, 'Genre X');
  assert.equal(d.sub, '396 songs · median 143 BPM');
  assert.equal(d.songs, genreBuilt.lanes[0].songs);
  assert.equal(d.note, `${GENRE_BROWSE_NOTE} It also lists songs without a measured speed or loudness.`);
  const f = readFilterState(new URL(d.browseHref, 'http://x').searchParams);
  assert.deepEqual(f.filters.parent_genres, ['gx']);
  assert.deepEqual(f.filters.vocal_style, []);
  assert.ok(!d.browseHref.includes('year'), d.browseHref);
});

test('voice drawer: Browse filters by vocal style, for loudness too, with its own note', () => {
  const d = soundDrawer(voiceBuilt, 'v1', labelOf);
  assert.equal(d.title, 'Voice One');
  assert.equal(d.sub, '120 songs · median -9.9 LUFS');
  const f = readFilterState(new URL(d.browseHref, 'http://x').searchParams);
  assert.deepEqual(f.filters.vocal_style, ['v1']);
  assert.deepEqual(f.filters.parent_genres, []);
  assert.equal(d.note, 'Browse lists every song with this vocal style, including songs without a measured speed or loudness, so it can show more than this lane.');
});

test('a drawer for a key that is not a lane is null', () => {
  assert.equal(soundDrawer(genreBuilt, 'nolane', labelOf), null);
  assert.equal(soundDrawer(genreBuilt, 'v1', labelOf), null);
  assert.equal(soundDrawer(genreBuilt, null, labelOf), null);
});

test('measureNote explains LUFS for Loudness only, in plain words', () => {
  const note = measureNote('lufs');
  assert.match(note, /LUFS/);
  assert.match(note, /closer a song is to 0/i);
  assert.match(note, /louder/i);
  assert.doesNotMatch(note, /\d{2}/); // no typed figures: the explanation must not go stale
  assert.equal(measureNote('bpm'), null);
  assert.equal(measureNote('zzz'), null);
});
