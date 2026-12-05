const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const words = require('../services/words');
const { getParentGenre } = require('../utils/genreMapping');

// Read-only: this file never inserts into the analysis-owned word tables (no fixture sentinel needed).
after(() => pool.end());

const LEX = {
  version: '2.0',
  types: [
    { key: 'ANIMALS', label: 'Animals', color: '#9db668' },
    { key: 'HARM', label: 'Harm & Body', color: '#d47a92' },
  ],
};
const W = (word, type_key = 'ANIMALS', extra = {}) => ({
  word, type_key, tx: 0.12345678, ty: -0.5, syns: [], lexicon_version: '2.0', ...extra,
});
const S = (id, counts, extra = {}) => ({
  id, title: `T${id}`, artist_name: 'A', release_year: 2000, language: ['English'],
  catalogue_genre: 'punk', audio_genre: null, lyric_summary: 'sum', sonic_summary: null,
  words: Object.keys(counts || {}), word_counts: counts, source_kind: 'lyrics', lexicon_version: '2.0', ...extra,
});
const quiet = { log: () => {} };
const assemble = (wordRows, songRows, lexicon = LEX, opts = quiet) =>
  words.assemblePayload({ wordRows, songRows, lexicon }, opts);

test('shape and ordering', () => {
  const { payload } = assemble([W('cow'), W('cage', 'HARM')], [S(1, { cow: 3, cage: 1 }), S(2, { cow: 1 })]);
  assert.deepStrictEqual(payload.meta, { totalSongs: 2, totalWords: 2, lexiconVersion: '2.0' });
  assert.strictEqual(payload.words[0].w, 'cow');
  assert.deepStrictEqual(
    { id: payload.words[0].id, type: payload.words[0].type, n: payload.words[0].n, tx: payload.words[0].tx, ty: payload.words[0].ty },
    { id: 0, type: 'ANIMALS', n: 2, tx: 0.1235, ty: -0.5 });
  assert.strictEqual(payload.words[1].w, 'cage');
  assert.deepStrictEqual(payload.songs[0].ws, [[0, 3], [1, 1]]);
  assert.deepStrictEqual(payload.types, LEX.types);
});

test('no private fields in the payload', () => {
  const { payload } = assemble([W('cow')], [S(1, { cow: 1 }, { sonic_summary: 'x' })]);
  const text = JSON.stringify(payload);
  for (const k of ['source_kind', 'word_counts', 'top_words', 'sonic_summary', 'lyric_summary', 'catalogue_genre', 'audio_genre']) {
    assert.ok(!text.includes(k), `payload must not carry ${k}`);
  }
});

test('genre, summary and language rules', () => {
  const one = (extra) => assemble([W('cow')], [S(1, { cow: 1 }, extra)]).payload.songs[0];
  assert.strictEqual(one({}).g, getParentGenre('punk'));
  assert.strictEqual(one({ catalogue_genre: null, audio_genre: 'metal' }).g, getParentGenre('metal'));
  assert.strictEqual(one({ catalogue_genre: null, audio_genre: null }).g, null);
  assert.strictEqual(one({ lyric_summary: '  ', sonic_summary: ' sound ' }).s, 'sound');
  assert.strictEqual(one({ language: ['English', 'German'] }).lang, 'German');
  assert.strictEqual(one({ language: ['English'] }).lang, null);
  assert.strictEqual(one({ language: null }).lang, null);
  assert.strictEqual(one({ source_kind: 'translated' }).tr, true);
  assert.strictEqual(one({ source_kind: 'lyrics' }).tr, false);
});

test('a word of an unknown type is dropped and logged once', () => {
  const logs = [];
  const { payload } = assemble([W('cow'), W('x', 'MYSTERY')], [S(1, { cow: 1 }), S(2, { x: 2 })], LEX, { log: (m) => logs.push(String(m)) });
  assert.ok(!payload.words.some((w) => w.w === 'x'));
  assert.deepStrictEqual(payload.songs.map((s) => s.id), [1], 'a song whose only word was dropped is omitted');
  assert.strictEqual(logs.length, 1);
  assert.ok(logs[0].includes('MYSTERY'));
});

test('orphan words, zero-song words, synonyms and empty songs', () => {
  const { payload } = assemble(
    [W('cow', 'ANIMALS', { syns: ['lonely', 'cage'] }), W('cage', 'HARM'), W('lonely')],
    [S(1, { cow: 1, cage: 1, ghost: 4 }), S(3, {})]);
  assert.deepStrictEqual(payload.songs[0].ws.length, 2, 'the ghost word is ignored');
  assert.ok(!payload.words.some((w) => w.w === 'lonely'), 'a word with no live song is dropped');
  assert.deepStrictEqual(payload.words.find((w) => w.w === 'cow').syns, ['cage']);
  assert.strictEqual(payload.meta.totalSongs, 1, 'a song with no surviving words is not counted');
});

test('malformed counts fall back to 1', () => {
  const a = assemble([W('cow')], [S(1, null, { words: ['cow'] })]).payload.songs[0].ws;
  const b = assemble([W('cow')], [S(1, { cow: 'x' })]).payload.songs[0].ws;
  assert.deepStrictEqual(a, [[0, 1]]);
  assert.deepStrictEqual(b, [[0, 1]]);
});

