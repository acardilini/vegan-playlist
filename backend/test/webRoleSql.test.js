const { test } = require('node:test');
const assert = require('node:assert');
const { buildWebRoleSql, ROLE } = require('../scripts/webRoleSql');
const { PUBLIC_TABLES, PRIVATE_TABLES, INSERT_ONLY, HIDDEN_COLUMNS } = require('../database/dataBoundary');

const sql = buildWebRoleSql();
const grants = sql.split('\n').filter((l) => /^\s*GRANT\b/i.test(l));

// Whole-word match. String.raw keeps \b a word boundary (in a plain template literal \b is a backspace character,
// which matches nothing and made the "must not appear in any GRANT" checks pass whatever the SQL said).
const mentions = (line, name) => new RegExp(String.raw`\b${name}\b`).test(line);

test('the GRANT checks can actually fail (they detect a private table and a hidden column in a grant line)', () => {
  assert.ok(mentions('GRANT SELECT ON albums, song_lyrics TO vegan_playlist_web;', 'song_lyrics'));
  assert.ok(mentions('GRANT SELECT (id, your_review) ON songs TO vegan_playlist_web;', 'your_review'));
  assert.ok(!mentions('GRANT SELECT ON song_lyric_flags TO vegan_playlist_web;', 'song_lyrics'));
});

test('the role takes its password from a psql variable and the SQL holds no literal password', () => {
  assert.ok(sql.includes(":'web_password'"));
  assert.ok(!/PASSWORD\s+'/i.test(sql), 'no quoted literal password');
  assert.strictEqual(ROLE, 'vegan_playlist_web');
});

test('every public table is readable, either by table or (songs, artists) by column', () => {
  for (const t of PUBLIC_TABLES) {
    if (HIDDEN_COLUMNS[t]) assert.ok(sql.includes(`'${t}'`), `${t} must be granted by column list`);
    else assert.ok(grants.some((g) => /GRANT SELECT ON/i.test(g) && g.includes(t)), `no SELECT grant for ${t}`);
  }
});

test('no private table is granted anything, the submissions inbox included, except the insert-only suggestions box', () => {
  for (const t of PRIVATE_TABLES.filter((x) => !INSERT_ONLY.includes(x))) {
    assert.ok(!grants.some((g) => mentions(g, t)), `${t} must not appear in any GRANT`);
    assert.ok(!sql.includes(`'${t}'`), `${t} must not be named anywhere as a grant target`);
  }
  assert.ok(!sql.includes('song_submissions'), 'the role has no access to the submissions inbox at all');
});

test('the insert-only suggestions box gets INSERT and the id column and nothing more', () => {
  for (const t of INSERT_ONLY) {
    const mine = grants.filter((g) => mentions(g, t));
    assert.deepStrictEqual(mine.sort(), [`GRANT INSERT ON ${t} TO ${ROLE};`, `GRANT SELECT (id) ON ${t} TO ${ROLE};`]);
    assert.ok(!/\b(UPDATE|DELETE|TRUNCATE|ALL)\b/i.test(mine.join(' ')));
  }
});

test('hidden columns are never granted and are excluded from the generated column lists', () => {
  for (const [table, cols] of Object.entries(HIDDEN_COLUMNS)) {
    for (const c of cols) {
      assert.ok(!grants.some((g) => mentions(g, c)), `${table}.${c} appears in a GRANT`);
      assert.ok(sql.includes(`'${c}'`), `${table}.${c} must be listed in the NOT IN exclusion`);
    }
  }
});

test('it sets a statement timeout and starts from nothing', () => {
  assert.match(sql, /ALTER ROLE vegan_playlist_web SET statement_timeout = '15s'/);
  assert.match(sql, /REVOKE ALL ON ALL TABLES IN SCHEMA public FROM vegan_playlist_web/);
  assert.match(sql, /REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM vegan_playlist_web/);
});

test('it is safe to run again: the role is created only when missing and the password is always set', () => {
  assert.match(sql, /WHERE NOT EXISTS \(SELECT 1 FROM pg_roles WHERE rolname = 'vegan_playlist_web'\)/);
  assert.match(sql, /ALTER ROLE vegan_playlist_web WITH LOGIN PASSWORD :'web_password'/);
  assert.ok(sql.includes(') \\gexec'), 'the psql meta-command that runs the generated CREATE ROLE must keep its backslash');
});

test('grants only: every grant of the full script, with no password and no role creation (for re-publishing)', () => {
  const grants = buildWebRoleSql({ grantsOnly: true });
  assert.doesNotMatch(grants, /web_password|PASSWORD|CREATE ROLE|\\gexec/);
  const statements = (sql) => sql.split('\n').filter((l) => /^(GRANT|REVOKE|DO \$\$|ALTER ROLE \S+ SET)|GRANT SELECT \(/.test(l.trim()));
  assert.ok(statements(grants).length > 3);
  assert.deepStrictEqual(statements(grants), statements(buildWebRoleSql()));
});

// A pg_restore script empties the search_path, and the role SQL may run in the same session (one transaction).
test('both forms set the search_path before their first grant or revoke', () => {
  for (const script of [buildWebRoleSql(), buildWebRoleSql({ grantsOnly: true })]) {
    const at = script.indexOf('SET search_path TO public;');
    assert.ok(at >= 0 && at < script.search(/^(REVOKE|GRANT)\b/m));
  }
});
