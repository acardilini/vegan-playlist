const { test, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const examples = require('../services/storyExamples');

// Sentinel ZZZSD2: pure tests over a temp directory of story files and hand-made songs (no database).
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zzzsd2-'));
after(() => fs.rmSync(dir, { recursive: true, force: true }));

const story = (title, opening, rows) => [
  '---', `title: ${title}`, '---',
  `@opening songs=${opening.join(',')}`, '', 'Some words.', '', '@songs', ...rows.map(([id, cap]) => `${id} | ${cap}`), '',
].join('\n');

test('usedSongIds collects the opening and @songs ids of every other story', () => {
  fs.writeFileSync(path.join(dir, 'one.md'), story('One', [1, 2], [[3, 'a caption'], [4, 'another']]));
  fs.writeFileSync(path.join(dir, 'two.md'), story('Two', [10], [[11, 'x']]));
  fs.writeFileSync(path.join(dir, 'broken.md'), '---\ntitle: B\n---\n@nonsense\n');
  const used = examples.usedSongIds(dir, 'two');
  assert.deepStrictEqual([...used].sort((a, b) => a - b), [1, 2, 3, 4]);
  const all = examples.usedSongIds(dir, 'nothing-excluded');
  assert.deepStrictEqual([...all].sort((a, b) => a - b), [1, 2, 3, 4, 10, 11]);
});

test('usedSongIds copes with a missing directory', () => {
  assert.deepStrictEqual([...examples.usedSongIds(path.join(dir, 'nope'), 'x')], []);
});

let nextId = 100;
const song = (over = {}) => ({ id: (nextId += 1), title: 'T', artists: 'A', year: 2001, genre: 'punk', ...over });

test('pickExamples honours the exclusion and the count', () => {
  const pool = [song({ id: 1 }), song({ id: 2 }), song({ id: 3 })];
  assert.deepStrictEqual(examples.pickExamples(pool, 2, new Set([1])).map((s) => s.id), [2, 3]);
  assert.deepStrictEqual(examples.pickExamples(pool, 5, new Set([1, 2, 3])), []);
  assert.strictEqual(examples.pickExamples(pool, 5, new Set()).length, 3, 'fewer when the pool is short');
  assert.deepStrictEqual(examples.pickExamples(pool, 0, new Set()), []);
});

test('pickExamples prefers a different genre, then a different artist, ties by lowest id', () => {
  const pool = [
    song({ id: 1, genre: 'punk', artists: 'X' }), song({ id: 2, genre: 'punk', artists: 'Y' }),
    song({ id: 3, genre: 'punk', artists: 'Z' }), song({ id: 4, genre: 'folk', artists: 'W' }),
  ];
  assert.deepStrictEqual(examples.pickExamples(pool, 2, new Set()).map((s) => s.id), [1, 4]);
  const sameGenre = [song({ id: 1, artists: 'X, Q' }), song({ id: 2, artists: 'X' }), song({ id: 3, artists: 'Y' })];
  assert.deepStrictEqual(examples.pickExamples(sameGenre, 2, new Set()).map((s) => s.id), [1, 3], 'a different first artist wins over a lower id');
});

test('pickExamples is stable and skips songs without a title or a year', () => {
  const pool = [song({ id: 5, title: '' }), song({ id: 6, year: null }), song({ id: 7 }), song({ id: 8, genre: 'folk' })];
  const a = examples.pickExamples(pool, 2, new Set());
  const b = examples.pickExamples([...pool].reverse(), 2, new Set());
  assert.deepStrictEqual(a.map((s) => s.id), [7, 8]);
  assert.deepStrictEqual(b.map((s) => s.id), [7, 8]);
});

test('publicExample carries exactly the public fields', () => {
  const ex = examples.publicExample({ id: 9, title: 'T', artists: 'A, B', year: 1999, genre: 'hip-hop', persp: 'X', emo: ['GRIEF'], bpm: 120 });
  assert.deepStrictEqual(Object.keys(ex).sort(), ['artists', 'genre', 'id', 'title', 'year']);
  assert.strictEqual(ex.genre, 'Hip-Hop');
  assert.strictEqual(examples.publicExample({ id: 1, title: 'T', artists: '', year: 2000, genre: null }).genre, null);
});
