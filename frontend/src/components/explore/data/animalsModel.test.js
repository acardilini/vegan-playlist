import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAnimals, highlightOptions, MIN_BUBBLE, MODES, GROUP_COLOUR } from './animalsModel.js';

const labels = {
  tgt: {
    cow: 'Cows', pig: 'Pigs', dog: 'Dogs', fox: 'Foxes', bird: 'Birds',
    slaughter: 'Mass Slaughter', lab: 'Vivisection', mink: 'Minks & Furbearers', marine: 'Marine Life',
    pharma: 'Pharmaceutical Testing', nogroup: 'Mystery', misc: 'Cats and Dogs',
  },
  genres: { rock: 'Rock', punk: 'Punk', metal: 'Metal', folk: 'Folk', pop: 'Pop', other: 'Other' },
  tone: { ANGRY: 'Angry', SAD: 'Sad', CALM: 'Calm', WRY: 'Wry', ODD: 'Odd' },
  amood: { URGENT: 'Urgent', MOURN: 'Mournful', JOY: 'Joyful', DARK: 'Dark' },
  target_groups: {
    cow: { kind: 'animal', group: 'farmed' },
    pig: { kind: 'animal', group: 'farmed' },
    dog: { kind: 'animal', group: 'companion' },
    fox: { kind: 'animal', group: 'wildlife' },
    bird: { kind: 'animal', group: 'wildlife' },
    mink: { kind: 'animal', group: 'wildlife' },
    marine: { kind: 'animal', group: 'wildlife' },
    slaughter: { kind: 'industry', group: 'agri' },
    lab: { kind: 'industry', group: 'testing' },
    pharma: { kind: 'industry', group: 'testing' },
    misc: { kind: 'animal', group: 'bogus_group' },
  },
  target_group_names: {
    farmed: 'Farmed Animals', companion: 'Companion & Lab', wildlife: 'Wild & Marine',
    agri: 'Farming & Slaughter', testing: 'Lab Testing', other_ind: 'Fashion, Hunting & Captivity',
  },
};

let nextId = 1;
const song = (over = {}) => ({ id: nextId++, t: 'T', a: 'A', y: 2000, g: 'rock', hl: true, ha: true, tone: 'ANGRY', amood: [], tgt: [], ...over });
const many = (n, over) => Array.from({ length: n }, () => song(over));

test('exports the floor, modes and colour slots', () => {
  assert.equal(MIN_BUBBLE, 3);
  assert.deepEqual(MODES.animals.groupOrder, ['farmed', 'companion', 'wildlife']);
  assert.deepEqual(MODES.industries.groupOrder, ['agri', 'testing', 'other_ind']);
  assert.equal(GROUP_COLOUR.farmed, 0);
});

test('groups come from labels only: unknown code or unknown group is omitted', () => {
  const songs = [...many(3, { tgt: ['cow', 'nogroup', 'misc'] })];
  const b = buildAnimals(songs, labels, { mode: 'animals' });
  assert.deepEqual(b.bubbles.map((x) => x.code), ['cow']);
});

test('the floor of 3: two songs is omitted and counted, three is a bubble', () => {
  const two = buildAnimals(many(2, { tgt: ['cow'] }), labels, { mode: 'animals' });
  assert.equal(two.bubbles.length, 0);
  assert.equal(two.omitted, 1);
  const three = buildAnimals(many(3, { tgt: ['cow'] }), labels, { mode: 'animals' });
  assert.equal(three.bubbles.length, 1);
  assert.equal(three.omitted, 0);
});

test('a song counts once per code', () => {
  const b = buildAnimals(many(3, { tgt: ['cow', 'cow', 'pig'] }), labels, { mode: 'animals' });
  assert.equal(b.bubbles.find((x) => x.code === 'cow').n, 3);
  assert.equal(b.dotsTotal, 6);
  assert.equal(b.songsIn, 3);
});

test('only lyric-coded songs count', () => {
  const songs = [...many(3, { tgt: ['cow'], hl: false }), ...many(3, { tgt: ['pig'] })];
  const b = buildAnimals(songs, labels, { mode: 'animals' });
  assert.deepEqual(b.bubbles.map((x) => x.code), ['pig']);
  assert.equal(b.lyricSongs, 3);
});

