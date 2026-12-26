# Search findability implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each song, artist, genre and subject page reaches search engines with its own title, description and readable text, with a sitemap and real "not found" answers.

**Architecture:** The server that already serves the built site fills in `index.html` per address before sending it: head tags plus a short text version inside `<div id="root">`, which React replaces on start. All wording lives in one JSON file read by server and app. Any failure sends today's plain page.

**Tech Stack:** Express, PostgreSQL (`pg`), React + React Router (Vite), `node:test`. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-26-search-findability-design.md`

## Global Constraints

- Branch `session-seo`. Never stage `backend/data/world_hex_atlas.json` or the curator's uncommitted story edits; `git add` explicit paths only.
- Only live songs (`status='included' AND published=true`), only artists with a live song, only public columns. Never lyrics, `lyrics_highlights`, lyric evidence quotes or transcripts.
- A failure or a slow database sends the plain page with 200: never 404, 500 or `noindex` because of it. Timeout 2000 ms.
- Every database string is HTML-escaped; JSON-LD writes `<` as `\u003c`; replacements into HTML use replacer functions, never replacement strings.
- Logs: `err.code || 'error'` only, never a message or SQL.
- Canonical origin is the one in `index.html`'s `og:url` (`https://veganplaylist.org`). `og:url` itself keeps the requested address, as today.
- Commit messages end `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.
- Test fixtures use sentinels `ZZZSEO` (Task 4) and `ZZZSEP` (Task 6).

## Review Focus

- A title or biography containing `$&`, `"` or `</script>` breaks the page (test in Task 3).
- A database that is slow rather than broken holds up every page (test in Task 5).
- A filtered address such as `/?parent_genres=punk&page=2` claims to be the punk page (test in Task 1).
- A song with no artist, genre, year or summary prints blanks or "null" (test in Task 3).
- The app overwrites the server's title on first load, so Google reads the generic one (test in Task 2).

---

### Task 1: Wording and path rules

**Files:** Create `backend/data/page_words.json`, `backend/utils/pageWords.js`, `backend/test/pageWords.test.js`

**Produces** (CommonJS, pure, requires only JSON):
- `words` (the parsed JSON)
- `documentTitle(pathname, search) -> string`; `songTitle(title, artistNames[])`; `artistTitle(name)`; `storyTitle(title)`
- `listPageOf(search: string|URLSearchParams) -> {kind:'genre'|'subject', value} | null`
- `classifyPath(pathname) -> {type:'home'|'page'|'song'|'artist'|'story'|'redirect'|'unknown', path, id?, slug?}` (`path` has no trailing slash, except `/`; `id` is the raw segment)

`page_words.json` keys and exact copy:

```json
{
  "site": "The Vegan Playlist",
  "home": { "title": "The Vegan Playlist - songs about animals, veganism and animal liberation",
            "description": "A searchable database of {songs} songs about animals, veganism and animal liberation by {artists} artists." },
  "song": { "title": "{title} - {artists} - The Vegan Playlist",
            "description": "{title} by {artists}, {genre}. A song on The Vegan Playlist.",
            "noGenre": "{title} by {artists}. A song on The Vegan Playlist." },
  "artist": { "title": "{name} - songs about animals - The Vegan Playlist", "description": "{count} by {name} on The Vegan Playlist." },
  "genre": { "title": "Vegan and animal rights {genre} songs - The Vegan Playlist", "heading": "Vegan and animal rights {genre} songs",
             "description": "{count} {genre} songs about animals, veganism and animal liberation." },
  "subject": { "title": "Songs about {subject} - The Vegan Playlist", "heading": "Songs about {subject}",
               "description": "{count} songs that mention {subject}, on The Vegan Playlist." },
  "story": { "description": "A data story from The Vegan Playlist." },
  "notFound": "Page not found",
  "listMinimum": 10,
  "genresWithoutPage": ["other"],
  "subjects": { "cows": "cows", "fur_trade": "the fur trade", "...": "..." },
  "redirects": ["/playlists", "/submit", "/dashboard", "/explore/data/stories", "/explore/data/arguments"],
  "pages": { "/artists": { "name": "Artists", "description": "..." } }
}
```

- `subjects`: every `taxonomy.targets` id in groups `mammals, birds, companions, marine_mammals, marine_fish, terrestrial_wildlife, agriculture, testing, entertainment, materials, environment`, plus `speciesism`. Phrase = the label in lower case, except `fur_trade` "the fur trade" and `leather_trade` "the leather trade".
- `redirects` also covers `/explore/data/stories/:slug`.
- `pages`: every entry of the `STATIC` map in `frontend/src/utils/pageTitles.js` except `/`, names unchanged, with these descriptions; `/search` and `/my-playlist` also get `"noindex": true`:

| Path | Description |
|---|---|
| `/artists` | Every artist on The Vegan Playlist. Filter by genre, active years and country. |
| `/search` | Search the songs on The Vegan Playlist. |
| `/my-playlist` | Your own list of songs from The Vegan Playlist. |
| `/suggest` | Suggest a song for The Vegan Playlist, or tell us about a mistake. |
| `/about` | Why The Vegan Playlist exists and what goes on it. |
| `/about/analysis` | How the songs are analysed, and which parts use AI. |
| `/about/reference` | Every term used to describe the songs, with its definition. |
| `/accessibility` | The accessibility of The Vegan Playlist. |
| `/explore` | Ways to explore the songs: a map, words, the world, data and stories. |
| `/explore/map` | A map of songs, placed by how alike they are. |
| `/explore/words` | Find songs by combining words from their lyrics. |
| `/explore/world` | Where the artists on The Vegan Playlist come from. |
| `/explore/stories` | Data stories about songs for animals. |
| `/explore/data` | Charts of what the songs say and how they sound. |
| `/explore/data/over-time` | How the songs have changed over the decades. |
| `/explore/data/sound` | Tempo and loudness across genres and voices. |
| `/explore/data/punchcard` | Which sounds carry which messages. |
| `/explore/data/animals` | Which animals and industries the songs talk about. |
| `/explore/data/voices` | Who is speaking in the songs. |
| `/explore/data/themes` | Which ideas travel together in the songs. |

`documentTitle`: `/` gives the list title when `listPageOf` matches, else the home title; a listed page gives `{name} - {site}`; song, artist and story paths give `Song|Artist|Story - {site}`; `/admin` and below give `Admin - {site}`; redirects give `{site}`; anything else `{notFound} - {site}`.

- [ ] **Step 1: Write the failing test**

```js
const { test } = require('node:test');
const assert = require('node:assert');
const w = require('../utils/pageWords');
const taxonomy = require('../data/taxonomy.json');

test('titles', () => {
  assert.equal(w.documentTitle('/', ''), 'The Vegan Playlist - songs about animals, veganism and animal liberation');
  assert.equal(w.documentTitle('/', '?parent_genres=punk'), 'Vegan and animal rights punk songs - The Vegan Playlist');
  assert.equal(w.documentTitle('/', '?targets=fur_trade'), 'Songs about the fur trade - The Vegan Playlist');
  assert.equal(w.documentTitle('/artists', ''), 'Artists - The Vegan Playlist');
  assert.equal(w.documentTitle('/nowhere', ''), 'Page not found - The Vegan Playlist');
  assert.equal(w.songTitle('I Broke The Law', ['Joy Askew']), 'I Broke The Law - Joy Askew - The Vegan Playlist');
  assert.equal(w.songTitle('X', ['A', 'B']), 'X - A, B - The Vegan Playlist');
  assert.equal(w.songTitle('X', []), 'X - The Vegan Playlist');
  assert.equal(w.artistTitle('Sect'), 'Sect - songs about animals - The Vegan Playlist');
  assert.equal(w.storyTitle('Who gets named?'), 'Who gets named? - The Vegan Playlist');
});

test('a list page is exactly one known filter', () => {
  assert.deepEqual(w.listPageOf('?parent_genres=punk'), { kind: 'genre', value: 'punk' });
  assert.deepEqual(w.listPageOf('?targets=cows'), { kind: 'subject', value: 'cows' });
  for (const q of ['', '?parent_genres=punk&page=2', '?parent_genres=punk&parent_genres=metal', '?parent_genres=other',
    '?parent_genres=polka', '?targets=apathy', '?targets=constructor', '?genres=punk', '?q=punk']) {
    assert.equal(w.listPageOf(q), null, q);
  }
});

test('paths', () => {
  const type = (p) => w.classifyPath(p).type;
  assert.deepEqual(w.classifyPath('/song/12/'), { type: 'song', path: '/song/12', id: '12' });
  assert.deepEqual(w.classifyPath('/explore/stories/who-gets-named'), { type: 'story', path: '/explore/stories/who-gets-named', slug: 'who-gets-named' });
  assert.equal(type('/'), 'home');
  assert.equal(type('/artist/7'), 'artist');
  for (const p of ['/artists', '/about/reference', '/explore/data/animals']) assert.equal(type(p), 'page', p);
  for (const p of ['/playlists', '/dashboard', '/explore/data/stories/x']) assert.equal(type(p), 'redirect', p);
  for (const p of ['/nope', '/admin', '/admin/songs', '/song', '/song/1/2', '/explore/zzz', '/constructor']) assert.equal(type(p), 'unknown', p);
});

test('every species and every chosen industry has a phrase', () => {
  const groups = ['mammals', 'birds', 'companions', 'marine_mammals', 'marine_fish', 'terrestrial_wildlife',
    'agriculture', 'testing', 'entertainment', 'materials', 'environment'];
  const want = taxonomy.targets.filter((t) => groups.includes(t.group) || t.id === 'speciesism').map((t) => t.id).sort();
  assert.deepEqual(Object.keys(w.words.subjects).sort(), want);
});
```

