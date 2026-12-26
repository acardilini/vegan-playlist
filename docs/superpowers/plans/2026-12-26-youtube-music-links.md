# YouTube Music Links Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A YouTube Music link in a song page's "Listen on" row, pointing only at the official track, found mostly without the curator's help.

**Architecture:** `youtube_music` becomes a fourth platform in the existing `song_platform_links` machinery. The Find links run first checks each song's stored videos with the official YouTube API, then searches for the rest; a database trigger removes a link when the video it came from is removed.

**Tech Stack:** Node/Express, PostgreSQL, React, `node:test`. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-26-youtube-music-links-design.md`

## Global Constraints

- Only the official YouTube Data API v3. Never `youtubei`.
- Link form: `https://music.youtube.com/watch?v=<video id>`, id `^[A-Za-z0-9_-]{11}$`. Label: `YouTube Music`.
- Row order on the song page: Spotify, Apple Music, YouTube Music, Deezer, Tidal. Confirmed links only.
- Every YouTube request lives in `backend/services/youtubeSearch.js`. Nothing logs or rethrows a request address, the key, or a fetch error's message.
- Only public titles and artist names are sent to YouTube.
- A search result is never confirmed automatically.
- No daily search limit: search until no songs are left or YouTube answers that the allowance is used up.
- The run never adds, changes or removes a song's videos.
- No test touches the network. Fixture prefixes: `ZZZMUS` (trigger), `ZZZPLK` (existing link tests), `ZZZYT` (existing YouTube tests). Every run and bulk confirm in a test is limited to fixtures (`songIds`, `titleLike`).
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`. Stage named paths only; never `backend/data/world_hex_atlas.json` or `backend/data/stories/from-shouts-to-growls.md`.

## Review Focus

- A non-Latin artist or title must not match a different one because both normalise to nothing (Task 3).
- A song with several artists: the Topic channel of the second artist counts (Task 3).
- The allowance runs out part way: unsearched songs are not marked searched, and Deezer and Apple still run (Task 3).
- The curator replaces a wrong video: the old link goes and the next run finds the new one (Tasks 1 and 3).
- Titles arriving with HTML entities (`Don&#39;t`) must compare equal (Task 2).

---

### Task 1: Migration and trigger

**Files:**
- Create: `backend/database/migrations/037_youtube_music_links.sql`
- Test: `backend/test/youtubeMusicTrigger.test.js`

**Interfaces:**
- Produces: `song_platform_links` accepts platform `youtube_music` and source `youtube_video`; column `songs.youtube_music_searched_at TIMESTAMP`; trigger `youtube_videos_drop_music_link`.

- [ ] **Step 1: Write the failing tests.** Each makes an included, unpublished `ZZZMUS` song with `youtube_videos` rows, inserts links by SQL, and reads back the song's `(platform, source)` pairs as `links(song)`.

```js
const MU = (v) => `https://music.youtube.com/watch?v=${v}`;
test('removing the video removes the link made from it, and nothing else', async () => {
  // videos A, B; links: youtube_music/youtube_video/MU(A) confirmed, deezer
  await pool.query('DELETE FROM youtube_videos WHERE id=$1', [rowA]);
  assert.deepEqual(await links(song), [['deezer', 'isrc']]);
});
test('changing the video id removes it too', async () => { /* UPDATE youtube_id on rowA -> [] */ });
test('a second row of the same video keeps the link; a link found by search stays', async () => {
  // two rows of video A, delete one -> link stays. A youtube_music/search link for MU(A): delete both rows -> stays.
});
test('making another video primary leaves the link alone', async () => { /* UPDATE is_primary -> link stays */ });
```

- [ ] **Step 2: Run** `cd backend && node --test test/youtubeMusicTrigger.test.js`. Expected: FAIL on the platform check constraint.

- [ ] **Step 3: Write the migration** (re-runnable), with a header comment in the style of `028_platform_links.sql`:

```sql
ALTER TABLE song_platform_links DROP CONSTRAINT IF EXISTS song_platform_links_platform_check;
ALTER TABLE song_platform_links ADD CONSTRAINT song_platform_links_platform_check
  CHECK (platform IN ('deezer', 'apple_music', 'tidal', 'youtube_music'));
