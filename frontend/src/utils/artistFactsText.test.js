import test from 'node:test';
import assert from 'node:assert/strict';
import { releaseRange, memberList } from './artistFactsText.js';

test('releaseRange: a range, one year when equal, and a single known year says which', () => {
  assert.equal(releaseRange(1996, 2024), 'Released 1996–2024');
  assert.equal(releaseRange(1999, 1999), 'Released 1999');
  assert.equal(releaseRange(null, 2024), 'Last release 2024');
  assert.equal(releaseRange(1996, undefined), 'First release 1996');
  assert.equal(releaseRange(null, null), null);
});
test('releaseRange never prints a backwards range', () => {
  assert.equal(releaseRange(2030, 2010), 'Last release 2010');
});
test('memberList is current first and empty when there are none', () => {
  assert.deepEqual(memberList(null), []);
  assert.deepEqual(memberList({}), []);
  assert.deepEqual(memberList({ members: [{ name: 'Old', is_current: false, vegan: true }, { name: 'New', is_current: true, vegan: false }] }),
    [{ name: 'New', vegan: false, former: false }, { name: 'Old', vegan: true, former: true }]);
});
