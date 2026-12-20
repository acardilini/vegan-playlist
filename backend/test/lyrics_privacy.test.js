const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

// The full-lyrics table (song_lyrics.lyrics/.translation) is LOCAL ONLY. Only admin.js
// (behind auth) may reference it. Guard against a public route ever SELECTing it.
const PUBLIC_ROUTES = ['spotify.js', 'playlists.js', 'youtube.js', 'suggestions.js', 'analytics.js', 'analysis.js', 'content.js', 'stories.js'];

test('no public route references song_lyrics', () => {
  for (const f of PUBLIC_ROUTES) {
    const src = fs.readFileSync(path.join(__dirname, '..', 'routes', f), 'utf8');
    assert.ok(!/song_lyrics/.test(src), `${f} must not reference song_lyrics`);
  }
});

test('no public route references the translation column', () => {
  for (const f of PUBLIC_ROUTES) {
    const src = fs.readFileSync(path.join(__dirname, '..', 'routes', f), 'utf8');
    assert.ok(!/\btranslation\b/.test(src), `${f} must not reference translation`);
  }
});

// The AI draft transcripts (song_audio_transcripts.transcript) are the same kind of text as lyrics: LOCAL / ADMIN ONLY.
// Only services/curation.js (the admin workbench) may read the table; no route file and no other service may mention it,
// so a public route can never select a transcript directly or through a shared service.
const ADMIN_ONLY_SERVICES = ['curation.js'];

test('only the admin curation service references song_audio_transcripts', () => {
  const dirs = ['routes', 'services', 'utils'];
  let scanned = 0;
  for (const d of dirs) {
    const dir = path.join(__dirname, '..', d);
    for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.js'))) {
      if (d === 'services' && ADMIN_ONLY_SERVICES.includes(f)) continue;
      const src = fs.readFileSync(path.join(dir, f), 'utf8');
      assert.ok(!/song_audio_transcripts/.test(src), `${d}/${f} must not reference song_audio_transcripts`);
      scanned++;
    }
  }
  assert.ok(scanned > 20, 'the scan actually covered the source files');
});

test('the admin curation service is the one place that reads it, and only behind the workbench', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'services', 'curation.js'), 'utf8');
  assert.ok(/song_audio_transcripts/.test(src), 'guard is not vacuous');
  for (const f of PUBLIC_ROUTES) {
    const route = fs.readFileSync(path.join(__dirname, '..', 'routes', f), 'utf8');
    assert.ok(!/services\/curation/.test(route), `${f} must not import the admin curation service`);
  }
});

// The Explore > Data payload is public: it must carry no lyric/transcript text and no audio samples.
test('the dataset service and its route never reference lyric text, transcripts or audio samples', () => {
  for (const f of ['services/dataset.js', 'services/words.js', 'services/world.js', 'services/worldAtlas.js', 'routes/analytics.js', 'services/stories.js', 'services/storyCohort.js', 'services/storyCharts.js', 'services/storyExamples.js', 'services/storyTargetCharts.js', 'routes/stories.js']) {
    const src = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    for (const word of ['song_lyrics', 'translation', 'song_audio_transcripts', 'audio_samples']) {
      assert.ok(!src.includes(word), `${f} must not reference ${word}`);
    }
  }
});

// ---- Security hardening (Part A): no NEW file may start reading the lyric or transcript tables ----
// Every source file under routes/, services/ and utils/ (all depths) that mentions a private text table is listed
// here with the reason it may. Adding a file to this list is a deliberate, reviewed decision: it means that file can
// read, or at least check on, text that must never reach a visitor.
const PRIVATE_TEXT_TABLES = /song_lyrics|song_audio_transcripts|manual_songs/;
const MAY_MENTION_PRIVATE_TABLES = new Map([
  ['routes/admin.js', 'admin router, behind the admin guard (the manual_songs CRUD and the curation endpoints)'],
  ['services/curation.js', 'admin workbench: the only reader of lyric text and draft transcripts (admin only)'],
  ['services/junkLyrics.js', 'maintains the junk flags and serves the admin Junk queue (text truncated to 120 chars, admin only)'],
  ['services/bandcampLyrics/index.js', 'a comment only: saves go through curation.saveLyrics'],
]);

function sourceFiles(root, dir = '') {
  const out = [];
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = dir ? `${dir}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...sourceFiles(root, rel));
    else if (entry.name.endsWith('.js')) out.push(rel);
  }
  return out;
}

test('only the listed files mention the lyric, transcript or manual-song tables', () => {
  const root = path.join(__dirname, '..');
  const files = ['routes', 'services', 'utils'].flatMap((d) => sourceFiles(root, d));
  assert.ok(files.length > 40, 'the scan covered the source tree');
  const mentioning = files.filter((f) => PRIVATE_TEXT_TABLES.test(fs.readFileSync(path.join(root, f), 'utf8')));
  const unexpected = mentioning.filter((f) => !MAY_MENTION_PRIVATE_TABLES.has(f));
  assert.deepStrictEqual(unexpected, [], `these files now mention a private text table; review them and, if justified, list them with a reason: ${unexpected.join(', ')}`);
  for (const f of MAY_MENTION_PRIVATE_TABLES.keys()) {
    assert.ok(mentioning.includes(f), `${f} is listed as allowed but no longer mentions a private table: remove it from the list`);
  }
});

// ---- Runtime: the public payloads carry no lyric, translation or transcript key at any depth ----
const FORBIDDEN_KEY = /^(lyrics|translation|transcript)$/i;
function forbiddenKeys(value, trail = '$', found = []) {
  if (Array.isArray(value)) value.forEach((v, i) => forbiddenKeys(v, `${trail}[${i}]`, found));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (FORBIDDEN_KEY.test(k)) found.push(`${trail}.${k}`);
      forbiddenKeys(v, `${trail}.${k}`, found);
    }
  }
  return found;
}

test('public song, search, analysis and artist payloads have no lyric, translation or transcript key', async () => {
  const pool = require('../database/db');
  const { createApp } = require('../app');
  let server;
  try {
    const song = (await pool.query(
      `SELECT s.id, (SELECT sa.artist_id FROM song_artists sa WHERE sa.song_id = s.id ORDER BY sa.id LIMIT 1) AS artist_id
         FROM songs s WHERE s.status = 'included' AND s.published = true
         ORDER BY EXISTS (SELECT 1 FROM song_lyric_analysis la WHERE la.song_id = s.id) DESC, s.id LIMIT 1`)).rows[0];
    assert.ok(song, 'there is a live song to test against');
    const app = createApp({ limits: { general: { max: 100000 } } });
    server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    const base = `http://127.0.0.1:${server.address().port}`;
    const paths = [
      `/api/spotify/songs/${song.id}`,
      '/api/spotify/search?limit=5',
      `/api/analysis/song/${song.id}`,
      `/api/analysis/songs/${song.id}/similar`,
      '/api/spotify/artists/search?limit=5',
      '/api/analytics/words',
      '/api/analytics/world',
    ];
    if (song.artist_id) paths.push(`/api/spotify/artists/${song.artist_id}`);
    for (const p of paths) {
      const r = await fetch(base + p);
      assert.ok(r.status === 200 || r.status === 404, `${p} answered ${r.status}`);
      if (r.status !== 200) continue;
      const found = forbiddenKeys(await r.json());
      assert.deepStrictEqual(found, [], `${p} carries ${found.join(', ')}`);
    }
  } finally {
    if (server) await new Promise((r) => server.close(r));
    await pool.end();
  }
});