test('inFlux: mixed versions between the two tables only', () => {
  assert.strictEqual(assemble([W('cow')], [S(1, { cow: 1 }, { lexicon_version: '2.1' })]).inFlux, true);
  assert.strictEqual(assemble([W('cow')], [S(1, { cow: 1 })]).inFlux, false);
  const logs = [];
  const r = assemble([W('cow')], [S(1, { cow: 1 })], { ...LEX, version: '2.1' }, { log: (m) => logs.push(m) });
  assert.strictEqual(r.inFlux, false);
  assert.ok(logs.length >= 1, 'a JSON-vs-DB version difference is logged');
});

test('empty tables give a valid empty payload', () => {
  const { payload, inFlux } = assemble([], []);
  assert.deepStrictEqual(payload.meta, { totalSongs: 0, totalWords: 0, lexiconVersion: '2.0' });
  assert.deepStrictEqual(payload.words, []);
  assert.deepStrictEqual(payload.songs, []);
  assert.strictEqual(inFlux, false);
});

function stubDb({ wordRows = [W('cow')], songRows = [S(1, { cow: 1 })], failOn = null } = {}) {
  const sqls = [];
  let released = 0;
  let connects = 0;
  const client = {
    async query(sql) {
      sqls.push(sql.trim());
      if (failOn && sql.includes(failOn)) throw new Error('boom');
      if (sql.includes('word_cloud_words')) return { rows: wordRows };
      if (sql.includes('song_word_cloud')) return { rows: songRows };
      return { rows: [] };
    },
    release() { released++; },
  };
  return { db: { connect: async () => { connects++; return client; } }, sqls, get released() { return released; }, get connects() { return connects; } };
}

test('buildWordsPayload reads both tables in one read-only snapshot', async () => {
  const s = stubDb();
  const { payload } = await words.buildWordsPayload(s.db, { lexicon: LEX, log: () => {} });
  assert.strictEqual(payload.words.length, 1);
  assert.ok(s.sqls[0].startsWith('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'));
  assert.strictEqual(s.sqls[s.sqls.length - 1], 'COMMIT');
  assert.strictEqual(s.released, 1);
});

test('buildWordsPayload rolls back, releases and rethrows when a query fails', async () => {
  const s = stubDb({ failOn: 'song_word_cloud' });
  await assert.rejects(() => words.buildWordsPayload(s.db, { lexicon: LEX, log: () => {} }), /boom/);
  assert.ok(s.sqls.includes('ROLLBACK'));
  assert.strictEqual(s.released, 1);
});

test('getWordsPayload caches for 60 s and keeps serving the last good copy when a rebuild fails', async () => {
  words._clearCache();
  const logs = [];
  const log = (m) => logs.push(String(m));
  let t = 1_000_000;
  const now = () => t;
  const good = stubDb();
  const first = await words.getWordsPayload(good.db, { now, log });
  assert.strictEqual(first.words.length, 1);
  await words.getWordsPayload(good.db, { now, log });
  assert.strictEqual(good.connects, 1, 'second call inside the TTL does not read');

  t += 61_000;
  const bad = stubDb({ failOn: 'word_cloud_words' });
  const stale = await words.getWordsPayload(bad.db, { now, log });
  assert.strictEqual(stale, first, 'the previous payload is served');
  assert.ok(logs.length >= 1);
  assert.strictEqual(bad.connects, 1);

  t += 5_000;
  await words.getWordsPayload(bad.db, { now, log });
  assert.strictEqual(bad.connects, 1, 'no retry inside 10 s');
  t += 6_000;
  await words.getWordsPayload(bad.db, { now, log });
  assert.strictEqual(bad.connects, 2, 'retries after 10 s');
});

test('a cold failure rejects; an in-flux rebuild keeps the good payload', async () => {
  words._clearCache();
  const bad = stubDb({ failOn: 'word_cloud_words' });
  await assert.rejects(() => words.getWordsPayload(bad.db, { now: () => 1, log: () => {} }), /boom/);

  words._clearCache();
  let t = 5_000_000;
  const now = () => t;
  const good = await words.getWordsPayload(stubDb().db, { now, log: () => {} });
  t += 61_000;
  const flux = stubDb({ songRows: [S(1, { cow: 1 }, { lexicon_version: '9.9' }), S(2, { cow: 1 }, { lexicon_version: '9.9' })] });
  const served = await words.getWordsPayload(flux.db, { now, log: () => {} });
  assert.strictEqual(served, good);
});

test('live word tables are readable and internally consistent (read-only)', async (t) => {
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM word_cloud_words');
  if (!rows[0].n) return t.skip('word_cloud_words is empty here');
  const { payload } = await words.buildWordsPayload(pool, { log: () => {} });
  assert.ok(payload.words.length > 0);
  assert.strictEqual(payload.meta.totalWords, payload.words.length);
  for (const song of payload.songs) {
    for (const [id] of song.ws) assert.ok(payload.words[id], `song ${song.id} references word id ${id}`);
  }
});
