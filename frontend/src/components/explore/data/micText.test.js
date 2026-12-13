import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMic } from './micModel.js';
import { punchTable } from './punchcardText.js';
import {
  EMPTY_MESSAGE, VOICE_NOTES, voiceNote, KEY_STANDOUT, KEY_TYPICAL, sizeRefLabels,
  micCaption, shareLine, soundLines, voiceLabel, traitLabel, micTable, micTip, micDrawer, unmeasuredNote,
} from './micText.js';

const labels = {
  persp: { CRITIC_PHILOSOPHER: 'Third-Person Critic', CAPTIVE_ANIMAL: 'Captive Animal', TINY: 'Tiny Voice' },
  emo: { OUTRAGE: 'Outrage', GRIEF: 'Grief' },
  avoc: { RAW_SHOUTED: 'Shouted' },
  genres: { rock: 'Rock' },
};

let nextId = 1;
const song = (over = {}) => ({ id: nextId++, hl: true, ha: true, persp: 'CRITIC_PHILOSOPHER', emo: ['OUTRAGE'], avoc: ['RAW_SHOUTED'], g: 'rock', bpm: 143.4, lufs: -8.24, ...over });
const many = (n, over) => Array.from({ length: n }, () => song(over));

function fixture() {
  return [
    ...many(30, { persp: 'CRITIC_PHILOSOPHER' }),
    ...many(12, { persp: 'CAPTIVE_ANIMAL', emo: ['GRIEF'] }),
    ...many(7, { persp: 'TINY', emo: ['GRIEF'] }),
  ];
}
const built = (cmp = 'emo', songs = fixture()) => buildMic(songs, { cmp });

test('exact strings', () => {
  assert.equal(EMPTY_MESSAGE, 'Not enough songs carry a perspective yet (needs 10 per voice).');
  assert.equal(KEY_STANDOUT, 'Stands out: at least 1.35× the average, 5+ songs');
  assert.equal(KEY_TYPICAL, 'Typical');
  assert.deepEqual(sizeRefLabels, ['10%', '40%', '80%']);
});

test('voice notes: the six known codes, nothing for an unknown one, own keys only', () => {
  assert.deepEqual(Object.keys(VOICE_NOTES), ['CRITIC_PHILOSOPHER', 'ACTIVIST_LIBERATOR', 'STORYTELLER', 'CAPTIVE_ANIMAL', 'WITNESS', 'OPPRESSOR']);
  assert.equal(voiceNote('CAPTIVE_ANIMAL'), 'First-person voice inside the cage');
  assert.equal(voiceNote('WITNESS'), 'Observer bearing witness at gates and labs');
  assert.equal(voiceNote('ANIMAL_REVOLUTIONARY'), null);
  assert.equal(voiceNote('constructor'), null);
  assert.equal(voiceNote(undefined), null);
});

test('caption per comparison, singular and plural', () => {
  assert.equal(micCaption(built('emo')), 'Based on 49 lyric-coded songs with a narrative perspective. A song counts once per voice.');
  assert.ok(micCaption(built('avoc')).endsWith(' Vocal delivery covers the 49 of them with audio analysis.'));
  assert.ok(micCaption(built('g')).endsWith(' Songs with the genre Other are not drawn.'));
  assert.ok(micCaption(buildMic([song()], { cmp: 'emo' })).startsWith('Based on 1 lyric-coded song with'));
});

test('share line and sound lines', () => {
  const m = built();
  assert.equal(shareLine(m.voices[0]), `30 songs · ${Math.round((30 / 49) * 100)}%`);
  assert.deepEqual(soundLines({ medBpm: 143.4, medLufs: -8.24 }), { bpm: '143 BPM', lufs: '-8.2 LUFS' });
  assert.deepEqual(soundLines({ medBpm: null, medLufs: null }), { bpm: '—', lufs: '—' });
  assert.deepEqual(soundLines({ medBpm: 120, medLufs: -10 }), { bpm: '120 BPM', lufs: '-10.0 LUFS' });
});

test('labels fall back to the code', () => {
  const m = built();
  assert.equal(voiceLabel(labels, 'CAPTIVE_ANIMAL'), 'Captive Animal');
  assert.equal(voiceLabel(labels, 'NEW_VOICE'), 'NEW_VOICE');
  assert.equal(traitLabel(m, labels, 'OUTRAGE'), 'Outrage');
  assert.equal(traitLabel(built('avoc'), labels, 'RAW_SHOUTED'), 'Shouted');
  assert.equal(traitLabel(m, undefined, 'OUTRAGE'), 'OUTRAGE');
});

