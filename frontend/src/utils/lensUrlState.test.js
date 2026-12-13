import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OVER_TIME_TRACKS, OVER_TIME_STYLES, deriveOverTime, formatOverTime,
  SOUND_METRICS, SOUND_GROUPS, deriveSound, formatSound,
  PUNCH_PRESETS, PUNCH_DIMS, PUNCH_SIZES, derivePunchcard, formatPunchcard,
  ANIMALS_SHOWS, deriveAnimals, formatAnimals,
  MIC_CMPS, deriveMic, formatMic,
  THEME_IDEAS, deriveThemes, formatThemes,
} from './lensUrlState.js';
import { DIM_KEYS, PRESETS } from '../components/explore/data/punchcardModel.js';

const DEFAULTS = { track: 'genre', style: 'stream', era: null, focus: null, drawer: null };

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
  assert.deepEqual(s, { track: 'voice', style: 'share', era: 3, focus: 'punk', drawer: null });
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

test('a drawer param round-trips for eras and decades, with and without a code', () => {
  const cases = [
    ['e:3', { kind: 'era', index: 3, code: null }],
    ['e:0:punk', { kind: 'era', index: 0, code: 'punk' }],
    ['d:12', { kind: 'decade', index: 12, code: null }],
    ['d:2:_other', { kind: 'decade', index: 2, code: '_other' }],
  ];
  for (const [raw, drawer] of cases) {
    const s = deriveOverTime(new URLSearchParams({ drw: raw }));
    assert.deepEqual(s.drawer, drawer, raw);
    assert.equal(formatOverTime(s).get('drw'), raw);
  }
});

test('a forged drawer param is ignored', () => {
  for (const raw of ['<script>', 'e:999', 'e:', 'x:1', 'e:1:', 'e:1:<b>', `e:1:${'a'.repeat(41)}`, 'e:-1', 'd:1:a:b', 'e:1.5', '']) {
    assert.equal(deriveOverTime(new URLSearchParams({ drw: raw })).drawer, null, raw);
  }
});

const SOUND_DEFAULTS = { metric: 'bpm', group: 'genre', drawer: null };

test('sound: allow-lists, defaults and a full round trip', () => {
  assert.deepEqual(SOUND_METRICS, ['bpm', 'lufs']);
  assert.deepEqual(SOUND_GROUPS, ['genre', 'voice']);
  assert.deepEqual(deriveSound(new URLSearchParams()), SOUND_DEFAULTS);
  const s = deriveSound(new URLSearchParams('met=lufs&grp=voice&drw=hip-hop'));
  assert.deepEqual(s, { metric: 'lufs', group: 'voice', drawer: 'hip-hop' });
  const out = formatSound(s);
  assert.equal(out.get('met'), 'lufs');
  assert.equal(out.get('grp'), 'voice');
  assert.equal(out.get('drw'), 'hip-hop');
  assert.deepEqual(deriveSound(out), s);
});

test('sound: invalid values fall back to the defaults', () => {
  for (const q of ['met=zzz', 'grp=x', 'drw=<script>', `drw=${'a'.repeat(41)}`, 'drw=', 'drw=a b', 'met=constructor', 'grp=__proto__']) {
    assert.deepEqual(deriveSound(new URLSearchParams(q)), SOUND_DEFAULTS, q);
  }
  assert.equal(deriveSound(new URLSearchParams({ drw: 'a'.repeat(40) })).drawer, 'a'.repeat(40));
});

test('sound: defaults are omitted and params it does not own are kept', () => {
  assert.equal(formatSound(SOUND_DEFAULTS).toString(), '');
  const out = formatSound(SOUND_DEFAULTS, new URLSearchParams('trk=voice&q=1&sty=share&era=2&foc=x&met=lufs&drw=old'));
  assert.equal(out.get('trk'), 'voice');
  assert.equal(out.get('q'), '1');
  assert.equal(out.get('sty'), 'share');
  assert.equal(out.get('era'), '2');
  assert.equal(out.get('foc'), 'x');
  assert.equal(out.has('met'), false);
  assert.equal(out.has('drw'), false);
  assert.equal(formatSound({ metric: 'bpm', group: 'genre', drawer: null }, new URLSearchParams('trk=voice&q=1')).toString(), 'trk=voice&q=1');
});

test('sound: a forged drawer in the state is not written', () => {
  assert.equal(formatSound({ ...SOUND_DEFAULTS, drawer: '<b>' }).has('drw'), false);
});

