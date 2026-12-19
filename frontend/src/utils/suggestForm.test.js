import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { KINDS, CHOICES, fieldsFor, kindsForTarget, prefillFromSearch, canSend, buildPayload, suggestionsEnabled, isRequired } from './suggestForm.js';

const blank = { kind: 'new_song', target: null, field: '', title: '', artist_name: '', album: '', release_year: '', link: '', note: '', evidence_url: '' };
const f = (over) => ({ ...blank, ...over });
const song = { type: 'song', id: 12 };
const artist = { type: 'artist', id: 7 };

test('the five kinds and the choices match what the server accepts', () => {
  assert.deepEqual(KINDS.map(([k]) => k), ['new_song', 'broken_link', 'song_details', 'artist_details', 'vegan_stance']);
  assert.deepEqual(CHOICES.get('broken_link').map(([v]) => v), ['spotify', 'video', 'apple_music', 'deezer', 'tidal', 'other']);
  assert.deepEqual(CHOICES.get('vegan_stance').map(([v]) => v), ['band_vegan', 'members_vegan', 'not_vegan', 'other']);
  assert.equal(CHOICES.get('new_song'), undefined);
});

test('fieldsFor lists exactly the inputs each kind shows', () => {
  assert.deepEqual(fieldsFor('new_song'), ['title', 'artist_name', 'album', 'release_year', 'link', 'note']);
  assert.deepEqual(fieldsFor('broken_link'), ['field', 'link', 'note']);
  assert.deepEqual(fieldsFor('song_details'), ['field', 'note', 'evidence_url']);
  assert.deepEqual(fieldsFor('artist_details'), ['field', 'note', 'evidence_url']);
  assert.deepEqual(fieldsFor('vegan_stance'), ['field', 'evidence_url', 'note']);
  assert.deepEqual(fieldsFor('nope'), []);
});

test('a song target offers the song kinds, an artist target the artist kinds, no target a new song', () => {
  assert.deepEqual(kindsForTarget(song), ['broken_link', 'song_details']);
  assert.deepEqual(kindsForTarget(artist), ['artist_details', 'vegan_stance']);
  assert.deepEqual(kindsForTarget(null), ['new_song']);
});

test('prefillFromSearch takes a kind and its matching target, and otherwise falls back to a new song', () => {
  assert.deepEqual(prefillFromSearch('?kind=broken_link&song=12'), { kind: 'broken_link', target: song });
  assert.deepEqual(prefillFromSearch('?kind=vegan_stance&artist=7'), { kind: 'vegan_stance', target: artist });
  assert.deepEqual(prefillFromSearch('?kind=new_song'), { kind: 'new_song', target: null });
  const dflt = { kind: 'new_song', target: null };
  for (const bad of ['', '?kind=hack&song=12', '?song=abc', '?kind=vegan_stance&song=12', '?kind=broken_link', '?kind=broken_link&song=0',
    '?kind=broken_link&song=12abc', '?kind=constructor', '?kind=broken_link&song=12&artist=7x', null, undefined]) {
    assert.deepEqual(prefillFromSearch(bad), dflt, String(bad));
  }
});

test('canSend needs what each kind needs', () => {
  assert.equal(canSend(f({})), false);
  assert.equal(canSend(f({ title: 'T', artist_name: 'A' })), true);
  assert.equal(canSend(f({ title: 'T', artist_name: ' ' })), false);
  assert.equal(canSend(f({ kind: 'broken_link', target: song, field: 'spotify' })), true);
  assert.equal(canSend(f({ kind: 'broken_link', target: null, field: 'spotify' })), false, 'no target');
  assert.equal(canSend(f({ kind: 'broken_link', target: artist, field: 'spotify' })), false, 'wrong target type');
  assert.equal(canSend(f({ kind: 'song_details', target: song, field: 'year' })), false, 'note required');
  assert.equal(canSend(f({ kind: 'song_details', target: song, field: 'year', note: '2003' })), true);
  assert.equal(canSend(f({ kind: 'artist_details', target: artist, field: 'country', note: 'Spain' })), true);
  assert.equal(canSend(f({ kind: 'vegan_stance', target: artist, field: 'band_vegan' })), false, 'evidence required');
  assert.equal(canSend(f({ kind: 'vegan_stance', target: artist, field: 'band_vegan', evidence_url: 'javascript:alert(1)' })), false);
  assert.equal(canSend(f({ kind: 'vegan_stance', target: artist, field: 'band_vegan', evidence_url: 'https://a.example/i' })), true);
});