test('the table is the Punchcard pairs table', () => {
  const m = built();
  assert.deepEqual(micTable(m, labels), punchTable(m.punch, labels));
  assert.deepEqual(micTable(m, labels).head, ['Pair', 'Songs', 'Share of row', 'Versus average', 'Stands out']);
});

test('tip names the voice, the trait and the share', () => {
  const m = built();
  const cell = m.voices[1].cells.find((c) => c.colKey === 'GRIEF');
  const tip = micTip(m, cell, labels);
  assert.equal(tip.title, 'Captive Animal × Grief');
  assert.ok(tip.lines.some((l) => l.includes('12 songs')));
});

test('voice drawer: a drawn voice and a small voice', () => {
  const m = built();
  const d = micDrawer(m, 'CRITIC_PHILOSOPHER', labels);
  assert.equal(d.title, 'Third-Person Critic');
  assert.equal(d.sub, '30 songs');
  assert.equal(d.songs.length, 30);
  assert.ok(d.browseHref.includes('perspective=CRITIC_PHILOSOPHER'));
  assert.equal(d.note, 'Browse counts a code anywhere on a song, so it can list more songs than this view.');
  const small = micDrawer(m, 'TINY', labels);
  assert.equal(small.title, 'Tiny Voice');
  assert.equal(small.sub, '7 songs');
  assert.ok(!/%/.test(small.sub));
  assert.ok(small.browseHref.includes('perspective=TINY'));
});

test('cell drawer carries both Browse filters for each comparison', () => {
  const emo = micDrawer(built('emo'), 'CAPTIVE_ANIMAL:GRIEF', labels);
  assert.equal(emo.title, 'Captive Animal × Grief');
  assert.ok(emo.browseHref.includes('perspective=CAPTIVE_ANIMAL') && emo.browseHref.includes('emotions=GRIEF'));
  assert.ok(micDrawer(built('avoc'), 'CRITIC_PHILOSOPHER:RAW_SHOUTED', labels).browseHref.includes('vocal_style=RAW_SHOUTED'));
  assert.ok(micDrawer(built('g'), 'CRITIC_PHILOSOPHER:rock', labels).browseHref.includes('parent_genres=rock'));
});

test('forged, stale and malformed keys give nothing', () => {
  const m = built();
  for (const k of ['zzz', 'a:b:c', '', null, undefined, 42, 'CRITIC_PHILOSOPHER:ZZZ', 'ZZZ:OUTRAGE', 'CAPTIVE_ANIMAL:OUTRAGE', 'constructor', 'TINY:GRIEF']) {
    assert.equal(micDrawer(m, k, labels), null, String(k));
  }
  // a trait the other comparison draws is not drawn here
  assert.equal(micDrawer(m, 'CRITIC_PHILOSOPHER:RAW_SHOUTED', labels), null);
});

test('unmeasuredNote: a listed voice with too little data for the comparison says so, a measured one has none', () => {
  // CAPTIVE_ANIMAL has 12 songs but only 5 with audio, so Vocal delivery cannot measure it (the grid needs 10).
  const songs = [
    ...many(30, { persp: 'CRITIC_PHILOSOPHER' }),
    ...many(5, { persp: 'CAPTIVE_ANIMAL', emo: ['GRIEF'] }),
    ...many(7, { persp: 'CAPTIVE_ANIMAL', emo: ['GRIEF'], ha: false, avoc: [] }),
  ];
  const avoc = built('avoc', songs);
  const captive = avoc.voices.find(v => v.code === 'CAPTIVE_ANIMAL');
  assert.ok(captive, 'still listed');
  assert.equal(captive.denom, 0);
  assert.equal(unmeasuredNote(avoc, captive), 'Too few songs with audio analysis to compare');
  assert.equal(unmeasuredNote(avoc, avoc.voices.find(v => v.code === 'CRITIC_PHILOSOPHER')), null);
  assert.equal(unmeasuredNote(built('emo', songs), built('emo', songs).voices[1]), null);
  const g = built('g', [...many(30, { persp: 'CRITIC_PHILOSOPHER' }), ...many(12, { persp: 'CAPTIVE_ANIMAL', g: 'other' })]);
  assert.equal(unmeasuredNote(g, g.voices.find(v => v.code === 'CAPTIVE_ANIMAL')), 'Too few songs with a genre to compare');
  const emo = built('emo', [...many(30, { persp: 'CRITIC_PHILOSOPHER' }), ...many(12, { persp: 'CAPTIVE_ANIMAL', emo: [] })]);
  assert.equal(unmeasuredNote(emo, emo.voices.find(v => v.code === 'CAPTIVE_ANIMAL')), 'Too few songs with an emotion to compare');
});
