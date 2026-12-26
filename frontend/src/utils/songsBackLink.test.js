import test from 'node:test';
import assert from 'node:assert/strict';
import { songsBackLink, songsBackLabel, customBack, railLink } from './songsBackLink.js';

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

test('customBack gives the linking screen its own way back (path and label) only for a safe /admin path', () => {
  assert.deepEqual(customBack({ backTo: '/admin/artists?queue=countries&tier=guess', backLabel: 'Back to Review countries' }),
    { to: '/admin/artists?queue=countries&tier=guess', label: 'Back to Review countries' });
  assert.deepEqual(customBack({ backTo: '/admin/artists?queue=countries' }), { to: '/admin/artists?queue=countries', label: 'Back' });
  for (const bad of [null, undefined, {}, { backTo: 'https://evil.example' }, { backTo: '//evil.example' }, { backTo: '/admin/../x' }, { backTo: 7 }]) {
    assert.equal(customBack(bad), null, String(bad && bad.backTo));
  }
});

test('Back returns to the same search, page and filters the rail had', () => {
  assert.equal(songsBackLink({ from: 'live', listSearch: '?queue=live&q=earth+crisis&page=2' }), '/admin/songs?queue=live&q=earth+crisis&page=2');
  assert.equal(songsBackLink({ from: 'check-transcripts', listSearch: 'q=go&sort=worst&tier=LOW' }), '/admin/songs?queue=check-transcripts&q=go&sort=worst&tier=LOW');
  assert.equal(songsBackLink({ from: 'genre-conflicts', listSearch: 'pair=hardcore%3Emetal' }), '/admin/songs?queue=genre-conflicts&pair=hardcore%3Emetal');
  assert.equal(songsBackLink({ from: 'spotify', listSearch: 'queue=spotify&list=not-live' }), '/admin/songs?queue=spotify&list=not-live');
});

test('any characters in a search come back as they were typed', () => {
  const typed = 'AC/DC & friends #1 100% ünd?';
  const back = songsBackLink({ from: 'all', listSearch: new URLSearchParams({ q: typed }).toString() });
  assert.equal(new URLSearchParams(back.split('?')[1]).get('q'), typed);
});

test('only a list\'s own settings are carried back, and the address never leaves the rail', () => {
  assert.equal(songsBackLink({ from: 'live', listSearch: 'queue=evil&backTo=//evil.example&x=1&q=a' }), '/admin/songs?queue=live&q=a');
  assert.equal(songsBackLink({ from: 'live', listSearch: 42 }), '/admin/songs?queue=live');
});

test('an artist rail keeps its search too', () => {
  assert.equal(railLink('/admin/artists', { from: 'needs-bio', listSearch: '?queue=needs-bio&q=crisis&page=1' }), '/admin/artists?queue=needs-bio&q=crisis&page=1');
  assert.equal(railLink('/admin/artists', { from: 'all' }), '/admin/artists?queue=all');
  assert.equal(railLink('/admin/artists', null), '/admin/artists');
});
