import { test } from 'node:test';
import assert from 'node:assert/strict';
import { headerOffsets, topAfterClick } from './stickyHeader.js';

test('headerOffsets keeps the whole header when the menu sits beside the site name', () => {
  assert.deepEqual(headerOffsets({ height: 73, titleBottom: 50, navTop: 26 }), { away: 0, stuck: 73 });
});

test('headerOffsets keeps only the menu row when it has wrapped under the site name', () => {
  assert.deepEqual(headerOffsets({ height: 97, titleBottom: 46, navTop: 50 }), { away: 46, stuck: 51 });
});

test('headerOffsets never goes negative and is zero before anything is measured', () => {
  assert.deepEqual(headerOffsets({ height: 0, titleBottom: 0, navTop: 0 }), { away: 0, stuck: 0 });
});

function fakeWindow() {
  const calls = [];
  const queued = [];
  return { calls, queued, setTimeout: (fn) => queued.push(fn), scrollTo: (x, y) => calls.push([x, y]) };
}
const click = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };

test('topAfterClick scrolls to the top only after the click has been handled, so Back keeps its place', () => {
  const win = fakeWindow();
  topAfterClick(click, win);
  assert.deepEqual(win.calls, []);
  win.queued.forEach((fn) => fn());
  assert.deepEqual(win.calls, [[0, 0]]);
});

test('topAfterClick leaves the page alone when the link opens somewhere else', () => {
  for (const change of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
    const win = fakeWindow();
    topAfterClick({ ...click, ...change }, win);
    assert.equal(win.queued.length, 0, JSON.stringify(change));
  }
});
