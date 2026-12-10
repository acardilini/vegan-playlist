import test from 'node:test';
import assert from 'node:assert/strict';
import { DRAWER_LIMIT, songTags, capSongs, songSubline } from './drawerModel.js';

const labels = {
  genres: { metal: 'Metal' },
  tone: { INDICTMENT: 'Indictment' },
  amood: { UPBEAT_JOYFUL: 'Upbeat' },
};

test('DRAWER_LIMIT is 120', () => {
  assert.equal(DRAWER_LIMIT, 120);
});

test('songTags gives genre, BPM, tone and first mood label', () => {
  const song = { g: 'metal', bpm: 120, tone: 'INDICTMENT', amood: ['UPBEAT_JOYFUL', 'OTHER'] };
  assert.deepEqual(songTags(song, labels), ['Metal', '120 BPM', 'Indictment', 'Upbeat']);
});

test('songTags falls back to the code when a label is missing', () => {
  const song = { g: 'punk', bpm: 90, tone: 'ANGER', amood: ['DARK'] };
  assert.deepEqual(songTags(song, labels), ['punk', '90 BPM', 'ANGER', 'DARK']);
  assert.deepEqual(songTags({ g: 'punk' }, {}), ['punk']);
  assert.deepEqual(songTags({ g: 'punk' }, undefined), ['punk']);
});

test('songTags adds nothing for absent fields', () => {
  assert.deepEqual(songTags({}, labels), []);
  assert.deepEqual(songTags({ g: null, bpm: null, tone: null, amood: [] }, labels), []);
  assert.deepEqual(songTags({ amood: null }, labels), []);
  assert.deepEqual(songTags({ bpm: '120' }, labels), []);
});

test('songTags passes text through unchanged (no escaping or markup)', () => {
  const odd = '<b>x</b> & "y"';
  const tags = songTags({ g: odd }, { genres: { [odd]: odd } });
  assert.deepEqual(tags, [odd]);
  assert.equal(typeof tags[0], 'string');
});

test('capSongs caps at the limit and counts the hidden rest', () => {
  const songs = Array.from({ length: 130 }, (_, i) => ({ id: i }));
  const { shown, hidden } = capSongs(songs);
  assert.equal(shown.length, 120);
  assert.equal(hidden, 10);
  assert.equal(shown[0].id, 0);
});

test('capSongs under or at the limit hides nothing', () => {
  const songs = Array.from({ length: 5 }, (_, i) => ({ id: i }));
  assert.deepEqual(capSongs(songs), { shown: songs, hidden: 0 });
  assert.equal(capSongs(Array.from({ length: 120 }, () => ({}))).hidden, 0);
  assert.deepEqual(capSongs([]), { shown: [], hidden: 0 });
  assert.equal(capSongs(songs, 2).hidden, 3);
});

test('songSubline joins artist and year', () => {
  assert.equal(songSubline({ a: 'Band', y: 1994 }), 'Band · 1994');
  assert.equal(songSubline({ a: '', y: 1994 }), 'Unknown artist · 1994');
  assert.equal(songSubline({ a: 'Band', y: null }), 'Band');
  assert.equal(songSubline({ a: '', y: null }), 'Unknown artist');
  assert.equal(songSubline({}), 'Unknown artist');
});
