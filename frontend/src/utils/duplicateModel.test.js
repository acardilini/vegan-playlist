import test from 'node:test';
import assert from 'node:assert/strict';
import { statusPill, yesNo, rejectedMessage, rejectFailureMessage, formatAdded } from './duplicateModel.js';

test('a live song (included and published) is a green Live pill', () => {
  assert.deepEqual(statusPill({ status: 'included', published: true }), { label: 'Live', tone: 'ok' });
});

test('an included song that is not published is an Included pill that still needs doing', () => {
  assert.deepEqual(statusPill({ status: 'included', published: false }), { label: 'Included', tone: 'todo' });
});

test('a pending song is a plain Pending pill, and any other status shows as itself', () => {
  assert.deepEqual(statusPill({ status: 'pending', published: false }), { label: 'Pending', tone: '' });
  assert.deepEqual(statusPill({ status: 'parked', published: false }), { label: 'parked', tone: '' });
});

test('yesNo shows Yes for true and a dash for false', () => {
  assert.equal(yesNo(true), 'Yes');
  assert.equal(yesNo(false), '-');
});

test('rejectedMessage names the song and says how to bring it back', () => {
  assert.equal(
    rejectedMessage({ title: 'Hurt' }),
    'Rejected "Hurt". To bring it back, open it in Songs and use Re-include.');
});

test('rejectFailureMessage: a 404 means the song is gone and the list is refreshing', () => {
  assert.equal(rejectFailureMessage(404, {}), 'That song no longer exists; refreshing.');
});

test('rejectFailureMessage: uses the server error text when there is one, else a fixed line', () => {
  assert.equal(rejectFailureMessage(500, { error: 'boom' }), 'boom');
  assert.equal(rejectFailureMessage(500, {}), 'Could not reject the song.');
  assert.equal(rejectFailureMessage(500, { error: '   ' }), 'Could not reject the song.');
  assert.equal(rejectFailureMessage(500, null), 'Could not reject the song.');
});

test('formatAdded prints a date, and a dash for a missing or invalid one', () => {
  assert.match(formatAdded('2026-06-15T12:00:00Z'), /2026/);
  assert.equal(formatAdded(null), '-');
  assert.equal(formatAdded('not a date'), '-');
});