- [ ] **Step 2:** Run `cd backend && node --test test/pageWords.test.js`. Expected: FAIL, cannot find `../utils/pageWords`.
- [ ] **Step 3:** Write the JSON and `pageWords.js`. Genre values are the parent keys of `data/genre_hierarchy.json`; look up visitor strings with `Object.hasOwn`.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat: page wording and path rules`.

---

### Task 2: The app uses the same titles, and gets a "Page not found" page

**Files:**
- Modify `frontend/src/utils/pageTitles.js` and its test, `frontend/src/components/useDocumentTitle.js`, `frontend/src/App.jsx`, `frontend/src/pages/SongDetailPage.jsx`, `frontend/src/components/ArtistDetailPage.jsx`, `frontend/src/pages/StoryPage.jsx`
- Create `frontend/src/utils/siteTitles.js`, `frontend/src/pages/NotFoundPage.jsx`, `frontend/src/utils/routeCoverage.test.js`
- Modify `backend/routes/spotify.js` (`GET /songs/:id`); create `backend/test/songArtistOrder.test.js`

**Interfaces:**
- Consumes: Task 1's JSON and rules.
- Produces: `createTitles(words, genreParents) -> { documentTitle, songTitle, artistTitle, storyTitle, listPageOf, isDynamic(pathname) }`; `fullTitle(name)` stays exported. `siteTitles.js` imports the two JSON files (Vite import, so no test imports it) and exports `titles = createTitles(...)`. `useDocumentTitle(fullTitleOrNull)` now takes the whole title.

- [ ] **Step 1: Failing tests.** Replace `pageTitles.test.js` (keeping the `fullTitle` assertions):

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createTitles } from './pageTitles.js';

const server = createRequire(import.meta.url)('../../../backend/utils/pageWords.js');
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const app = createTitles(read('../../../backend/data/page_words.json'), Object.keys(read('../../../backend/data/genre_hierarchy.json')));

test('the app and the server give every address the same title', () => {
  for (const [p, q] of [['/', ''], ['/', '?parent_genres=punk'], ['/', '?targets=cows'], ['/', '?targets=cows&page=2'],
    ['/artists', ''], ['/explore/data/sound', ''], ['/song/1', ''], ['/admin', ''], ['/nowhere', '']]) {
    assert.equal(app.documentTitle(p, q), server.documentTitle(p, q), p + q);
  }
  assert.equal(app.songTitle('T', ['A', 'B']), server.songTitle('T', ['A', 'B']));
  assert.equal(app.artistTitle('A'), server.artistTitle('A'));
  assert.equal(app.storyTitle('S'), server.storyTitle('S'));
});

test('pages that load a record are dynamic, so their first title is left as the server sent it', () => {
  for (const p of ['/song/12', '/artist/7/', '/explore/stories/x']) assert.equal(app.isDynamic(p), true, p);
  for (const p of ['/', '/artists', '/explore/stories']) assert.equal(app.isDynamic(p), false, p);
});
```

`routeCoverage.test.js`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const server = createRequire(import.meta.url)('../../../backend/utils/pageWords.js');

// Full paths of every <Route> in App.jsx, joining nested ones.
function routePaths(src) {
  const out = [], stack = [];
  for (let i = 0; i < src.length; i++) {
    if (src.startsWith('</Route>', i)) { stack.pop(); continue; }
    if (!/^<Route[\s/>]/.test(src.slice(i, i + 7))) continue;
    let depth = 0, j = i + 6;
    for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}') depth--; else if (src[j] === '>' && !depth) break; }
    const tag = src.slice(i, j + 1);
    const path = /\spath="([^"]*)"/.exec(tag)?.[1];
    const parent = stack.at(-1) ?? '';
    const full = path === undefined ? parent : path.startsWith('/') ? path : `${parent}/${path}`;
    if (path !== undefined) out.push(full);
    if (!tag.endsWith('/>')) stack.push(full);
    i = j;
  }
  return out;
}

