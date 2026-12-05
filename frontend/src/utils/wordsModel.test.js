import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIndex, matchingSongSet, activeCounts, songRelevanceScore, sortSongs, matchingSongs, orderedCardWords, statusParts,
} from './wordsModel.js';

const base = { a: 'X', g: null, tr: false, lang: null, s: '' };
const payload = {
  meta: {}, types: [],
  words: [
    { id: 0, w: 'cow', type: 'ANIMALS', n: 3, syns: ['calf'], tx: 0, ty: 0 },
    { id: 1, w: 'milk', type: 'FOOD', n: 2, syns: [], tx: 0, ty: 0 },
    { id: 2, w: 'calf', type: 'ANIMALS', n: 1, syns: [], tx: 0, ty: 0 },
    { id: 3, w: 'moon', type: 'NATURE', n: 1, syns: [], tx: 0, ty: 0 },
  ],
  songs: [
    { ...base, id: 10, t: 'B Song', y: 2001, ws: [[0, 4], [1, 1]] },
    { ...base, id: 11, t: 'A Song', y: 1999, ws: [[0, 1], [1, 5], [2, 1]] },
    { ...base, id: 12, t: 'C Song', y: null, ws: [[0, 2], [3, 1]] },
  ],
};
const idx = buildIndex(payload);

test('buildIndex derives each word\'s songs and hit counts from the songs', () => {
  const cow = idx.wordByKey.get('cow');
  assert.deepEqual([...cow.songSet].sort(), [10, 11, 12]);
  assert.equal(cow.hitMap.get(10), 4);
  assert.equal(idx.songById.get(11).t, 'A Song');
});

test('matchingSongSet ANDs the known selected words', () => {
  assert.equal(matchingSongSet([], idx), null);
  assert.deepEqual([...matchingSongSet(['cow', 'milk'], idx)].sort(), [10, 11]);
  assert.deepEqual([...matchingSongSet(['cow', 'calf'], idx)], [11]);
  assert.deepEqual([...matchingSongSet(['milk', 'ghost'], idx)].sort(), [10, 11], 'an unknown word is ignored');
  assert.equal(matchingSongSet(['ghost'], idx), null);
  assert.equal(matchingSongSet(['milk', 'moon'], idx).size, 0, 'no shared song gives an empty set, not null');
});

test('activeCounts: selected words show the match size, others their songs inside the match', () => {
  const none = activeCounts(idx, [], null);
  assert.equal(none.get('cow'), 3);
  assert.equal(none.get('calf'), 1);
  const cow = activeCounts(idx, ['cow'], matchingSongSet(['cow'], idx));
  assert.equal(cow.get('cow'), 3);
  assert.equal(cow.get('milk'), 2);
  const milk = activeCounts(idx, ['milk'], matchingSongSet(['milk'], idx));
  assert.equal(milk.get('cow'), 2);
  assert.equal(milk.get('milk'), 2);
  assert.equal(milk.get('calf'), 1);
  assert.equal(milk.get('moon'), 0);
});

test('songRelevanceScore sums the selected words\' hit counts, else counts the song\'s words', () => {
  assert.equal(songRelevanceScore(idx.songById.get(11), ['milk'], idx), 5);
  assert.equal(songRelevanceScore(idx.songById.get(10), ['milk'], idx), 1);
  assert.equal(songRelevanceScore(idx.songById.get(11), [], idx), 3);
});

test('sortSongs orders by each mode, newest ties by title, and does not mutate its input', () => {
  const ids = (mode, sel = []) => sortSongs(idx.songs, mode, sel, idx).map(s => s.id);
  assert.deepEqual(ids('newest'), [10, 11, 12]);
  assert.deepEqual(ids('oldest'), [11, 10, 12], 'a song with no year sorts last');
  assert.deepEqual(ids('title'), [11, 10, 12]);
  assert.deepEqual(ids('relevance'), [11, 10, 12]);
  assert.deepEqual(ids('relevance', ['milk']), [11, 10, 12]);
  assert.deepEqual(idx.songs.map(s => s.id), [10, 11, 12]);
});

test('matchingSongs lists every song with no selection and only matches with one', () => {
  assert.equal(matchingSongs(idx, [], 'newest').length, 3);
  assert.deepEqual(matchingSongs(idx, ['calf'], 'newest').map(s => s.id), [11]);
  assert.deepEqual(matchingSongs(idx, ['milk', 'moon'], 'newest'), []);
});

test('orderedCardWords puts the selected words first, then the song\'s own, up to the cap', () => {
  const song = idx.songById.get(11);
  assert.deepEqual(orderedCardWords(song, ['milk'], idx), ['milk', 'cow', 'calf']);
  assert.equal(orderedCardWords(song, ['milk'], idx, 2).length, 2);
});

test('statusParts describes idle, selected, and hovered states', () => {
  const idle = statusParts({ highlight: null, selected: [], matchCount: 3, activeCount: 0 });
  assert.match(idle.lead, /Move across the archipelago/);
  const sel = statusParts({ highlight: null, selected: ['cow'], matchCount: 3, activeCount: 0 });
  assert.equal(sel.mono, '3 songs');
  assert.match(sel.tail, /matching/);
  assert.equal(statusParts({ highlight: null, selected: ['cow'], matchCount: 1, activeCount: 0 }).mono, '1 song');
  const cow = idx.wordByKey.get('cow');
  const hover = statusParts({ highlight: cow, selected: ['milk'], matchCount: 2, activeCount: 2 });
  assert.equal(hover.lead, 'cow');
  assert.match(hover.mono, /\+ 2 shared/);
  assert.match(hover.tail, /linked: calf/);
  const plain = statusParts({ highlight: cow, selected: [], matchCount: 3, activeCount: 3 });
  assert.equal(plain.mono, '3 songs');
});
