import test from 'node:test';
import assert from 'node:assert/strict';
import { labelNote, bandcampSearchUrl } from './bandcampLabelNote.js';

test('a label page says how many of its releases Band check will read for the band', () => {
  const n = labelNote({ total: 41, mine: 3, noMatch: false, others: [{ artist: 'Other', count: 9 }, { artist: 'Third', count: 4 }] }, 'Stinkbrute');
  assert.equal(n.kind, 'info');
  assert.match(n.text, /Label page/);
  assert.match(n.text, /3 of its 41 releases/);
  assert.match(n.text, /credited to Stinkbrute/);
  assert.equal(n.others, 'Other (9), Third (4)');
});

test('a label page with nothing credited to the band is a warning', () => {
  const n = labelNote({ total: 12, mine: 0, noMatch: true, others: [] }, 'Stinkbrute');
  assert.equal(n.kind, 'warn');
  assert.match(n.text, /none of its 12 releases are credited to Stinkbrute/);
  assert.equal(n.others, '');
});

test('a single release is not pluralised', () => {
  assert.match(labelNote({ total: 1, mine: 1, noMatch: false, others: [] }, 'X').text, /1 of its 1 release \(/);
});

test('no label, or a malformed result, gives no note', () => {
  assert.equal(labelNote(null, 'X'), null);
  assert.equal(labelNote(undefined, 'X'), null);
  assert.equal(labelNote({}, 'X'), null);
});

test('the search link encodes the band name', () => {
  assert.equal(bandcampSearchUrl('Stinkbrute'), 'https://bandcamp.com/search?q=Stinkbrute');
  assert.equal(bandcampSearchUrl(' Wolves & Co '), 'https://bandcamp.com/search?q=Wolves%20%26%20Co');
});