test('mode selects the kind and falls back to animals', () => {
  const songs = [...many(3, { tgt: ['cow'] }), ...many(3, { tgt: ['slaughter'] })];
  assert.deepEqual(buildAnimals(songs, labels, { mode: 'industries' }).bubbles.map((x) => x.code), ['slaughter']);
  assert.deepEqual(buildAnimals(songs, labels, { mode: 'bogus' }).bubbles.map((x) => x.code), ['cow']);
  assert.equal(buildAnimals(songs, labels, { mode: 'bogus' }).mode, 'animals');
});

test('display order: group order, then songs descending, then code', () => {
  const songs = [
    ...many(3, { tgt: ['bird'] }), ...many(5, { tgt: ['fox'] }), ...many(3, { tgt: ['dog'] }),
    ...many(4, { tgt: ['pig'] }), ...many(3, { tgt: ['cow'] }),
  ];
  const b = buildAnimals(songs, labels, { mode: 'animals' });
  assert.deepEqual(b.bubbles.map((x) => x.code), ['pig', 'cow', 'dog', 'fox', 'bird']);
  assert.deepEqual(b.groups.map((g) => g.id), ['farmed', 'companion', 'wildlife']);
  assert.equal(b.groups[0].name, 'Farmed Animals');
  assert.equal(b.bubbles[0].groupName, 'Farmed Animals');
  assert.equal(b.bubbles[0].colourIndex, GROUP_COLOUR.farmed);
});

test('animalSongs and industrySongs are distinct lyric-coded songs', () => {
  const songs = [...many(3, { tgt: ['cow', 'slaughter'] }), song({ tgt: [] })];
  const b = buildAnimals(songs, labels, { mode: 'animals' });
  assert.equal(b.lyricSongs, 4);
  assert.equal(b.animalSongs, 3);
  assert.equal(b.industrySongs, 3);
});

test('highlight options come from the data', () => {
  const songs = [
    ...many(5, { g: 'rock', tone: 'ANGRY', amood: ['URGENT'], tgt: ['cow'] }),
    ...many(4, { g: 'punk', tone: 'SAD', amood: ['URGENT', 'MOURN'], tgt: ['cow'] }),
    ...many(3, { g: 'other', tone: 'CALM', amood: ['JOY'], tgt: ['cow'] }),
    ...many(2, { g: 'metal', tone: 'WRY', amood: ['DARK'], tgt: ['cow'] }),
    ...many(2, { g: 'folk', tone: 'ODD', tgt: ['cow'] }),
    ...many(2, { g: 'pop', tgt: ['cow'] }),
    ...many(9, { g: 'rock', tgt: [] }),
  ];
  const opts = highlightOptions(songs, labels);
  assert.equal(opts[0].id, 'none');
  assert.equal(opts[0].test, null);
  const ids = opts.map((o) => o.id);
  assert.ok(!ids.includes('g:other'));
  assert.deepEqual(ids.filter((i) => i.startsWith('g:')), ['g:rock', 'g:punk', 'g:folk', 'g:metal']);
  assert.equal(ids.filter((i) => i.startsWith('t:')).length, 4);
  assert.deepEqual(ids.filter((i) => i.startsWith('m:')), ['m:URGENT', 'm:MOURN', 'm:JOY']);
  assert.equal(opts.find((o) => o.id === 'g:rock').label, 'Rock');
  assert.equal(opts.find((o) => o.id === 'm:URGENT').test(songs[0]), true);
  assert.equal(opts.find((o) => o.id === 'm:URGENT').test(songs[songs.length - 1]), false);
});

test('a mood on a song with no audio analysis is not counted', () => {
  const songs = many(4, { ha: false, amood: ['URGENT'], tgt: ['cow'] });
  assert.ok(!highlightOptions(songs, labels).some((o) => o.id.startsWith('m:')));
});

