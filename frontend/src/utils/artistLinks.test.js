import test from 'node:test';
import assert from 'node:assert/strict';
import { linkRows, topLinks, searchUrl, suggestionKey, pendingLinkCount, locationLine, shortAddress, finderSearch, proposedCandidate } from './artistLinks.js';

const MB = '11111111-1111-4111-8111-111111111111';
const KEYS = ['bandcamp', 'website', 'wikipedia', 'musicbrainz', 'spotify', 'metalarchives'];
const artist = (o = {}) => ({ name: 'Gather', spotify_id: null, musicbrainz_id: null, bandcamp_url: null, website_url: null, ...o });
const links = (o = {}) => ({ bandcamp: [], website: [], wikipedia: null, location: null, ...o });
const review = (o = {}) => ({ has_proposal: false, links: links(o) });
const bc = (url, o = {}) => ({ url, from: ['analysis'], also_used_by: 0, unsure: false, ...o });
const site = (url) => ({ url, from: ['analysis'], unsure: false });
const row = (rows, key) => rows.find((r) => r.key === key);
const none = new Set();

test('six rows in order, all not set, before the review has loaded', () => {
  const rows = linkRows(artist(), null, none);
  assert.deepEqual(rows.map((r) => [r.key, r.state]), KEYS.map((k) => [k, 'none']));
  assert.ok(rows.every((r) => r.saved === null && r.suggestions.length === 0 && r.searchUrl.startsWith('https://')));
});

test('a Bandcamp suggestion says where it came from and what to watch for', () => {
  const rv = review({ bandcamp: [bc('https://a.bandcamp.com', { from: ['analysis', 'songs'] }),
    bc('https://b.bandcamp.com', { from: ['songs'], also_used_by: 2 }), bc('https://c.bandcamp.com', { also_used_by: 1, unsure: true }),
    bc('https://d.bandcamp.com', { from: ['songs'] })] });
  const b = row(linkRows(artist(), rv, none), 'bandcamp');
  assert.equal(b.state, 'suggested');
  assert.deepEqual(b.suggestions.map((s) => [s.source, s.warnings]), [
    ['from the analysis and your song links', []],
    ['from your song links', ['also used by 2 other artists (may be a label or a split)']],
    ['from the analysis', ['also used by 1 other artist (may be a label or a split)', 'may be a different band']],
    ['from your song links', ['may be a label or compilation page']],
  ]);
  assert.ok(b.suggestions.every((s) => s.acceptable && !s.replaces));
});

test('saved link: a suggestion replaces it; Skip hides it; unsafe addresses never become links', () => {
  const a = artist({ bandcamp_url: 'https://mine.bandcamp.com', website_url: 'javascript:alert(1)' });
  const rv = review({ bandcamp: [bc('https://new.bandcamp.com')], website: [site('data:text/html,x')] });
  let rows = linkRows(a, rv, none);
  assert.deepEqual(row(rows, 'bandcamp').saved, { text: 'https://mine.bandcamp.com', url: 'https://mine.bandcamp.com' });
  assert.equal(row(rows, 'bandcamp').state, 'saved');
  assert.equal(row(rows, 'bandcamp').suggestions[0].replaces, true);
  assert.deepEqual(row(rows, 'website').saved, { text: 'javascript:alert(1)', url: null });
  assert.deepEqual(row(rows, 'website').suggestions, []);
  rows = linkRows(a, rv, new Set([suggestionKey('bandcamp', 'https://new.bandcamp.com')]));
  assert.deepEqual(row(rows, 'bandcamp').suggestions, []);
});

test('MusicBrainz is offered only while nothing is saved and it was not rejected', () => {
  const rv = (state) => ({ has_proposal: true, links: links(), match: { state, proposed_mbid: MB, url: `https://musicbrainz.org/artist/${MB}` } });
  let m = row(linkRows(artist(), rv('needs-approval'), none), 'musicbrainz');
  assert.deepEqual([m.state, m.suggestions[0].url, m.suggestions[0].acceptable], ['suggested', `https://musicbrainz.org/artist/${MB}`, false]);
  assert.equal(row(linkRows(artist(), rv('rejected'), none), 'musicbrainz').state, 'none');
  m = row(linkRows(artist({ musicbrainz_id: MB }), rv('approved'), none), 'musicbrainz');
  assert.deepEqual([m.state, m.suggestions], ['saved', []]);
});

test('Spotify uses the saved id; Wikipedia is read only', () => {
  const rows = linkRows(artist({ spotify_id: '0123456789abcdefghijAB' }),
    review({ wikipedia: { url: 'https://en.wikipedia.org/wiki/Gather', unsure: true } }), none);
  assert.equal(row(rows, 'spotify').saved.url, 'https://open.spotify.com/artist/0123456789abcdefghijAB');
  const w = row(rows, 'wikipedia');
  assert.deepEqual([w.state, w.readUrl, w.readWarnings], ['read', 'https://en.wikipedia.org/wiki/Gather', ['may be a different band']]);
});