test('the server knows every public page the app has', () => {
  const paths = routePaths(readFileSync(new URL('../App.jsx', import.meta.url), 'utf8'))
    .filter((p) => !p.startsWith('/admin') && !p.includes('*'))
    .map((p) => p.replace(/:\w+/g, '1'));
  assert.ok(paths.includes('/explore/data/over-time') && paths.includes('/about/reference'), paths.join(' '));
  assert.deepEqual(paths.filter((p) => server.classifyPath(p).type === 'unknown'), []);
});

test('there is a top-level page for unknown addresses', () => {
  assert.match(readFileSync(new URL('../App.jsx', import.meta.url), 'utf8'), /<Route path="\*" element=\{<NotFoundPage \/>\}/);
});
```

`backend/test/songArtistOrder.test.js` (sentinel `ZZZSEQ`, fixture and server pattern of `test/songsByIds.test.js`): a live song linked first to artist `ZZZSEQ Zed`, created second, then to `ZZZSEQ Alpha`, created first; `GET /api/spotify/songs/:id` gives `artists.map(a => a.name)` equal to `['ZZZSEQ Zed', 'ZZZSEQ Alpha']` (link order, not id order).

- [ ] **Step 2:** Run `cd frontend && node --test src/utils/pageTitles.test.js src/utils/routeCoverage.test.js` and `cd backend && node --test test/songArtistOrder.test.js`. Expected: FAIL (`createTitles` missing; no `NotFoundPage` route; artists in id order).
- [ ] **Step 3:** In `spotify.js` replace `ARRAY_AGG(DISTINCT jsonb_build_object(...))` in that route with `ARRAY_AGG(jsonb_build_object(...) ORDER BY sa.id)` (`song_artists` is unique on song and artist).
- [ ] **Step 4:** Write `createTitles` and `siteTitles.js`. In `App.jsx`, so the server's title survives the first load of a record page:

```js
const { pathname, search } = useLocation();
const [landed] = useState(pathname);
const [moved, setMoved] = useState(false);
if (!moved && pathname !== landed) setMoved(true);
useDocumentTitle(!moved && titles.isDynamic(pathname) ? null : titles.documentTitle(pathname, search));
```

Song page passes `titles.songTitle(song.title, names)` once loaded (`song.artists` may be one object or an array); artist and story pages likewise; `null` while loading.
- [ ] **Step 5:** `NotFoundPage.jsx`: `<h1>Page not found</h1>`, "There's nothing at this address.", a `Link` to `/` reading "Go to the home page"; add the top-level `*` route last among the public routes.
- [ ] **Step 6:** Run the Step 2 commands, then `node --test` and `npm run lint` in `frontend`. Expected: PASS, lint 0 errors.
- [ ] **Step 7:** Commit `feat: matching page titles and a not-found page`.

---

### Task 3: Filling in the page (pure)

**Files:** Create `backend/services/pageHtml.js`, `backend/test/pageHtml.test.js`

**Produces:**
- `render(indexHtml, meta) -> string`, `meta = {title, description?, canonical?, noindex?, jsonLd?, body?}`: replaces `<title>`, `meta name="description"`, `og:title`, `og:description`; inserts canonical link, `<meta name="robots" content="noindex">` and `<script type="application/ld+json">` before `</head>`; puts `body` inside `<div id="root">`.
- `songBody(song)`, `artistBody(artist)`, `listBody({heading, intro, songs})`, `homeBody({intro, genres:[{value,label}], subjects:[{value,label}]})` -> one `<div class="server-text">…</div>`. Shapes are Task 4's, plus `song.genrePage` and `subject.hasPage`, which Task 5 sets.

Body content: `songBody` = `h1` title; "by" artist links (`/artist/:id`); "year · genre · album"; summary; "About:" subjects, linked to `/?targets=<code>` when `hasPage`; links "More by {first artist}" and, when `song.genrePage`, "More {genrePage} songs" (`/?parent_genres=`). `artistBody` = `h1`, facts line, genres, bio, notes, every song linked with its year. `listBody` = `h1`, intro, `ul` of "Title — Artists". `homeBody` = `h1` "The Vegan Playlist", intro, links to every genre and subject page, `/artists`, `/explore`, `/about`. A missing value leaves no empty element or separator.

- [ ] **Step 1: Failing test**

```js
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const h = require('../services/pageHtml');

const INDEX = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'index.html'), 'utf8');
const NASTY = `A "quoted" $& <b>$1</script>`;

