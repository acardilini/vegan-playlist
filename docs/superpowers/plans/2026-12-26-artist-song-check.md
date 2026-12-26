# Playlist songs and Check songs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the admin artist page, list the artist's published songs where links are checked, and check on a click whether a Bandcamp page has them.

**Architecture:** The artist read carries the song list. A click posts one page address to a read-only route; the route passes the server's own suggested addresses to a small service that reads the page with the Catalogue tab's Bandcamp adapter (album-named releases first, stopping once every song is found) and answers per song.

**Tech Stack:** Node/Express, PostgreSQL, React, `node --test` on both sides (no new dependencies).

**Spec:** `docs/superpowers/specs/2026-12-26-artist-song-check-design.md`

## Global Constraints

- Published songs only: `status = 'included' AND published = true`.
- The check reads only an address the server already holds or suggests for that artist; it writes nothing.
- Nothing may log or return a URL, or a fetch error's message.
- No service may require `artistEnrichment`; only `routes/admin.js` does (test-enforced).
- Nothing runs until clicked. Results live until the artist is left.
- Backend tests inject `fetch`; no network. Test sentinel: `ZZZSCK`.
- Open, Clear, Change, Accept and Skip stay in their columns.

## Review Focus

- A common title found on a differently named release says "title found", never "same release" (Task 3).
- A label page with nothing credited to the artist says so, not "found none" (Tasks 3, 4).
- A large catalogue read only in part says so when a song is missing (Tasks 3, 4).
- An address that is not the artist's saved or suggested page is refused without a fetch (Task 3).
- Apostrophes, accents and "(Remastered)" do not stop a title matching (Task 3).

---

### Task 1: The playlist songs on the artist page

**Files:**
- Modify: `backend/services/artists.js` (`get`)
- Create: `backend/test/songCheck.test.js`
- Create: `frontend/src/utils/songCheck.js`, `frontend/src/utils/songCheck.test.js`
- Create: `frontend/src/components/admin/PlaylistSongs.jsx`
- Modify: `frontend/src/components/admin/IdentitySection.jsx`, `frontend/src/styles/admin.css`

**Interfaces:**
- Produces: `artists.get(db, id)` gains `playlist_songs: [{ id, title, release: string|null, year: number|null }]`, oldest release first, undated last.
- Produces: `SONGS_SHOWN = 5`, `visibleSongs(songs, all)`, `releaseLine(song)` (`'No Cure for Death, 2017'`, `'No Cure for Death'`, `'2017'`, `''`) in `utils/songCheck.js`.
- Produces: `<PlaylistSongs songs={artist.playlist_songs} />` above the links table.

- [ ] **Step 1: Write the failing backend test** in `backend/test/songCheck.test.js`: fixtures `mkArtist(name, { bandcamp_url })`, `mkAlbum(name, date)`, `mkSong(artistId, title, { album, status, published })`, cleanup of `ZZZSCK%` songs, albums and artists. Songs: `Like Animals` (album `Blood`, 2019-03-01), `Transaction` (album `No Cure`, 2017-05-01), `Loose` (no album), plus a pending, a rejected and an included-but-unpublished one.

```js
test('the artist read lists its published songs, oldest release first', async () => {
  assert.deepEqual((await artists.get(pool, me)).playlist_songs, [
    { id: transaction, title: 'ZZZSCK Transaction', release: 'ZZZSCK No Cure', year: 2017 },
    { id: likeAnimals, title: 'ZZZSCK Like Animals', release: 'ZZZSCK Blood', year: 2019 },
    { id: loose, title: 'ZZZSCK Loose', release: null, year: null },
  ]);
});
```

- [ ] **Step 2: Run** `cd backend && node --test test/songCheck.test.js`. Expected: FAIL, `playlist_songs` undefined.
- [ ] **Step 3: Implement** `playlistSongs(db, artistId)` in `artists.js` (LEFT JOIN albums; credit by `EXISTS` on `song_artists`; order `al.release_date NULLS LAST, LOWER(al.name), LOWER(s.title), s.id`) and add it to `get`.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Write the failing frontend test**

```js
test('five songs are shown until the rest are asked for', () => {
  const songs = [1, 2, 3, 4, 5, 6, 7].map((id) => ({ id }));
  assert.equal(SONGS_SHOWN, 5);
  assert.deepEqual(visibleSongs(songs, false).map((s) => s.id), [1, 2, 3, 4, 5]);
  assert.equal(visibleSongs(songs, true).length, 7);
});
test('the release line uses what is known', () => {
  assert.equal(releaseLine({ release: 'No Cure for Death', year: 2017 }), 'No Cure for Death, 2017');
  assert.equal(releaseLine({ release: 'No Cure for Death', year: null }), 'No Cure for Death');
  assert.equal(releaseLine({ release: null, year: 2017 }), '2017');
  assert.equal(releaseLine({ release: null, year: null }), '');
});
```

