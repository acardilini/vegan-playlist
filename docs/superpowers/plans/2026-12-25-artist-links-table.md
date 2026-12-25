# Artist page links table Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every page about an artist sits in one table at the top of the admin artist page, openable at once, with each suggestion accepted on its own row.

**Architecture:** A new server module builds the link suggestions from the artist's own song links plus staged values handed to it; `artistEnrichment.getReview` returns them as `links`, and a new `accept-link` route saves one. On the client a pure model turns artist + review into six rows, which feed both the table (replacing `IdentifyPanel`) and a line of links in the pinned top bar.

**Tech Stack:** Node/Express, PostgreSQL, React/Vite, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-25-artist-links-table-design.md`

## Global Constraints

- `artist_enrichment_proposals` is read-only; only `services/artistEnrichment.js` may read it. A test fails if any other file in the backend contains `artist_enrichment` or `artistEnrichment`, comments included (`routes/admin.js` may require the service).
- Newly read staged columns are exactly `proposed_website_url`, `wikipedia_url`, `bandcamp_location_raw`. `bio_source`, `propose_no_advocacy_notes`, `proposed_wikidata_qid`, `wikipedia_extract` and `bandcamp_bio_raw` stay unread.
- An accept writes only an address the server itself suggested: Bandcamp through `bandCheck.saveIdentity`, website through `artists.update`.
- Only http(s) addresses become links, opened with `target="_blank" rel="noopener noreferrer"`. Staged text is plain text.
- No new database fields, no new server fetches, no public-page change, queue predicates and counts unchanged.
- Page order everywhere: Bandcamp, Website, Wikipedia, MusicBrainz, Spotify, Metal Archives.
- Exact copy: `from the analysis`, `from your song links`, `from the analysis and your song links`, `also used by 1 other artist (may be a label or a split)`, `also used by N other artists (may be a label or a split)`, `may be a different band`, `may be a label or compilation page`, `Bandcamp says: <location>`, `Link suggestions (section 1)`.
- Admin lists use the `.adm-*` and `.aw-*` classes (`docs/ADMIN_UI.md`).
- Backend tests write to the dev database: fixtures only under this file's sentinel (`ZZZALK` new; `ZZZENR`, `ZZZENW`, `ZZZENT` existing). Temporary scripts go in the scratchpad, never in `backend/`.
- Branch `session-artist-links`. `git add` explicit paths only; never stage `backend/data/world_hex_atlas.json`. End commit messages with the attribution trailer.

## Review Focus

1. A website suggestion that is the saved one written differently (http/https, `www.`, host case, closing slash) must not be offered. (Task 1)
2. An artist with no analysis row still gets song-link suggestions and can accept them. (Task 2)
3. A click on a suggestion that is gone by then (already saved, or the song rejected) writes nothing. (Task 2)
4. A band name with `&`, `#`, `/`, `?` must reach each search site whole. (Task 3)
5. Accept all on an artist with a link suggestion still waiting must not mark the artist done. (Tasks 3 and 5)

---

### Task 1: Link suggestions module

**Files:**
- Create: `backend/services/artistLinks.js`
- Test: `backend/test/artistLinks.test.js`

**Interfaces:**
- Produces: `sameSite(a, b): boolean` and `linkSuggestions(db, artist, staged): Promise<Links>`
  - `artist = { id, bandcamp_url, website_url }`
  - `staged = { bandcamp, website, wikipedia, location, unsure } | null` (raw staged strings; `null` = no analysis row)
  - `Links = { bandcamp: [{ url, from: ('analysis'|'songs')[], also_used_by: number, unsure: boolean }], website: [{ url, from: ['analysis'], unsure }], wikipedia: { url, unsure } | null, location: { text, unsure } | null }`

**Rules:**
- Bandcamp addresses are compared and returned as origins (`normalizeBandcampOrigin`; anything it rejects is ignored).
- Nothing saved: the analysis page first (with `'songs'` added when a song link agrees), then the other song-link pages alphabetically. Song links come from the artist's songs with `status <> 'rejected'`.
- A page saved: only the analysis page, and only when it differs. Song links are not read.
- `also_used_by` = distinct other artists with that host saved on them or on one of their non-rejected songs.
- A page the song links confirm is `unsure: false`; otherwise `unsure` is `staged.unsure`. `location.unsure` follows the same rule for the staged page, and is also false when that page is the saved one.
- `sameSite` ignores scheme, `www.`, host case and a closing slash.
- A website is offered when it is http(s), at most 500 characters and not `sameSite` as the saved one; `url` is the staged string trimmed. Wikipedia: http(s) or `null`. Location: trimmed, cut to 120 characters, or `null`.

- [ ] **Step 1: Write the failing test**

