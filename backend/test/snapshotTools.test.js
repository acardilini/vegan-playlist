const { test } = require('node:test');
const assert = require('node:assert');
const { buildDumpCommand } = require('../scripts/snapshotCommand');
const { findViolations } = require('../scripts/verifySnapshot');
const { PUBLIC_TABLES, PRIVATE_TABLES } = require('../database/dataBoundary');

const cmd = buildDumpCommand({ dbName: 'vegan_playlist', user: 'postgres', outFile: 'snapshot.dump' });

test('the dump command excludes the rows of every private table and of no public table', () => {
  for (const t of ['song_lyrics', 'song_audio_transcripts', 'manual_songs', 'song_submissions']) {
    assert.ok(cmd.includes(`--exclude-table-data=${t}`), `${t} rows must be excluded`);
  }
  for (const t of PRIVATE_TABLES) assert.ok(cmd.includes(`--exclude-table-data=${t}`), `${t}`);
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
  assert.deepStrictEqual(findViolations({ song_lyrics: 1, song_submissions: 3, leads: 0 }), ['song_lyrics']);
  assert.deepStrictEqual(findViolations({ song_submissions: 40 }), []);
  assert.deepStrictEqual(findViolations({}), []);
  assert.deepStrictEqual(findViolations({ song_lyrics: 0, song_audio_transcripts: 2, manual_songs: 9 }).sort(), ['manual_songs', 'song_audio_transcripts']);
});
