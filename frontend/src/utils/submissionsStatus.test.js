import { test } from 'node:test';
import assert from 'node:assert';
import { submissionsEnabled } from './submissionsStatus.js';

test('submissions count as open only when the server says enabled: true', () => {
  assert.strictEqual(submissionsEnabled({ enabled: true }), true);
  assert.strictEqual(submissionsEnabled({ enabled: false }), false);
});

test('anything else (no answer, a failed request, a wrong shape, a truthy string) means closed', () => {
  for (const v of [null, undefined, {}, [], 'true', 1, { enabled: 'true' }, { enabled: 1 }, { enabled: null }]) {
    assert.strictEqual(submissionsEnabled(v), false, JSON.stringify(v));
  }
});
