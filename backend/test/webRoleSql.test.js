const { test } = require('node:test');
const assert = require('node:assert');
const { buildWebRoleSql, ROLE } = require('../scripts/webRoleSql');
const { PUBLIC_TABLES, PRIVATE_TABLES, HIDDEN_COLUMNS } = require('../database/dataBoundary');

const sql = buildWebRoleSql();
const grants = sql.split('\n').filter((l) => /^\s*GRANT\b/i.test(l));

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

test('no private table is granted anything, except the submissions insert', () => {
  for (const t of PRIVATE_TABLES.filter((x) => x !== 'song_submissions')) {
    assert.ok(!grants.some((g) => new RegExp(`\b${t}\b`).test(g)), `${t} must not appear in any GRANT`);
    assert.ok(!sql.includes(`'${t}'`), `${t} must not be named anywhere as a grant target`);
  }
  const submissions = grants.filter((g) => g.includes('song_submissions'));
  assert.ok(submissions.some((g) => /GRANT INSERT ON song_submissions/i.test(g)));
  // the only thing it may read back is what INSERT ... RETURNING hands to the visitor: no email, reason or excerpt
  const select = submissions.find((g) => /GRANT SELECT \(/i.test(g));
  assert.ok(select, 'RETURNING needs a column SELECT');
  for (const secret of ['submitter_email', 'submitter_name', 'submission_reason', 'lyrics_excerpt']) {
    assert.ok(!select.includes(secret), `${secret} must not be readable`);
  }
});

test('hidden columns are never granted and are excluded from the generated column lists', () => {
  for (const [table, cols] of Object.entries(HIDDEN_COLUMNS)) {
    for (const c of cols) {
      assert.ok(!grants.some((g) => new RegExp(`\b${c}\b`).test(g)), `${table}.${c} appears in a GRANT`);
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
