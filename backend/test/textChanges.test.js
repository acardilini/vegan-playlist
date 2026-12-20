const { test } = require('node:test');
const assert = require('node:assert');
const { formatChanges, flatten } = require('../scripts/textChanges');

// Pure tests: no database, no real inventory.
const row = (o) => ({ section: 'Home', source: 'frontend/src/pages/HomePage.jsx', id: 'ZZZTXC-1', element: 'p', text: 'Old text', decision: 'change', edit: 'New text', key: null, live: null, stale: false, ...o });

test('no rows prints the empty message', () => {
  assert.strictEqual(formatChanges([]), 'No changes to apply.');
  assert.strictEqual(formatChanges([row({ decision: 'ok' }), row({ decision: null })]), 'No changes to apply.');
});

test('a change and a cut print id, source, current text and the new wording or CUT, grouped by section', () => {
  const out = formatChanges([
    row({ id: 'ZZZTXC-1' }),
    row({ id: 'ZZZTXC-2', decision: 'cut', edit: null, text: 'Remove me' }),
    row({ id: 'ZZZTXC-3', section: 'About', source: 'backend/data/about.md', text: 'Other', edit: 'Other new' }),
  ]);
  assert.ok(out.indexOf('## Home') < out.indexOf('ZZZTXC-1'));
  assert.ok(out.includes('frontend/src/pages/HomePage.jsx'));
  assert.ok(out.includes('ZZZTXC-1') && out.includes('Old text') && out.includes('New text'));
  assert.ok(out.includes('ZZZTXC-2') && out.includes('Remove me') && out.includes('CUT'));
  // About is its own group, after Home, and Home's heading appears once
  assert.ok(out.indexOf('## About') > out.indexOf('ZZZTXC-2'));
  assert.strictEqual(out.split('## Home').length - 1, 1);
  assert.ok(out.includes('3 changes to apply'));
});

test('a keyed block whose new wording is already live is skipped; one not yet live is listed', () => {
  assert.strictEqual(formatChanges([row({ key: 'ZZZTXC.key', live: 'New text' })]), 'No changes to apply.');
  const out = formatChanges([row({ key: 'ZZZTXC.key', live: null })]);
  assert.ok(out.includes('ZZZTXC-1'));
  assert.ok(out.includes('1 change to apply'));
});

test('a stale decision (the text changed after the review) is skipped', () => {
  assert.strictEqual(formatChanges([row({ stale: true })]), 'No changes to apply.');
});

test('flatten turns the review list into rows', () => {
  const rows = flatten({ sections: [{ title: 'S', source: 'src', blocks: [{ id: 'X-1', element: 'p', text: 't', decision: 'cut', edit: null, key: null, live: null, stale: false }] }] });
  assert.deepStrictEqual(rows, [{ section: 'S', source: 'src', id: 'X-1', element: 'p', text: 't', decision: 'cut', edit: null, key: null, live: null, stale: false }]);
  assert.deepStrictEqual(flatten({ sections: [] }), []);
});
