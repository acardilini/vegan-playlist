import test from 'node:test';
import assert from 'node:assert/strict';
import { initialCamera, startMorph, morphFrame, startFly, flyFrame, panForEE, wrapLon, clampLat, limitPan, MORPH_MS } from './worldCamera.js';

test('a morph to flat runs from the globe to the flat map over 1550 ms and lands exactly', () => {
  const cam = initialCamera();
  const m = startMorph(cam, 'flat', 1000);
  assert.equal(m.dur, MORPH_MS);
  const start = morphFrame(m, 1000);
  assert.equal(start.morphT, 0);
  assert.equal(start.done, false);
  const mid = morphFrame(m, 1000 + MORPH_MS / 2);
  assert.ok(mid.morphT > 0 && mid.morphT < 1);
  const end = morphFrame(m, 1000 + MORPH_MS + 50);
  assert.deepEqual([end.morphT, end.rotLon, end.rotLat, end.zoomG, end.done], [1, 0, 0, 1, true]);
});

test('a morph back to the globe lands on the home view', () => {
  const cam = { ...initialCamera(), morphT: 1, rotLon: 0, rotLat: 0 };
  const end = morphFrame(startMorph(cam, 'globe', 0), 5000);
  assert.deepEqual([end.morphT, end.rotLon, end.rotLat, end.done], [0, 12, 20, true]);
});

test('longitude takes the short way round', () => {
  const cam = { ...initialCamera(), rotLon: 170 };
  const f = startFly(cam, { rotLon: -170 }, 0);
  const mid = flyFrame(f, 350);
  assert.ok(mid.rotLon > 170 || mid.rotLon < -170);
  assert.equal(flyFrame(f, 10000).done, true);
});

test('a fly-to changes only the fields it names', () => {
  const cam = { ...initialCamera(), zoomE: 2 };
  const end = flyFrame(startFly(cam, { zoomG: 1.5 }, 0), 10000);
  assert.equal(end.zoomG, 1.5);
  assert.equal(end.zoomE, 2);
});

test('panForEE centres the origin with no pan at zoom 1', () => {
  const p = panForEE(0, 0, 1, 1000, 600);
  assert.equal(p.panX, -0);
  assert.ok(p.panY < 0); // only the fixed 14 px offset
});

test('wrap and clamp', () => {
  assert.equal(wrapLon(190), -170);
  assert.equal(wrapLon(-190), 170);
  assert.equal(clampLat(99), 85);
});

test('pan is limited', () => {
  const cam = { ...initialCamera(), panX: 9, panY: -9, panCX: 9, panCY: -9 };
  limitPan(cam, 'geo');
  assert.equal(cam.panX, 1.2);
  assert.equal(cam.panY, -1);
  limitPan(cam, 'hex');
  assert.equal(cam.panCX, 1.4);
});
