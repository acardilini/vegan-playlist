const { test, before, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const { findLongEvidence, format, LIMIT } = require('../scripts/longEvidenceReport');

// Sentinel ZZZEVR: three songs (live, unpublished, live-but-older-pass) named with it.
const P = 'ZZZEVR';
let live; let unpub; let older;
const quote = (n) => 'q'.repeat(n);
const ev = (code, text) => JSON.stringify([{ code, evidence: text }]);

async function mkSong(title, published) {
  return (await pool.query(`INSERT INTO songs (title, status, published, data_source) VALUES ($1,'included',$2,'manual') RETURNING id`, [`${P} ${title}`, published])).rows[0].id;
}
async function mkPass(songId, model, at, themes) {
  await pool.query(
    `INSERT INTO song_lyric_analysis (song_id, model_used, analyzed_at, themes, topics, advocacy, tactics, moral_frames)
     VALUES ($1,$2,$3,$4::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb)`, [songId, model, at, themes]);
}
async function cleanup() {
  const ids = (await pool.query(`SELECT id FROM songs WHERE title LIKE $1`, [`${P}%`])).rows.map((r) => r.id);
  if (ids.length) {
    await pool.query(`DELETE FROM song_lyric_analysis WHERE song_id = ANY($1)`, [ids]);
    await pool.query(`DELETE FROM songs WHERE id = ANY($1)`, [ids]);
  }
}
before(async () => {
  await cleanup();
  live = await mkSong('live', true);
  unpub = await mkSong('unpublished', false);
  older = await mkSong('older pass', true);
  await mkPass(live, 'ZZZ-m', '2026-01-02', ev('A', quote(LIMIT + 1)));
  await mkPass(unpub, 'ZZZ-m', '2026-01-02', ev('B', quote(LIMIT + 50)));
  // the long quote is only in an OLDER pass; the latest pass is short, so the site no longer serves it
  await mkPass(older, 'ZZZ-m', '2026-01-01', ev('C', quote(LIMIT + 80)));
  await mkPass(older, 'ZZZ-n', '2026-02-01', ev('C', quote(LIMIT)));
});
after(async () => { await cleanup(); await pool.end(); });

test('reports only quotes over 400 characters in the latest pass of live songs', async () => {
  const mine = (await findLongEvidence(pool)).filter((r) => [live, unpub, older].includes(r.song_id));
  assert.deepStrictEqual(mine.map((r) => [r.song_id, r.dimension, r.code, Number(r.len)]), [[live, 'themes', 'A', LIMIT + 1]]);
});

test('the formatted report carries the quote text, so it belongs in a file and not on the console', async () => {
  const mine = (await findLongEvidence(pool)).filter((r) => r.song_id === live);
  const text = format(mine);
  assert.ok(text.includes(quote(LIMIT + 1)));
  assert.ok(text.includes(`${live} | themes | A | ${LIMIT + 1}`), 'the report line for the long quote is present');
});
