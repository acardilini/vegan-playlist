import test from 'node:test';
import assert from 'node:assert/strict';
import { methodLabel, confidenceLabel, fieldLabel, stateLabel, spotifyArtistLink, albumLine, acceptedSummary, fillSafeSummary } from './enrichmentText.js';

test('acceptedSummary names what Accept all applied, in order', () => {
  assert.deepEqual(
    acceptedSummary(['match', 'country', 'member:Tab', 'bandcamp_url']),
    ['MusicBrainz match approved', fieldLabel('country'), 'Member: Tab', fieldLabel('bandcamp_url')],
  );
  assert.deepEqual(acceptedSummary([]), []);
  assert.deepEqual(acceptedSummary(undefined), []);
});

test('spotifyArtistLink only for a valid id', () => {
  assert.equal(spotifyArtistLink('4Z8W4fKeB5YxbusRsdQVPb'), 'https://open.spotify.com/artist/4Z8W4fKeB5YxbusRsdQVPb');
  assert.equal(spotifyArtistLink('javascript:alert(1)'), null);
  assert.equal(spotifyArtistLink('short'), null);
  assert.equal(spotifyArtistLink(null), null);
});
test('albumLine', () => {
  assert.equal(albumLine([{ name: 'A', year: 1999 }, { name: 'B', year: null }]), 'A (1999), B');
  assert.equal(albumLine([]), '');
  assert.equal(albumLine(undefined), '');
});

test('methodLabel names each match method', () => {
  assert.equal(methodLabel('MB_SPOTIFY_URL'), 'Matched by your Spotify link');
  assert.equal(methodLabel('WIKIDATA_P1902'), 'Matched through Wikidata');
  assert.equal(methodLabel('MB_TITLE_VERIFIED'), 'Matched by title, needs your check');
  assert.equal(methodLabel('EXISTING'), 'Already saved');
});
test('methodLabel: unknown, null and undefined do not throw', () => {
  assert.equal(methodLabel('SOMETHING_NEW'), 'Unknown method');
  assert.equal(methodLabel(null), 'Unknown method');
  assert.equal(methodLabel(undefined), 'Unknown method');
  assert.equal(methodLabel('constructor'), 'Unknown method', 'an inherited property is not a label');
});
test('confidenceLabel', () => {
  assert.equal(confidenceLabel('EXACT_ID'), 'Exact');
  assert.equal(confidenceLabel('HIGH'), 'High');
  assert.equal(confidenceLabel('MEDIUM'), 'Medium');
  assert.equal(confidenceLabel('LOW'), 'Low');
  assert.equal(confidenceLabel('CONFLICT'), 'Sources disagree');
  assert.equal(confidenceLabel('SOMETHING_NEW'), 'SOMETHING_NEW');
  assert.equal(confidenceLabel(null), '');
  assert.equal(confidenceLabel(undefined), '');
});
test('fieldLabel', () => {
  assert.equal(fieldLabel('country'), 'Country');
  assert.equal(fieldLabel('formed_year'), 'Formed (year)');
  assert.equal(fieldLabel('disbanded_year'), 'Disbanded (year)');
  assert.equal(fieldLabel('first_release_year'), 'First release (year)');
  assert.equal(fieldLabel('last_release_year'), 'Last release (year)');
  assert.equal(fieldLabel('bandcamp_url'), 'Bandcamp link');
  assert.equal(fieldLabel('mystery'), 'mystery');
  assert.equal(fieldLabel(undefined), '');
  assert.equal(fieldLabel('constructor'), 'constructor');
});
test('stateLabel covers the five match states', () => {
  assert.equal(stateLabel('none'), 'No match proposed');
  assert.equal(stateLabel('pretrusted'), 'Exact match, ready to accept');
  assert.equal(stateLabel('needs-approval'), 'Match needs your approval');
  assert.equal(stateLabel('approved'), 'Match approved');
  assert.equal(stateLabel('rejected'), 'Match rejected');
  assert.equal(stateLabel('weird'), 'weird');
  assert.equal(stateLabel(undefined), '');
});

test('fillSafeSummary: a preview says what would be filled and the promises; an applied run says what was filled', () => {
  const dry = { dryRun: true, artists: 95, applied: { country: 30, first_release_year: 90, match: 57 }, members: 340, failed: 0, remaining: 5 };
  const text = fillSafeSummary(dry);
  assert.match(text, /^Would fill 120 facts and add 340 members across 95 artists, 100 at a time\./);
  assert.match(text, /approve 57 exact matches/);
  assert.match(text, /Never replaces a value, never touches bios, notes or stance\./);
  const done = fillSafeSummary({ ...dry, dryRun: false, failed: 2 });
  assert.match(done, /^Filled 120 facts and added 340 members across 95 artists\./);
  assert.match(done, /2 artists could not be filled/);
});

test('fillSafeSummary: nothing to fill, singular wording and a missing result', () => {
  assert.equal(fillSafeSummary({ dryRun: true, artists: 0, applied: {}, members: 0, failed: 0, remaining: 0 }), 'Nothing to fill.');
  assert.equal(fillSafeSummary(null), 'Nothing to fill.');
  const one = fillSafeSummary({ dryRun: false, artists: 1, applied: { country: 1 }, members: 1, failed: 0, remaining: 0 });
  assert.match(one, /^Filled 1 fact and added 1 member across 1 artist\./);
});
