import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IDEAS, DEFAULT_IDEA, MIN_NODE, MIN_PAIR, buildArcs, arcsFor, emptyArcs,
} from './themesModel.js';

let nextId = 1;
const song = (over = {}) => ({ id: nextId++, hl: true, thm: [], frm: [], ...over });
const many = (n, over) => Array.from({ length: n }, () => song(over));

// Pool 100: a in 40 songs, b in 50, c in 60.
function fixtureA(field = 'thm') {
  return [
    ...many(30, { [field]: ['a', 'b'] }),
    ...many(10, { [field]: ['a'] }),
    ...many(20, { [field]: ['b', 'c'] }),
    ...many(40, { [field]: ['c'] }),
    ...many(5, { [field]: [] }),
    ...many(3, { [field]: ['a', 'b'], hl: false }),
  ];
}
const labelsA = {
  thm: { a: 'Alpha', b: 'Bravo', c: 'Charlie' },
  thm_group: { a: 'g1', b: 'g1', c: 'g2' },
  thm_group_names: { g1: 'Group One', g2: 'Group Two' },
};

test('exports the ideas and constants', () => {
  assert.deepEqual(IDEAS, [
    { id: 'thm', label: 'Themes', noun: 'theme' },
    { id: 'frm', label: 'Moral arguments', noun: 'moral argument' },
  ]);
  assert.equal(DEFAULT_IDEA, 'thm');
  assert.equal(MIN_NODE, 15);
  assert.equal(MIN_PAIR, 5);
});

test('pool, node order and counts without family labels', () => {
  const m = buildArcs(fixtureA(), undefined, { idea: 'thm' });
  assert.equal(m.pool, 100);
  assert.deepEqual(m.nodes.map(n => n.code), ['c', 'b', 'a']);
  assert.ok(m.nodes.every(n => n.group === 'other' && n.groupName === 'Other'));
  assert.deepEqual(m.nodes.map(n => n.n), [60, 50, 40]);
  assert.equal(m.omitted, 0);
});

test('arcs: standouts first, lift and the stands-out rule', () => {
  const m = buildArcs(fixtureA(), undefined, { idea: 'thm' });
  assert.deepEqual(m.arcs.map(x => x.key), ['b:a', 'c:b']);
  const [ba, cb] = m.arcs;
  assert.equal(ba.count, 30);
  assert.equal(ba.lift, 1.5);
  assert.equal(ba.stands, true);
  assert.equal(ba.songs.length, 30);
  assert.equal(cb.count, 20);
  assert.ok(Math.abs(cb.lift - 0.6667) < 0.001);
  assert.equal(cb.stands, false);
  assert.ok(!m.arcs.some(x => x.key === 'c:a' || x.key === 'a:c'));
});

test('solo counts and partners', () => {
  const m = buildArcs(fixtureA(), undefined, { idea: 'thm' });
  const by = code => m.nodes.find(n => n.code === code);
  assert.equal(by('a').solo, 10);
  assert.equal(by('a').soloShare, 0.25);
  assert.equal(by('c').solo, 40);
  assert.equal(by('b').solo, 0);
  assert.deepEqual(by('b').partners.map(p => [p.code, p.stands]), [['a', true], ['c', false]]);
  assert.deepEqual(by('a').partners.map(p => p.code), ['b']);
});

test('families order the nodes and label them', () => {
  const m = buildArcs(fixtureA(), labelsA, { idea: 'thm' });
  assert.deepEqual(m.nodes.map(n => n.code), ['b', 'a', 'c']);
  assert.deepEqual(m.nodes.map(n => n.label), ['Bravo', 'Alpha', 'Charlie']);
  assert.deepEqual(m.families, [
    { id: 'g1', name: 'Group One', from: 0, to: 1 },
    { id: 'g2', name: 'Group Two', from: 2, to: 2 },
  ]);
  assert.deepEqual(m.arcs.map(x => x.key), ['b:a', 'b:c']);
  assert.deepEqual(m.nodes.map(n => n.groupIndex), [0, 0, 1]);
});

