import test from 'node:test';
import assert from 'node:assert/strict';
import {
  METRICS, GROUPS, quantile, buildLanes, axisFor, placeLane, layoutSound,
} from './beeswarmModel.js';

let nextId = 1;
const song = (o) => ({ id: nextId++, t: 't', a: 'a', y: 1990, g: 'a', ha: true, bpm: 120, lufs: -10, avoc: [], ...o });
const range = (n, from) => Array.from({ length: n }, (_, i) => from + i);

// 12 in lane a (100-111), 12 in lane b (150-161), 5 in c (under the floor),
// 3 without audio, 2 audio songs with no tempo.
function hand() {
  return [
    ...range(12, 100).map(bpm => song({ g: 'a', bpm })),
    ...range(12, 150).map(bpm => song({ g: 'b', bpm })),
    ...range(5, 200).map(bpm => song({ g: 'c', bpm })),
    ...range(3, 90).map(bpm => song({ g: 'a', bpm, ha: false })),
    song({ g: 'a', bpm: null }),
    song({ g: 'b', bpm: null }),
  ];
}

test('metrics and groups declare their fields', () => {
  assert.equal(METRICS.bpm.field, 'bpm');
  assert.equal(METRICS.bpm.digits, 0);
  assert.equal(METRICS.lufs.unit, 'LUFS');
  assert.equal(METRICS.lufs.digits, 1);
  assert.equal(GROUPS.genre.max, 7);
  assert.equal(GROUPS.voice.max, 6);
  assert.equal(GROUPS.genre.labelKey, 'genres');
  assert.equal(GROUPS.voice.labelKey, 'avoc');
  assert.deepEqual(GROUPS.genre.valuesOf({ g: 'x' }), ['x']);
  assert.deepEqual(GROUPS.genre.valuesOf({ g: null }), []);
  assert.deepEqual(GROUPS.voice.valuesOf({ avoc: ['p', 'q'] }), ['p', 'q']);
  assert.deepEqual(GROUPS.voice.valuesOf({}), []);
});

test('quantile interpolates linearly and gives null for nothing', () => {
  assert.equal(quantile([1, 2, 3, 4], 0.5), 2.5);
  assert.equal(quantile([1, 2, 3, 4], 0), 1);
  assert.equal(quantile([1, 2, 3, 4], 1), 4);
  assert.equal(quantile([7], 0.25), 7);
  assert.equal(quantile([], 0.5), null);
});

test('buildLanes keeps lanes with at least ten measured songs and counts exactly', () => {
  const built = buildLanes(hand(), { metric: 'bpm', group: 'genre' });
  assert.equal(built.metric, 'bpm');
  assert.equal(built.group, 'genre');
  assert.deepEqual(built.lanes.map(l => l.key), ['a', 'b']);
  assert.deepEqual(built.lanes.map(l => l.n), [12, 12]);
  assert.deepEqual(built.lanes.map(l => l.colourIndex), [0, 1]);
  assert.equal(built.audio, 31); // 12 + 12 + 5 + 2 with audio (the 3 ha:false are out)
  assert.equal(built.measured, 29);
  assert.equal(built.placements, 24);
  assert.equal(built.distinct, 24);
  const a = built.lanes[0];
  assert.equal(a.median, 105.5);
  assert.equal(a.q1, 102.75);
  assert.equal(a.q3, 108.25);
  assert.deepEqual(a.songs.map(s => s.bpm), range(12, 100).reverse());
});

test('lane songs sort by value descending then id ascending', () => {
  const songs = [
    ...range(10, 100).map(bpm => song({ g: 'a', bpm })),
    song({ id: 900, g: 'a', bpm: 109 }),
    song({ id: 800, g: 'a', bpm: 109 }),
  ];
  const lane = buildLanes(songs, { metric: 'bpm', group: 'genre' }).lanes[0];
  const top = lane.songs.slice(0, 3);
  assert.deepEqual(top.map(s => s.bpm), [109, 109, 109]);
  assert.ok(top[0].id < top[1].id && top[1].id < top[2].id);
  assert.deepEqual(top.slice(1).map(s => s.id), [800, 900]);
});

