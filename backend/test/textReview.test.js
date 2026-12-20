const { test, before, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { createTextReview, textHash } = require('../services/textReview');

// Fixture sentinel for this file: ZZZTXR (ids ZZZTXR-1.., key ZZZTXR.key). The service gets an INJECTED inventory and
// registry, so no test touches a real block id or a real registry key.
const inventory = (text1 = 'First line') => ({
  sections: [
    { id: 'ZZZTXR', title: 'Fixture', source: 'frontend/src/x.jsx', route: '/x', blocks: [
      { id: 'ZZZTXR-1', element: 'p', text: text1, key: null },
      { id: 'ZZZTXR-2', element: 'p', text: 'Second line', key: null },
      { id: 'ZZZTXR-3', element: 'a', text: 'Keyed line', key: 'ZZZTXR.key' },
    ] },
  ],
});
const registry = { 'ZZZTXR.key': 'Keyed line' };
const tr = createTextReview({ inventory: inventory(), registry });
const block = async (svc, id) => (await svc.list(pool)).sections[0].blocks.find((b) => b.id === id);
const rowCount = async () => Number((await pool.query(`SELECT count(*) FROM text_review WHERE text_id LIKE 'ZZZTXR%'`)).rows[0].count);
const override = async () => (await pool.query(`SELECT text FROM site_text WHERE text_key = 'ZZZTXR.key'`)).rows[0]?.text ?? null;
async function clean() {
  await pool.query(`DELETE FROM text_review WHERE text_id LIKE 'ZZZTXR%'`);
  await pool.query(`DELETE FROM site_text WHERE text_key LIKE 'ZZZTXR%'`);
}
before(clean);
after(async () => { await clean(); await pool.end(); });

test('list merges state onto the inventory with per-section counts', async () => {
  await clean();
  let s = (await tr.list(pool)).sections[0];
  assert.deepStrictEqual([s.total, s.reviewed, s.changes], [3, 0, 0]);
  assert.strictEqual(s.route, '/x');
  await tr.save(pool, 'ZZZTXR-1', { reviewed: true, decision: 'ok' });
  await tr.save(pool, 'ZZZTXR-2', { reviewed: true, decision: 'change', edit: 'Second, better' });
  s = (await tr.list(pool)).sections[0];
  assert.deepStrictEqual([s.total, s.reviewed, s.changes], [3, 2, 1]);
  const b2 = s.blocks.find((b) => b.id === 'ZZZTXR-2');
  assert.deepStrictEqual([b2.reviewed, b2.decision, b2.edit, b2.stale], [true, 'change', 'Second, better', false]);
});

test('change needs wording; ok and cut clear a stored edit; a tick without a decision is allowed', async () => {
  await clean();
  await assert.rejects(() => tr.save(pool, 'ZZZTXR-1', { reviewed: true, decision: 'change', edit: '   ' }), { code: 'BAD_INPUT' });
  assert.strictEqual(await rowCount(), 0);
  await tr.save(pool, 'ZZZTXR-1', { reviewed: true, decision: 'change', edit: 'New' });
  await tr.save(pool, 'ZZZTXR-1', { reviewed: true, decision: 'cut', edit: 'ignored' });
  assert.strictEqual((await block(tr, 'ZZZTXR-1')).edit, null);
  await tr.save(pool, 'ZZZTXR-1', { reviewed: false, decision: null });
  const b = await block(tr, 'ZZZTXR-1');
  assert.deepStrictEqual([b.reviewed, b.decision], [false, null]);
});

test('bad input is refused with a code and writes nothing', async () => {
  await clean();
  const bad = [
    ['ZZZTXR-nope', { reviewed: true, decision: 'ok' }, 'NOT_FOUND'],
    ['constructor', { reviewed: true, decision: 'ok' }, 'NOT_FOUND'],
    ['ZZZTXR-1', { reviewed: 'yes', decision: 'ok' }, 'BAD_INPUT'],
    ['ZZZTXR-1', { reviewed: true, decision: 'maybe' }, 'BAD_INPUT'],
    ['ZZZTXR-1', { reviewed: true, decision: 'change', edit: 'x'.repeat(1001) }, 'BAD_INPUT'],
    ['ZZZTXR-1', { reviewed: true, decision: 'change', edit: 42 }, 'BAD_INPUT'],
    ['ZZZTXR-1', null, 'BAD_INPUT'],
  ];
  for (const [id, body, code] of bad) await assert.rejects(() => tr.save(pool, id, body), { code }, `${id} ${JSON.stringify(body)}`);
  assert.strictEqual(await rowCount(), 0);
});

test('a review saved against different text is stale, not counted, and saving again refreshes it', async () => {
  await clean();
  await tr.save(pool, 'ZZZTXR-1', { reviewed: true, decision: 'ok' });
  const changed = createTextReview({ inventory: inventory('First line, reworded'), registry });
  let s = (await changed.list(pool)).sections[0];
  let b = s.blocks.find((x) => x.id === 'ZZZTXR-1');
  assert.deepStrictEqual([b.stale, b.reviewed], [true, false]);
  assert.strictEqual(s.reviewed, 0);
  await changed.save(pool, 'ZZZTXR-1', { reviewed: true, decision: 'ok' });
  s = (await changed.list(pool)).sections[0];
  b = s.blocks.find((x) => x.id === 'ZZZTXR-1');
  assert.deepStrictEqual([b.stale, b.reviewed, s.reviewed], [false, true, 1]);
});

test('a changing live number does not make a review stale', () => {
  assert.strictEqual(textHash('1,347 Songs 643 Artists'), textHash('1,357 Songs 643 Artists'));
  assert.notStrictEqual(textHash('Songs'), textHash('Tracks'));
});

test('a keyed block publishes its Change wording as the override and removes it otherwise', async () => {
  await clean();
  await tr.save(pool, 'ZZZTXR-3', { reviewed: true, decision: 'change', edit: 'Keyed, new' });
  assert.strictEqual(await override(), 'Keyed, new');
  assert.strictEqual((await block(tr, 'ZZZTXR-3')).live, 'Keyed, new');
  await tr.save(pool, 'ZZZTXR-3', { reviewed: true, decision: 'change', edit: 'Keyed, newer' });
  assert.strictEqual(await override(), 'Keyed, newer');
  await tr.save(pool, 'ZZZTXR-3', { reviewed: true, decision: 'ok' });
  assert.strictEqual(await override(), null);
  await tr.save(pool, 'ZZZTXR-3', { reviewed: true, decision: 'change', edit: 'Again' });
  await tr.save(pool, 'ZZZTXR-3', { reviewed: true, decision: 'cut' });
  assert.strictEqual(await override(), null);
  assert.strictEqual((await block(tr, 'ZZZTXR-3')).live, null);
});

test('a keyed Change over 500 characters is refused; an unkeyed one may be up to 1000', async () => {
  await clean();
  await assert.rejects(() => tr.save(pool, 'ZZZTXR-3', { reviewed: true, decision: 'change', edit: 'x'.repeat(501) }), { code: 'BAD_INPUT' });
  assert.strictEqual(await override(), null);
  await tr.save(pool, 'ZZZTXR-2', { reviewed: true, decision: 'change', edit: 'x'.repeat(1000) });
  assert.strictEqual((await block(tr, 'ZZZTXR-2')).edit.length, 1000);
});

test('the review row and the override change together or not at all', async () => {
  await clean();
  const failing = createTextReview({ inventory: inventory(), registry, _hooks: { beforeCommit() { throw new Error('boom'); } } });
  await assert.rejects(() => failing.save(pool, 'ZZZTXR-3', { reviewed: true, decision: 'change', edit: 'Never lands' }), /boom/);
  assert.strictEqual(await override(), null);
  assert.strictEqual(await rowCount(), 0);
});
