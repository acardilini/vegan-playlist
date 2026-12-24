import test from 'node:test';
import assert from 'node:assert/strict';
import * as lenses from './dataLenses.js';

const { DATA_LENSES, builtLenses } = lenses;

const META = { audio: 1294, lyric: 941, both: 921, years: [1967, 2026] };

test('six lenses in order with unique ids and routes under /explore/data/', () => {
  assert.deepEqual(DATA_LENSES.map(l => l.id), ['sound', 'time', 'punch', 'animals', 'mic', 'arcs']);
  assert.equal(new Set(DATA_LENSES.map(l => l.id)).size, 6);
  assert.equal(new Set(DATA_LENSES.map(l => l.to)).size, 6);
  for (const l of DATA_LENSES) {
    assert.ok(l.to.startsWith('/explore/data/'), l.to);
    assert.ok(l.title && l.stripLabel && l.hint, l.id);
    assert.equal(typeof l.eyebrow, 'function');
  }
});

test('the sound, time, punchcard, animals, mic and arcs lenses are built today', () => {
  assert.deepEqual(DATA_LENSES.filter(l => l.built).map(l => l.id), ['sound', 'time', 'punch', 'animals', 'mic', 'arcs']);
  assert.deepEqual(builtLenses().map(l => l.id), ['sound', 'time', 'punch', 'animals', 'mic', 'arcs']);
  assert.equal(builtLenses().find(l => l.id === 'time').to, '/explore/data/over-time');
  assert.equal(builtLenses().find(l => l.id === 'sound').to, '/explore/data/sound');
  assert.equal(builtLenses().find(l => l.id === 'punch').to, '/explore/data/punchcard');
  assert.equal(builtLenses().find(l => l.id === 'punch').stripLabel, 'Punchcard');
  assert.equal(builtLenses().find(l => l.id === 'animals').to, '/explore/data/animals');
  assert.equal(builtLenses().find(l => l.id === 'animals').stripLabel, 'Animals & Industries');
  assert.equal(builtLenses().find(l => l.id === 'mic').to, '/explore/data/voices');
  assert.equal(builtLenses().find(l => l.id === 'mic').stripLabel, 'Holding the Mic');
  assert.equal(builtLenses().find(l => l.id === 'arcs').to, '/explore/data/themes');
  assert.equal(builtLenses().find(l => l.id === 'arcs').stripLabel, 'Theme Arcs');
});

test('eyebrows read the meta counts and years', () => {
  const by = Object.fromEntries(DATA_LENSES.map(l => [l.id, l.eyebrow(META)]));
  assert.equal(by.sound, 'Sound · 1,294 songs');
  assert.equal(by.time, 'History · 1967–2026');
  assert.equal(by.punch, 'Sound × Message · 921 songs');
  assert.equal(by.animals, 'Species & industries · 941 songs');
  assert.equal(by.mic, 'Perspectives · 941 songs');
  assert.equal(by.arcs, 'Ideas · 941 songs');
});

test('eyebrows never throw on empty or missing meta', () => {
  for (const meta of [{ audio: 0, lyric: 0, both: 0, years: [null, null] }, {}, null, undefined, { years: [1990] }]) {
    for (const l of DATA_LENSES) assert.equal(typeof l.eyebrow(meta), 'string');
  }
  const time = DATA_LENSES.find(l => l.id === 'time');
  assert.ok(!/null|undefined|NaN/.test(time.eyebrow({ years: [null, null] })));
});

test('no lens points at the retired Arguments route', () => {
  assert.ok(!DATA_LENSES.some(l => l.to === '/explore/data/arguments'));
});

test('the retired Arguments entry is gone', () => {
  assert.equal('LEGACY_ARGUMENTS' in lenses, false);
});