test('a code repeated inside a song counts once', () => {
  const songs = [...fixtureA(), song({ thm: ['a', 'a'] })];
  const m = buildArcs(songs, undefined, { idea: 'thm' });
  assert.equal(m.nodes.find(n => n.code === 'a').n, 41);
  assert.equal(m.pool, 101);
});

test('an idea in fewer than 15 songs is omitted, not drawn', () => {
  const m = buildArcs([...fixtureA(), ...many(12, { thm: ['d'] })], undefined, { idea: 'thm' });
  assert.equal(m.omitted, 1);
  assert.ok(!m.nodes.some(n => n.code === 'd'));
});

test('moral arguments read frm and have no families', () => {
  const m = buildArcs(fixtureA('frm'), { frm: { a: 'A' } }, { idea: 'frm' });
  assert.equal(m.idea, 'frm');
  assert.equal(m.ideaLabel, 'Moral arguments');
  assert.equal(m.noun, 'moral argument');
  assert.deepEqual(m.families, []);
  assert.equal(m.pool, 100);
  assert.deepEqual(m.arcs.map(x => x.key), ['b:a', 'c:b']);
  assert.equal(m.nodes.find(n => n.code === 'a').label, 'A');
  assert.equal(m.nodes.find(n => n.code === 'b').label, 'b');
});

test('the stands-out boundary is exact (integer arithmetic)', () => {
  const build = (shared, onlyEach, filler) => buildArcs([
    ...many(shared, { thm: ['x', 'y'] }), ...many(onlyEach, { thm: ['x'] }),
    ...many(onlyEach, { thm: ['y'] }), ...many(filler, { thm: ['z'] }),
  ], undefined, { idea: 'thm' });
  const low = build(67, 33, 67).arcs.find(x => x.count === 67);
  assert.equal(low.stands, false);
  assert.ok(low.lift < 1.35);
  const high = build(68, 32, 68).arcs.find(x => x.count === 68);
  assert.equal(high.stands, true);
  assert.ok(high.lift >= 1.35);
});

test('arcsFor: all partners of a code, else the standouts only', () => {
  const m = buildArcs(fixtureA(), undefined, { idea: 'thm' });
  assert.deepEqual(arcsFor(m, 'b').map(x => x.key), ['b:a', 'c:b']);
  for (const code of [null, undefined, 'zzz', 'constructor', '__proto__']) {
    assert.deepEqual(arcsFor(m, code).map(x => x.key), ['b:a'], String(code));
  }
});

test('degenerate input never throws and gives the empty model', () => {
  for (const songs of [undefined, null, [], 'x', 42]) {
    const m = buildArcs(songs, undefined, { idea: 'thm' });
    assert.deepEqual(m.nodes, []);
    assert.deepEqual(m.arcs, []);
    assert.equal(m.pool, 0);
  }
  assert.deepEqual(buildArcs(many(30, {}), undefined).nodes, []);
  assert.equal(buildArcs(fixtureA(), undefined, { idea: 'nope' }).idea, 'thm');
  assert.deepEqual(emptyArcs('frm').families, []);
  const one = buildArcs(many(20, { thm: ['solo'] }), undefined, { idea: 'thm' });
  assert.equal(one.nodes.length, 1);
  assert.deepEqual(one.arcs, []);
  assert.deepEqual(buildArcs(fixtureA(), { thm_group: { a: 'constructor' } }).nodes.length, 3);
});

test('buildArcs is deterministic', () => {
  const strip = m => JSON.stringify({ ...m, arcs: m.arcs.map(({ songs, ...r }) => ({ ...r, n: songs.length })) });
  const songs = fixtureA();
  assert.equal(strip(buildArcs(songs, labelsA)), strip(buildArcs([...songs], labelsA)));
});

test('each node carries the songs behind it (ascending id), one per song', () => {
  const m = buildArcs(fixtureA(), undefined, { idea: 'thm' });
  for (const n of m.nodes) {
    assert.equal(n.songs.length, n.n);
    assert.deepEqual(n.songs.map(s => s.id), [...n.songs.map(s => s.id)].sort((a, b) => a - b));
  }
});