test('canSend refuses what the server would: a field not on the list, long text, a bad link or year', () => {
  const ok = { kind: 'broken_link', target: song, field: 'spotify' };
  assert.equal(canSend(f({ ...ok, field: 'password' })), false);
  assert.equal(canSend(f({ ...ok, note: 'x'.repeat(501) })), false);
  assert.equal(canSend(f({ ...ok, note: 'x'.repeat(500) })), true);
  assert.equal(canSend(f({ ...ok, link: 'ftp://x.example' })), false);
  assert.equal(canSend(f({ ...ok, link: 'https://a.example/' + 'x'.repeat(300) })), false);
  assert.equal(canSend(f({ title: 'x'.repeat(201), artist_name: 'A' })), false);
  assert.equal(canSend(f({ title: 'T', artist_name: 'A', release_year: '1999' })), true);
  assert.equal(canSend(f({ title: 'T', artist_name: 'A', release_year: '3000' })), false);
  assert.equal(canSend(f({ title: 'T', artist_name: 'A', release_year: 'abcd' })), false);
  assert.equal(canSend(null), false);
});

test('buildPayload carries only the kind\'s fields, the target id, the honeypot and the two tokens', () => {
  const p = buildPayload(f({ kind: 'song_details', target: song, field: 'year', note: ' 2003 ', title: 'IGNORED', link: 'https://ignored.example' }),
    { turnstileToken: 'tt', formToken: 'ft' });
  assert.deepEqual(p, { kind: 'song_details', song_id: 12, field: 'year', note: '2003', website: '', cf_turnstile_response: 'tt', form_token: 'ft' });
  const n = buildPayload(f({ title: 'T', artist_name: 'A', release_year: '1999', link: ' ' }), { turnstileToken: 'tt', formToken: 'ft', honeypot: 'spam' });
  assert.deepEqual(n, { kind: 'new_song', title: 'T', artist_name: 'A', release_year: '1999', website: 'spam', cf_turnstile_response: 'tt', form_token: 'ft' });
  for (const body of [p, n]) for (const k of ['status', 'created_at', 'id', 'is_admin']) assert.ok(!(k in body));
  const a = buildPayload(f({ kind: 'vegan_stance', target: artist, field: 'band_vegan', evidence_url: 'https://a.example/i' }), { turnstileToken: 't', formToken: 'f' });
  assert.equal(a.artist_id, 7);
  assert.ok(!('song_id' in a));
});

test('suggestionsEnabled is true only for { enabled: true, siteKey: "..." }', () => {
  assert.equal(suggestionsEnabled({ enabled: true, siteKey: 'k' }), true);
  for (const bad of [{ enabled: true }, { enabled: true, siteKey: '' }, { enabled: false, siteKey: 'k' }, { enabled: 'true', siteKey: 'k' }, null, undefined, 'true', [], 5]) {
    assert.equal(suggestionsEnabled(bad), false, JSON.stringify(bad));
  }
});

test('the suggestion screens never put visitor text in as markup', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  for (const file of ['pages/SuggestPage.jsx', 'components/SuggestCorrection.jsx', 'components/admin/ReportsList.jsx', 'utils/suggestForm.js', 'utils/turnstile.js']) {
    assert.ok(!/dangerouslySetInnerHTML|\.innerHTML/.test(readFileSync(join(root, file), 'utf8')), file);
  }
});

test('isRequired marks exactly the inputs canSend insists on', () => {
  assert.equal(isRequired('new_song', 'title'), true);
  assert.equal(isRequired('new_song', 'artist_name'), true);
  assert.equal(isRequired('new_song', 'album'), false);
  assert.equal(isRequired('song_details', 'field'), true);
  assert.equal(isRequired('song_details', 'note'), true);
  assert.equal(isRequired('vegan_stance', 'evidence_url'), true);
  assert.equal(isRequired('constructor', 'title'), false);
  for (const [kind] of KINDS) {
    for (const key of fieldsFor(kind)) {
      const base = { kind, target: { type: kind === 'new_song' ? null : (kind.startsWith('artist') || kind === 'vegan_stance' ? 'artist' : 'song'), id: 1 }, title: 'T', artist_name: 'A', album: '', release_year: '', link: 'https://x.org', evidence_url: 'https://x.org', note: 'n', field: (CHOICES.get(kind) || [[''] ])[0][0] };
      if (isRequired(kind, key)) assert.equal(canSend({ ...base, [key]: '' }), false, `${kind}.${key} required`);
    }
  }
});
