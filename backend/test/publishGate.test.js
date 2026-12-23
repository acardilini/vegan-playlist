// Sentinel ZZZSGT (no database rows: the host and the pull are stubs, the stamp lives in a temp folder).
const { test, beforeEach } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { runGate, isStampFresh, readStamp } = require('../services/publishGate');
const { buildDumpCommand } = require('../scripts/snapshotCommand');

const NOW = Date.UTC(2026, 11, 16, 12, 0, 0);
let dir; let stampPath;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zzzsgt-'));
  stampPath = path.join(dir, 'stamp.json');
});

const hostedWith = (n) => ({ query: async () => ({ rows: [{ n }] }) });
const okPull = async () => ({ imported: {}, alreadyImported: 0, dropped: 0, deleted: 0 });

test('the gate passes when the pull works and the host box is empty, and writes a fresh stamp', async () => {
  const r = await runGate({ hosted: hostedWith(0), local: {}, now: () => NOW, stampPath, pull: okPull });
  assert.strictEqual(r.ok, true);
  assert.ok(isStampFresh(readStamp(stampPath), NOW + 1000));
});

test('the gate fails and writes no stamp when a row is left on the host', async () => {
  const r = await runGate({ hosted: hostedWith(1), local: {}, now: () => NOW, stampPath, pull: okPull });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(readStamp(stampPath), null);
});

test('the gate fails closed when the pull throws or the host cannot be counted, and removes an older stamp', async () => {
  fs.writeFileSync(stampPath, JSON.stringify({ clearedAt: new Date(NOW - 1000).toISOString() }));
  const boom = async () => { throw new Error('connect ECONNREFUSED secret-host.example password=SECRETPW'); };
  const r1 = await runGate({ hosted: hostedWith(0), local: {}, now: () => NOW, stampPath, pull: boom });
  assert.strictEqual(r1.ok, false);
  assert.strictEqual(readStamp(stampPath), null, 'the old stamp is gone');
  assert.ok(!/SECRETPW|secret-host/.test(JSON.stringify(r1)), 'no error text or credential in the result');
  const badHost = { query: async () => { throw new Error('nope'); } };
  const r2 = await runGate({ hosted: badHost, local: {}, now: () => NOW, stampPath, pull: okPull });
  assert.strictEqual(r2.ok, false);
  assert.strictEqual(readStamp(stampPath), null);
});

test('a stamp is fresh for 60 minutes and never when missing, malformed or dated in the future', () => {
  const at = (ms) => ({ clearedAt: new Date(NOW - ms).toISOString() });
  assert.strictEqual(isStampFresh(at(59 * 60000), NOW), true);
  assert.strictEqual(isStampFresh(at(61 * 60000), NOW), false);
  assert.strictEqual(isStampFresh(at(-60000), NOW), false, 'future');
  for (const bad of [null, undefined, {}, { clearedAt: 'x' }, { clearedAt: 5 }, 'yes', []]) assert.strictEqual(isStampFresh(bad, NOW), false);
});

test('readStamp is null for a missing or unreadable file', () => {
  assert.strictEqual(readStamp(path.join(dir, 'none.json')), null);
  fs.writeFileSync(stampPath, '{not json');
  assert.strictEqual(readStamp(stampPath), null);
});

test('the dump excludes the suggestions table completely (structure and rows), other private tables rows only', () => {
  const cmd = buildDumpCommand({ dbName: 'vegan_playlist', user: 'postgres', outFile: 'snapshot.dump' });
  assert.ok(cmd.includes('--exclude-table=visitor_suggestions'));
  assert.ok(!cmd.includes('--exclude-table-data=visitor_suggestions'));
  // the table's id counter (a sequence) is a separate object: left in, a restore tried to create it again on the host (and a later restore would reset its value)
  assert.ok(cmd.includes('--exclude-table=visitor_suggestions_id_seq'));
  assert.ok(cmd.includes('--exclude-table-data=song_lyrics'));
  assert.ok(cmd.includes('--exclude-table-data=suggestion_reports'));
});

function runCli(stampFile) {
  return spawnSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'snapshotCommand.js'), 'db', 'u', 'out.dump'],
    { env: { ...process.env, PUBLISH_STAMP_PATH: stampFile }, encoding: 'utf8' });
}

test('the snapshot command refuses to print without a fresh gate stamp and prints with one', () => {
  const none = runCli(stampPath);
  assert.strictEqual(none.status, 1);
  assert.match(none.stderr, /publish gate/i);
  assert.ok(!none.stdout.includes('pg_dump'));

  fs.writeFileSync(stampPath, JSON.stringify({ clearedAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString() }));
  assert.strictEqual(runCli(stampPath).status, 1, 'an expired stamp is no stamp');

  fs.writeFileSync(stampPath, JSON.stringify({ clearedAt: new Date(Date.now() - 1000).toISOString() }));
  const ok = runCli(stampPath);
  assert.strictEqual(ok.status, 0);
  assert.ok(ok.stdout.startsWith('pg_dump '));
});