test('the loudness metric counts songs with no tempo', () => {
  const built = buildLanes(hand(), { metric: 'lufs', group: 'genre' });
  assert.equal(built.audio, 31);
  assert.equal(built.measured, 31);
  assert.deepEqual(built.lanes.map(l => [l.key, l.n]), [['a', 13], ['b', 13], ['c', 5]].filter(([, n]) => n >= 10));
});

test('a non-finite measure never counts', () => {
  const songs = [...range(10, 100).map(bpm => song({ bpm })), song({ bpm: NaN }), song({ bpm: '120' }), song({ bpm: undefined })];
  const built = buildLanes(songs, { metric: 'bpm', group: 'genre' });
  assert.equal(built.measured, 10);
  assert.equal(built.lanes[0].n, 10);
});

test('voice grouping puts a song in every lane it carries and counts it once as distinct', () => {
  const songs = [
    ...range(10, 100).map(bpm => song({ g: null, bpm, avoc: ['x', 'y'] })),
    ...range(4, 100).map(bpm => song({ g: null, bpm, avoc: ['x'] })),
  ];
  const built = buildLanes(songs, { metric: 'bpm', group: 'voice' });
  assert.deepEqual(built.lanes.map(l => [l.key, l.n]), [['x', 14], ['y', 10]]);
  assert.equal(built.placements, 24);
  assert.equal(built.distinct, 14);
  assert.ok(built.placements > built.distinct);
});

test('a duplicated code on one song counts once for that lane', () => {
  const songs = range(10, 100).map(bpm => song({ g: null, bpm, avoc: ['x', 'x'] }));
  const built = buildLanes(songs, { metric: 'bpm', group: 'voice' });
  assert.equal(built.lanes[0].n, 10);
  assert.equal(built.placements, 10);
});

test('genre keeps the top seven by measured count, then code order', () => {
  const codes = 'abcdefghi'.split('');
  const songs = codes.flatMap(g => range(10, 100).map(bpm => song({ g, bpm })));
  const built = buildLanes(songs, { metric: 'bpm', group: 'genre' });
  assert.deepEqual(built.lanes.map(l => l.key), 'abcdefg'.split(''));
  // a bigger lane outranks the alphabet
  const more = [...songs, ...range(3, 100).map(bpm => song({ g: 'i', bpm }))];
  assert.deepEqual(buildLanes(more, { metric: 'bpm', group: 'genre' }).lanes.map(l => l.key), ['i', ...'abcdef'.split('')]);
});

test('voice keeps the top six', () => {
  const codes = 'abcdefgh'.split('');
  const songs = codes.flatMap(c => range(10, 100).map(bpm => song({ g: null, bpm, avoc: [c] })));
  assert.equal(buildLanes(songs, { metric: 'bpm', group: 'voice' }).lanes.length, 6);
});

test('ranking uses measured songs only, so a lane with many unmeasured songs does not outrank', () => {
  const songs = [
    ...range(10, 100).map(bpm => song({ g: 'z', bpm })),
    ...range(30, 100).map(() => song({ g: 'a', bpm: null })),
    ...range(10, 100).map(bpm => song({ g: 'a', bpm })),
  ];
  const built = buildLanes(songs, { metric: 'bpm', group: 'genre' });
  assert.deepEqual(built.lanes.map(l => l.key), ['a', 'z']);
  assert.equal(built.lanes[0].n, 10);
});

test('an unknown metric or group falls back, including inherited names', () => {
  const songs = hand();
  const base = buildLanes(songs, { metric: 'bpm', group: 'genre' });
  for (const bad of [{ metric: 'nope', group: 'nope' }, { metric: 'constructor', group: 'toString' }, undefined, {}]) {
    const built = buildLanes(songs, bad);
    assert.equal(built.metric, 'bpm');
    assert.equal(built.group, 'genre');
    assert.deepEqual(built.lanes.map(l => l.key), base.lanes.map(l => l.key));
  }
});

test('no songs gives no lanes', () => {
  const built = buildLanes([], { metric: 'bpm', group: 'genre' });
  assert.deepEqual(built.lanes, []);
  assert.equal(built.audio, 0);
  assert.equal(built.placements, 0);
  assert.equal(built.distinct, 0);
});

