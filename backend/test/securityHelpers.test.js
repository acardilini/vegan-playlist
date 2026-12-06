const { test } = require('node:test');
const assert = require('node:assert');
const { parseId, clampPaging } = require('../utils/params');
const { isSafeHttpUrl } = require('../utils/safeUrl');
const { validateSubmission } = require('../utils/submissionInput');

test('parseId accepts only positive safe integers', () => {
  assert.strictEqual(parseId('12'), 12);
  assert.strictEqual(parseId(7), 7);
  for (const bad of ['0', '-3', '1e3', 'abc', '', undefined, null, '12abc', ' 12', '1.5', '99999999999999999999', 0, -1, 1.5, NaN, {}, []]) {
    assert.strictEqual(parseId(bad), null, `parseId(${JSON.stringify(bad)})`);
  }
});

test('clampPaging bounds the page and limit and falls back to defaults', () => {
  assert.deepStrictEqual(clampPaging({ page: '-5', limit: '100000' }), { page: 1, limit: 100, offset: 0 });
  assert.strictEqual(clampPaging({ limit: 'abc' }).limit, 20);
  assert.strictEqual(clampPaging({}).page, 1);
  assert.strictEqual(clampPaging({ page: '3', limit: '10' }).offset, 20);
  assert.strictEqual(clampPaging({ limit: '' }).limit, 20, 'blank is missing, not zero');
  assert.strictEqual(clampPaging({ limit: '0' }).limit, 1);
  assert.strictEqual(clampPaging({ limit: '2.7' }).limit, 2);
  assert.strictEqual(clampPaging({ limit: '1e9' }).limit, 100, 'a huge number is clamped, not trusted');
  assert.strictEqual(clampPaging({ page: 'Infinity' }).page, 1);
  const huge = clampPaging({ page: '1e300', limit: '100' });
  assert.ok(Number.isSafeInteger(huge.offset) && huge.page <= 1e6, 'an absurd page cannot produce an unsafe offset');
  assert.strictEqual(clampPaging({ page: '2', limit: '500' }, { maxLimit: 50 }).limit, 50);
  assert.strictEqual(clampPaging({}, { defaultLimit: 12 }).limit, 12);
});

test('isSafeHttpUrl allows only http and https', () => {
  for (const ok of ['https://a.com/x', 'http://a.com']) assert.strictEqual(isSafeHttpUrl(ok), true, ok);
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'file:///c', '//a.com', '', 42, null, undefined, 'ftp://a.com', 'not a url', 'JaVaScRiPt:alert(1)']) {
    assert.strictEqual(isSafeHttpUrl(bad), false, String(bad));
  }
});

const base = { song_title: 'T', artist_name: 'A' };

test('validateSubmission requires a title and artist and trims and nulls the rest', () => {
  assert.strictEqual(validateSubmission({ artist_name: 'A' }).ok, false);
  assert.strictEqual(validateSubmission({ song_title: 'T' }).ok, false);
  assert.strictEqual(validateSubmission(undefined).ok, false);
  const r = validateSubmission({ song_title: '  T  ', artist_name: ' A ', album_name: '   ', submission_reason: '' });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.value.song_title, 'T');
  assert.strictEqual(r.value.artist_name, 'A');
  assert.strictEqual(r.value.album_name, null);
  assert.strictEqual(r.value.submission_reason, null);
  assert.strictEqual(r.value.release_year, null);
});

test('validateSubmission enforces the length caps', () => {
  assert.strictEqual(validateSubmission({ ...base, song_title: 'x'.repeat(201) }).ok, false);
  assert.strictEqual(validateSubmission({ ...base, song_title: 'x'.repeat(200) }).ok, true);
  assert.strictEqual(validateSubmission({ ...base, lyrics_excerpt: 'x'.repeat(501) }).ok, false);
  assert.strictEqual(validateSubmission({ ...base, lyrics_excerpt: 'x'.repeat(500) }).ok, true);
  assert.strictEqual(validateSubmission({ ...base, submission_reason: 'x'.repeat(2001) }).ok, false);
  assert.strictEqual(validateSubmission({ ...base, submitter_name: 'x'.repeat(101) }).ok, false);
  assert.strictEqual(validateSubmission({ ...base, submitter_email: 'x'.repeat(255) }).ok, false);
  assert.strictEqual(validateSubmission({ ...base, youtube_url: 'https://a.com/' + 'x'.repeat(300) }).ok, false);
});

test('validateSubmission rejects unsafe URLs, non-strings and bad years', () => {
  assert.strictEqual(validateSubmission({ ...base, youtube_url: 'javascript:x' }).ok, false);
  assert.strictEqual(validateSubmission({ ...base, youtube_url: 'https://youtu.be/abc' }).ok, true);
  assert.strictEqual(validateSubmission({ ...base, album_name: 5 }).ok, false);
  assert.strictEqual(validateSubmission({ ...base, song_title: { a: 1 } }).ok, false);
  assert.strictEqual(validateSubmission({ ...base, release_year: '1999' }).value.release_year, 1999);
  assert.strictEqual(validateSubmission({ ...base, release_year: 2001 }).value.release_year, 2001);
  assert.strictEqual(validateSubmission({ ...base, release_year: 'abc' }).ok, false);
  assert.strictEqual(validateSubmission({ ...base, release_year: '' }).value.release_year, null);
  assert.strictEqual(validateSubmission({ ...base, release_year: '99999999' }).ok, false);
});
