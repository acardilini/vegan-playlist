const { test } = require('node:test');
const assert = require('node:assert');
const { KINDS, FIELD_CHOICES, validateSuggestion } = require('../utils/suggestionInput');

const good = {
  new_song: { kind: 'new_song', title: 'Song', artist_name: 'Band' },
  broken_link: { kind: 'broken_link', song_id: 12, field: 'spotify', note: 'It plays the wrong song' },
  song_details: { kind: 'song_details', song_id: '12', field: 'year', note: 'It is 1999' },
  artist_details: { kind: 'artist_details', artist_id: 7, field: 'country', note: 'They are from Spain' },
  vegan_stance: { kind: 'vegan_stance', artist_id: 7, field: 'band_vegan', evidence_url: 'https://example.com/interview' },
};

test('KINDS lists the five kinds and FIELD_CHOICES the allowed fields', () => {
  assert.deepStrictEqual([...KINDS].sort(), ['artist_details', 'broken_link', 'new_song', 'song_details', 'vegan_stance']);
  assert.deepStrictEqual(FIELD_CHOICES.get('broken_link'), ['spotify', 'video', 'apple_music', 'youtube_music', 'deezer', 'tidal', 'other']);
  assert.strictEqual(validateSuggestion({ ...good.broken_link, field: 'youtube_music' }).ok, true);
  assert.ok(!FIELD_CHOICES.has('new_song'));
});

test('each kind is valid with its minimum, and unused fields come back null', () => {
  for (const [kind, body] of Object.entries(good)) {
    const r = validateSuggestion(body);
    assert.strictEqual(r.ok, true, kind + ': ' + r.error);
    assert.strictEqual(r.value.kind, kind);
    assert.deepStrictEqual(Object.keys(r.value).sort(),
      ['album', 'artist_id', 'artist_name', 'evidence_url', 'field', 'kind', 'link', 'note', 'release_year', 'song_id', 'title']);
  }
  const v = validateSuggestion(good.song_details).value;
  assert.strictEqual(v.song_id, 12);
  assert.strictEqual(v.artist_id, null);
  assert.strictEqual(v.title, null);
});

test('each missing required item is refused', () => {
  const missing = [
    ['new_song', 'title'], ['new_song', 'artist_name'], ['broken_link', 'song_id'], ['broken_link', 'field'], ['broken_link', 'note'],
    ['song_details', 'song_id'], ['song_details', 'field'], ['song_details', 'note'],
    ['artist_details', 'artist_id'], ['artist_details', 'field'], ['artist_details', 'note'],
    ['vegan_stance', 'artist_id'], ['vegan_stance', 'field'], ['vegan_stance', 'evidence_url'],
  ];
  for (const [kind, key] of missing) {
    const body = { ...good[kind] }; delete body[key];
    assert.strictEqual(validateSuggestion(body).ok, false, `${kind} without ${key}`);
    assert.strictEqual(validateSuggestion({ ...good[kind], [key]: '   ' }).ok, false, `${kind} blank ${key}`);
  }
});

test('an unknown kind or field is refused', () => {
  assert.strictEqual(validateSuggestion({ ...good.new_song, kind: 'hack' }).ok, false);
  assert.strictEqual(validateSuggestion({ ...good.new_song, kind: undefined }).ok, false);
  assert.strictEqual(validateSuggestion({ ...good.broken_link, field: 'password' }).ok, false);
  assert.strictEqual(validateSuggestion({ ...good.broken_link, field: 'constructor' }).ok, false);
  assert.strictEqual(validateSuggestion({ ...good.song_details, field: 'country' }).ok, false, 'a field of another kind');
  assert.strictEqual(validateSuggestion({ ...good.vegan_stance, kind: '__proto__' }).ok, false);
});

test('a forged id is refused', () => {
  for (const bad of ['12abc', 0, -1, 1.5, [], {}, '1e3', '', null, true, 2 ** 60]) {
    assert.strictEqual(validateSuggestion({ ...good.broken_link, song_id: bad }).ok, false, JSON.stringify(bad));
  }
  assert.strictEqual(validateSuggestion({ ...good.artist_details, artist_id: '12abc' }).ok, false);
});