```js
const { test, after } = require('node:test');
const assert = require('node:assert');
const pool = require('../database/db');
const links = require('../services/artistLinks');

// Fixture sentinel for this file: ZZZALK.
async function mkArtist(name, { bandcamp_url = null } = {}) {
  return (await pool.query(`INSERT INTO artists (name, data_source, bandcamp_url) VALUES ($1,'manual',$2) RETURNING id`, [name, bandcamp_url])).rows[0].id;
}
async function mkSong(artistId, title, bandcamp, status = 'included') {
  const id = (await pool.query(`INSERT INTO songs (title, status, published, bandcamp_url, data_source) VALUES ($1,$2,$3,$4,'manual') RETURNING id`,
    [title, status, status === 'included', bandcamp])).rows[0].id;
  await pool.query(`INSERT INTO song_artists (song_id, artist_id) VALUES ($1,$2)`, [id, artistId]);
}
async function clean() {
  await pool.query(`DELETE FROM song_artists WHERE song_id IN (SELECT id FROM songs WHERE title LIKE 'ZZZALK%')`);
  await pool.query(`DELETE FROM songs WHERE title LIKE 'ZZZALK%'`);
  await pool.query(`DELETE FROM artists WHERE name LIKE 'ZZZALK%'`);
}
test('pre-clean leftovers from a crashed run', clean);
after(async () => { await clean(); await pool.end(); });

const who = (id, o = {}) => ({ id, bandcamp_url: null, website_url: null, ...o });
const staged = (o = {}) => ({ bandcamp: null, website: null, wikipedia: null, location: null, unsure: false, ...o });
const page = (url, from, also_used_by = 0, unsure = false) => ({ url, from, also_used_by, unsure });

test('sameSite ignores scheme, www, host case and a closing slash, but not a different path', () => {
  assert.equal(links.sameSite('http://www.Band.com/', 'https://band.com'), true);
  assert.equal(links.sameSite('https://band.com/music', 'https://band.com'), false);
  assert.equal(links.sameSite('not a url', 'https://band.com'), false);
});

test('an analysis page the song links agree with is one suggestion; other song pages follow', async () => {
  const id = await mkArtist('ZZZALK Agree');
  await mkSong(id, 'ZZZALK a1', 'https://zzzalk-agree.bandcamp.com/track/x');
  await mkSong(id, 'ZZZALK a2', 'https://zzzalk-other.bandcamp.com/album/y');
  await mkSong(id, 'ZZZALK a3', 'https://zzzalk-rejected.bandcamp.com', 'rejected');
  await mkSong(id, 'ZZZALK a4', 'https://label.example.com/track/z');
  const r = await links.linkSuggestions(pool, who(id), staged({ bandcamp: 'https://ZZZALK-agree.bandcamp.com/music', unsure: true }));
  assert.deepEqual(r.bandcamp, [
    page('https://zzzalk-agree.bandcamp.com', ['analysis', 'songs']),
    page('https://zzzalk-other.bandcamp.com', ['songs']),
  ]);
});

test('a page other artists use says how many, saved on them or on their songs', async () => {
  const me = await mkArtist('ZZZALK Label Me');
  await mkArtist('ZZZALK Label Saved', { bandcamp_url: 'https://zzzalk-label.bandcamp.com' });
  const viaSong = await mkArtist('ZZZALK Label Song');
  await mkSong(viaSong, 'ZZZALK l1', 'https://zzzalk-label.bandcamp.com/track/1');
  await mkSong(me, 'ZZZALK l2', 'https://zzzalk-label.bandcamp.com/track/2');
  const r = await links.linkSuggestions(pool, who(me), null);
  assert.deepEqual(r.bandcamp, [page('https://zzzalk-label.bandcamp.com', ['songs'], 2)]);
});

test('with a page saved, only a different analysis page is offered and song links are ignored', async () => {
  const id = await mkArtist('ZZZALK Saved', { bandcamp_url: 'https://zzzalk-mine.bandcamp.com' });
  await mkSong(id, 'ZZZALK s1', 'https://zzzalk-song.bandcamp.com');
  const a = who(id, { bandcamp_url: 'https://zzzalk-mine.bandcamp.com' });
  assert.deepEqual((await links.linkSuggestions(pool, a, staged({ bandcamp: 'https://zzzalk-mine.bandcamp.com/music' }))).bandcamp, []);
  assert.deepEqual((await links.linkSuggestions(pool, a, staged({ bandcamp: 'https://zzzalk-new.bandcamp.com', unsure: true }))).bandcamp,
    [page('https://zzzalk-new.bandcamp.com', ['analysis'], 0, true)]);
});

test('website, Wikipedia and location: only usable values; a website that matches the saved one is not offered', async () => {
  const id = await mkArtist('ZZZALK Web');
  let r = await links.linkSuggestions(pool, who(id), staged({ website: ' http://zzzalk.example.com/ ',
    wikipedia: 'https://en.wikipedia.org/wiki/Zzzalk', location: '  Berlin, Germany ', unsure: true }));
  assert.deepEqual(r.website, [{ url: 'http://zzzalk.example.com/', from: ['analysis'], unsure: true }]);
  assert.deepEqual(r.wikipedia, { url: 'https://en.wikipedia.org/wiki/Zzzalk', unsure: true });
  assert.deepEqual(r.location, { text: 'Berlin, Germany', unsure: true });
  r = await links.linkSuggestions(pool, who(id, { website_url: 'https://www.ZZZALK.example.com' }), staged({ website: 'http://zzzalk.example.com/' }));
  assert.deepEqual(r.website, []);
  r = await links.linkSuggestions(pool, who(id), staged({ website: 'javascript:alert(1)', wikipedia: 'not a url', location: '   ' }));
  assert.deepEqual([r.website, r.wikipedia, r.location], [[], null, null]);
  r = await links.linkSuggestions(pool, who(id), staged({ website: `https://zzzalk.example.com/${'a'.repeat(500)}` }));
  assert.deepEqual(r.website, []);
});

