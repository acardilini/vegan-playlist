const { test } = require('node:test');
const assert = require('node:assert');
const { buildDumpCommand } = require('../scripts/snapshotCommand');
const { findViolations, findPrivilegeProblems, findInsertOnlyProblems, findPullRoleProblems } = require('../scripts/verifySnapshot');
const { PUBLIC_TABLES, PRIVATE_TABLES, INSERT_ONLY } = require('../database/dataBoundary');

const cmd = buildDumpCommand({ dbName: 'vegan_playlist', user: 'postgres', outFile: 'snapshot.dump' });

test('the dump command excludes the rows of every private table and of no public table', () => {
  for (const t of ['song_lyrics', 'song_audio_transcripts', 'manual_songs', 'song_submissions']) {
    assert.ok(cmd.includes(`--exclude-table-data=${t}`), `${t} rows must be excluded`);
  }
  for (const t of PRIVATE_TABLES.filter((x) => !INSERT_ONLY.includes(x))) assert.ok(cmd.includes(`--exclude-table-data=${t}`), `${t}`);
  for (const t of PUBLIC_TABLES) assert.ok(!cmd.includes(`--exclude-table-data=${t}`), `${t} must be copied`);
});

test('the dump command carries no password and names the database, user and file', () => {
  assert.ok(cmd.startsWith('pg_dump '));
  assert.ok(!/password/i.test(cmd), 'no password in the command (pg_dump asks for it)');
  for (const part of ['-d vegan_playlist', '-U postgres', 'snapshot.dump', '--no-owner', '--no-privileges']) {
    assert.ok(cmd.includes(part), part);
  }
});

test('a file name with spaces is quoted, and a bad database or user name is refused', () => {
  const spaced = buildDumpCommand({ dbName: 'db', user: 'u', outFile: 'C:\My Folder\snap.dump' });
  assert.ok(spaced.includes('"C:\My Folder\snap.dump"'));
  assert.throws(() => buildDumpCommand({ dbName: 'db; rm -rf', user: 'u', outFile: 'x' }));
  assert.throws(() => buildDumpCommand({ dbName: 'db', user: 'u && x', outFile: 'x' }));
  assert.throws(() => buildDumpCommand({ dbName: 'db', user: 'u', outFile: 'x"y' }));
});

test('findViolations names private tables, other than the submissions inbox, that hold rows', () => {
  assert.deepStrictEqual(findViolations({ song_lyrics: 1, song_submissions: 3, leads: 0 }).sort(), ['song_lyrics', 'song_submissions']);
  assert.deepStrictEqual(findViolations({ song_submissions: 40 }), ['song_submissions'], 'visitor emails must not travel either');
  assert.deepStrictEqual(findViolations({}), []);
  assert.deepStrictEqual(findViolations({ song_lyrics: 0, song_audio_transcripts: 2, manual_songs: 9 }).sort(), ['manual_songs', 'song_audio_transcripts']);
});

test('findPrivilegeProblems names every private table the web role can touch and every hidden column it can read', () => {
  const none = { tables: {}, columns: {} };
  assert.deepStrictEqual(findPrivilegeProblems(none), []);
  assert.deepStrictEqual(
    findPrivilegeProblems({ tables: { song_lyrics: true, leads: false }, columns: { 'songs.your_review': true, 'songs.inclusion_notes': false } }).sort(),
    ['songs.your_review', 'song_lyrics'].sort(),
  );
});

test('every private table and hidden column is checked, and a missing answer counts as a problem (fails closed)', () => {
  const { privilegeTargets } = require('../scripts/verifySnapshot');
  const t = privilegeTargets();
  for (const name of PRIVATE_TABLES.filter((x) => !INSERT_ONLY.includes(x))) assert.ok(t.tables.includes(name), name);
  assert.ok(t.columns.includes('songs.your_review'));
  assert.ok(t.columns.includes('artists.discography_review_notes'));
  // an answer that is missing (undefined) is not "no access"
  assert.deepStrictEqual(findPrivilegeProblems({ tables: { song_lyrics: undefined }, columns: {} }), ['song_lyrics']);
});

test('the insert-only suggestions box is not a private table that must be empty or untouchable', () => {
  const { privilegeTargets } = require('../scripts/verifySnapshot');
  assert.ok(!privilegeTargets().tables.includes('visitor_suggestions'));
  assert.deepStrictEqual(findViolations({ visitor_suggestions: 12 }), []);
  assert.ok(INSERT_ONLY.includes('visitor_suggestions'));
});

const goodBox = { exists: true, insert: true, selectId: true, selectOther: false, update: false, delete: false, truncate: false };

test('findInsertOnlyProblems accepts exactly insert + id and names the table for anything else (fails closed)', () => {
  assert.deepStrictEqual(findInsertOnlyProblems({ visitor_suggestions: goodBox }), []);
  for (const bad of [
    { exists: false }, { insert: false }, { selectId: false }, { selectOther: true },
    { update: true }, { delete: true }, { truncate: true }, { insert: undefined }, { selectOther: undefined },
  ]) {
    assert.deepStrictEqual(findInsertOnlyProblems({ visitor_suggestions: { ...goodBox, ...bad } }), ['visitor_suggestions'], JSON.stringify(bad));
  }
  assert.deepStrictEqual(findInsertOnlyProblems({}), ['visitor_suggestions'], 'no answer is a problem');
});

const noAccess = { select: false, insert: false, update: false, delete: false };
const goodPull = { exists: true, tables: { visitor_suggestions: { ...noAccess, select: true, delete: true }, songs: noAccess, song_lyrics: noAccess } };

test('findPullRoleProblems accepts select+delete on the suggestions box only and names anything more or less', () => {
  assert.deepStrictEqual(findPullRoleProblems(goodPull), []);
  assert.deepStrictEqual(findPullRoleProblems({ exists: false, tables: {} }), ['role']);
  const withTable = (name, patch) => ({ ...goodPull, tables: { ...goodPull.tables, [name]: { ...(goodPull.tables[name] || noAccess), ...patch } } });
  assert.deepStrictEqual(findPullRoleProblems(withTable('songs', { select: true })), ['songs']);
  assert.deepStrictEqual(findPullRoleProblems(withTable('song_lyrics', { delete: true })), ['song_lyrics']);
  assert.deepStrictEqual(findPullRoleProblems(withTable('visitor_suggestions', { delete: false })), ['visitor_suggestions']);
  assert.deepStrictEqual(findPullRoleProblems(withTable('visitor_suggestions', { select: undefined })), ['visitor_suggestions']);
  assert.deepStrictEqual(findPullRoleProblems(withTable('visitor_suggestions', { insert: true })), ['visitor_suggestions']);
  const missingBox = { exists: true, tables: { songs: noAccess } };
  assert.deepStrictEqual(findPullRoleProblems(missingBox), ['visitor_suggestions']);
});
