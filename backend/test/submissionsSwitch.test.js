const { test, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const pool = require('../database/db');
const { createApp } = require('../app');

after(() => pool.end());

async function serve(opts) {
  const server = await new Promise((resolve) => { const s = createApp(opts).listen(0, '127.0.0.1', () => resolve(s)); });
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => server.close(r)) };
}
const post = (base) => fetch(`${base}/api/submissions/submit`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ song_title: 'x', artist_name: 'y' }),
});

test('with submissions off the route does not exist and the status says so', async () => {
  const s = await serve({ admin: false, submissions: false });
  try {
    assert.strictEqual((await post(s.base)).status, 404);
    const st = await fetch(`${s.base}/api/submissions/status`);
    assert.strictEqual(st.status, 200);
    assert.deepStrictEqual(await st.json(), { enabled: false });
  } finally { await s.close(); }
});

test('with submissions on the status says so (and it is on by default for the app factory)', async () => {
  for (const opts of [{ admin: false, submissions: true }, { admin: false }]) {
    const s = await serve(opts);
    try {
      assert.deepStrictEqual(await (await fetch(`${s.base}/api/submissions/status`)).json(), { enabled: true });
    } finally { await s.close(); }
  }
});

test('server.js turns submissions on only for SUBMISSIONS_ENABLED=true (a hosted server never sets it)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.match(src, /process\.env\.SUBMISSIONS_ENABLED === 'true'/);
});

test('the launcher turns submissions on for the local site', () => {
  const bat = fs.readFileSync(path.join(__dirname, '..', '..', 'start-vegan-playlist.bat'), 'utf8');
  assert.ok(bat.includes('SUBMISSIONS_ENABLED=true'));
});