ALTER TABLE song_platform_links DROP CONSTRAINT IF EXISTS song_platform_links_source_check;
ALTER TABLE song_platform_links ADD CONSTRAINT song_platform_links_source_check
  CHECK (source IN ('isrc', 'search', 'youtube_video'));
ALTER TABLE songs ADD COLUMN IF NOT EXISTS youtube_music_searched_at TIMESTAMP;

CREATE OR REPLACE FUNCTION drop_youtube_music_link() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM song_platform_links l
   WHERE l.song_id = OLD.song_id AND l.platform = 'youtube_music' AND l.source = 'youtube_video'
     AND l.url = 'https://music.youtube.com/watch?v=' || OLD.youtube_id
     AND NOT EXISTS (SELECT 1 FROM youtube_videos v WHERE v.song_id = OLD.song_id AND v.youtube_id = OLD.youtube_id);
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS youtube_videos_drop_music_link ON youtube_videos;
CREATE TRIGGER youtube_videos_drop_music_link AFTER DELETE OR UPDATE OF youtube_id, song_id ON youtube_videos
  FOR EACH ROW EXECUTE FUNCTION drop_youtube_music_link();
```

- [ ] **Step 4: Apply to the local database** with a scratchpad script that loads `backend/.env` and runs the file through `pool.query`. Expected: no error, and running it a second time also succeeds.
- [ ] **Step 5: Run the tests.** Expected: 4 pass.
- [ ] **Step 6: Commit** `feat: youtube_music platform and the trigger that keeps its links honest`.

### Task 2: The two YouTube requests

**Files:**
- Modify: `backend/services/youtubeSearch.js`
- Test: `backend/test/youtubeSearch.test.js`

**Interfaces:**
- Consumes: the file's `callApi`, `decodeEntities`, `coded`.
- Produces:
  - `lookupVideos(ids: string[], {fetchImpl, apiKey}) -> Promise<Map<id, {title, channel}>>` (50 ids a request, `part=snippet`; unknown ids absent)
  - `searchMusicVideos(query: string, {fetchImpl, apiKey}) -> Promise<{youtube_id, title, channel}[]>` (`type=video`, `videoCategoryId=10`, `maxResults=10`)
  - Both decode entities and throw `.code` `NOT_SET` (no key, before any request), `QUOTA`, `CONFIG` or `UPSTREAM`.

- [ ] **Step 1: Write the failing tests** using the file's `fakeFetch`:

```js
test('lookupVideos asks 50 at a time and decodes titles', async () => {
  // 120 ids -> 3 calls; an item titled 'Don&#39;t' comes back "Don't"; an id YouTube does not return is absent
});
test('searchMusicVideos searches music videos only', async () => {
  // the URL has type=video, videoCategoryId=10, maxResults=10; result shape {youtube_id, title, channel}
});
test('both report a used-up allowance and a missing key, without the key in the message', async () => {
  // status 403 {error:{errors:[{reason:'quotaExceeded'}]}} -> code QUOTA; apiKey '' -> code NOT_SET and zero calls
  assert.ok(!err.message.includes(KEY));
});
```

- [ ] **Step 2: Run** `cd backend && node --test test/youtubeSearch.test.js`. Expected: FAIL, `lookupVideos is not a function`.
- [ ] **Step 3: Implement the two functions** and export them.
- [ ] **Step 4: Run again.** Expected: all pass.
- [ ] **Step 5: Commit** `feat: look up and search official YouTube tracks`.

### Task 3: Finding the links

**Files:**
- Modify: `backend/services/platformLinks.js`
- Test: `backend/test/platformLinksRun.test.js`, `platformLinksConfirmExact.test.js`, `platformLinksRoutes.test.js`

**Interfaces:**
- Consumes: Task 1's schema; `lookupVideos`, `searchMusicVideos`.
- Produces:
  - `topicArtist(channel) -> string | null` (the name before ` - Topic`)
  - `officialMatch({title, channel}, {title, artists: string[]}) -> boolean`
  - adapters `youtubeVideos(ids)`, `youtubeSearch(query)`, in `defaultAdapters()`
  - `getRun` adds `found.youtube_confirmed`, `found.youtube_proposed`, and `youtube: null | 'not_set' | 'quota' | 'error'`

Rules:
- `officialMatch`: `topicArtist` present; `stripThe(normName())` of it equals that of a credited artist; `normTitle` of both titles equal. An empty key never matches.
- The YouTube part runs first, and only when both youtube adapters exist (so older fakes skip it).
- **Stored videos:** included songs with no confirmed `youtube_music` row; artists in `song_artists.id` order; videos in `is_primary DESC, created_at DESC, id DESC` order; one `youtubeVideos` call for all ids. First video passing `officialMatch` is saved confirmed with the SQL below; otherwise the first Topic video is inserted proposed, `ON CONFLICT DO NOTHING`. Source `youtube_video`; `match_title` is the video title, `match_artist` the channel without ` - Topic`.

```sql
INSERT INTO song_platform_links AS l (song_id, platform, url, status, source, match_title, match_artist)
VALUES ($1,'youtube_music',$2,'confirmed','youtube_video',$3,$4)
ON CONFLICT (song_id, platform) DO UPDATE SET url=EXCLUDED.url, status='confirmed', source='youtube_video',
  match_title=EXCLUDED.match_title, match_artist=EXCLUDED.match_artist