test('the top bar uses the saved page, else the first suggestion, else a search', () => {
  const top = topLinks(linkRows(artist({ spotify_id: '0123456789abcdefghijAB' }), review({ bandcamp: [bc('https://gather.bandcamp.com')] }), none));
  assert.deepEqual(top.map((l) => [l.key, l.kind]),
    [['bandcamp', 'suggested'], ['website', 'search'], ['wikipedia', 'search'], ['musicbrainz', 'search'], ['spotify', 'saved'], ['metalarchives', 'search']]);
  assert.equal(top[0].url, 'https://gather.bandcamp.com');
});

test('search links carry the whole name, whatever characters it has', () => {
  const name = 'M&M / AC#DC ?';
  for (const key of KEYS) {
    const u = new URL(searchUrl(key, name));
    const q = u.searchParams.get('q') ?? u.searchParams.get('search') ?? u.searchParams.get('query')
      ?? u.searchParams.get('searchString') ?? decodeURIComponent(u.pathname.split('/')[2]);
    assert.ok(q.includes(name), `${key}: ${u}`);
    assert.equal(u.hash, '');
  }
  assert.equal(searchUrl('metalarchives', 'Arkangel'), 'https://www.metal-archives.com/search?searchString=Arkangel&type=band_name');
});

test('pending suggestions are Bandcamp and website ones not skipped', () => {
  const rv = review({ bandcamp: [bc('https://a.bandcamp.com')], website: [site('https://a.example')],
    wikipedia: { url: 'https://en.wikipedia.org/wiki/A', unsure: false } });
  assert.equal(pendingLinkCount(rv, none), 2);
  assert.equal(pendingLinkCount(rv, new Set([suggestionKey('bandcamp', 'https://a.bandcamp.com')])), 1);
  assert.equal(pendingLinkCount(null, none), 0);
});

test('the location line', () => {
  assert.equal(locationLine(review({ location: { text: 'Berlin, Germany', unsure: false } })), 'Bandcamp says: Berlin, Germany');
  assert.equal(locationLine(review({ location: { text: 'Leeds', unsure: true } })), 'Bandcamp says: Leeds (may be a different band)');
  assert.equal(locationLine(null), '');
});

test('a shown address drops the scheme, www and a closing slash', () => {
  assert.equal(shortAddress('https://www.example.com/band/'), 'example.com/band');
  assert.equal(shortAddress('http://name.bandcamp.com'), 'name.bandcamp.com');
  assert.equal(shortAddress('javascript:alert(1)'), 'javascript:alert(1)');
});

test('the finder offers an outside search for Bandcamp and the website, saved or not', () => {
  assert.deepEqual(finderSearch('bandcamp', 'Sect'), { text: 'Search Bandcamp', url: searchUrl('bandcamp', 'Sect') });
  assert.deepEqual(finderSearch('website', 'Sect'), { text: 'Search the web', url: searchUrl('website', 'Sect') });
  assert.equal(finderSearch('musicbrainz', 'Sect'), null);
  assert.equal(finderSearch('spotify', 'Sect'), null);
});

test('the finder offers the proposed MusicBrainz page unless it is saved or was rejected', () => {
  const m = { state: 'needs-approval', proposed_mbid: MB };
  assert.equal(proposedCandidate(m, null), m);
  assert.equal(proposedCandidate(m, MB), null);
  assert.equal(proposedCandidate({ ...m, state: 'rejected' }, null), null);
  assert.equal(proposedCandidate({ state: 'none', proposed_mbid: null }, null), null);
  assert.equal(proposedCandidate(null, null), null);
});

test('the location line names its page when another one is saved, and goes with a skipped page', () => {
  const rv = review({ bandcamp: [bc('https://other.bandcamp.com')], location: { text: 'Leeds', unsure: false } });
  assert.equal(locationLine(rv), 'Bandcamp says: Leeds');
  assert.equal(locationLine(rv, 'https://saved.bandcamp.com'), 'other.bandcamp.com says: Leeds');
  assert.equal(locationLine(rv, null, new Set(['bandcamp:https://other.bandcamp.com'])), '');
  // a page only the song links suggest is not where the location was read
  const songs = review({ bandcamp: [bc('https://s.bandcamp.com', { from: ['songs'] })], location: { text: 'Leeds', unsure: false } });
  assert.equal(locationLine(songs, null, new Set(['bandcamp:https://s.bandcamp.com'])), 'Bandcamp says: Leeds');
});