test('axisFor pads the span and picks a tidy step', () => {
  const a = axisFor([58, 273]);
  assert.ok(a.lo < 58 && a.hi > 273);
  assert.equal(a.step, 30);
  assert.deepEqual(a.ticks, [60, 90, 120, 150, 180, 210, 240, 270]);
  const b = axisFor([-28, -2.97]);
  assert.ok(b.ticks.length > 0);
  for (const t of b.ticks) {
    assert.equal(t % b.step === 0, true);
    assert.ok(t >= b.lo && t <= b.hi);
  }
  assert.equal(b.step, 5);
  assert.ok(!b.ticks.some(t => Object.is(t, -0)));
  const c = axisFor([5, 5]);
  assert.ok(c.hi > c.lo);
  assert.ok([c.lo, c.hi, c.step].every(Number.isFinite));
  assert.ok(c.ticks.every(Number.isFinite));
  assert.deepEqual(axisFor([]), { lo: 0, hi: 1, step: 1, ticks: [] });
});

test('axisFor does not drop a zero tick as -0', () => {
  const a = axisFor([-10, 10]);
  assert.ok(a.ticks.includes(0));
  assert.ok(!a.ticks.some(t => Object.is(t, -0)));
});

test('placeLane is deterministic, stays in the lane and keeps spaced dots on the centre line', () => {
  const opts = { cy: 100, r: 3, laneH: 60 };
  const pts = Array.from({ length: 40 }, (_, i) => ({ id: i + 1, x: 50 + (i % 7) * 2 }));
  const one = placeLane(pts, opts);
  const two = placeLane(pts, opts);
  assert.deepEqual(one, two);
  assert.equal(one.length, pts.length);
  for (const y of one) assert.ok(Math.abs(y - 100) <= 0.41 * 60 + 1e-9);
  const spaced = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, x: 20 + i * 30 }));
  assert.deepEqual(placeLane(spaced, opts), spaced.map(() => 100));
});

test('placeLane returns y in input order and ignores input order for the result', () => {
  const opts = { cy: 0, r: 3, laneH: 60 };
  const pts = [{ id: 1, x: 10 }, { id: 2, x: 10 }, { id: 3, x: 10 }];
  const fwd = placeLane(pts, opts);
  const rev = placeLane([...pts].reverse(), opts).reverse();
  assert.deepEqual(fwd, rev);
});

test('placeLane keeps dots that all fit at least a diameter apart', () => {
  const r = 3;
  const minDist = 2.15 * r;
  const pts = Array.from({ length: 5 }, (_, i) => ({ id: i + 1, x: 100 }));
  const ys = placeLane(pts, { cy: 0, r, laneH: 60 });
  for (let i = 0; i < ys.length; i++) {
    for (let j = i + 1; j < ys.length; j++) {
      assert.ok(Math.abs(ys[i] - ys[j]) >= minDist - 1e-9, `${i} and ${j} overlap`);
    }
  }
  assert.equal(ys[0], 0);
});

test('placeLane falls back to a bounded deterministic jitter when a lane is full', () => {
  const opts = { cy: 0, r: 3, laneH: 30 };
  const pts = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, x: 100 }));
  const ys = placeLane(pts, opts);
  for (const y of ys) assert.ok(Math.abs(y) <= 0.41 * 30 + 1e-9);
  assert.deepEqual(ys, placeLane(pts, opts));
});

function layoutFixture(group = 'genre') {
  const songs = group === 'voice'
    ? [
        ...range(12, 100).map(bpm => song({ g: null, bpm, avoc: ['x', 'y'] })),
        ...range(2, 100).map(bpm => song({ g: null, bpm, avoc: ['x'] })),
      ]
    : hand();
  return buildLanes(songs, { metric: 'bpm', group });
}
const L = { gutter: 100, rightPad: 20, laneH: 60, r: 3, padT: 10, padB: 30 };

