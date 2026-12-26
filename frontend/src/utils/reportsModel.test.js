import test from 'node:test';
import assert from 'node:assert/strict';
import { KIND_LABELS, targetLink, safeLink, fieldLabel, siteSays, suggestionLine } from './reportsModel.js';
import { customBack, songsBackLink } from './songsBackLink.js';

test('every kind has a plain label', () => {
  for (const k of ['new_song', 'broken_link', 'song_details', 'artist_details', 'vegan_stance']) {
    assert.equal(typeof KIND_LABELS.get(k), 'string', k);
  }
  assert.equal(KIND_LABELS.get('broken_link'), 'Broken link');
  assert.equal(KIND_LABELS.get('constructor'), undefined);
});

test('a broken YouTube Music link is named', () => {
  assert.equal(fieldLabel('broken_link', 'youtube_music'), 'YouTube Music link');
  assert.equal(siteSays({ kind: 'broken_link', field: 'youtube_music' }), siteSays({ kind: 'broken_link', field: 'deezer' }));
});

test('targetLink goes to the song or artist page and carries a way back to Reports', () => {
  const song = targetLink({ target: { type: 'song', id: 12, name: 'x' } });
  assert.equal(song.to, '/admin/song/12');
  assert.deepEqual(song.state, { backTo: '/admin/songs?queue=reports', backLabel: 'Back to Reports' });
  const artist = targetLink({ target: { type: 'artist', id: 7, name: 'y' } });
  assert.equal(artist.to, '/admin/artist/7');
  assert.equal(targetLink({ target: null }), null);
  assert.equal(targetLink({}), null);
  assert.equal(targetLink(null), null);
});

test('the back link a report passes is accepted by both back-button helpers', () => {
  const { state } = targetLink({ target: { type: 'song', id: 1 } });
  assert.deepEqual(customBack(state), { to: '/admin/songs?queue=reports', label: 'Back to Reports' });
  assert.equal(songsBackLink(state), '/admin/songs?queue=reports');
});

test('a forged target never builds a link', () => {
  assert.equal(targetLink({ target: { type: 'song', id: '12/../../x' } }), null);
  assert.equal(targetLink({ target: { type: 'admin', id: 3 } }), null);
  assert.equal(targetLink({ target: { type: 'song', id: -1 } }), null);
});

test('safeLink passes only http and https', () => {
  assert.equal(safeLink('https://a.example/x'), 'https://a.example/x');
  assert.equal(safeLink('http://a.example'), 'http://a.example');
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'ftp://x', '//evil.example', '', null, undefined, 5]) assert.equal(safeLink(bad), null);
});

test('fieldLabel knows the fields, and falls back to the raw text without reading inherited properties', () => {
  assert.equal(fieldLabel('broken_link', 'spotify'), 'Spotify link');
  assert.equal(fieldLabel('artist_details', 'formed_year'), 'Year formed');
  assert.equal(fieldLabel('song_details', 'constructor'), 'constructor');
  assert.equal(fieldLabel('vegan_stance', 'band_vegan'), 'The band is vegan');
  assert.equal(fieldLabel('nope', 'x'), 'x');
  assert.equal(fieldLabel('song_details', null), '');
});

test('siteSays shows the stored value, or says nothing is stored, or nothing for a field with no stored value', () => {
  assert.equal(siteSays({ kind: 'song_details', field: 'year', current: '2001' }), 'The site says: 2001');
  assert.equal(siteSays({ kind: 'song_details', field: 'year', current: null }), 'The site has nothing stored for this.');
  assert.equal(siteSays({ kind: 'song_details', field: 'other', current: null }), null);
  assert.equal(siteSays({ kind: 'broken_link', field: 'spotify', current: null }), null);
});

test('suggestionLine introduces the visitor note as plain text, and says nothing without one', () => {
  assert.equal(suggestionLine({ note: 'It is 2002' }), 'The suggestion is: It is 2002');
  assert.equal(suggestionLine({ note: '<b>x</b>' }), 'The suggestion is: <b>x</b>');
  assert.equal(suggestionLine({ note: '   ' }), null);
  assert.equal(suggestionLine({ note: null }), null);
  assert.equal(suggestionLine(null), null);
});

test('the newer reasons have their own names and compare with nothing on the site', () => {
  assert.equal(fieldLabel('song_details', 'fit'), 'Does not fit the playlist');
  assert.equal(fieldLabel('song_details', 'info'), 'Something interesting');
  assert.equal(fieldLabel('artist_details', 'info'), 'Something interesting');
  assert.equal(siteSays({ kind: 'song_details', field: 'fit', current: null }), null);
  assert.equal(siteSays({ kind: 'artist_details', field: 'info', current: null }), null);
});