- [ ] **Step 6: Run** `cd frontend && node --test src/utils/songCheck.test.js`. Expected: FAIL, module not found.
- [ ] **Step 7: Implement** the two functions, `PlaylistSongs.jsx` and its place in `IdentitySection`. Heading `On the playlist · N songs` (`1 song`); rows title + release line; `Show all N` / `Show fewer` only past five; empty: `No published songs yet`. Styles under `.aw-songs*`, rows stacking at 600px and narrower.
- [ ] **Step 8: Run** `cd frontend && node --test src/utils/songCheck.test.js && npm run lint`. Expected: PASS, 0 lint errors.
- [ ] **Step 9: Commit** `feat: playlist songs on the artist page`

### Task 2: The Bandcamp reader can read some releases first and stop early

**Files:**
- Modify: `backend/services/bandCheck/bandcamp.js` (`fetchCatalogue`)
- Modify: `backend/services/bandcampLyrics/match.js` (export `titleKey`)
- Test: `backend/test/bandCheckBandcamp.test.js`

**Interfaces:**
- Produces: `fetchCatalogue(origin, { artistName, first = [], done })`. `first`: release names; releases whose address slug matches one are read before the others (and so are never lost to the 40 cap). `done(releases)`: called after each release read; `true` stops reading. Without them, behaviour is unchanged.
- Produces: `titleKey(title)` exported from `bandcampLyrics/match.js`.

- [ ] **Step 1: Write the failing tests**

```js
test('releases named in `first` are read first, even from beyond the cap', async () => {
  // /music lists a0..a59 then /album/blood-of-the-beasts; every release page is served
  const cat = await a.fetchCatalogue(ORIGIN, { first: ['Blood of the Beasts (Remastered)'] });
  assert.equal(urls[1], ORIGIN + '/album/blood-of-the-beasts');
  assert.equal(cat.releases.length, 40);
  assert.equal(cat.truncated, true);
});
test('reading stops as soon as `done` says so', async () => {
  // /music lists one, two, three
  const cat = await a.fetchCatalogue(ORIGIN, { done: (releases) => releases.length === 1 });
  assert.deepEqual(cat.releases.map((r) => r.name), ['One']);
  assert.deepEqual(urls, [ORIGIN + '/music', ORIGIN + '/album/one']);
});
```

- [ ] **Step 2: Run** `cd backend && node --test test/bandCheckBandcamp.test.js`. Expected: the two new tests FAIL, the rest pass.
- [ ] **Step 3: Implement.** A slug and a name match when `titleKey` of each, spaces removed, are equal, or the slug starts with the name and the name is 4+ characters (ordering only, so a miss costs time, not correctness). Stable sort before the 40 slice.
- [ ] **Step 4: Run** the same command plus `test/bandCheckService.test.js` and `test/bandcampCatalogueLyrics.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: the Bandcamp reader can read named releases first and stop early`

### Task 3: The check and its route

**Files:**
- Create: `backend/services/bandCheck/songCheck.js`
- Modify: `backend/services/bandCheck/index.js` (export `cachedCatalogue`)
- Modify: `backend/routes/admin.js`
- Test: `backend/test/songCheck.test.js`

**Interfaces:**
- Consumes: `artists.get` (`name`, `bandcamp_url`, `playlist_songs`), `fetchCatalogue` options, `titleKey`, `artistEnrichment.getReview(...).links.bandcamp[].url`.
- Produces: `cachedCatalogue(artistId, source, value, now = Date.now)` -> the Catalogue tab's read if under 5 minutes old, else null.
- Produces: `checkSongs(db, artistId, url, { suggested = [], adapter })` -> `{ url, total, songs: [{ id, found, same_release }], label_no_match, partial }`. `url` is the normalised origin. Errors: `BAD_INPUT` (not text; no published songs), `NOT_FOUND` (unknown artist; address not saved or suggested), and the adapter's coded errors.
- Produces: `POST /api/admin/artists/:id/check-songs {url}` answering that object; errors through `bandCheckError`.

- [ ] **Step 1: Write the failing tests** (fake `fetch` into the real adapter, `sleep` a no-op; `urls` records what was fetched):

```js
// saved page, two releases: album "No Cure" has "Transaction", album "Other" has "Like Animals"
assert.deepEqual(r.songs, [
  { id: transaction, found: true, same_release: true },
  { id: likeAnimals, found: true, same_release: false },
  { id: loose, found: false, same_release: false },
]);
assert.deepEqual([r.url, r.total, r.label_no_match, r.partial], ['https://zzzsck.bandcamp.com', 3, false, false]);
```

