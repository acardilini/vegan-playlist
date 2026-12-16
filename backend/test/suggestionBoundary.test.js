// Task 1 of public suggestions: the hosted table, the local tables and the two role scripts.
// Sentinel ZZZSGV (rows are inserted inside a transaction that is rolled back).
const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { buildWebRoleSql } = require('../scripts/webRoleSql');
const { buildPullRoleSql, PULL_ROLE } = require('../scripts/pullRoleSql');

after(() => pool.end());

test('the live role may insert into visitor_suggestions and read only its id', () => {
  const sql = buildWebRoleSql();
  assert.match(sql, /GRANT INSERT ON visitor_suggestions TO vegan_playlist_web;/);
  assert.match(sql, /GRANT SELECT \(id\) ON visitor_suggestions TO vegan_playlist_web;/);
  assert.match(sql, /GRANT USAGE ON SEQUENCE/);
  assert.doesNotMatch(sql, /(UPDATE|DELETE|TRUNCATE)[^\n]*visitor_suggestions/);
  assert.doesNotMatch(sql, /GRANT SELECT ON[^\n]*visitor_suggestions/);
});

test('the pull role gets SELECT and DELETE on visitor_suggestions and nothing else', () => {
  const sql = buildPullRoleSql();
  assert.strictEqual(PULL_ROLE, 'vegan_playlist_pull');
  assert.match(sql, /:'pull_password'/);
  assert.match(sql, /REVOKE ALL ON ALL TABLES IN SCHEMA public FROM vegan_playlist_pull;/);
  const grants = sql.split('\n').filter((l) => /^\s*GRANT /i.test(l) && /ON\s/.test(l) && !/SCHEMA/.test(l));
  assert.deepStrictEqual(grants, ['GRANT SELECT, DELETE ON visitor_suggestions TO vegan_playlist_pull;']);
  assert.doesNotMatch(sql, /PASSWORD '[^:]/, 'no literal password');
});

async function rolledBack(fn) {
  const c = await pool.connect();
  try { await c.query('BEGIN'); return await fn(c); } finally { await c.query('ROLLBACK'); c.release(); }
}

test('visitor_suggestions refuses an unknown kind and an over-long note', async () => {
  await rolledBack(async (c) => {
    await c.query('SAVEPOINT a');
    await assert.rejects(c.query("INSERT INTO visitor_suggestions (kind, note) VALUES ('hack', 'ZZZSGV')"));
    await c.query('ROLLBACK TO a');
    await assert.rejects(c.query("INSERT INTO visitor_suggestions (kind, note) VALUES ('new_song', $1)", ['ZZZSGV' + 'x'.repeat(500)]));
    await c.query('ROLLBACK TO a');
    await c.query("INSERT INTO visitor_suggestions (kind, title, artist_name) VALUES ('new_song', 'ZZZSGV t', 'ZZZSGV a')");
  });
});

test('suggestion_reports holds one row per hosted id and starts pending', async () => {
  await rolledBack(async (c) => {
    await c.query("INSERT INTO suggestion_reports (hosted_id, kind, note) VALUES (987654, 'broken_link', 'ZZZSGV')");
    const { rows } = await c.query("SELECT status FROM suggestion_reports WHERE hosted_id = 987654");
    assert.strictEqual(rows[0].status, 'pending');
    await c.query('SAVEPOINT a');
    await assert.rejects(c.query("INSERT INTO suggestion_reports (hosted_id, kind) VALUES (987654, 'broken_link')"));
    await c.query('ROLLBACK TO a');
    await assert.rejects(c.query("UPDATE suggestion_reports SET status = 'applied' WHERE hosted_id = 987654"));
  });
});

test('song_submissions can remember the hosted suggestion it came from, once', async () => {
  await rolledBack(async (c) => {
    await c.query("INSERT INTO song_submissions (song_title, artist_name, hosted_suggestion_id) VALUES ('ZZZSGV', 'ZZZSGV', 987655)");
    await c.query('SAVEPOINT a');
    await assert.rejects(c.query("INSERT INTO song_submissions (song_title, artist_name, hosted_suggestion_id) VALUES ('ZZZSGV', 'ZZZSGV', 987655)"));
  });
});
