const { test, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const pool = require('../database/db');
const stories = require('../services/stories');

// Sentinel ZZZSC3. Fixtures sit in album year 1855 (no other test uses the 1850s) and every load passes `songIds`.
const P = 'ZZZSC3';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zzzsc3-'));

async function mkSong(title, albumId, published = true) {
  return (await pool.query(
    `INSERT INTO songs (title, status, published, data_source, album_id) VALUES ($1, 'included', $2, 'manual', $3) RETURNING id`,
    [`${P} ${title}`, published, albumId])).rows[0].id;
}
async function mkCoded(id, perspective, emotions) {
  await pool.query(
    `INSERT INTO song_lyric_analysis (song_id, model_used, analyzed_at, perspective, lyrical_tone, emotions, themes, topics, advocacy, tactics, moral_frames)
     VALUES ($1, 'ZZZ-model', now(), $2, NULL, $3::text[], '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb)`, [id, perspective, emotions]);
}
async function mkAudio(id, vocals, bpm) {
  await pool.query(
    `INSERT INTO song_audio_analysis (song_id, model_used, audio_status, analyzed_at, vocal_style, tempo_bpm, tempo_stability)
     VALUES ($1, 'ZZZ-model', 'OK', now(), $2::text[], $3, 'STABLE')`, [id, vocals, bpm]);
}

let seeded;
async function seed() {
  if (seeded) return seeded;
  const album = (await pool.query(
    `INSERT INTO albums (name, release_date, images, data_source) VALUES ($1, '1855-06-01', '[{"url":"https://example.test/a.jpg"}]'::jsonb, 'manual') RETURNING id`,
    [`${P} Album`])).rows[0].id;
  const ids = [];
  for (let i = 0; i < 12; i += 1) {
    const id = await mkSong(`cap-${i}`, album);
    await mkCoded(id, 'CAPTIVE_ANIMAL', i < 6 ? ['GRIEF'] : ['OUTRAGE']);
    await mkAudio(id, i < 6 ? ['CLEAN_MELODIC'] : ['HARSH_SCREAMED_GROWL'], i < 6 ? 120 : 130);
    ids.push(id);
  }
  for (let i = 0; i < 12; i += 1) {
    const id = await mkSong(`crit-${i}`, album);
    await mkCoded(id, 'CRITIC_PHILOSOPHER', ['OUTRAGE']);
    await mkAudio(id, ['HARSH_SCREAMED_GROWL'], 150);
    ids.push(id);
  }
  for (let i = 0; i < 3; i += 1) {
    const id = await mkSong(`opp-${i}`, album);
    await mkCoded(id, 'OPPRESSOR', ['GRIEF']);
    await mkAudio(id, ['CLEAN_MELODIC'], 100);
    ids.push(id);
  }
  const hidden = await mkSong('hidden', album, false);
  await mkCoded(hidden, 'CAPTIVE_ANIMAL', ['GRIEF']);
  await mkAudio(hidden, ['CLEAN_MELODIC'], 90);
  seeded = { ids, hidden, first: ids[0], all: [...ids, hidden] };
  return seeded;
}

after(async () => {
  await pool.query(`DELETE FROM songs WHERE title LIKE '${P}%'`);
  await pool.query(`DELETE FROM albums WHERE name LIKE '${P}%'`);
  fs.rmSync(dir, { recursive: true, force: true });
  await pool.end();
});

let n = 0;
async function load(body) {
  const s = await seed();
  n += 1;
  const slug = `story-${n}`;
  fs.writeFileSync(path.join(dir, `${slug}.md`), `---\ntitle: ${P} story\n---\n@opening songs=${s.first}\n\n${body}\n`);
  return stories.loadStory(pool, slug, dir, { songIds: s.all });
}
const chart = (story, variant) => story.blocks.find((b) => b.type === 'chart' && b.variant === variant);

const FULL = `Total {{n_total perspective}} songs, captive {{n_code perspective CAPTIVE_ANIMAL}} ({{pct_overall perspective CAPTIVE_ANIMAL}}), clean {{pct_in perspective CAPTIVE_ANIMAL vocal_style CLEAN_MELODIC}}, grief {{pct_in perspective CAPTIVE_ANIMAL emotions GRIEF}}, median {{median_in perspective CAPTIVE_ANIMAL tempo_bpm}}.

@chart unit-field dimension=perspective group_highlights=CAPTIVE_ANIMAL

@chart profile-shift dimension=perspective codes=CAPTIVE_ANIMAL,CRITIC_PHILOSOPHER default=CAPTIVE_ANIMAL compare=CRITIC_PHILOSOPHER

@chart contrast-mirror dimension=perspective codes=CAPTIVE_ANIMAL,OPPRESSOR compare=CRITIC_PHILOSOPHER`;

test('prose tokens and all three charts come from the same live numbers', async () => {
  const story = await load(FULL);
  const prose = story.blocks.find((b) => b.type === 'prose').markdown;
  assert.strictEqual(prose, 'Total 27 songs, captive 12 (44%), clean 50%, grief 50%, median 125.');

  const field = chart(story, 'unit-field');
  assert.strictEqual(field.total, 27);
  assert.strictEqual(field.groups.find((g) => g.code === 'CAPTIVE_ANIMAL').count, 12);

  const prof = chart(story, 'profile-shift').profiles.find((p) => p.code === 'CAPTIVE_ANIMAL');
  assert.strictEqual(prof.values.cleanPct, 50);
  assert.strictEqual(prof.values.griefPct, 50);
  assert.strictEqual(prof.values.medianBpm, 125);
  assert.strictEqual(prof.n, 12);

  const mirror = chart(story, 'contrast-mirror');
  assert.strictEqual(mirror.cards[0].n, 12);
  assert.strictEqual(mirror.cards[1].n, 3);
  assert.ok(mirror.cards[1].bars.every((b) => b.value === null), 'the 3-song pocket has no percentages');
});

test('no unpublished song and no private key reaches any payload', async () => {
  const s = await seed();
  const story = await load(FULL);
  const walk = (v, trail = '$') => {
    if (Array.isArray(v)) return v.flatMap((x, i) => walk(x, `${trail}[${i}]`));
    if (v && typeof v === 'object') {
      return Object.entries(v).flatMap(([k, x]) => (/^(lyrics|translation|transcript|evidence)$/i.test(k) ? [`${trail}.${k}`] : walk(x, `${trail}.${k}`)));
    }
    return [];
  };
  assert.deepStrictEqual(walk(story.blocks), []);
  const dotIds = chart(story, 'unit-field').dots.map((d) => d.id);
  assert.ok(!dotIds.includes(s.hidden), 'the unpublished song is not a dot');
  assert.strictEqual(dotIds.length, 27);
  for (const d of chart(story, 'unit-field').dots) {
    assert.deepStrictEqual(Object.keys(d).sort(), ['artists', 'code', 'genre', 'id', 'title', 'tone', 'vocals', 'year']);
  }
});

test('a share inside a 3-song group fails the story with BAD_TOKEN', async () => {
  await assert.rejects(load('{{pct_in perspective OPPRESSOR emotions GRIEF}}'), { code: 'BAD_TOKEN' });
  await assert.rejects(load('{{median_in perspective OPPRESSOR tempo_bpm}}'), { code: 'BAD_TOKEN' });
});

test('bad chart arguments are BAD_BLOCK, never a crash', async () => {
  const cases = [
    '@chart unit-field dimension=lyrical_tone',
    '@chart unit-field dimension=perspective group_highlights=ZZZ_FAKE',
    '@chart unit-field',
    '@chart profile-shift dimension=perspective default=CAPTIVE_ANIMAL compare=CRITIC_PHILOSOPHER',
    '@chart profile-shift dimension=perspective codes=CAPTIVE_ANIMAL default=ZZZ_FAKE compare=CRITIC_PHILOSOPHER',
    '@chart profile-shift dimension=perspective codes=CAPTIVE_ANIMAL default=CAPTIVE_ANIMAL compare=ZZZ_FAKE',
    '@chart profile-shift dimension=perspective codes=CAPTIVE_ANIMAL',
    '@chart contrast-mirror dimension=perspective codes=ZZZ_FAKE compare=CRITIC_PHILOSOPHER',
    '@chart contrast-mirror dimension=perspective codes=CAPTIVE_ANIMAL',
    '@chart contrast-mirror dimension=nope codes=CAPTIVE_ANIMAL compare=CRITIC_PHILOSOPHER',
  ];
  for (const line of cases) await assert.rejects(load(line), { code: 'BAD_BLOCK' }, line);
});

test('the existing decade charts still load beside the new ones', async () => {
  const story = await load(`@chart decade-bars dimension=perspective decade=1850 codes=CAPTIVE_ANIMAL`);
  const bars = chart(story, 'decade-bars');
  assert.strictEqual(bars.decade, 1850);
});