Further cases, one test each:
- `ZZZSCK Don’t Stop (Remastered)` on the playlist matches the track `ZZZSCK Dont Stop`.
- A suggested address is accepted; its album-named releases are read first and reading stops once all are found (`urls` stops there).
- A label page with nothing credited to the artist: `label_no_match: true`, nothing found.
- 41+ releases and a song missing: `partial: true`; all found: `partial: false`.
- `https://zzzsck-other.bandcamp.com` (not suggested), `https://example.com`, and `42`: reject `NOT_FOUND`, `NOT_FOUND`, `BAD_INPUT`, with `urls` empty.
- No published songs: `BAD_INPUT`, `urls` empty.
- A catalogue already read by `bandCheck.checkBand` (same artist, saved page) is used: no further fetch.
- A failing fetch rejects with code `UPSTREAM` and a message that holds no URL.
- Route (router mounted as in `test/enrichmentRoutes.test.js`): 401 without the admin header; 404 for an address the artist does not have; 400 with no `url`.

- [ ] **Step 2: Run** `cd backend && node --test test/songCheck.test.js`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement.** Allowed addresses: `normalizeBandcampOrigin` of the saved page and of each `suggested`; the request's normalised origin must be among them. Use the cached catalogue for the saved page when there is one. Otherwise `fetchCatalogue(origin, { artistName, first: releases of the playlist songs, done: every title found })`. A song is found when any track has its `titleKey`; `same_release` when such a track sits on a release whose squashed name equals the song's. `partial` = `truncated` and something not found. The route gets `suggested` from `getReview(pool, id).links.bandcamp`.
- [ ] **Step 4: Run** `cd backend && node --test test/songCheck.test.js test/enrichmentRoutes.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: check a Bandcamp page for the artist's playlist songs`

### Task 4: The button, the marks, and the docs

**Files:**
- Modify: `frontend/src/utils/songCheck.js`, `songCheck.test.js`
- Create: `frontend/src/components/admin/useSongChecks.js`, `CheckSongs.jsx`
- Modify: `ArtistWorkbench.jsx`, `IdentitySection.jsx`, `LinksTable.jsx`, `PlaylistSongs.jsx`, `admin.css`
- Modify: `CLAUDE.md`, `docs/PROJECT_STATE.md` (CRLF: stage with `git -c core.autocrlf=false add`)

**Interfaces:**
- Consumes: the route of Task 3.
- Produces: `checkable(url)` (an http(s) `*.bandcamp.com` address), `checkSummary(result, songs, artistName)` -> `{ text, tone: 'ok'|'warn' }`, `songMark(result, songId)` -> `{ text: 'same release'|'title found'|'not found', found }`, or null when there is no result or nothing could be checked (`label_no_match`).
- Produces: `useSongChecks(artistId)` -> `{ checks: Map<url, { busy, result, error }>, last: url|null, run(url) }`, held by `WorkbenchBody` so a tab switch keeps it.

- [ ] **Step 1: Write the failing tests** for the exact copy:

| result | text | tone |
|---|---|---|
| 2 of 2 found | `Found 2 of 2 songs` | ok |
| 1 of 1 found | `Found 1 of 1 song` | ok |
| 1 of 2 found | `Found 1 of 2. Not found: Like Animals` | warn |
| 1 of 6 found, 5 missing | `Found 1 of 6. Not found: B, C, D and 2 more` | warn |
| 0 of 2 | `Found none of your 2 songs. That doesn't rule the page out.` | warn |
| 0 of 1 | `Didn't find your song. That doesn't rule the page out.` | warn |
| `label_no_match` | `A label page with nothing credited to Sect.` | warn |
| `partial` | the text above, then ` Only the first 40 releases were read.` (with a full stop added first) | warn |

Plus `checkable` for `https://a.bandcamp.com` (true), `https://bandcamp.example.com`, `javascript:alert(1)`, `null` (false), and `songMark` for each of the three answers and both nulls.

- [ ] **Step 2: Run** `cd frontend && node --test src/utils/songCheck.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** the functions; the hook (`adminFetch` through `bandCheckApi.api`, ignore a late answer after unmount); `CheckSongs` (button `Check songs`, `Checking…` while busy and disabled, `Check again` afterwards; error: `Couldn't read this page. Try again.`; result in a `role="status"` element). In `LinksTable` put it on its own line under the saved Bandcamp row and inside each Bandcamp suggestion, only when `checkable` and the artist has published songs. `PlaylistSongs` shows, for `last` with a result, `Marks are for <shortAddress>` and each row's `songMark`.
- [ ] **Step 4: Run** `cd frontend && node --test && npm run lint && npm run build`. Expected: all pass, 0 lint errors.
- [ ] **Step 5: Check it in a mock harness** (throwaway Vite on :5199 in the scratchpad, never the real password): one found-both, one found-none, one failing page; desktop and a 390px frame; Open/Clear/Change/Accept/Skip still one column each.
- [ ] **Step 6: Read one real page** with the service from a scratchpad script (read-only; an artist with a saved or suggested Bandcamp page) and confirm the answer matches the page.
- [ ] **Step 7: Update** `CLAUDE.md` (the artist links entry) and `PROJECT_STATE.md`; run `cd backend && npm test`. Expected: all pass.
- [ ] **Step 8: Commit** `feat: check songs on the artist page`