test('the real index.html takes every part', () => {
  const out = h.render(INDEX, { title: 'T1', description: 'D1', canonical: 'https://veganplaylist.org/song/1',
    noindex: true, jsonLd: { name: 'J1' }, body: '<div class="server-text">B1</div>' });
  assert.match(out, /<title>T1<\/title>/);
  assert.match(out, /name="description" content="D1"/);
  assert.match(out, /property="og:title" content="T1"/);
  assert.match(out, /property="og:description" content="D1"/);
  assert.match(out, /rel="canonical" href="https:\/\/veganplaylist\.org\/song\/1"/);
  assert.match(out, /name="robots" content="noindex"/);
  assert.match(out, /application\/ld\+json">\{"name":"J1"\}<\/script>/);
  assert.match(out, /<div id="root"><div class="server-text">B1<\/div><\/div>/);
});

test('hostile text cannot break out of a tag or a script', () => {
  const out = h.render(INDEX, { title: NASTY, description: NASTY, jsonLd: { name: NASTY },
    body: h.songBody({ id: 1, title: NASTY, artists: [{ id: 2, name: NASTY }], summary: NASTY, subjects: [] }) });
  assert.ok(!out.includes('<b>'), 'raw tag');
  assert.equal(out.split('</script>').length, INDEX.split('</script>').length + 1); // only the JSON-LD block's own
  assert.ok(out.includes('$&amp;'), 'dollar sequences survive as text');
});

test('a bare record prints no blanks', () => {
  const out = h.songBody({ id: 1, title: 'Only', artists: [], subjects: [] })
    + h.artistBody({ id: 1, name: 'Nobody', factsLine: null, genres: [], bio: null, notes: null, songs: [] });
  assert.ok(!/null|undefined|NaN|<p>\s*<\/p>|· ·|by\s*<\/p>|About:\s*<\/p>|More by/.test(out), out);
});
```

- [ ] **Step 2:** Run `node --test test/pageHtml.test.js`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement. One `escapeHtml` (`& < > " '`) used for every value.
- [ ] **Step 4:** Run again. Expected: PASS.
- [ ] **Step 5:** Commit `feat: fill page tags and text`.

---

### Task 4: Reading the data

**Files:** Create `backend/services/pageData.js`, `backend/test/pageData.test.js`

**Consumes:** `words` (Task 1); `isLive`, `parseId`, `analysis.getSongAnalysis`, `analysis.facetTree`, `genres.EFFECTIVE_GENRE_JOIN/EXPR/SUBQUERY/buildGenreTree`, `getParentGenre`, `liveSearchParts`, `artistFacts.publicFacts`, `stories.storyFiles/parseStory`.

**Produces:**
- `songData(db, id) -> null | {id, title, artists:[{id,name}], year, genre, parentGenre, album, summary, subjects:[{code,label}]}` — artists in `song_artists.id` order; summary and subjects from `getSongAnalysis` (copy `code` and `label` only)
- `artistData(db, id) -> null | {id, name, genres:[], country, factsLine, bio, notes, songs:[{id,title,year}]}` — same live gate and columns as `GET /api/spotify/artists/:id`; `factsLine` = country, "1 song"/"N songs", "Released 1996–2024" (one year when equal, "Last release"/"First release" when one is known), joined by " · "
- `listIndex(db) -> {songs, artists, genres:[{value,count}], subjects:[{value,count}]}` — only entries with `count >= words.listMinimum`, genres outside `genresWithoutPage`, subjects in `words.subjects`
- `listSongs(db, {kind, value}, limit=100) -> {total, songs:[{id,title,artists:string}]}` — `liveSearchParts({parent_genres|targets: value})` with the joins `/search` uses; ordered by title then id
- `storyData(slug) -> null | {title, subtitle}` (a broken story file throws)

- [ ] **Step 1: Failing test** (sentinel `ZZZSEO`; fixtures and cleanup as in `test/songsByIds.test.js`, analysis row as in `test/summariesOverlay.test.js`): artists `ZZZSEO Zed` and `ZZZSEO Alpha`; live song `ZZZSEO Live` (genre `grindcore`, album `ZZZSEO Album` released 1855-05-01) linked Zed then Alpha; unpublished `ZZZSEO Hidden` linked to `ZZZSEO Quiet` alone (`artistWithOnlyHidden`; `zed` is Zed's id); `base` is an app served on port 0 as in `songsByIds.test.js`; an analysis row for the live song with `lyric_summary 'ZZZSEO summary'` and `topics '[{"code":"cows","evidence":"ZZZSEO quoted lyric"}]'`.

```js
test('a live song, with public parts only', async () => {
  const s = await data.songData(pool, live);
  assert.deepEqual(s.artists.map((a) => a.name), ['ZZZSEO Zed', 'ZZZSEO Alpha']);
  assert.deepEqual([s.title, s.year, s.genre, s.parentGenre, s.album, s.summary],
    ['ZZZSEO Live', 1855, 'grindcore', 'metal', 'ZZZSEO Album', 'ZZZSEO summary']);
  assert.deepEqual(s.subjects, [{ code: 'cows', label: 'Cows' }]);
  assert.ok(!JSON.stringify(s).includes('quoted lyric'));
});
test('nothing for an unlisted song or a bad id', async () => {
  for (const id of [hidden, '12abc', '0', 999999999]) assert.equal(await data.songData(pool, id), null, String(id));
});
test('an artist lists only listed songs', async () => {
  const a = await data.artistData(pool, zed);
  assert.deepEqual(a.songs.map((x) => x.title), ['ZZZSEO Live']);
  assert.equal(await data.artistData(pool, artistWithOnlyHidden), null);
});
test('list pages count what the search counts', async () => {
  for (const page of [{ kind: 'genre', value: 'punk' }, { kind: 'subject', value: 'cows' }]) {
    const key = page.kind === 'genre' ? 'parent_genres' : 'targets';
    const api = await (await fetch(`${base}/api/spotify/search?${key}=${page.value}&limit=1`)).json();
    const r = await data.listSongs(pool, page, 5);
    assert.equal(r.total, api.pagination.total);
    assert.equal(r.songs.length, 5);
  }
  const index = await data.listIndex(pool);
  assert.ok(index.genres.every((g) => g.count >= 10 && g.value !== 'other'));
  assert.ok(index.subjects.every((s) => s.count >= 10 && s.value !== 'apathy'));
  assert.equal(index.subjects.find((s) => s.value === 'cows').count, (await data.listSongs(pool, { kind: 'subject', value: 'cows' }, 1)).total);
});
test('an unknown story is nothing', async () => {
  assert.equal(await data.storyData('zzzseo-none'), null);
  assert.equal(await data.storyData('constructor'), null);
});
```

- [ ] **Step 2:** Run `node --test test/pageData.test.js`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run it and `node --test test/lyrics_privacy.test.js`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: page data reads`.

---

### Task 5: Choosing what each address gets

**Files:** Create `backend/services/pageResolver.js`, `backend/test/pageResolver.test.js`

**Consumes:** Tasks 1, 3, 4.

**Produces:** `createPageResolver({db, origin, timeoutMs = 2000, ttlMs = 3600000, now = Date.now, data = require('./pageData')}) -> { resolve(pathname, searchParams) -> Promise<{status:200|404, meta} | null> }`. `null` means "send the plain page": redirects, errors, timeouts. `listIndex` is cached for `ttlMs` and the last good copy is kept when a refresh fails.

Rules: `404` meta is `{title: 'Page not found - The Vegan Playlist', noindex: true}` for unknown paths and for a song, artist or story that returns `null`. Canonical is `origin + path`; a list page's is `origin + '/?parent_genres=x'` or `'/?targets=x'`; a story's title is `storyTitle(title)` and its description the subtitle or `words.story.description`; other queries on `/` give `origin + '/'`. A list page below the minimum is treated as the home page. Song description = summary, else the template. Artist description appends " {country}, {up to 3 genres}." when present. JSON-LD: home `WebSite {name, url}`; song `MusicRecording {name, url, byArtist:[MusicGroup{name,url}], inAlbum?, genre?, datePublished?}`; artist `MusicGroup {name, url, genre?}`. Only home, song, artist and list pages get a body. Before `songBody`, set `song.genrePage = song.parentGenre` when `listIndex.genres` has it, and `subject.hasPage` when `listIndex.subjects` has its code. `{count}` is a number in genre and subject wording, and "1 song" / "N songs" in artist wording; the home `{songs}` and `{artists}` come from `listIndex`. `homeBody` labels are the genre name and the subject phrase.

- [ ] **Step 1: Failing test** with a fake `data` object (no database):

```js
const { test } = require('node:test');
const assert = require('node:assert');
const { createPageResolver } = require('../services/pageResolver');

const ORIGIN = 'https://veganplaylist.org';
const fake = {
  songData: async (db, id) => (id === '1' ? { id: 1, title: 'S', artists: [{ id: 2, name: 'A' }], genre: 'punk', parentGenre: 'punk', subjects: [] } : null),
  artistData: async () => null,
  listIndex: async () => ({ songs: 20, artists: 3, genres: [{ value: 'punk', count: 12 }], subjects: [] }),
  listSongs: async () => ({ total: 12, songs: [{ id: 1, title: 'S', artists: 'A' }] }),
  storyData: async () => null,
};
const make = (over = {}) => createPageResolver({ db: {}, origin: ORIGIN, data: { ...fake, ...over } });
const go = (r, url) => { const u = new URL(url, ORIGIN); return r.resolve(u.pathname, u.searchParams); };

test('a song page', async () => {
  const { status, meta } = await go(make(), '/song/1?utm=x');
  assert.equal(status, 200);
  assert.equal(meta.title, 'S - A - The Vegan Playlist');
  assert.equal(meta.description, 'S by A, punk. A song on The Vegan Playlist.');
  assert.equal(meta.canonical, ORIGIN + '/song/1');
  assert.equal(meta.jsonLd['@type'], 'MusicRecording');
  assert.match(meta.body, /class="server-text"/);
});
test('list, filtered home, private and missing pages', async () => {
  const r = make();
  assert.equal((await go(r, '/?parent_genres=punk')).meta.canonical, ORIGIN + '/?parent_genres=punk');
  assert.equal((await go(r, '/?parent_genres=punk&page=2')).meta.canonical, ORIGIN + '/');
  assert.equal((await go(r, '/?parent_genres=folk')).meta.canonical, ORIGIN + '/'); // below the minimum
  assert.equal((await go(r, '/my-playlist?songs=1')).meta.noindex, true);
  assert.equal((await go(r, '/suggest?song=1')).meta.canonical, ORIGIN + '/suggest');
  for (const url of ['/song/2', '/artist/9', '/explore/stories/none', '/nope', '/admin']) {
    const x = await go(r, url);
    assert.deepEqual([x.status, x.meta.noindex], [404, true], url);
  }
  assert.equal(await go(r, '/playlists'), null);
});
test('a failing or slow database sends the plain page, never "not found"', async () => {
  const broken = make({ songData: async () => { throw Object.assign(new Error('secret'), { code: '57014' }); } });
  assert.equal(await go(broken, '/song/1'), null);
  const slow = createPageResolver({ db: {}, origin: ORIGIN, timeoutMs: 20, data: { ...fake, songData: () => new Promise(() => {}) } });
  assert.equal(await go(slow, '/song/1'), null);
});
```

- [ ] **Step 2:** Run `node --test test/pageResolver.test.js`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement; clear the timeout timer once the work finishes.
- [ ] **Step 4:** Run again. Expected: PASS.
- [ ] **Step 5:** Commit `feat: resolve each address to its page`.

---

### Task 6: Serving it, with the sitemap

**Files:** Modify `backend/middleware/serveFrontend.js`, `backend/middleware/limits.js`, `backend/app.js`, `backend/services/pageResolver.js`, `backend/services/pageData.js`, `backend/test/serveFrontend.test.js`; create `backend/test/pageServe.test.js`

**Produces:**
- `pageData.sitemapPaths(db) -> string[]`: `/`, every `words.pages` path without `noindex`, each story, each live song, each artist with one, each list page
- resolver `sitemap() -> Promise<string|null>` (XML, cached `ttlMs`, last good on failure) and `robots() -> "User-agent: *\nDisallow:\n\nSitemap: {origin}/sitemap.xml\n"`
- `createApp({pages = {}})`: `false` = plain pages; else options passed to the resolver (`db` defaults to `database/db`)
- `makeLimiters().pages`: `DEFAULTS.pages = {windowMs: 60000, max: 300}`, handler `(req, res, next) => { req.pageLimited = true; next(); }`
- `serveFrontend(staticDir, {pages, limiter})`: `/robots.txt` and `/sitemap.xml` before the static files (503 when the sitemap is `null`); the page fallback applies the limiter, then sends the plain page when limited or unresolved, else `render` on the `og:url`-adjusted page with the resolver's status; `Cache-Control: no-cache` as now

- [ ] **Step 1:** Add `pages: false` to each `make({... staticDir ...})` call in `serveFrontend.test.js` (they describe the plain page).
- [ ] **Step 2: Failing test** `pageServe.test.js` (sentinel `ZZZSEP`: one live song with an artist, one unpublished; dist is a temp folder holding a copy of `frontend/index.html` as `index.html`; `serve()` as in `serveFrontend.test.js`):

```js
test('a listed song arrives filled in; an unlisted one is not found and unnamed', async () => {
  const s = await serve(createApp({ admin: false, staticDir: dist }));
  const ok = await fetch(`${s.base}/song/${live}`);
  const html = await ok.text();
  assert.equal(ok.status, 200);
  assert.match(html, /<title>ZZZSEP Live - ZZZSEP Band - The Vegan Playlist<\/title>/);
  assert.match(html, /class="server-text"/);
  assert.match(html, new RegExp(`property="og:url" content="https://veganplaylist.org/song/${live}"`));
  const no = await fetch(`${s.base}/song/${hidden}`);
  assert.equal(no.status, 404);
  assert.ok(!(await no.text()).includes('ZZZSEP Hidden'));
  assert.equal((await fetch(s.base + '/nope')).status, 404);
});
test('robots and sitemap', async () => {
  const s = await serve(createApp({ admin: false, staticDir: dist }));
  const robots = await (await fetch(s.base + '/robots.txt')).text();
  assert.match(robots, /Sitemap: https:\/\/veganplaylist\.org\/sitemap\.xml/);
  assert.ok(!robots.includes('Disallow: /api'));
  const r = await fetch(s.base + '/sitemap.xml');
  const xml = await r.text();
  assert.match(r.headers.get('content-type'), /xml/);
  assert.ok(xml.includes(`<loc>https://veganplaylist.org/song/${live}</loc>`));
  assert.ok(!xml.includes(`/song/${hidden}<`));
  assert.ok(xml.includes('<loc>https://veganplaylist.org/?parent_genres=punk</loc>'));
  assert.ok(!xml.includes('/my-playlist'));
});
test('over the limit, or with a dead database, the plain page is sent', async () => {
  const limited = await serve(createApp({ admin: false, staticDir: dist, limits: { pages: { max: 1 } } }));
  await fetch(`${limited.base}/song/${live}`);
  const second = await fetch(`${limited.base}/song/${live}`);
  assert.equal(second.status, 200);
  assert.ok(!(await second.text()).includes('server-text'));
  const dead = { query: async () => { throw Object.assign(new Error('x'), { code: 'ECONNREFUSED' }); } };
  const down = await serve(createApp({ admin: false, staticDir: dist, pages: { db: dead } }));
  const r = await fetch(`${down.base}/song/${live}`);
  assert.equal(r.status, 200);
  assert.ok(!(await r.text()).includes('noindex'));
  assert.equal((await fetch(down.base + '/sitemap.xml')).status, 503);
});
```

Close every server; end the pool in `after`.

- [ ] **Step 3:** Run `node --test --test-concurrency=1 test/pageServe.test.js`. Expected: FAIL (plain pages, 404 on `/robots.txt`).
- [ ] **Step 4:** Implement. `origin` is read once from `index.html`'s `og:url`.
- [ ] **Step 5:** Run `npm test` in `backend`. Expected: all PASS.
- [ ] **Step 6:** Commit `feat: serve filled pages, sitemap and robots`.

---

### Task 7: Styling, smoke check, documents

**Files:** Modify `frontend/src/styles/components.css`, `backend/scripts/publicSmoke.js`, `CLAUDE.md`, `docs/PROJECT_STATE.md`

- [ ] **Step 1:** `.server-text`: page padding and a readable width using `--space-*` and `--text-*` tokens only.
- [ ] **Step 2:** In `publicSmoke.js`, start the app with `staticDir` = a temp folder holding a copy of `frontend/index.html`; require `class="server-text"` in `/`, `/song/:id`, `/artist/:id`, `/?targets=cows` (a permission error would otherwise hide behind the plain page), and `/sitemap.xml` to contain the song. Remove the folder afterwards.
- [ ] **Step 3:** Run `npm run smoke:public` in `backend`. Expected: "Public smoke passed." If `WEB_DB_USER` is not set it says so; record that and continue.
- [ ] **Step 4:** `npm run build && npm run check:bundle` in `frontend`, then from `backend` in PowerShell `$env:SERVE_FRONTEND='true'; $env:PORT='5001'; node server.js`, and check `http://localhost:5001/song/12`: source has the title and text; the page looks normal once loaded; the tab title is unchanged after loading; `/nope` shows "Page not found". Stop that process by its id.
- [ ] **Step 5:** Add a short `services/page*` entry to `CLAUDE.md` and a Latest entry to `PROJECT_STATE.md` (CRLF in git: stage it with `git -c core.autocrlf=false add` and check `git diff --stat --cached`).
- [ ] **Step 6:** Commit `docs: search findability`.

## After release (curator)

In Google Search Console: URL inspection, "Test live URL" on a song page; then Sitemaps, submit `sitemap.xml`.
