import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAnimals } from './animalsModel.js';
import {
  EMPTY_MESSAGE, countOf, animalsCaption, animalsTable, resolveBubble, defaultSelected, bubbleTip, dotTip, fingerprint, bubbleDrawer, clickAction, dotAction,
} from './animalsText.js';

const labels = {
  tgt: { cow: 'Cows', pig: 'Pigs', dog: 'Dogs', bird: 'Birds', slaughter: 'Mass Slaughter', lab: 'Vivisection', vivi: 'Vivisection Two', fur: 'Fur Trade' },
  genres: { rock: 'Rock', punk: 'Punk', metal: 'Metal', other: 'Other' },
  tone: { ANGRY: 'Angry', SAD: 'Sad', CALM: 'Calm', WRY: 'Wry' },
  amood: { URGENT: 'Urgent' },
  target_groups: {
    cow: { kind: 'animal', group: 'farmed' }, pig: { kind: 'animal', group: 'farmed' }, dog: { kind: 'animal', group: 'companion' }, bird: { kind: 'animal', group: 'wildlife' },
    slaughter: { kind: 'industry', group: 'agri' }, lab: { kind: 'industry', group: 'testing' }, vivi: { kind: 'industry', group: 'testing' }, fur: { kind: 'industry', group: 'other_ind' },
  },
  target_group_names: { farmed: 'Farmed Animals', companion: 'Companion & Lab', wildlife: 'Wild & Marine', agri: 'Farming & Slaughter', testing: 'Lab Testing', other_ind: 'Fashion, Hunting & Captivity' },
};

let nextId = 1;
const song = (over = {}) => ({ id: nextId++, t: 'Title', a: 'Artist', y: 1999, g: 'rock', hl: true, ha: true, tone: 'ANGRY', amood: [], tgt: [], ...over });
const many = (n, over) => Array.from({ length: n }, () => song(over));

function fixture() {
  return [
    ...many(12, { g: 'rock', tone: 'ANGRY', tgt: ['cow', 'slaughter'] }),
    ...many(6, { g: 'punk', tone: 'SAD', tgt: ['cow', 'lab'] }),
    ...many(3, { g: 'metal', tone: 'ANGRY', tgt: ['cow', 'pig'] }),
    ...many(5, { g: 'rock', tone: 'CALM', tgt: ['pig'] }),
    ...many(3, { g: 'other', tone: 'WRY', tgt: ['dog'] }),
    ...many(2, { tgt: ['bird'] }),
    ...many(4, { hl: false, tgt: ['cow'] }),
    ...many(3, { tgt: [] }),
  ];
}

const built = (opts = { mode: 'animals' }, songs = fixture()) => buildAnimals(songs, labels, opts);

test('countOf prints a percentage only from 10 songs', () => {
  assert.equal(countOf(2, 9), '2 of 9');
  assert.equal(countOf(2, 10), '2 of 10 (20%)');
  assert.equal(countOf(30, 120), '30 of 120 (25%)');
});

test('empty message', () => {
  assert.equal(EMPTY_MESSAGE, 'No subject has 3 songs yet.');
});

test('caption states the numbers, the floor and dots versus songs', () => {
  const b = built();
  const cap = animalsCaption(b);
  assert.ok(cap.startsWith(`Based on ${b.lyricSongs} lyric-coded songs; ${b.animalSongs} name an animal (`));
  assert.ok(cap.includes(`${b.industrySongs} an industry (`));
  assert.ok(cap.includes(`${b.dotsTotal} dots stand for ${b.songsIn} songs.`));
  assert.ok(cap.includes('A song that names several subjects is a dot in each'));
  assert.match(cap, /Bubbles with fewer than 3 songs are left out \(1 subject\)\./);
  const exact = `${Math.round((b.animalSongs / b.lyricSongs) * 100)}%`;
  assert.ok(cap.includes(`(${exact})`));
});

test('caption omits the dots sentence when every song is one dot, and the omitted clause when none left out', () => {
  const b = built({ mode: 'animals' }, many(5, { tgt: ['pig'] }));
  const cap = animalsCaption(b);
  assert.ok(!cap.includes('dots stand for'));
  assert.ok(!cap.includes('left out'));
});

test('caption adds a mood note only for a mood highlight', () => {
  const songs = many(6, { amood: ['URGENT'], tgt: ['cow'] });
  assert.ok(animalsCaption(buildAnimals(songs, labels, { highlight: 'm:URGENT' })).includes('measured mood'));
  assert.ok(!animalsCaption(buildAnimals(songs, labels, { highlight: 'none' })).includes('measured mood'));
});

test('caption with a single lyric-coded song and none', () => {
  assert.ok(animalsCaption(buildAnimals([song({ tgt: ['cow'] })], labels, {})).startsWith('Based on 1 lyric-coded song;'));
  assert.ok(animalsCaption(buildAnimals([], labels, {})).startsWith('Based on 0 lyric-coded songs;'));
});

test('table: head, order and the highlight column', () => {
  const plain = animalsTable(built(), labels);
  assert.deepEqual(plain.head, ['Subject', 'Group', 'Songs']);
  assert.deepEqual(plain.rows[0], ['Cows', 'Farmed Animals', '21']);
  assert.deepEqual(plain.rows.map((r) => r[0]), ['Cows', 'Pigs', 'Dogs']);
  assert.deepEqual(plain.bubbleKeys, ['cow', 'pig', 'dog']);
  const hl = built({ mode: 'animals', highlight: 'g:rock' });
  const t = animalsTable(hl, labels);
  assert.deepEqual(t.head, ['Subject', 'Group', 'Songs', 'Matches Rock']);
  assert.equal(t.rows[0][3], '12 of 21 (57%)');
  assert.equal(t.rows[2][3], '0 of 3');
});

