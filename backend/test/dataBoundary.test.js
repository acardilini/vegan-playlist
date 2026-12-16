const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { PUBLIC_TABLES, PRIVATE_TABLES, INSERT_ONLY, HIDDEN_COLUMNS } = require('../database/dataBoundary');

after(() => pool.end());

test('every table in the database is classified exactly once', async () => {
  const { rows } = await pool.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'");
  const real = rows.map((r) => r.table_name);
  const overlap = PUBLIC_TABLES.filter((t) => PRIVATE_TABLES.includes(t));
  assert.deepStrictEqual(overlap, [], `in both lists: ${overlap}`);
  const unclassified = real.filter((t) => !PUBLIC_TABLES.includes(t) && !PRIVATE_TABLES.includes(t));
  assert.deepStrictEqual(unclassified, [], `classify these new tables in database/dataBoundary.js: ${unclassified}`);
  const unknown = [...PUBLIC_TABLES, ...PRIVATE_TABLES].filter((t) => !real.includes(t));
  assert.deepStrictEqual(unknown, [], `listed but not in the database: ${unknown}`);
  assert.strictEqual(new Set([...PUBLIC_TABLES, ...PRIVATE_TABLES]).size, PUBLIC_TABLES.length + PRIVATE_TABLES.length, 'no duplicates');
});

test('the tables that must never leave this computer are private', () => {
  for (const t of ['song_lyrics', 'song_audio_transcripts', 'manual_songs', 'song_submissions', 'artist_enrichment_proposals']) {
    assert.ok(PRIVATE_TABLES.includes(t), `${t} must be private`);
    assert.ok(!PUBLIC_TABLES.includes(t), `${t} must not be public`);
  }
});

test('the only insert-only table is the visitor suggestions box, and it is private', () => {
  assert.deepStrictEqual(INSERT_ONLY, ['visitor_suggestions']);
  for (const t of INSERT_ONLY) assert.ok(PRIVATE_TABLES.includes(t));
  assert.ok(PRIVATE_TABLES.includes('suggestion_reports'));
});

test('every hidden column is a real column of a public table', async () => {
  for (const [table, cols] of Object.entries(HIDDEN_COLUMNS)) {
    assert.ok(PUBLIC_TABLES.includes(table), `${table} must be a public table`);
    const { rows } = await pool.query(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1", [table]);
    const real = rows.map((r) => r.column_name);
    for (const c of cols) assert.ok(real.includes(c), `${table}.${c} does not exist`);
  }
});