test('the location is not doubted when its page is the saved one or the song links confirm it', async () => {
  const id = await mkArtist('ZZZALK Loc');
  await mkSong(id, 'ZZZALK loc1', 'https://zzzalk-loc.bandcamp.com/track/1');
  const st = staged({ bandcamp: 'https://zzzalk-loc.bandcamp.com', location: 'Leeds', unsure: true });
  assert.deepEqual((await links.linkSuggestions(pool, who(id), st)).location, { text: 'Leeds', unsure: false });
  const saved = who(id, { bandcamp_url: 'https://zzzalk-loc.bandcamp.com' });
  assert.deepEqual((await links.linkSuggestions(pool, saved, st)).location, { text: 'Leeds', unsure: false });
});
```

- [ ] **Step 2: Run it** — `cd backend && node --test test/artistLinks.test.js` — FAIL, `Cannot find module '../services/artistLinks'`.
- [ ] **Step 3: Implement `backend/services/artistLinks.js`** to the rules above, exporting `{ sameSite, linkSuggestions }`. Compare hosts in SQL with `lower(substring(col from '^https?://([^/?#]+)'))`. Do not write the staged table's or its service's name anywhere in the file.
- [ ] **Step 4: Run it again** — PASS, 7 tests.
- [ ] **Step 5: Commit** — `git add backend/services/artistLinks.js backend/test/artistLinks.test.js`; `feat: link suggestions for an artist`.

---

### Task 2: Review carries the links, and accept-link

**Files:**
- Modify: `backend/services/artistEnrichment.js` (`PROPOSAL_COLS`, `buildFields`, `FIELD_KEYS`, `applyField`, `getReview`, `acceptAll`, `planFill`, `fillSafe`, exports)
- Modify: `backend/routes/admin.js` (beside the other `/artists/:id/enrichment/*` routes)
- Test: `backend/test/enrichmentRead.test.js`, `enrichmentWrite.test.js`, `enrichmentRoutes.test.js`

**Interfaces:**
- Consumes: `linkSuggestions(db, artist, staged)` from Task 1.
- Produces:
  - `getReview(db, artistId, { links = true } = {})`: the existing shape plus `links: Links`, also when `has_proposal` is false. `fields` no longer contains `bandcamp_url`. `fillSafe` passes `{ links: false }`.
  - `linksUnsure(proposal, state, storedMbid): boolean` (exported). False when `state === 'approved'`; true when rejected, when a different id is saved, when `l4c2_status` is the wrong-identity status, or when `mbid_confidence` is not `EXACT_ID`.
  - `acceptLink(db, artistId, { row: 'bandcamp'|'website', url }): Promise<review>`: `BAD_INPUT` for any other row or a non-string url, `NOT_FOUND` for an unknown artist or an address not in `getReview(...).links[row]`. A staged proposal is not required.
  - `POST /api/admin/artists/:id/enrichment/accept-link` `{ row, url }`: 400 unless both are strings; other errors through `artistError`.

- [ ] **Step 1: Write and adjust the tests**

Add to `enrichmentWrite.test.js`:

```js
const stageLinks = (artistId, { website = null, wikipedia = null, location = null } = {}) => pool.query(
  `UPDATE artist_enrichment_proposals SET proposed_website_url = $2, wikipedia_url = $3, bandcamp_location_raw = $4 WHERE artist_id = $1`,
  [artistId, website, wikipedia, location]);

test('acceptLink saves the suggested Bandcamp page and website, even before the match is approved', async () => {
  const id = await mkArtist('ZZZENW Link');
  await mkProposal(id, { mbid: randomUUID(), confidence: 'HIGH', bandcamp: 'https://ZZZENW-link.bandcamp.com/album/x' });
  await stageLinks(id, { website: 'https://zzzenw-link.example.com/' });
  let r = await svc.acceptLink(pool, id, { row: 'bandcamp', url: 'https://zzzenw-link.bandcamp.com' });
  assert.equal((await artistRow(id)).bandcamp_url, 'https://zzzenw-link.bandcamp.com');
  assert.deepEqual(r.links.bandcamp, []);
  r = await svc.acceptLink(pool, id, { row: 'website', url: 'https://zzzenw-link.example.com/' });
  assert.equal((await pool.query('SELECT website_url FROM artists WHERE id = $1', [id])).rows[0].website_url, 'https://zzzenw-link.example.com/');
  assert.deepEqual(r.links.website, []);
});

test('acceptLink works from a song link with no analysis row, and writes nothing for an address not suggested', async () => {
  const id = await mkArtist('ZZZENW Song Link');
  await mkSong(id, 'ZZZENW sl', 1999);
  await pool.query(`UPDATE songs SET bandcamp_url = 'https://zzzenw-songlink.bandcamp.com/track/a' WHERE title = 'ZZZENW sl'`);
  await assert.rejects(svc.acceptLink(pool, id, { row: 'bandcamp', url: 'https://zzzenw-else.bandcamp.com' }), isCode('NOT_FOUND'));
  assert.equal((await artistRow(id)).bandcamp_url, null);
  await svc.acceptLink(pool, id, { row: 'bandcamp', url: 'https://zzzenw-songlink.bandcamp.com' });
  assert.equal((await artistRow(id)).bandcamp_url, 'https://zzzenw-songlink.bandcamp.com');
  // the same click again: no longer suggested
  await assert.rejects(svc.acceptLink(pool, id, { row: 'bandcamp', url: 'https://zzzenw-songlink.bandcamp.com' }), isCode('NOT_FOUND'));
});

test('acceptLink takes only the two link rows; bandcamp_url is no longer a field', async () => {
  const id = await mkArtist('ZZZENW Link Bad');
  for (const row of ['musicbrainz', 'spotify', 'constructor', 7, undefined]) {
    await assert.rejects(svc.acceptLink(pool, id, { row, url: 'https://x.bandcamp.com' }), isCode('BAD_INPUT'));
  }
  await assert.rejects(svc.acceptField(pool, id, 'bandcamp_url'), isCode('BAD_INPUT'));
});

test('accept all never fills the Bandcamp page, even on an approved match', async () => {
  const id = await mkArtist('ZZZENW NoBc');
  await mkProposal(id, { mbid: randomUUID(), confidence: 'EXACT_ID', country: 'Wales', country_source: 'MusicBrainz',
    bandcamp: 'https://zzzenw-nobc.bandcamp.com' });
  const res = await svc.acceptAll(pool, id);
  assert.deepEqual(res.applied.sort(), ['country', 'match']);
  assert.ok(!res.skipped.some((s) => s.field === 'bandcamp_url'));
  assert.equal((await artistRow(id)).bandcamp_url, null);
  assert.equal(res.review.links.bandcamp.length, 1);
});
```

In the same file, delete the test `bandcamp_url accept goes through saveIdentity...`, and remove every `'bandcamp_url'` entry from the expected `fields`, `applied` and `skipped` lists of the accept-all tests (a `bandcamp_url` asserted as filled becomes `null`).

Add to `enrichmentRead.test.js`:

```js
test('links: the staged website, Wikipedia page and location are read, and say when the act is doubtful', async () => {
  const id = await mkArtist('ZZZENR Links');
  await mkProposal(id, { mbid: randomUUID(), confidence: 'HIGH', bandcamp: 'https://zzzenr-links.bandcamp.com' });
  await pool.query(`UPDATE artist_enrichment_proposals SET proposed_website_url = 'https://zzzenr-links.example.com',
    wikipedia_url = 'https://en.wikipedia.org/wiki/Zzzenr', bandcamp_location_raw = 'Berlin, Germany' WHERE artist_id = $1`, [id]);
  const r = await svc.getReview(pool, id);
  assert.deepEqual(r.links, {
    bandcamp: [{ url: 'https://zzzenr-links.bandcamp.com', from: ['analysis'], also_used_by: 0, unsure: true }],
    website: [{ url: 'https://zzzenr-links.example.com', from: ['analysis'], unsure: true }],
    wikipedia: { url: 'https://en.wikipedia.org/wiki/Zzzenr', unsure: true },
    location: { text: 'Berlin, Germany', unsure: true },
  });
});

test('linksUnsure follows the match', () => {
  const mbid = '11111111-1111-4111-8111-111111111111';
  const p = (o) => ({ proposed_musicbrainz_id: mbid, mbid_confidence: 'EXACT_ID', l4c2_status: null, ...o });
  assert.equal(svc.linksUnsure(p(), 'pretrusted', null), false);
  assert.equal(svc.linksUnsure(p({ mbid_confidence: 'HIGH' }), 'needs-approval', null), true);
  assert.equal(svc.linksUnsure(p({ mbid_confidence: 'HIGH' }), 'approved', mbid), false);
  assert.equal(svc.linksUnsure(p(), 'rejected', null), true);
  assert.equal(svc.linksUnsure(p(), 'needs-approval', '22222222-2222-4222-8222-222222222222'), true);
  assert.equal(svc.linksUnsure(p({ l4c2_status: 'WRONG_MBID_IDENTITY_CORRECTED' }), 'needs-approval', null), true);
  assert.equal(svc.linksUnsure(p({ proposed_musicbrainz_id: null, mbid_confidence: null }), 'none', null), true);
});
```

In the same file: the equal-values test also asserts `r.links.bandcamp` is `[]`; the test expecting `['disbanded_year', 'bandcamp_url']` expects `['disbanded_year']` and `r.links.bandcamp[0].url === 'https://zzzenr-src.bandcamp.com'`; the lock test drops `['bandcamp_url', false]`; `EXCLUDED_PROPOSAL_COLS` loses `proposed_website_url`, `wikipedia_url`, `bandcamp_location_raw`, and its comment and test name say so. The `no proposal` test compares the whole object, which gains `links: { bandcamp: [], website: [], wikipedia: null, location: null }`.

In `enrichmentRoutes.test.js`, add to `ROUTES` `['POST', `/artists/${id}/enrichment/accept-link`, { row: 'website', url: 'https://zzzent.example.com' }]` and:

```js
test('accept-link: row and url must be text; an address that is not suggested is 404; unknown artist 404', async () => {
  const post = (id, body) => call('POST', `/artists/${id}/enrichment/accept-link`, body);
  assert.equal((await post(plainId, {})).status, 400);
  assert.equal((await post(plainId, { row: 'website', url: 7 })).status, 400);
  assert.equal((await post(plainId, { row: 'website', url: 'https://nobody.example.com' })).status, 404);
  assert.equal((await post(999999999, { row: 'website', url: 'https://nobody.example.com' })).status, 404);
});
```

- [ ] **Step 2: Run** `cd backend && node --test --test-concurrency=1 test/enrichmentRead.test.js test/enrichmentWrite.test.js test/enrichmentRoutes.test.js` — the new tests FAIL (`r.links` undefined, `acceptLink is not a function`, `accept-link` answers 404 instead of 400).
- [ ] **Step 3: Implement** to the Interfaces. `getReview` also selects `website_url`. `applyField`, `acceptAll` and `planFill` lose their Bandcamp branches and the comment about them. `linkFor` keeps its `Bandcamp` case (a fact can come from Bandcamp).
- [ ] **Step 4: Run** `cd backend && npm test` — all pass.
- [ ] **Step 5: Commit** — the two source files and three tests; `feat: link suggestions on the artist review, saved one at a time`.

---

### Task 3: Client model for the rows

**Files:**
- Create: `frontend/src/utils/artistLinks.js`
- Test: `frontend/src/utils/artistLinks.test.js`

**Interfaces:**
- Consumes: `review.links` (Task 2), `review.match`, `isSafeHttpUrl`, `bandcampSearchUrl`, `spotifyArtistLink`, `sourceLink` (import with `.js` extensions).
- Produces:
  - `linkRows(artist, review, skipped): Row[]`, `Row = { key, label, state: 'saved'|'suggested'|'read'|'none', saved: { text, url|null } | null, suggestions: [{ url, source, warnings: string[], acceptable, replaces }], readUrl: string|null, readWarnings: string[], searchUrl }`
  - `topLinks(rows): [{ key, label, url, kind: 'saved'|'suggested'|'search' }]`
  - `searchUrl(key, name)`, `suggestionKey(row, url)` → `` `${row}:${url}` ``
  - `pendingLinkCount(review, skipped): number` (Bandcamp and website suggestions not skipped)
  - `locationLine(review): string`
- Keys: `bandcamp, website, wikipedia, musicbrainz, spotify, metalarchives`.

**Search addresses** (`<n>` = encoded name): Bandcamp `bandcampSearchUrl`; website `https://www.google.com/search?q=` encoded `"Name" band official website`; Wikipedia `https://en.wikipedia.org/w/index.php?search=` encoded `Name band`; MusicBrainz `https://musicbrainz.org/search?query=<n>&type=artist`; Spotify `https://open.spotify.com/search/<n>/artists`; Metal Archives `https://www.metal-archives.com/search?searchString=<n>&type=band_name`.

**Warnings**, in this order: the shared-page line when `also_used_by > 0`; else `may be a label or compilation page` when `from` is only `songs`; then `may be a different band` when `unsure`.

**MusicBrainz row:** its one suggestion (`match.url`, `acceptable: false`) appears only while no id is saved and `match.state` is `needs-approval` or `pretrusted`.

- [ ] **Step 1: Write the failing test**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { linkRows, topLinks, searchUrl, suggestionKey, pendingLinkCount, locationLine } from './artistLinks.js';

const MB = '11111111-1111-4111-8111-111111111111';
const KEYS = ['bandcamp', 'website', 'wikipedia', 'musicbrainz', 'spotify', 'metalarchives'];
const artist = (o = {}) => ({ name: 'Gather', spotify_id: null, musicbrainz_id: null, bandcamp_url: null, website_url: null, ...o });
const links = (o = {}) => ({ bandcamp: [], website: [], wikipedia: null, location: null, ...o });
const review = (o = {}) => ({ has_proposal: false, links: links(o) });
const bc = (url, o = {}) => ({ url, from: ['analysis'], also_used_by: 0, unsure: false, ...o });
const site = (url) => ({ url, from: ['analysis'], unsure: false });
const row = (rows, key) => rows.find((r) => r.key === key);
const none = new Set();

test('six rows in order, all not set, before the review has loaded', () => {
  const rows = linkRows(artist(), null, none);
  assert.deepEqual(rows.map((r) => [r.key, r.state]), KEYS.map((k) => [k, 'none']));
  assert.ok(rows.every((r) => r.saved === null && r.suggestions.length === 0 && r.searchUrl.startsWith('https://')));
});

test('a Bandcamp suggestion says where it came from and what to watch for', () => {
  const rv = review({ bandcamp: [bc('https://a.bandcamp.com', { from: ['analysis', 'songs'] }),
    bc('https://b.bandcamp.com', { from: ['songs'], also_used_by: 2 }), bc('https://c.bandcamp.com', { also_used_by: 1, unsure: true }),
    bc('https://d.bandcamp.com', { from: ['songs'] })] });
  const b = row(linkRows(artist(), rv, none), 'bandcamp');
  assert.equal(b.state, 'suggested');
  assert.deepEqual(b.suggestions.map((s) => [s.source, s.warnings]), [
    ['from the analysis and your song links', []],
    ['from your song links', ['also used by 2 other artists (may be a label or a split)']],
    ['from the analysis', ['also used by 1 other artist (may be a label or a split)', 'may be a different band']],
    ['from your song links', ['may be a label or compilation page']],
  ]);
  assert.ok(b.suggestions.every((s) => s.acceptable && !s.replaces));
});

test('saved link: a suggestion replaces it; Skip hides it; unsafe addresses never become links', () => {
  const a = artist({ bandcamp_url: 'https://mine.bandcamp.com', website_url: 'javascript:alert(1)' });
  const rv = review({ bandcamp: [bc('https://new.bandcamp.com')], website: [site('data:text/html,x')] });
  let rows = linkRows(a, rv, none);
  assert.deepEqual(row(rows, 'bandcamp').saved, { text: 'https://mine.bandcamp.com', url: 'https://mine.bandcamp.com' });
  assert.equal(row(rows, 'bandcamp').state, 'saved');
  assert.equal(row(rows, 'bandcamp').suggestions[0].replaces, true);
  assert.deepEqual(row(rows, 'website').saved, { text: 'javascript:alert(1)', url: null });
  assert.deepEqual(row(rows, 'website').suggestions, []);
  rows = linkRows(a, rv, new Set([suggestionKey('bandcamp', 'https://new.bandcamp.com')]));
  assert.deepEqual(row(rows, 'bandcamp').suggestions, []);
});

test('MusicBrainz is offered only while nothing is saved and it was not rejected', () => {
  const rv = (state) => ({ has_proposal: true, links: links(), match: { state, proposed_mbid: MB, url: `https://musicbrainz.org/artist/${MB}` } });
  let m = row(linkRows(artist(), rv('needs-approval'), none), 'musicbrainz');
  assert.deepEqual([m.state, m.suggestions[0].url, m.suggestions[0].acceptable], ['suggested', `https://musicbrainz.org/artist/${MB}`, false]);
  assert.equal(row(linkRows(artist(), rv('rejected'), none), 'musicbrainz').state, 'none');
  m = row(linkRows(artist({ musicbrainz_id: MB }), rv('approved'), none), 'musicbrainz');
  assert.deepEqual([m.state, m.suggestions], ['saved', []]);
});

test('Spotify uses the saved id; Wikipedia is read only', () => {
  const rows = linkRows(artist({ spotify_id: '0123456789abcdefghijAB' }),
    review({ wikipedia: { url: 'https://en.wikipedia.org/wiki/Gather', unsure: true } }), none);
  assert.equal(row(rows, 'spotify').saved.url, 'https://open.spotify.com/artist/0123456789abcdefghijAB');
  const w = row(rows, 'wikipedia');
  assert.deepEqual([w.state, w.readUrl, w.readWarnings], ['read', 'https://en.wikipedia.org/wiki/Gather', ['may be a different band']]);
});

test('the top bar uses the saved page, else the first suggestion, else a search', () => {
  const top = topLinks(linkRows(artist({ spotify_id: '0123456789abcdefghijAB' }), review({ bandcamp: [bc('https://gather.bandcamp.com')] }), none));
  assert.deepEqual(top.map((l) => [l.key, l.kind]),
    [['bandcamp', 'suggested'], ['website', 'search'], ['wikipedia', 'search'], ['musicbrainz', 'search'], ['spotify', 'saved'], ['metalarchives', 'search']]);
  assert.equal(top[0].url, 'https://gather.bandcamp.com');
});

test('search links carry the whole name, whatever characters it has', () => {
  const name = 'M&M / AC#DC ?';
  for (const key of KEYS) {
    const u = new URL(searchUrl(key, name));
    const q = u.searchParams.get('q') ?? u.searchParams.get('search') ?? u.searchParams.get('query')
      ?? u.searchParams.get('searchString') ?? decodeURIComponent(u.pathname.split('/')[2]);
    assert.ok(q.includes(name), `${key}: ${u}`);
    assert.equal(u.hash, '');
  }
  assert.equal(searchUrl('metalarchives', 'Arkangel'), 'https://www.metal-archives.com/search?searchString=Arkangel&type=band_name');
});

test('pending suggestions are Bandcamp and website ones not skipped', () => {
  const rv = review({ bandcamp: [bc('https://a.bandcamp.com')], website: [site('https://a.example')],
    wikipedia: { url: 'https://en.wikipedia.org/wiki/A', unsure: false } });
  assert.equal(pendingLinkCount(rv, none), 2);
  assert.equal(pendingLinkCount(rv, new Set([suggestionKey('bandcamp', 'https://a.bandcamp.com')])), 1);
  assert.equal(pendingLinkCount(null, none), 0);
});

test('the location line', () => {
  assert.equal(locationLine(review({ location: { text: 'Berlin, Germany', unsure: false } })), 'Bandcamp says: Berlin, Germany');
  assert.equal(locationLine(review({ location: { text: 'Leeds', unsure: true } })), 'Bandcamp says: Leeds (may be a different band)');
  assert.equal(locationLine(null), '');
});
```

- [ ] **Step 2: Run** `cd frontend && node --test src/utils/artistLinks.test.js` — FAIL, module not found.
- [ ] **Step 3: Implement** `frontend/src/utils/artistLinks.js` (pure, no DOM).
- [ ] **Step 4: Run it again** — PASS, 9 tests.
- [ ] **Step 5: Commit** — the two files; `feat: row model for the artist links table`.

---

### Task 4: The links table

**Files:**
- Create: `frontend/src/components/admin/LinksTable.jsx`, `frontend/src/components/admin/LinkFinder.jsx`
- Delete: `frontend/src/components/admin/IdentifyPanel.jsx`
- Modify: `IdentitySection.jsx`, `useEnrichmentReview.js`, `ArtistWorkbench.jsx`, `frontend/src/styles/admin.css`

**Interfaces:**
- Consumes: Task 3's model; `POST .../enrichment/accept-link`.
- Produces:
  - `useEnrichmentReview` also returns `acceptLink(row, url)` (`act` with `identity: true`), and re-reads when `artist.website_url` changes too.
  - `<LinksTable artist enr save initialOpen onIdentitySaved skipped onSkip />`
  - `<LinkFinder artistId name source saved match save onSaved />`, `source` = `spotify | musicbrainz | bandcamp | website`: the opened body of a row.
  - `WorkbenchBody` owns `const [skippedLinks, setSkippedLinks] = useState(() => new Set())` so a Skip survives a tab switch.

**Behaviour** (no component tests exist in this repo; Step 3 is the check):
- One `<li id={"aw-row-" + key} className="aw-source">` per row, in model order: label, address (a link when safe, plain text when not, `none found` when empty), state pill (`saved` / `suggested` / `to read` / `not set`; none on Metal Archives), then `Open ↗` or `Search ↗`.
- `Find` / `Change` on spotify, musicbrainz, bandcamp; `Add` / `Change` on website. `Clear` on a saved musicbrainz, bandcamp or website, behind the existing `window.confirm` wording.
- Under a row, one `.aw-prop` line per suggestion: `Suggested: <link> · <source> · <warnings>`, then `.aw-accept` (`Accept`, or `Replace` when `replaces`) and `.aw-skip` (`Skip`). Nothing extra for MusicBrainz: `<MatchStep>` stays under that row.
- The Wikipedia row shows `readWarnings` beside its address.
- A failed accept or website save shows its message above the table (`enr.error` with `errorScope === 'rows'`, or the `save` result).
- `LinkFinder` keeps `IdentifyPanel`'s behaviour: candidate search with its latest-request guard, paste boxes for MusicBrainz and Bandcamp, the confirm before replacing a Spotify match, candidate label notes. The proposed MusicBrainz candidate now comes from the `match` prop, not a second fetch. For `website` it is only a paste box that saves `{ website_url }` through `save`.
- The saved-Bandcamp label note (`/bandcamp-page`) stays under the Bandcamp row.
- `IdentitySection` renders `LinksTable` and the Merge button; its Website field goes.

- [ ] **Step 1: Build** the two components and make the edits.
- [ ] **Step 2: Run** `cd frontend && npm run lint && node --test && npm run build` — no lint errors, all tests pass, build succeeds.
- [ ] **Step 3: Look at it** through a throwaway Vite mock harness on :5199 kept in the scratchpad (never type the admin password). Sample artists: nothing saved with two Bandcamp suggestions; saved page with a replacement; no analysis row. Check Find, Skip, Accept, a long address, and 390 px (rows wrap, no sideways scroll). Stop the harness by its task id.
- [ ] **Step 4: Commit** — the listed files (`git rm` for the deleted one); `feat: one links table on the artist page`.

---

### Task 5: Top bar links and Basics

**Files:**
- Create: `frontend/src/components/admin/TopLinks.jsx`
- Modify: `ArtistWorkbench.jsx`, `BasicsSection.jsx`, `useEnrichmentReview.js`, `utils/basicsModel.js` (+test), `utils/enrichmentText.js` (+test), `admin.css`

**Interfaces:**
- Consumes: `linkRows`, `topLinks`, `pendingLinkCount`, `locationLine`, `skippedLinks`.
- Produces: `<TopLinks artist review skipped />`; `BasicsSection` takes `skippedLinks`.

**Behaviour:**
- `TopLinks` sits inside `.wb-topbar` under the header, so both tabs have it: `<nav aria-label="Pages about this artist" className="aw-links">`. A saved link is plain; the others carry a small `suggested` or `search` word, and search links are muted.
- The facts table has no Bandcamp row. Under Country, `locationLine(review)` when non-empty.
- After Accept all, `if (pendingLinkCount(res.review, skippedLinks) > 0) left.push('Link suggestions (section 1)')`, and only `'match'` counts as an identity change.
- Remove the `bandcamp_url` entries from `enrichmentText`'s field labels and the identity flag in `acceptField`.

- [ ] **Step 1: Change the tests.** In `basicsModel.test.js` replace the Bandcamp-row test with the one below and delete the `bc` lines of the `canAcceptAll` test; in `enrichmentText.test.js` drop `bandcamp_url` from the two places.

```js
test('factRows has the five facts only: link suggestions live in section 1', () => {
  const rv = review({ fields: [fieldRow('bandcamp_url', { source: 'Bandcamp' })] });
  assert.equal(factRows(facts(), rv, none).length, 5);
});
```

- [ ] **Step 2: Run** `cd frontend && node --test src/utils/basicsModel.test.js` — FAIL, 6 !== 5.
- [ ] **Step 3: Implement** the behaviour above.
- [ ] **Step 4: Run** `npm run lint && node --test && npm run build` — all clean. Repeat the harness look: the top bar on both tabs, its wrap at 390 px, the location line, Accept all with a suggestion waiting.
- [ ] **Step 5: Commit** — the listed files; `feat: artist links in the top bar`.

---

### Task 6: Checks and docs

**Files:** `CLAUDE.md`, `docs/PROJECT_STATE.md`

- [ ] **Step 1: Search links.** In Chrome, open each of the six search addresses for one well-known band. If a site shows a bot check, leave it and tell the curator. Fix any address that does not land on a search for the name.
- [ ] **Step 2: Full run.** `cd backend && npm test`; `cd frontend && node --test && npm run lint && npm run build && npm run check:bundle` — all clean.
- [ ] **Step 3: `CLAUDE.md`.** In the artist enrichment bullet: the newly read columns, `links`, `accept-link`, Accept all and Fill safe facts no longer filling Bandcamp. Add a short `services/artistLinks.js` bullet, and say section 1 is now `LinksTable`.
- [ ] **Step 4: `PROJECT_STATE.md`** Current State and Changelog. The file is CRLF in git: keep it so, stage with `git -c core.autocrlf=false add`, and check `git diff --stat --cached` shows a small change.
- [ ] **Step 5: Commit**, then give the curator numbered smoke steps in chat (restart the backend first: there is a new route). Do not merge until they say so. Artists that exercise the cases (check each against the database before naming it): Gojira 3544 (website hidden as the same site, Bandcamp Replace), Chucho Merchan 3761 (website Replace), Homeboy Sandman 354 and Sect 3964 (analysis page first, song link second), Mindset 331 (a label page from a song link).
