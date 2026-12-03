import test from 'node:test';
import assert from 'node:assert/strict';
import { songsBackLink, songsBackLabel } from './songsBackLink.js';

test('back goes to the rail the song was opened from', () => {
  assert.equal(songsBackLink({ from: 'check-transcripts', ids: [1], index: 0 }), '/admin/songs?queue=check-transcripts');
  assert.equal(songsBackLink({ from: 'needs-lyrics' }), '/admin/songs?queue=needs-lyrics');
});

test('with no state, or an odd from, back goes to the plain Songs page', () => {
  assert.equal(songsBackLink(null), '/admin/songs');
  assert.equal(songsBackLink(undefined), '/admin/songs');
  assert.equal(songsBackLink({}), '/admin/songs');
  assert.equal(songsBackLink({ from: '' }), '/admin/songs');
  assert.equal(songsBackLink({ from: 42 }), '/admin/songs');
});

test('the queue name is encoded, so it cannot add parameters', () => {
  assert.equal(songsBackLink({ from: 'a&b=c' }), '/admin/songs?queue=a%26b%3Dc');
});

test('a backTo inside the admin area wins, so the Duplicates and Spotify issues screens can take you back', () => {
  assert.equal(songsBackLink({ backTo: '/admin/data-quality' }), '/admin/data-quality');
  assert.equal(songsBackLink({ backTo: '/admin/data-quality?tab=spotify-validation' }), '/admin/data-quality?tab=spotify-validation');
  assert.equal(songsBackLink({ backTo: '/admin/data-quality', from: 'needs-lyrics' }), '/admin/data-quality');
});

test('a backTo that is not a plain admin path is ignored, so a link can never send the curator elsewhere', () => {
  for (const bad of ['https://evil.example/x', '//evil.example', 'javascript:alert(1)', '/admin/../etc', '/other/page', '/admin/', 42, null, '']) {
    assert.equal(songsBackLink({ backTo: bad }), '/admin/songs', `ignored: ${String(bad)}`);
  }
});

test('the back button says where it goes: a short custom label, else Back to Songs', () => {
  assert.equal(songsBackLabel({ backLabel: 'Back to Duplicate songs' }), 'Back to Duplicate songs');
  assert.equal(songsBackLabel(null), 'Back to Songs');
  assert.equal(songsBackLabel({}), 'Back to Songs');
  assert.equal(songsBackLabel({ backLabel: '   ' }), 'Back to Songs');
  assert.equal(songsBackLabel({ backLabel: 42 }), 'Back to Songs');
  assert.equal(songsBackLabel({ backLabel: 'x'.repeat(41) }), 'Back to Songs');
});
