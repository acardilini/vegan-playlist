const test = require('node:test');
const assert = require('node:assert/strict');
const { rankBySimilarity } = require('../services/similarVectors');

// A stand-in for the database: song_embeddings as [[songId, vector]], answering the version check and the paged load.
function fakeDb(rows) {
  let version = 1;
  const db = {
    loads: 0,
    failNext: false,
    change(next) { rows = next; version += 1; },
    async query(sql, params) {
      await null;
      if (sql.includes('xmin')) return { rows: [{ v: `${rows.length}:${version}` }] };
      if (db.failNext) { db.failNext = false; throw new Error('down'); }
      const [after, size] = params;
      if (after === 0) db.loads += 1;
      const page = rows.filter(([id]) => id > after).sort((a, b) => a[0] - b[0]).slice(0, size);
      return { rows: page.map(([song_id, v]) => ({ song_id, v })) };
    },
  };
  return db;
}
const entry = { column: 'some_embedding', dims: 3 };
const rank = (db, id) => rankBySimilarity(db, id, entry);

test('ranks the other songs by the angle between vectors, not their length, and leaves the song itself out', async () => {
  const db = fakeDb([[1, [1, 0, 0]], [2, [0, 1, 0]], [3, [50, 10, 0]], [4, [0.1, 0, 0]], [5, [-1, 0, 0]]]);
  assert.deepEqual(await rank(db, 1), [4, 3, 2, 5]);
});

test('equal matches come in song id order', async () => {
  const db = fakeDb([[9, [1, 1, 0]], [1, [1, 1, 0]], [4, [1, 1, 0]]]);
  assert.deepEqual(await rank(db, 9), [1, 4]);
});

test('a song with no vector, or one of the wrong length, or all zeros, has no neighbours and is nobody else\'s', async () => {
  const db = fakeDb([[1, [1, 0, 0]], [2, [1, 0]], [3, [0, 0, 0]], [4, [1, 0, 0]], [5, null]]);
  assert.deepEqual(await rank(db, 1), [4]);
  assert.deepEqual(await rank(db, 2), []);
  assert.deepEqual(await rank(db, 3), []);
  assert.deepEqual(await rank(db, 5), []);
  assert.deepEqual(await rank(db, 99), []);
});

test('a catalogue bigger than one page of the load is ranked whole', async () => {
  const many = Array.from({ length: 601 }, (_, i) => [i + 1, [1, i / 1000, 0]]);
  const ranked = await rank(fakeDb(many), 1);
  assert.equal(ranked.length, 600);
  assert.equal(ranked[0], 2);
  assert.equal(ranked.at(-1), 601);
});

test('the vectors are loaded once while the table is unchanged, and again when it changes', async () => {
  const db = fakeDb([[1, [1, 0, 0]], [2, [0, 1, 0]], [3, [1, 1, 0]]]);
  assert.deepEqual(await rank(db, 1), [3, 2]);
  assert.deepEqual(await rank(db, 2), [3, 1]);
  assert.equal(db.loads, 1);
  db.change([[1, [1, 0, 0]], [2, [1, 0.1, 0]], [3, [0, 1, 0]]]);
  assert.deepEqual(await rank(db, 1), [2, 3]);
  assert.equal(db.loads, 2);
});

test('requests that arrive together share one load', async () => {
  const db = fakeDb([[1, [1, 0, 0]], [2, [0, 1, 0]]]);
  const answers = await Promise.all([rank(db, 1), rank(db, 2), rank(db, 1)]);
  assert.deepEqual(answers, [[2], [1], [2]]);
  assert.equal(db.loads, 1);
});

test('a load that fails is not remembered', async () => {
  const db = fakeDb([[1, [1, 0, 0]], [2, [0, 1, 0]]]);
  db.failNext = true;
  await assert.rejects(rank(db, 1), /down/);
  assert.deepEqual(await rank(db, 1), [2]);
});