test('no drawer writes no drw; other params are kept when the drawer changes', () => {
  assert.equal(formatOverTime({ ...DEFAULTS }).has('drw'), false);
  const prev = new URLSearchParams('q=1&drw=e:2&era=4');
  const closed = formatOverTime({ ...deriveOverTime(prev), drawer: null }, prev);
  assert.equal(closed.has('drw'), false);
  assert.equal(closed.get('q'), '1');
  assert.equal(closed.get('era'), '4');
  const opened = formatOverTime({ ...deriveOverTime(prev), drawer: { kind: 'decade', index: 1, code: 'x' } }, prev);
  assert.equal(opened.get('drw'), 'd:1:x');
  assert.equal(opened.get('q'), '1');
});

// ---- Punchcard ----
const P = q => new URLSearchParams(q);
const PUNCH_DEFAULTS = { preset: 'voice-tone', row: 'g', col: 'thm', size: 'pct', drawer: null };

test('the Punchcard allow-lists match the model', () => {
  assert.deepEqual(PUNCH_PRESETS, PRESETS.map(p => p.id));
  assert.deepEqual(PUNCH_DIMS, DIM_KEYS);
  assert.deepEqual(PUNCH_SIZES, ['pct', 'count']);
});

test('derivePunchcard: defaults, and invalid values fall back', () => {
  assert.deepEqual(derivePunchcard(P('')), PUNCH_DEFAULTS);
  assert.equal(derivePunchcard(P('pre=bogus')).preset, 'voice-tone');
  assert.equal(derivePunchcard(P('siz=x')).size, 'pct');
  assert.equal(derivePunchcard(P('pre=dec-act&siz=count')).preset, 'dec-act');
  assert.equal(derivePunchcard(P('pre=dec-act&siz=count')).size, 'count');
});

test('derivePunchcard: row and col are read only for pre=custom and only when valid and different', () => {
  const ok = derivePunchcard(P('pre=custom&row=amood&col=tone'));
  assert.deepEqual([ok.preset, ok.row, ok.col], ['custom', 'amood', 'tone']);
  for (const q of ['pre=custom&row=g&col=g', 'pre=custom&row=nope&col=tone', 'pre=custom&row=tone', 'row=amood&col=tone', 'pre=genre-tone&row=amood&col=frm']) {
    const s = derivePunchcard(P(q));
    assert.deepEqual([s.row, s.col], ['g', 'thm'], q);
  }
});

test('derivePunchcard: drw is kept only when it looks like <row>:<col>', () => {
  assert.equal(derivePunchcard(P('drw=rock:indictment')).drawer, 'rock:indictment');
  assert.equal(derivePunchcard(P('drw=1990s:protest')).drawer, '1990s:protest');
  for (const bad of ['zzz', 'a:b:c', ':b', 'a:', `${'a'.repeat(41)}:b`, 'a b:c', '<x>:y']) {
    assert.equal(derivePunchcard(P(`drw=${encodeURIComponent(bad)}`)).drawer, null, bad);
  }
});

test('formatPunchcard omits defaults and writes row/col only for custom', () => {
  assert.equal(formatPunchcard(PUNCH_DEFAULTS, P('')).toString(), '');
  const custom = formatPunchcard({ ...PUNCH_DEFAULTS, preset: 'custom', row: 'amood', col: 'tone', size: 'count', drawer: 'a:b' }, P(''));
  assert.equal(custom.get('pre'), 'custom');
  assert.equal(custom.get('row'), 'amood');
  assert.equal(custom.get('col'), 'tone');
  assert.equal(custom.get('siz'), 'count');
  assert.equal(custom.get('drw'), 'a:b');
  const preset = formatPunchcard({ ...PUNCH_DEFAULTS, preset: 'dec-act', row: 'amood', col: 'tone' }, P(''));
  assert.equal(preset.get('pre'), 'dec-act');
  assert.equal(preset.has('row'), false);
  assert.equal(preset.has('col'), false);
  const bad = formatPunchcard({ ...PUNCH_DEFAULTS, preset: 'custom', row: 'g', col: 'g' }, P(''));
  assert.equal(bad.has('row'), false);
  assert.equal(bad.has('col'), false);
});

test('formatPunchcard clears drw when the drawer is null and keeps foreign params', () => {
  const prev = P('page=3&drw=a:b&pre=custom&row=g&col=tone');
  const out = formatPunchcard({ ...derivePunchcard(prev), drawer: null }, prev);
  assert.equal(out.has('drw'), false);
  assert.equal(out.get('page'), '3');
});

