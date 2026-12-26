// Public smoke: proves the restricted database role (vegan_playlist_web) can serve every public route
// and cannot read lyrics, transcripts, the private notes columns or visitor emails.
//
//   cd backend && npm run smoke:public
//
// Needs WEB_DB_USER and WEB_DB_PASSWORD in backend/.env (the role is created from `node scripts/webRoleSql.js`).
// It starts the public-only app (no admin routes) on an ephemeral port, connected AS the restricted role,
// and requests each public route with real ids. It prints one line per check and never prints a credential,
// a connection error message or a response body.
const fs = require('fs');
const os = require('os');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const webUser = process.env.WEB_DB_USER;
const webPassword = process.env.WEB_DB_PASSWORD;
if (!webUser || !webPassword) {
  console.error('FAIL: WEB_DB_USER and WEB_DB_PASSWORD are not set in backend/.env (create the role first: node scripts/webRoleSql.js).');
  process.exit(1);
}

// Everything the app does from here on connects as the restricted role.
process.env.DB_USER = webUser;
process.env.DB_PASSWORD = webPassword;
const webPool = require('../database/db');
const { createApp } = require('../app');

let failures = 0;
const line = (ok, name, detail = '') => {
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

async function expectDenied(name, sql) {
  try {
    await webPool.query(sql);
    line(false, name, 'the restricted role could read it');
  } catch (e) {
    // 42501 = insufficient_privilege. Only the code is shown, never the message.
    line(e.code === '42501', name, e.code === '42501' ? 'permission denied, as intended' : `unexpected error code ${e.code}`);
  }
}

async function main() {
  // The page text is read from the database too, so serve the site's own page template as the hosted server does.
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-smoke-'));
  fs.copyFileSync(path.join(__dirname, '..', '..', 'frontend', 'index.html'), path.join(dist, 'index.html'));
  const app = createApp({ admin: false, suggestions: false, staticDir: dist });
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;

  const get = async (route) => {
    try {
      const res = await fetch(base + route);
      line(res.status >= 200 && res.status < 300, `GET ${route}`, `status ${res.status}`);
      return res.status < 300 ? res : null;
    } catch {
      line(false, `GET ${route}`, 'request failed');
      return null;
    }
  };

  // Real ids, found through the restricted role itself.
  const songRow = (await webPool.query("SELECT id FROM songs WHERE status = 'included' AND published = true ORDER BY id LIMIT 1")).rows[0];
  const artistRow = (await webPool.query('SELECT artist_id AS id FROM song_artists WHERE song_id = $1 LIMIT 1', [songRow && songRow.id])).rows[0];
  const playlistRow = (await webPool.query('SELECT id FROM playlists ORDER BY id LIMIT 1')).rows[0];
  line(Boolean(songRow), 'a live song can be found');
  if (!songRow) return finish(server);
  const songId = songRow.id;

  const routes = [
    '/api/test',
    '/api/spotify/db-stats',
    '/api/spotify/songs/featured',
    `/api/spotify/songs/${songId}`,
    '/api/spotify/search?limit=5',
    // The queries a visitor actually types and ticks: a text search and filters add columns to the SQL, and a
    // column the restricted role cannot read fails the whole query, so each kind must be exercised here.
    '/api/spotify/search?q=a&limit=5',
    '/api/spotify/search?q=50%25&limit=5',
    '/api/spotify/search?limit=5&sort_by=title&dir=asc&year_from=1990&tempo_from=60',
    '/api/spotify/browse-facets?q=a',
    // My playlist: the slim rows (songs joined to artists and the primary video) and the unpaged export.
    `/api/spotify/songs/by-ids?ids=${songId}`,
    '/api/spotify/search/export?q=a',
    '/api/spotify/search/export?genres=rock&year_from=1990',
    '/api/spotify/filter-options',
    '/api/spotify/browse-facets',
    '/api/spotify/artist-filter-options',
    '/api/spotify/artists/search?limit=5',
    '/api/playlists',
    `/api/youtube/songs/${songId}/videos`,
    `/api/youtube/songs/${songId}/video/primary`,
    '/api/analysis/facets',
    '/api/analysis/codebook',
    '/api/analysis/explore/points',
    `/api/analysis/song/${songId}`,
    `/api/analysis/songs/${songId}/similar`,
    '/api/analytics/dataset',
    '/api/analytics/words',
    '/api/content/about',
    '/api/content/text',
    '/api/stories',
  ];
  if (artistRow) routes.push(`/api/spotify/artists/${artistRow.id}`);
  else line(false, 'an artist can be found for the song');
  if (playlistRow) routes.push(`/api/playlists/${playlistRow.id}`);

  for (const r of routes) await get(r);

  const stories = await get('/api/stories');
  if (stories) {
    const list = await stories.json();
    const first = Array.isArray(list) ? list[0] : (list.stories || [])[0];
    if (first && first.slug) await get(`/api/stories/${encodeURIComponent(first.slug)}`);
  }

  // Pages for search engines. A read the role is not allowed would fall back to the plain page with 200, so the
  // text itself is what proves it.
  const pages = ['/', `/song/${songId}`, '/?targets=cows'];
  if (artistRow) pages.push(`/artist/${artistRow.id}`);
  for (const route of pages) {
    const res = await get(route);
    line(Boolean(res) && (await res.text()).includes('class="server-text"'), `${route} has its text`);
  }
  const sitemap = await get('/sitemap.xml');
  line(Boolean(sitemap) && (await sitemap.text()).includes(`/song/${songId}</loc>`), 'the sitemap lists the song');
  fs.rmSync(dist, { recursive: true, force: true });

  // The admin routes must not exist on the public app.
  const admin = await fetch(`${base}/api/admin/session`);
  line(admin.status === 404, 'GET /api/admin/session is 404 on the public app', `status ${admin.status}`);

  // With suggestions off the route does not exist and the status route says so.
  const post = await fetch(`${base}/api/suggestions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'new_song', title: 'ZZZSMOKE', artist_name: 'ZZZSMOKE artist' }),
  });
  line(post.status === 404, 'POST /api/suggestions is 404 (suggestions are off)', `status ${post.status}`);
  const status = await fetch(`${base}/api/suggestions/status`);
  const statusBody = status.status === 200 ? await status.json() : null;
  line(Boolean(statusBody) && statusBody.enabled === false, 'GET /api/suggestions/status says enabled: false', `status ${status.status}`);

  // The suggestions box: the live role may add a row and count rows (proved inside a transaction that is rolled back),
  // and nothing else.
  const box = await webPool.connect();
  try {
    await box.query('BEGIN');
    await box.query("INSERT INTO visitor_suggestions (kind, title, artist_name) VALUES ('new_song', 'ZZZSMOKE', 'ZZZSMOKE')");
    const n = (await box.query('SELECT count(*)::int AS n FROM visitor_suggestions')).rows[0].n;
    line(n >= 1, 'can add to the suggestions box and count its rows', `count ${n}`);
  } catch (e) {
    line(false, 'can add to the suggestions box and count its rows', `error code ${e.code}`);
  } finally {
    await box.query('ROLLBACK').catch(() => {});
    box.release();
  }
  await expectDenied('cannot read what visitors wrote', 'SELECT note FROM visitor_suggestions LIMIT 1');
  await expectDenied('cannot read the suggestions box in full', 'SELECT * FROM visitor_suggestions LIMIT 1');
  await expectDenied('cannot change a suggestion', "UPDATE visitor_suggestions SET note = 'x'");
  await expectDenied('cannot delete a suggestion', 'DELETE FROM visitor_suggestions');

  // What the restricted role must NOT be able to read.
  await expectDenied('cannot read song_lyrics', 'SELECT 1 FROM song_lyrics LIMIT 1');
  await expectDenied('cannot read song_audio_transcripts', 'SELECT 1 FROM song_audio_transcripts LIMIT 1');
  await expectDenied('cannot read manual_songs', 'SELECT 1 FROM manual_songs LIMIT 1');
  await expectDenied('cannot read the submissions inbox', 'SELECT 1 FROM song_submissions LIMIT 1');
  await expectDenied('cannot add to the submissions inbox', "INSERT INTO song_submissions (song_title, artist_name) VALUES ('x', 'y')");
  await expectDenied('cannot read the curator notes on songs', 'SELECT your_review FROM songs LIMIT 1');
  await expectDenied('cannot read the review notes on artists', 'SELECT discography_review_notes FROM artists LIMIT 1');
  await expectDenied('cannot change a song', "UPDATE songs SET title = title WHERE id = -1");

  return finish(server);
}

async function finish(server) {
  await new Promise((r) => server.close(r));
  await webPool.end();
  console.log(failures === 0 ? '\nPublic smoke passed.' : `\nPublic smoke FAILED: ${failures} check(s).`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch(async () => {
  // A fixed message only: a connection error text can carry host or user names.
  console.error('FAIL: the smoke could not run (is the role created and are WEB_DB_USER / WEB_DB_PASSWORD correct?).');
  try { await webPool.end(); } catch { /* already closed */ }
  process.exit(1);
});