test('table of an empty build has no rows', () => {
  const t = animalsTable(buildAnimals([], labels, {}), labels);
  assert.deepEqual(t.rows, []);
  assert.deepEqual(t.bubbleKeys, []);
});

test('resolveBubble and defaultSelected', () => {
  const b = built();
  assert.equal(resolveBubble(b, 'pig').code, 'pig');
  assert.equal(resolveBubble(b, 'nope'), null);
  assert.equal(resolveBubble(b, null), null);
  assert.equal(resolveBubble(b, '<script>'), null);
  assert.equal(defaultSelected(b), 'cow');
  assert.equal(defaultSelected(buildAnimals([], labels, {})), null);
});

test('bubble tooltip', () => {
  const b = built({ mode: 'animals', highlight: 'g:rock' });
  const tip = bubbleTip(b, b.bubbles[0]);
  assert.equal(tip.title, 'Cows (21 songs)');
  assert.deepEqual(tip.lines, ['Rock: 12 of 21 (57%)', 'Click to select.']);
  const small = built({ mode: 'animals', highlight: 'g:rock' });
  assert.deepEqual(bubbleTip(small, small.bubbles[2]).lines[0], 'Rock: 0 of 3');
  const none = built();
  assert.deepEqual(bubbleTip(none, none.bubbles[0]).lines, ['Click to select.']);
});

test('dot tooltip leaves out what is missing', () => {
  assert.deepEqual(dotTip(song({ t: 'Moo', a: 'Herd', g: 'punk', y: 2004 }), labels), { title: 'Moo — Herd', lines: ['Punk · 2004'] });
  assert.deepEqual(dotTip(song({ t: 'Moo', a: '', g: null, y: null }), labels), { title: 'Moo', lines: [] });
  assert.deepEqual(dotTip(song({ t: 'Moo', a: 'Herd', g: 'punk', y: null }), labels).lines, ['Punk']);
});

test('fingerprint: top three, other genre excluded, paired counterpart per mode', () => {
  const b = built();
  const fp = fingerprint(b, resolveBubble(b, 'cow'), labels);
  assert.equal(fp.title, 'Cows');
  assert.equal(fp.count, 21);
  assert.deepEqual(fp.genres, [{ label: 'Rock', text: '12 of 21 (57%)' }, { label: 'Punk', text: '6 of 21 (29%)' }, { label: 'Metal', text: '3 of 21 (14%)' }]);
  assert.deepEqual(fp.attitudes.map((x) => x.label), ['Angry', 'Sad']);
  assert.equal(fp.paired.heading, 'Paired industries');
  assert.deepEqual(fp.paired.items, [{ label: 'Mass Slaughter', text: '12 of 21 (57%)' }, { label: 'Vivisection', text: '6 of 21 (29%)' }]);
  const dogs = fingerprint(b, resolveBubble(b, 'dog'), labels);
  assert.deepEqual(dogs.genres, []);
  assert.deepEqual(dogs.paired.items, []);
});

test('fingerprint in industries mode pairs animals; a tie sorts by label', () => {
  const b = built({ mode: 'industries' });
  const fp = fingerprint(b, resolveBubble(b, 'slaughter'), labels);
  assert.equal(fp.paired.heading, 'Paired animals');
  assert.deepEqual(fp.paired.items.map((x) => x.label), ['Cows']);
  const tie = buildAnimals([...many(3, { tgt: ['cow', 'pig'] })], labels, { mode: 'animals' });
  const f2 = fingerprint(tie, resolveBubble(tie, 'cow'), labels);
  assert.deepEqual(f2.genres.map((x) => x.label), ['Rock']);
});

test('drawer: title, count, Browse link and note', () => {
  const b = built({ mode: 'animals', highlight: 'g:rock' });
  const d = bubbleDrawer(b, 'cow', labels);
  assert.equal(d.title, 'Cows');
  assert.equal(d.sub, '21 songs · 12 of 21 (57%) match Rock');
  assert.equal(d.songs.length, 21);
  assert.ok(d.browseHref.includes('targets=cow'));
  assert.match(d.note, /Browse counts a subject anywhere on a song/);
  assert.equal(bubbleDrawer(built(), 'cow', labels).sub, '21 songs');
  assert.equal(bubbleDrawer(built(), 'nope', labels), null);
  assert.equal(bubbleDrawer(built(), null, labels), null);
});

test('a click inside a ring selects it first; a dot opens its song only once the ring is selected', () => {
  const dot = { id: 7, laneKey: 'pig' };
  assert.deepEqual(clickAction({ kind: 'dot', dot }, 'cow'), { type: 'select', code: 'pig' });
  assert.deepEqual(clickAction({ kind: 'dot', dot }, 'pig'), { type: 'song', id: 7 });
  assert.deepEqual(clickAction({ kind: 'bubble', bubble: { code: 'dog' } }, 'cow'), { type: 'select', code: 'dog' });
  assert.deepEqual(clickAction({ kind: 'bubble', bubble: { code: 'cow' } }, 'cow'), { type: 'select', code: 'cow' });
  assert.equal(clickAction(null, 'cow'), null);
});

test('the dot tooltip says what a click will do', () => {
  const b = built();
  assert.equal(dotAction(b, 'pig', 'cow'), 'Click to select Pigs.');
  assert.equal(dotAction(b, 'pig', 'pig'), 'Click to open the song.');
});
