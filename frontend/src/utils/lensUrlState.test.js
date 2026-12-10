import test from 'node:test';
import assert from 'node:assert/strict';
import { OVER_TIME_TRACKS, OVER_TIME_STYLES, deriveOverTime, formatOverTime } from './lensUrlState.js';

const DEFAULTS = { track: 'genre', style: 'stream', era: null, focus: null };

test('the allow-lists are the spec values', () => {
  assert.deepEqual(OVER_TIME_TRACKS, ['genre', 'voice', 'tone']);
  assert.deepEqual(OVER_TIME_STYLES, ['stream', 'share']);
});

test('an empty query gives the defaults', () => {
  assert.deepEqual(deriveOverTime(new URLSearchParams()), DEFAULTS);
});

test('a full query round-trips', () => {
  const p = new URLSearchParams('trk=voice&sty=share&era=3&foc=punk');
  const s = deriveOverTime(p);
  assert.deepEqual(s, { track: 'voice', style: 'share', era: 3, focus: 'punk' });
  const out = formatOverTime(s);
  assert.deepEqual(deriveOverTime(out), s);
  assert.equal(out.get('trk'), 'voice');
  assert.equal(out.get('sty'), 'share');
  assert.equal(out.get('era'), '3');
  assert.equal(out.get('foc'), 'punk');
});

test('era 0 is a real era and survives', () => {
  const s = deriveOverTime(new URLSearchParams('era=0'));
  assert.equal(s.era, 0);
  assert.equal(formatOverTime(s).get('era'), '0');
});

test('invalid values fall back to the defaults', () => {
  for (const q of ['trk=zzz', 'sty=x', 'era=-1', 'era=abc', 'era=100', 'era=1.5', 'foc=<script>', `foc=${'a'.repeat(41)}`, 'foc=']) {
    assert.deepEqual(deriveOverTime(new URLSearchParams(q)), DEFAULTS, q);
  }
});

test('a focus of exactly 40 allowed characters is kept', () => {
  const f = `a_-${'Z9'.repeat(18)}0`;
  assert.equal(f.length, 40);
  assert.equal(deriveOverTime(new URLSearchParams({ foc: f })).focus, f);
});

test('defaults are omitted from the output', () => {
  assert.equal(formatOverTime(DEFAULTS).toString(), '');
});

test('params it does not own are kept, and owned ones are replaced', () => {
  const prev = new URLSearchParams('q=1&trk=tone&foc=old');
  const out = formatOverTime({ track: 'genre', style: 'share', era: null, focus: null }, prev);
  assert.equal(out.get('q'), '1');
  assert.equal(out.get('sty'), 'share');
  assert.equal(out.has('trk'), false);
  assert.equal(out.has('foc'), false);
  assert.equal(prev.get('trk'), 'tone');
});