test('text fields must be strings within their length', () => {
  assert.strictEqual(validateSuggestion({ ...good.song_details, note: 5 }).ok, false);
  assert.strictEqual(validateSuggestion({ ...good.song_details, note: ['a'] }).ok, false);
  assert.strictEqual(validateSuggestion({ ...good.song_details, note: 'x'.repeat(501) }).ok, false);
  assert.strictEqual(validateSuggestion({ ...good.song_details, note: 'x'.repeat(500) }).ok, true);
  assert.strictEqual(validateSuggestion({ ...good.new_song, title: 'x'.repeat(201) }).ok, false);
  assert.strictEqual(validateSuggestion({ ...good.new_song, artist_name: 'x'.repeat(201) }).ok, false);
  assert.strictEqual(validateSuggestion({ ...good.new_song, album: 'x'.repeat(201) }).ok, false);
});

test('links must be http(s) and at most 300 characters', () => {
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'ftp://x.example/a', 'not a url', 'https://a.example/' + 'x'.repeat(290)]) {
    assert.strictEqual(validateSuggestion({ ...good.broken_link, link: bad }).ok, false, bad);
    assert.strictEqual(validateSuggestion({ ...good.vegan_stance, evidence_url: bad }).ok, false, bad);
  }
  assert.strictEqual(validateSuggestion({ ...good.broken_link, link: 'https://a.example/x' }).ok, true);
});

test('markup is kept as plain text and control characters are stripped', () => {
  const r = validateSuggestion({ ...good.song_details, note: '<script>x</script> a\u0000b\u0007c' });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.value.note, '<script>x</script> abc');
  const t = validateSuggestion({ ...good.new_song, title: '  Two\nlines\t ' });
  assert.strictEqual(t.value.title, 'Two lines');
});

test('a body that is not an object is refused, and extra keys never reach the value', () => {
  for (const b of [null, undefined, 'x', 5, ['new_song']]) assert.strictEqual(validateSuggestion(b).ok, false);
  const r = validateSuggestion({ ...good.broken_link, is_admin: true, status: 'done', created_at: 'x', id: 9 });
  assert.strictEqual(r.ok, true);
  for (const k of ['is_admin', 'status', 'created_at', 'id']) assert.ok(!(k in r.value));
});

test('release_year is 1000-2100 or absent', () => {
  assert.strictEqual(validateSuggestion({ ...good.new_song, release_year: '1999' }).value.release_year, 1999);
  assert.strictEqual(validateSuggestion({ ...good.new_song, release_year: 1999 }).value.release_year, 1999);
  assert.strictEqual(validateSuggestion({ ...good.new_song, release_year: '' }).value.release_year, null);
  for (const bad of ['abcd', 3000, 999, 1999.5, [], '19x9']) {
    assert.strictEqual(validateSuggestion({ ...good.new_song, release_year: bad }).ok, false, String(bad));
  }
});

test('every error text is fixed and never echoes the input', () => {
  const r = validateSuggestion({ ...good.song_details, note: 'SECRET-TEXT'.repeat(100) });
  assert.strictEqual(r.ok, false);
  assert.ok(!r.error.includes('SECRET'));
});

test('the newer reasons are fields of the two detail kinds', () => {
  for (const field of ['fit', 'info']) assert.strictEqual(validateSuggestion({ ...good.song_details, field }).ok, true, field);
  assert.strictEqual(validateSuggestion({ ...good.artist_details, field: 'info' }).ok, true);
  assert.strictEqual(validateSuggestion({ ...good.artist_details, field: 'fit' }).ok, false);
  assert.strictEqual(validateSuggestion({ ...good.broken_link, field: 'info' }).ok, false);
});

test('a broken link needs a description when sent, but one already waiting without it is still read', () => {
  const bare = { kind: 'broken_link', song_id: 12, field: 'spotify' };
  assert.strictEqual(validateSuggestion(bare).ok, false);
  assert.strictEqual(validateSuggestion({ ...bare, note: '   ' }).ok, false);
  assert.strictEqual(validateSuggestion(bare, { stored: true }).ok, true);
  assert.strictEqual(validateSuggestion({ kind: 'broken_link', song_id: 12 }, { stored: true }).ok, false);
});