WHERE l.status <> 'confirmed' AND NOT (l.status='rejected' AND l.url=EXCLUDED.url)
```

- **Search:** included songs with at least one artist, no `youtube_music` row and `youtube_music_searched_at IS NULL`, `published DESC, id`. Query `<first artist> <title>`. The first result passing `officialMatch` is inserted proposed, source `search`. Stamp `youtube_music_searched_at` only after an answered search. Pause `gaps.youtube` (default 200).
- Errors: `NOT_SET`, `QUOTA` or `CONFIG` sets `run.youtube` (`not_set`, `quota`, `error`) and ends the YouTube part; `UPSTREAM` skips that song, and three in a row end it with `error`. An error in the stored-video step also skips the search. Deezer and Apple always run.
- `PLATFORMS` gains `youtube_music`; `PUBLIC_ORDER` is apple_music, youtube_music, deezer, tidal.
- `confirmExact` / `counts` cover `apple_music` and `youtube_music`, updating by `(song_id, platform)` pairs and counting links.

- [ ] **Step 1: Write the failing tests.** In the run file add `fakeYt({videos, results, error})` on top of `fake()`, and helpers to add a video to a song.

```js
test('officialMatch: a Topic channel, a credited artist and the same title', () => {
  const song = { title: 'Meat Is Murder (Remastered)', artists: ['FA!R', 'The Guests'] };
  assert.ok(pl.officialMatch({ title: 'Meat Is Murder', channel: 'Guests - Topic' }, song));
  assert.ok(!pl.officialMatch({ title: 'Meat Is Murder', channel: 'Guests' }, song));
  assert.ok(!pl.officialMatch({ title: 'Meat Is Murder', channel: 'Other - Topic' }, song));
  assert.ok(!pl.officialMatch({ title: 'Другое', channel: 'Кино - Topic' }, { title: 'Война', artists: ['Алиса'] }));
  assert.ok(!pl.officialMatch({ title: '()', channel: 'X - Topic' }, { title: '()', artists: ['X'] }));
});
test('a stored official track is saved confirmed, taking the second video when the first is not official', ...)
  // row: ['youtube_music', MU(second), 'confirmed', 'youtube_video']; found.youtube_confirmed === 1; no search call
test('an official track under another name is only proposed', ...)          // status proposed, match_artist 'Someone Else'
test('search proposes a match once, and a miss is not searched again', ...)
  // first run: hit song -> proposed/search; miss song -> no row, searched_at set. second run: zero search calls
test('a song with no Spotify id is looked at', ...)
test('a used-up allowance stops YouTube without marking songs, and Deezer and Apple still run', ...)
  // run.youtube === 'quota'; searched_at null; deezer and apple rows present; run.state 'done'