test('formatPunchcard(derivePunchcard(p), p) is stable', () => {
  const prev = P('pre=custom&row=amood&col=tone&siz=count&drw=rock:ind&x=1');
  const once = formatPunchcard(derivePunchcard(prev), prev);
  assert.deepEqual([...once.entries()].sort(), [...prev.entries()].sort());
  assert.equal(formatPunchcard(derivePunchcard(once), once).toString(), once.toString());
});

test('deriveAnimals defaults for empty params', () => {
  assert.deepEqual(ANIMALS_SHOWS, ['animals', 'industries']);
  assert.deepEqual(deriveAnimals(P('')), { show: 'animals', highlight: 'none', selected: null, drawer: null });
});

test('deriveAnimals reads valid values and rejects forged ones', () => {
  assert.equal(deriveAnimals(P('shw=industries')).show, 'industries');
  assert.equal(deriveAnimals(P('shw=bogus')).show, 'animals');
  for (const v of ['g:rock', 't:INDICTMENT', 'm:UPBEAT_JOYFUL']) assert.equal(deriveAnimals(P(`hl=${v}`)).highlight, v);
  const bad = ['x:rock', 'g:', 'g:a b', '<script>', `g:${'a'.repeat(41)}`, 'none', 'g', ':rock'];
  for (const v of bad) assert.equal(deriveAnimals(new URLSearchParams({ hl: v })).highlight, 'none', v);
  assert.equal(deriveAnimals(P('sel=cows&drw=mass_slaughter')).selected, 'cows');
  assert.equal(deriveAnimals(P('sel=cows&drw=mass_slaughter')).drawer, 'mass_slaughter');
  for (const v of ['a b', '', 'a:b', 'a'.repeat(41)]) {
    const s = deriveAnimals(new URLSearchParams({ sel: v, drw: v }));
    assert.equal(s.selected, null, v);
    assert.equal(s.drawer, null, v);
  }
});

test('formatAnimals omits defaults and writes the rest', () => {
  assert.equal(formatAnimals({ show: 'animals', highlight: 'none', selected: null, drawer: null }).toString(), '');
  const out = formatAnimals({ show: 'industries', highlight: 'g:rock', selected: 'cows', drawer: 'cows' });
  assert.equal(out.get('shw'), 'industries');
  assert.equal(out.get('hl'), 'g:rock');
  assert.equal(out.get('sel'), 'cows');
  assert.equal(out.get('drw'), 'cows');
});

test('formatAnimals refuses invalid values and clears a closed drawer', () => {
  const out = formatAnimals({ show: 'nope', highlight: '<x>', selected: 'a b', drawer: 'a:b' });
  assert.equal(out.toString(), '');
  const prev = P('drw=cows&sel=cows&page=3');
  const closed = formatAnimals({ ...deriveAnimals(prev), drawer: null }, prev);
  assert.equal(closed.has('drw'), false);
  assert.equal(closed.get('sel'), 'cows');
  assert.equal(closed.get('page'), '3');
});

test('formatAnimals(deriveAnimals(p), p) is stable and keeps foreign params', () => {
  const prev = P('shw=industries&hl=m:URGENT&sel=a_b&drw=a_b&x=1');
  const once = formatAnimals(deriveAnimals(prev), prev);
  assert.deepEqual([...once.entries()].sort(), [...prev.entries()].sort());
  assert.equal(formatAnimals(deriveAnimals(once), once).toString(), once.toString());
});

test('MIC_CMPS is the three comparisons', () => {
  assert.deepEqual(MIC_CMPS, ['emo', 'avoc', 'g']);
});

test('deriveMic defaults for an empty query', () => {
  assert.deepEqual(deriveMic(P('')), { cmp: 'emo', drawer: null });
});

test('deriveMic reads a valid cmp and falls back on a bad one', () => {
  assert.equal(deriveMic(P('cmp=avoc')).cmp, 'avoc');
  assert.equal(deriveMic(P('cmp=g')).cmp, 'g');
  assert.equal(deriveMic(P('cmp=bogus')).cmp, 'emo');
  assert.equal(deriveMic(P('cmp=')).cmp, 'emo');
});

test('deriveMic accepts voice and voice:trait drawers and rejects forged ones', () => {
  for (const v of ['CRITIC_PHILOSOPHER', 'CRITIC_PHILOSOPHER:OUTRAGE', 'ACTIVIST_LIBERATOR:hip-hop']) {
    assert.equal(deriveMic(new URLSearchParams({ drw: v })).drawer, v, v);
  }
  const bad = ['a b', 'a:b:c', ':x', 'x:', '', 'a'.repeat(82), '<script>', `${'a'.repeat(41)}:x`];
  for (const v of bad) assert.equal(deriveMic(new URLSearchParams({ drw: v })).drawer, null, v);
});

