import test from 'node:test';
import assert from 'node:assert/strict';
import {
  eeNorm, projectEqualEarth, projectGlobe, splitRingDateline, pointInRing, hexCenter, pixelToAxial,
  borderMasks, hexTables, smootherstep, EE_MAX_X, EE_MAX_Y,
} from './worldGeo.js';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test('the Equal Earth origin is the origin and the projection is odd in longitude', () => {
  assert.deepEqual(eeNorm(0, 0), [0, 0]);
  assert.deepEqual(projectEqualEarth(0, 0, 100, 50, 10), [100, 50]);
  const [xe] = projectEqualEarth(40, 30, 100, 50, 10);
  const [xw] = projectEqualEarth(-40, 30, 100, 50, 10);
  near(xe + xw, 200);
});

test('the edge of the world sits at the documented maxima', () => {
  near(eeNorm(180, 0)[0], EE_MAX_X, 1e-6);
  near(eeNorm(0, 90)[1], EE_MAX_Y, 1e-6);
});

test('the globe faces the viewer at its centre and hides the far side', () => {
  assert.equal(projectGlobe(0, 0, 0, 0).z, 1);
  assert.ok(projectGlobe(180, 0, 0, 0).z < 0);
  assert.ok(projectGlobe(90, 0, 0, 0).x > 0.99);
});

test('a ring crossing the dateline is cut into pieces that never span half the world', () => {
  const ring = [[170, 0], [175, 5], [-175, 5], [-170, 0], [-175, -5], [175, -5]];
  const parts = splitRingDateline(ring);
  assert.ok(parts.length >= 2);
  for (const part of parts) {
    const lons = part.map(p => p[0]);
    assert.ok(Math.max(...lons) - Math.min(...lons) <= 180);
  }
  assert.deepEqual(splitRingDateline([[0, 0], [1, 1]]), []);
  assert.deepEqual(splitRingDateline(null), []);
});

test('point in ring', () => {
  const square = [[0, 0], [1, 0], [1, 1], [0, 1]];
  assert.equal(pointInRing(0.5, 0.5, square), true);
  assert.equal(pointInRing(2, 2, square), false);
});

test('hex centres and cells round-trip', () => {
  for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) {
    const [x, y] = hexCenter(q, r);
    assert.deepEqual(pixelToAxial(x, y), [q, r]);
  }
});

test('border masks leave the shared side unset and set the five open sides', () => {
  const pack = { active: { A: { hexes: [[0, 0], [1, 0]] } } };
  const masks = borderMasks(pack).A;
  assert.equal(masks[0], 0b111110); // the east neighbour (direction 0) is the same country
  assert.equal(masks[1], 0b110111); // the west neighbour (direction 3) is the same country
});

test('a neighbouring country counts as an open side and ghosts own their cells', () => {
  const pack = { active: { A: { hexes: [[0, 0]] } }, ghosts: { B: [[1, 0]] } };
  const t = hexTables(pack);
  assert.equal(t.activeBorders.A[0], 0b111111);
  assert.equal(t.ghostTiles.length, 1);
  assert.equal(t.ghostTiles[0].cid, 'B');
  assert.equal(t.ghostTiles[0].borderMask, 0b111111);
});

test('smootherstep clamps and is symmetric', () => {
  assert.equal(smootherstep(-1), 0);
  assert.equal(smootherstep(0), 0);
  assert.equal(smootherstep(1), 1);
  assert.equal(smootherstep(2), 1);
  assert.equal(smootherstep(0.5), 0.5);
});
