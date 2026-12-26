import test from 'node:test';
import assert from 'node:assert/strict';
import { runLine } from './platformRunText.js';

const found = { deezer: 1, apple_proposed: 2, youtube_confirmed: 3, youtube_proposed: 4 };

test('while it runs: how far Deezer and Apple are, and what has been found', () => {
  assert.equal(runLine({ state: 'running', done: 5, total: 9, found }),
    'Looked at 5 of 9 songs. Found 1 on Deezer, 2 on Apple Music to check, 3 on YouTube Music and 4 to check.');
  assert.match(runLine({ state: 'running', done: 0, total: 0, found: { deezer: 0, apple_proposed: 0 } }),
    /^Looked at 0 of … songs\. .*0 on YouTube Music and 0 to check\.$/, 'the starting state has no YouTube counts yet');
});

test('when it is done', () => {
  assert.equal(runLine({ state: 'done', found, skipped: 0, youtube: null }),
    'Done. 1 new on Deezer, 2 on Apple Music to check, 3 new on YouTube Music and 4 to check.');
  assert.match(runLine({ state: 'done', found, skipped: 2 }), /4 to check, 2 songs skipped\.$/);
});

test('why YouTube stopped is said plainly', () => {
  assert.match(runLine({ state: 'done', found, youtube: 'quota' }), /allowance for today is used up.*tomorrow\.$/);
  assert.match(runLine({ state: 'done', found, youtube: 'not_set' }), /no API key is set\.$/);
  assert.match(runLine({ state: 'done', found, youtube: 'error' }), /could not be searched this time\.$/);
  assert.match(runLine({ state: 'running', done: 1, total: 2, found, youtube: 'quota' }), /allowance for today/);
  assert.doesNotMatch(runLine({ state: 'done', found, youtube: 'constructor' }), /undefined|function/);
});

test('a failed run, and no run', () => {
  assert.equal(runLine({ state: 'failed', found }), 'The run failed. Try again.');
  assert.equal(runLine(null), '');
});

test('the YouTube part says so, and does not count songs looked at', () => {
  assert.equal(runLine({ state: 'running', phase: 'youtube', done: 0, total: 0, found }),
    'Checking YouTube first. Found 3 on YouTube Music and 4 to check so far.');
  assert.match(runLine({ state: 'running', phase: 'links', done: 5, total: 9, found }), /^Looked at 5 of 9 songs\./);
});