test('formatMic omits defaults, writes the rest and refuses invalid values', () => {
  assert.equal(formatMic({ cmp: 'emo', drawer: null }).toString(), '');
  const out = formatMic({ cmp: 'avoc', drawer: 'STORYTELLER:SUNG' });
  assert.equal(out.get('cmp'), 'avoc');
  assert.equal(out.get('drw'), 'STORYTELLER:SUNG');
  assert.equal(formatMic({ cmp: 'nope', drawer: 'a b' }).toString(), '');
});

test('formatMic clears a closed drawer and keeps a foreign param', () => {
  const prev = P('drw=STORYTELLER&cmp=g&page=3');
  const closed = formatMic({ ...deriveMic(prev), drawer: null }, prev);
  assert.equal(closed.has('drw'), false);
  assert.equal(closed.get('cmp'), 'g');
  assert.equal(closed.get('page'), '3');
});

test('formatMic(deriveMic(p), p) is stable', () => {
  const prev = P('cmp=g&drw=WITNESS:rock&x=1');
  const once = formatMic(deriveMic(prev), prev);
  assert.deepEqual([...once.entries()].sort(), [...prev.entries()].sort());
  assert.equal(formatMic(deriveMic(once), once).toString(), once.toString());
});

test('THEME_IDEAS is themes then moral arguments', () => {
  assert.deepEqual(THEME_IDEAS, ['thm', 'frm']);
});

test('deriveThemes defaults for an empty query', () => {
  assert.deepEqual(deriveThemes(P('')), { idea: 'thm', selected: null, drawer: null });
});

test('deriveThemes reads a valid ide and falls back on a bad one', () => {
  assert.equal(deriveThemes(P('ide=frm')).idea, 'frm');
  assert.equal(deriveThemes(P('ide=thm')).idea, 'thm');
  assert.equal(deriveThemes(P('ide=bogus')).idea, 'thm');
  assert.equal(deriveThemes(P('ide=')).idea, 'thm');
});

test('deriveThemes validates sel and drw', () => {
  assert.equal(deriveThemes(P('sel=animal_suffering')).selected, 'animal_suffering');
  for (const v of ['a b', 'a:b', '', 'a'.repeat(41), '<script>']) {
    assert.equal(deriveThemes(new URLSearchParams({ sel: v })).selected, null, v);
  }
  for (const v of ['a', 'a:b', 'moral_duty:care_ethics']) {
    assert.equal(deriveThemes(new URLSearchParams({ drw: v })).drawer, v, v);
  }
  for (const v of ['a b', 'a:b:c', ':x', 'x:', '', '<script>']) {
    assert.equal(deriveThemes(new URLSearchParams({ drw: v })).drawer, null, v);
  }
});

test('formatThemes omits defaults, writes the rest and refuses invalid values', () => {
  assert.equal(formatThemes({ idea: 'thm', selected: null, drawer: null }).toString(), '');
  const out = formatThemes({ idea: 'frm', selected: 'moral_duty', drawer: 'moral_duty:care_ethics' });
  assert.equal(out.get('ide'), 'frm');
  assert.equal(out.get('sel'), 'moral_duty');
  assert.equal(out.get('drw'), 'moral_duty:care_ethics');
  assert.equal(formatThemes({ idea: 'nope', selected: 'a b', drawer: 'a:b:c' }).toString(), '');
});

test('formatThemes clears a closed drawer and a cleared selection, keeping foreign params', () => {
  const prev = P('ide=frm&sel=a&drw=a&page=3');
  const out = formatThemes({ ...deriveThemes(prev), selected: null, drawer: null }, prev);
  assert.equal(out.has('sel'), false);
  assert.equal(out.has('drw'), false);
  assert.equal(out.get('ide'), 'frm');
  assert.equal(out.get('page'), '3');
});

test('formatThemes(deriveThemes(p), p) is stable', () => {
  const prev = P('ide=frm&sel=ecocentrism&drw=ecocentrism:stewardship&x=1');
  const once = formatThemes(deriveThemes(prev), prev);
  assert.deepEqual([...once.entries()].sort(), [...prev.entries()].sort());
  assert.equal(formatThemes(deriveThemes(once), once).toString(), once.toString());
});