test('layoutSound lays lanes out top to bottom and keeps dots inside the plot', () => {
  const built = layoutFixture();
  const out = layoutSound(built, 600, L);
  assert.equal(out.width, 600);
  assert.equal(out.height, L.padT + 2 * L.laneH + L.padB);
  assert.deepEqual(out.lanes.map(l => l.cy), [10 + 30, 10 + 90]);
  assert.equal(out.lanes[0].top, 10);
  assert.equal(out.lanes[0].bottom, 70);
  assert.equal(out.dots.length, 24);
  for (const d of out.dots) {
    assert.ok(d.x >= L.gutter - 1e-9 && d.x <= 600 - L.rightPad + 1e-9);
    assert.equal(d.r, 3);
  }
  assert.ok(out.ticks.length > 0);
  for (const t of out.ticks) assert.ok(t.x >= L.gutter - 1e-9 && t.x <= 600 - L.rightPad + 1e-9);
});

test('layoutSound can leave a heading line above each lane', () => {
  const built = layoutFixture();
  const out = layoutSound(built, 320, { ...L, gutter: 6, head: 20 });
  assert.equal(out.height, L.padT + 2 * (20 + L.laneH) + L.padB);
  assert.deepEqual(out.lanes.map(l => l.top), [10, 90]);
  assert.deepEqual(out.lanes.map(l => l.cy), [10 + 20 + 30, 90 + 20 + 30]);
  assert.deepEqual(out.lanes.map(l => l.bottom), [90, 170]);
  for (const d of out.dots) {
    const lane = out.lanes.find(l => l.key === d.laneKey);
    assert.ok(d.y - d.r >= lane.top + 20, 'a dot never reaches the heading line');
  }
});

test('layoutSound uses one axis for all lanes and puts the median at xOf(median)', () => {
  const built = layoutFixture();
  const out = layoutSound(built, 600, L);
  const { lo, hi } = out.axis;
  const xOf = v => L.gutter + (v - lo) / (hi - lo) * (600 - L.gutter - L.rightPad);
  assert.equal(out.medians.length, 2);
  built.lanes.forEach((lane, i) => {
    assert.equal(out.medians[i].laneKey, lane.key);
    assert.ok(Math.abs(out.medians[i].x - xOf(lane.median)) < 1e-9);
    assert.equal(out.medians[i].value, lane.median);
  });
  assert.equal(out.medians[0].anchor, 'start');
});

test('a median near the right edge anchors at its end', () => {
  const songs = range(12, 100).map(bpm => song({ g: 'a', bpm: bpm < 105 ? 100 : 200 }));
  const out = layoutSound(buildLanes(songs, { metric: 'bpm', group: 'genre' }), 600, L);
  // 12 songs, 7 at 200: the median is 200, the axis maximum sits just past it
  assert.equal(out.medians[0].value, 200);
  assert.equal(out.medians[0].anchor, 'end');
});

test('layoutSound keys dots uniquely and numbers a song on two lanes :0 and :1', () => {
  const built = layoutFixture('voice');
  const out = layoutSound(built, 600, L);
  const keys = out.dots.map(d => d.key);
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(out.dots.length, built.placements);
  const both = built.lanes[0].songs.find(s => s.avoc.length === 2);
  const mine = out.dots.filter(d => d.id === both.id).sort((a, b) => a.laneKey.localeCompare(b.laneKey));
  assert.deepEqual(mine.map(d => d.key), [`${both.id}:0`, `${both.id}:1`]);
  assert.deepEqual(mine.map(d => d.colourIndex), [0, 1]);
  const single = built.lanes[0].songs.find(s => s.avoc.length === 1);
  assert.equal(out.dots.find(d => d.id === single.id).key, `${single.id}:0`);
});

test('layoutSound with no lanes is empty', () => {
  const out = layoutSound(buildLanes([], { metric: 'bpm', group: 'genre' }), 600, L);
  assert.deepEqual(out.dots, []);
  assert.deepEqual(out.lanes, []);
  assert.deepEqual(out.medians, []);
  assert.equal(out.height, L.padT + L.padB);
});

test('layoutSound is deterministic', () => {
  const built = layoutFixture();
  assert.deepEqual(layoutSound(built, 640, L), layoutSound(built, 640, L));
});