test('highlight moves matching songs first and never changes keys', () => {
  const songs = [
    ...many(3, { g: 'rock', tgt: ['cow', 'pig'] }),
    ...many(4, { g: 'punk', tgt: ['cow'] }),
    ...many(3, { g: 'punk', tgt: ['pig'] }),
  ];
  const none = buildAnimals(songs, labels, { mode: 'animals', highlight: 'none' });
  const hl = buildAnimals(songs, labels, { mode: 'animals', highlight: 'g:rock' });
  assert.equal(hl.highlight, 'g:rock');
  for (let i = 0; i < none.bubbles.length; i += 1) {
    const a = none.bubbles[i];
    const b = hl.bubbles[i];
    assert.deepEqual([...a.entries.map((e) => e.key)].sort(), [...b.entries.map((e) => e.key)].sort());
    assert.equal(a.matched, 0);
    assert.equal(b.matched, b.songs.filter((s) => s.g === 'rock').length);
    const flags = b.entries.map((e) => e.highlighted);
    assert.deepEqual(flags, [...flags].sort((x, y) => Number(y) - Number(x)));
    assert.deepEqual(b.entries.map((e) => e.song), b.songs);
    for (const e of b.entries) assert.equal(e.highlighted, e.song.g === 'rock');
  }
  // the same song keeps its key whatever the highlight
  const keyOf = (built) => new Map(built.bubbles.flatMap((bb) => bb.entries.map((e) => [`${bb.code}/${e.song.id}`, e.key])));
  assert.deepEqual(keyOf(none), keyOf(hl));
});

test('occurrence keys: a song in two bubbles has :0 then :1', () => {
  const songs = many(3, { tgt: ['cow', 'dog'] });
  const b = buildAnimals(songs, labels, { mode: 'animals' });
  const [cow, dog] = [b.bubbles.find((x) => x.code === 'cow'), b.bubbles.find((x) => x.code === 'dog')];
  for (const s of songs) {
    assert.ok(cow.entries.some((e) => e.key === `${s.id}:0`));
    assert.ok(dog.entries.some((e) => e.key === `${s.id}:1`));
  }
  assert.equal(b.dotsTotal, 6);
  assert.equal(b.songsIn, 3);
});

test('unknown highlight falls back to none', () => {
  const b = buildAnimals(many(3, { tgt: ['cow'] }), labels, { mode: 'animals', highlight: 'g:nope' });
  assert.equal(b.highlight, 'none');
});

test('short names', () => {
  const songs = [
    ...many(3, { tgt: ['mink'] }), ...many(3, { tgt: ['marine'] }), ...many(3, { tgt: ['pharma'] }), ...many(3, { tgt: ['cow'] }),
  ];
  const a = buildAnimals(songs, labels, { mode: 'animals' });
  assert.equal(a.bubbles.find((x) => x.code === 'mink').short, 'Furbearers');
  assert.equal(a.bubbles.find((x) => x.code === 'marine').short, 'Marine');
  assert.equal(a.bubbles.find((x) => x.code === 'cow').short, 'Cows');
  const i = buildAnimals(songs, labels, { mode: 'industries' });
  assert.equal(i.bubbles.find((x) => x.code === 'pharma').short, 'Pharma Lab');
});

test('empty and malformed input never throws', () => {
  for (const [s, l] of [[[], labels], [undefined, labels], [many(4, { tgt: ['cow'] }), undefined], [many(4, { tgt: ['cow'] }), { ...labels, target_groups: undefined }], [null, null]]) {
    const b = buildAnimals(s, l, {});
    assert.deepEqual(b.bubbles, []);
    assert.equal(b.dotsTotal, 0);
    assert.equal(b.songsIn, 0);
    assert.equal(b.omitted, 0);
  }
  assert.deepEqual(highlightOptions(undefined, undefined).map((o) => o.id), ['none']);
});

test('deterministic and independent of input order', () => {
  const songs = [...many(4, { tgt: ['cow'] }), ...many(3, { tgt: ['pig', 'dog'] })];
  const a = buildAnimals(songs, labels, { mode: 'animals', highlight: 'g:rock' });
  const b = buildAnimals([...songs].reverse(), labels, { mode: 'animals', highlight: 'g:rock' });
  assert.deepEqual(a.bubbles.map((x) => [x.code, x.entries.map((e) => e.key)]), b.bubbles.map((x) => [x.code, x.entries.map((e) => e.key)]));
  assert.equal(JSON.stringify(buildAnimals(songs, labels, {})), JSON.stringify(buildAnimals(songs, labels, {}))); // options carry test functions, which JSON skips
});
