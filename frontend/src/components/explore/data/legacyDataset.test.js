import test from 'node:test';
import assert from 'node:assert/strict';
import { legacySongs } from './legacyDataset.js';

test('legacySongs reduces frm, act, emo and avoc to their first code or null', () => {
  const [out] = legacySongs([{ id: 1, frm: ['a', 'b'], act: [], emo: ['x'], avoc: ['v', 'w'], aud: 'q', thm: ['t1', 't2'] }]);
  assert.deepEqual(out, { id: 1, frm: 'a', act: null, emo: 'x', avoc: 'v', aud: 'q', thm: ['t1', 't2'] });
});

test('legacySongs leaves every other key untouched and does not mutate its input', () => {
  const input = [{ id: 2, t: 'Song', y: 1999, g: 'punk', bpm: 120, persp: 'WITNESS', tgt: ['cows'], frm: ['a'], act: ['b'], emo: ['c'], avoc: ['d'] }];
  const copy = structuredClone(input);
  const [out] = legacySongs(input);
  assert.deepEqual(input, copy);
  assert.equal(out.t, 'Song');
  assert.deepEqual(out.tgt, ['cows']);
  assert.equal(out.bpm, 120);
  assert.equal(out.persp, 'WITNESS');
});

test('legacySongs passes through a song that already carries a string or null', () => {
  const [out] = legacySongs([{ id: 3, frm: 'a', act: null, emo: 'e', avoc: null }]);
  assert.deepEqual(out, { id: 3, frm: 'a', act: null, emo: 'e', avoc: null });
});
