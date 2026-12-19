const { test, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const pool = require('../database/db');
const stories = require('../services/stories');
const cohortFns = require('../services/storyCohort');

// Sentinel ZZZSD4. Fixtures sit in album year 1854 (the 1850s are this story's) and every load passes `songIds`, so
// the live catalogue cannot change a figure.
const P = 'ZZZSD4';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zzzsd4-'));

async function mkSong(title, albumId, published = true) {
  return (await pool.query(
    `INSERT INTO songs (title, status, published, data_source, album_id) VALUES ($1, 'included', $2, 'manual', $3) RETURNING id`,
    [`${P} ${title}`, published, albumId])).rows[0].id;
}
async function mkCoded(id, { topics, emotions = [], frames = [] }) {
  await pool.query(
    `INSERT INTO song_lyric_analysis (song_id, model_used, analyzed_at, perspective, lyrical_tone, emotions, themes, topics, advocacy, tactics, moral_frames)
     VALUES ($1, 'ZZZ-model', now(), 'STORYTELLER', NULL, $2::text[], '[]'::jsonb, $3::jsonb, '[]'::jsonb, '[]'::jsonb, $4::jsonb)`,
    [id, emotions, JSON.stringify(topics.map((code) => ({ code, evidence: 'x' }))), JSON.stringify(frames.map((code) => ({ code, evidence: 'x' })))]);
}
async function mkAudio(id, vocals) {
  await pool.query(
    `INSERT INTO song_audio_analysis (song_id, model_used, audio_status, analyzed_at, vocal_style, tempo_bpm, tempo_stability)
     VALUES ($1, 'ZZZ-model', 'OK', now(), $2::text[], 120, 'STABLE')`, [id, vocals]);
}

let seeded;
async function seed() {
  if (seeded) return seeded;
  const album = (await pool.query(
    `INSERT INTO albums (name, release_date, images, data_source) VALUES ($1, '1854-06-01', '[{"url":"https://example.test/a.jpg"}]'::jsonb, 'manual') RETURNING id`,
    [`${P} Album`])).rows[0].id;
  const ids = [];
  for (let i = 0; i < 12; i += 1) { // industry only
    const id = await mkSong(`ind-${i}`, album);
    await mkCoded(id, { topics: ['vivisection'], emotions: i < 9 ? ['OUTRAGE'] : [] });
    await mkAudio(id, i < 6 ? ['HARSH_SCREAMED_GROWL'] : ['CLEAN_MELODIC']);
    ids.push(id);
  }
  for (let i = 0; i < 4; i += 1) { // both
    const id = await mkSong(`both-${i}`, album);
    await mkCoded(id, { topics: ['cows', 'dairy_farming'] });
    ids.push(id);
  }
  const none = await mkSong('none', album);
  await mkCoded(none, { topics: ['speciesism'] });
  ids.push(none);
  seeded = { ids };
  return seeded;
}

after(async () => {
  await pool.query(`DELETE FROM songs WHERE title LIKE '${P}%'`);
  await pool.query(`DELETE FROM albums WHERE name LIKE '${P}%'`);
  await pool.end();
  fs.rmSync(dir, { recursive: true, force: true });
});

function write(slug, body) {
  fs.writeFileSync(path.join(dir, `${slug}.md`), body);
}

test('Story 2 tokens resolve through loadStory to the cohort functions\' own values', async () => {
  const { ids } = await seed();
  write('tok', [
    '---', 'title: T', '---',
    'Total {{n_total targets}}, overlap {{n_overlap}}, animal codes {{n_codes animal}}.',
    '',
    'World {{pct_world testing}} and {{pct_world agriculture}}; pair {{n_pair cows dairy_farming}}.',
    '',
    'Focus {{n_focus industry_only}} and {{n_focus both}}: outrage {{pct_focus industry_only emotions OUTRAGE}}, growls {{pct_focus industry_only vocal_style HARSH_SCREAMED_GROWL}}.',
  ].join('\n'));
  const story = await stories.loadStory(pool, 'tok', dir, { songIds: ids });
  const text = story.blocks.map((b) => b.markdown).join('\n');
  const c = await cohortFns.loadCohort(pool, { songIds: ids });
  const pct = (x) => `${Math.round(x * 100)}%`;
  assert.ok(text.includes(`Total ${cohortFns.nTotal(c, 'targets')}, overlap ${c.songs.filter((s) => s.hasLyric && s.hasAudio).length}, animal codes 22.`), text);
  assert.ok(text.includes(`World ${pct(cohortFns.worldShare(c, 'testing'))} and ${pct(cohortFns.worldShare(c, 'agriculture'))}; pair ${cohortFns.pairCount(c, 'cows', 'dairy_farming')}.`), text);
  assert.ok(text.includes(`Focus ${cohortFns.focusSongs(c, 'industry_only').length} and ${cohortFns.focusSongs(c, 'both').length}: outrage ${pct(cohortFns.shareInFocus(c, 'industry_only', 'emotions', 'OUTRAGE'))}, growls ${pct(cohortFns.shareInFocus(c, 'industry_only', 'vocal_style', 'HARSH_SCREAMED_GROWL'))}.`), text);
  assert.strictEqual(cohortFns.nTotal(c, 'targets'), 17);
  assert.strictEqual(cohortFns.focusSongs(c, 'both').length, 4);
});

test('a token on a small focus group fails the story with BAD_TOKEN, never a quoted share', async () => {
  const { ids } = await seed();
  write('small', ['---', 'title: T', '---', 'Both {{pct_focus both emotions OUTRAGE}}.'].join('\n'));
  await assert.rejects(stories.loadStory(pool, 'small', dir, { songIds: ids }), { code: 'BAD_TOKEN' });
});

test('a focus-shift block loads, and its examples skip songs another story features', async () => {
  const { ids } = await seed();
  write('fs', ['---', 'title: F', '---', '@chart focus-shift'].join('\n'));
  write('other', ['---', 'title: O', '---', '@songs', `${ids[0]} | An earlier story's song.`].join('\n'));
  const story = await stories.loadStory(pool, 'fs', dir, { songIds: ids });
  const chart = story.blocks[0];
  assert.strictEqual(chart.variant, 'focus-shift');
  assert.deepStrictEqual(chart.groups.map((g) => g.n), [0, 4, 12]);
  assert.strictEqual(chart.examples.industry_only.length, 1);
  assert.notStrictEqual(chart.examples.industry_only[0].id, ids[0], 'the other story already features ids[0]');
  const c = await cohortFns.loadCohort(pool, { songIds: ids });
  const industryIds = c.songs.filter((s) => s.focus === 'industry_only').map((s) => s.id).sort((a, b) => a - b);
  assert.strictEqual(chart.examples.industry_only[0].id, industryIds[1], 'the next-lowest fresh song is used instead');
  assert.deepStrictEqual(chart.examples.animal_only, []);
  for (const m of chart.metrics) assert.strictEqual(m.values[0], null, 'an empty group has no value');
});

test('focus-shift ignores a story that does not parse when collecting used songs', async () => {
  const { ids } = await seed();
  write('fs2', ['---', 'title: F', '---', '@chart focus-shift'].join('\n'));
  write('garbage', '---\ntitle: G\n---\n@nonsense\n');
  const story = await stories.loadStory(pool, 'fs2', dir, { songIds: ids });
  assert.strictEqual(story.blocks[0].variant, 'focus-shift');
});

test('a genre-signature block loads; a bad min_genre_n is a BAD_BLOCK', async () => {
  const { ids } = await seed();
  write('gs', ['---', 'title: G', '---', '@chart genre-signature min_genre_n=2'].join('\n'));
  const story = await stories.loadStory(pool, 'gs', dir, { songIds: ids });
  assert.strictEqual(story.blocks[0].variant, 'genre-signature');
  assert.strictEqual(story.blocks[0].minGenreN, 2);
  write('gsbad', ['---', 'title: G', '---', '@chart genre-signature min_genre_n=abc'].join('\n'));
  await assert.rejects(stories.loadStory(pool, 'gsbad', dir, { songIds: ids }), { code: 'BAD_BLOCK' });
  write('gsdefault', ['---', 'title: G', '---', '@chart genre-signature'].join('\n'));
  const d = await stories.loadStory(pool, 'gsdefault', dir, { songIds: ids });
  assert.strictEqual(d.blocks[0].minGenreN, 30);
});

test('a bipartite-flow block loads with its presets; an unknown preset is a BAD_BLOCK', async () => {
  const { ids } = await seed();
  write('bf', ['---', 'title: B', '---', '@chart bipartite-flow presets=vivisection,cows'].join('\n'));
  const story = await stories.loadStory(pool, 'bf', dir, { songIds: ids });
  const chart = story.blocks[0];
  assert.strictEqual(chart.variant, 'bipartite-flow');
  assert.deepStrictEqual(chart.presets, [{ code: 'vivisection', kind: 'industry' }, { code: 'cows', kind: 'animal' }]);
  assert.ok(chart.edges.some((e) => e.a === 'cows' && e.i === 'dairy_farming' && e.count === 4));
  write('bfbad', ['---', 'title: B', '---', '@chart bipartite-flow presets=zzz'].join('\n'));
  await assert.rejects(stories.loadStory(pool, 'bfbad', dir, { songIds: ids }), { code: 'BAD_BLOCK' });
});

test('a world-treemap block loads and its world share agrees with the {{pct_world}} token', async () => {
  const { ids } = await seed();
  write('wt', ['---', 'title: W', '---', '@chart world-treemap', '', 'Testing is {{pct_world testing}}.'].join('\n'));
  const story = await stories.loadStory(pool, 'wt', dir, { songIds: ids });
  const chart = story.blocks[0];
  assert.strictEqual(chart.variant, 'world-treemap');
  const testing = chart.kinds.industry.worlds.find((w) => w.key === 'testing');
  assert.strictEqual(`${Math.round(testing.pct)}%`, story.blocks[1].markdown.match(/\d+%/)[0]);
});