test('the curator video replaces a waiting or rejected suggestion, never the rejected video or a confirmed link', ...)
test('after the video is replaced, the next run links the new one', ...)
```

Also update: the two existing `found` / `counts` assertions to include the YouTube keys, and add `youtube_music` to the `publicLinks` order test. In the confirm-exact file add an exact and a bracketed `youtube_music` proposal (only the exact one is confirmed). In the routes file assert the public song read lists `apple_music`, `youtube_music`, `deezer`.

- [ ] **Step 2: Run** `cd backend && node --test test/platformLinksRun.test.js test/platformLinksConfirmExact.test.js test/platformLinksRoutes.test.js`. Expected: FAIL, `officialMatch is not a function`.
- [ ] **Step 3: Implement** in `platformLinks.js`. `candidateSongs` for Deezer and Apple stays as it is.
- [ ] **Step 4: Run again, then** `npm test`. Expected: all pass.
- [ ] **Step 5: Commit** `feat: find YouTube Music links`.

### Task 4: Screens and the broken-link choice

**Files:**
- Modify: `frontend/src/utils/platformLinks.js`, `components/admin/PlatformLinksSection.jsx`, `components/admin/PlatformLinksCard.jsx`, `utils/suggestForm.js`, `utils/reportsModel.js`, `backend/utils/suggestionInput.js`
- Create: `frontend/src/utils/platformRunText.js`, `platformRunText.test.js`
- Test: `frontend/src/utils/platformLinks.test.js`, `suggestForm.test.js`, `reportsModel.test.js`, `backend/test/suggestionInput.test.js`

**Interfaces:**
- Consumes: Task 3's `getRun` shape and `counts.confirmed.youtube_music`.
- Produces: `runLine(run) -> string`, the card's progress and finished sentence.

- [ ] **Step 1: Write the failing tests.**

```js
assert.deepEqual(out.map((x) => x.key), ['spotify', 'apple_music', 'youtube_music', 'deezer', 'tidal']);
const found = { deezer: 1, apple_proposed: 2, youtube_confirmed: 3, youtube_proposed: 4 };
assert.match(runLine({ state: 'done', found, skipped: 0 }), /3 new on YouTube Music and 4 to check/);
assert.match(runLine({ state: 'done', found, youtube: 'quota' }), /allowance for today is used up/);
assert.match(runLine({ state: 'done', found, youtube: 'not_set' }), /no API key/);
assert.match(runLine({ state: 'running', done: 5, total: 9, found }), /Looked at 5 of 9 songs/);
// suggestionInput: {kind:'broken_link', field:'youtube_music'} with a note is accepted
// suggestForm: the broken_link choices include ['youtube_music', 'YouTube Music']
// reportsModel: the label for broken_link:youtube_music is 'YouTube Music link'
```

- [ ] **Step 2: Run** `cd frontend && node --test` and `cd backend && node --test test/suggestionInput.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement.** The card shows `YouTube Music N`, says `links to check`, takes its sentence from `runLine`, and its button title mentions that YouTube's daily allowance is used up by a large run. Add `youtube_music` wherever `apple_music` appears in the five other files.
- [ ] **Step 4: Run** `cd frontend && node --test && npm run lint && npm run build && npm run check:bundle`, then `cd backend && npm test`. Expected: all pass, 0 lint errors.
- [ ] **Step 5: Commit** `feat: show YouTube Music links`.

### Task 5: Documents

**Files:**
- Modify: `CLAUDE.md` (the Platform links bullet, including "YouTube deliberately absent"), `docs/PROJECT_STATE.md` (Current State, Decision Log, Changelog; CRLF)
- Add: `docs/MAIN_PROJECT_YOUTUBE_MUSIC_HANDOFF.md`, so the design's reference resolves

- [ ] **Step 1: Update the documents.** Record: official API only; no search limit; the wrong videos on songs 91, 293 and 578 are fixed locally and go live with the next publish.
- [ ] **Step 2: Commit** `docs: YouTube Music links`, checking `git diff --stat --cached` first.
- [ ] **Step 3: Give the curator the smoke steps:** restart the backend; Admin > Dashboard > **Find links**; check the YouTube Music count, open **Check links**, and open a song page with a confirmed link.
