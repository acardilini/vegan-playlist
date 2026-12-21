# My playlist: build a list, take it to YouTube or anywhere else (pre-freeze item vi)

Status: design, awaiting the curator's approval. Date: 2026-12-20. Website feature freeze: 23 December 2026.

## Intent and why

The curator's idea (2026-12-16) was a play function someone can leave running in the background. Research on 2026-12-20 found that **YouTube's developer policy forbids background play and separating audio from video**, and our song pages play through YouTube's embedded player, so a player that keeps going with the screen off is not allowed. Spotify's sign-in route for creating playlists is closed to us (Personal tier: 5 authorized users; the public tier asks for a registered business and large audience). So the site does **not play anything**. Instead a visitor builds a list of songs and **takes it away to YouTube** (or pastes it into a converter for Spotify and others), where the platform plays it and background play is the platform's business.

The headline case, in the curator's words: "If someone wants to listen to all the blues songs, it would be good if they could easily open that set of songs in a YouTube list."

## Goals

1. A visitor can add songs to **My playlist** from song cards, the song page, the artist page's song rows and the similar-song cards.
2. On Browse, with any filter or search applied, one click **opens every matching song in a YouTube list**, and another adds every matching song to My playlist.
3. My playlist is a page the visitor can review, trim, copy, share and open in YouTube.
4. Nothing is stored about the visitor on our server. No accounts.
5. It meets the standard set by the accessibility review (WCAG 2.2 AA, phone-first, 24 px targets, keyboard use, polite announcements) from the first commit.

## Non-goals

- Playing audio or video on our site (beyond the existing song-page embed).
- Accounts, server-stored lists, several named lists, reordering, a public gallery of lists.
- Creating playlists in someone's Spotify, YouTube or Apple account (no API use, no sign-in).
- A Spotify, Apple Music, Deezer or Tidal export. Those users get "Copy list" for a converter.

## Anti-goals (would make it a failure even if it works)

- Using the YouTube Data API or the IFrame API for this, or hiding, shrinking or restyling any YouTube player.
- Putting anything about a visitor on our server: no list, no ids, no analytics event.
- Making a phone user scroll sideways, or adding controls that crowd the cards (the curator prefers less UI).
- Letting an unpublished, pending or rejected song appear in an export. Every read keeps `status = 'included' AND published = true`.

## Constraints

- Feature freeze 23 December 2026; YAGNI.
- Phone-first; accessibility as above, including every new page and control swept with axe at 1280 and a real 375 px viewport and added to `docs/ACCESSIBILITY_CHECK.md`. The statement's "Last reviewed" date is **not** changed by this work (the curator: only when an accessibility review is done).
- The YouTube link format `https://www.youtube.com/watch_videos?video_ids=ID1,ID2,...` is **not documented by YouTube**. Tested 2026-12-20: it redirected to a temporary playlist with no sign-in. Its per-list cap (commonly said to be 50) is unconfirmed, so the first task tests it live with about 60 real ids and sets one constant from the result. If YouTube ever stops honouring it, "Copy list" still works; say so in the code comment.
- Public boundary (`dataBoundary.js`): the new reads touch only `songs`, `song_artists`, `artists`, `albums`, `youtube_videos`, all public tables. No lyrics, transcripts or analysis tables.
- Repo conventions: sentinel per backend test file, explicit `git add` paths, CRLF files edited per hunk.

## Approaches considered

1. **Export from the current view only** (button on Browse results). Simplest, but you can only export what a filter can express.
2. **A hand-picked list only.** Flexible, but "all the blues songs" would mean ticking 87 songs.
3. **Fixed playlists the curator publishes on Spotify and YouTube.** Native, but manual upkeep and no visitor-made lists.

The curator chose **1 and 2 together**, and for Browse chose **both buttons** ("Add all N to my playlist" and "Open all N in YouTube"). The old Playlists tab becomes the My playlist tray.

## The design

### What the visitor sees

- **Nav:** the "Playlists" item becomes **My playlist** with a count badge when the list is not empty (the badge text is part of the link's name, e.g. "My playlist, 3 songs"). `/playlists` redirects to `/my-playlist`. The public `PlaylistsPage` and `PlaylistDetailPage` and the `/playlist/:id` route are removed (there are no playlists in the database; the backend `/api/playlists` routes and the admin Manage Playlists tab stay untouched).
- **Add button** (`AddToPlaylistButton`): a small toggle on each song card, similar-song card, artist-page song row and the song page hero (beside Share). Visible text `Add` / `Added`; it is a real `<button type="button">` with `aria-pressed`. Its accessible name must start with its visible text (WCAG 2.5.3) and must not change with the state when `aria-pressed` carries the state (use a constant name such as "Add to my playlist: <title>" with a visible "+ Add" / "✓ Added" that is `aria-hidden` decoration, or the reverse; the builder picks one pattern and uses it everywhere, checked by axe `label-content-name-mismatch`). On cards it sits above the stretched card link (`position: relative; z-index: 1`) and is at least 24 px. A polite status region in the app shell announces "Added <title>. My playlist has 3 songs." and "Removed <title>.".
- **Browse results:** above the results grid, next to the "87 songs found" heading, two buttons: **Add all 87 to my playlist** and **Open all 87 in YouTube**. Both act on every matching song, not just the page shown. If the playlist limit stops some being added, the status says "Added 300 of 480; My playlist holds up to 300." If more than one YouTube list is needed, "Open in YouTube" reveals a short list of links "Part 1 (songs 1 to 50)", "Part 2 ..." (never opens many tabs at once: pop-up blockers). A line says how many songs have no video and were left out.
- **Artist page:** one **Add all N songs** button.
- **`/my-playlist`:**
  ```
  My playlist · 12 songs                        [Clear list]
  Saved in this browser only.
  [Open in YouTube]  [Copy list]  [Copy share link]
  (2 songs have no video, so YouTube skips them)
  1  Song title — Artist                        [Remove]
  ...
  ```
  Each title links to its song page and passes `listState(ids)` so Previous / Next works from the list. Remove moves focus to the next row's Remove button (or the heading when the list is empty). Empty state: a sentence and links to Browse and Explore. Clear asks first, in the page (not `window.confirm`).
- **Shared link:** `/my-playlist?songs=12,40,7` shows that list as a shared view: a note "A shared playlist (3 songs)", the same Open and Copy buttons, (curator 2026-12-21: no "Add these to my playlist" button, the view only shows and exports the shared list). It never overwrites the visitor's own list. Unknown, unpublished or malformed ids are ignored; a link with no usable ids shows the empty state.

### How it behaves

- **Storage:** `localStorage` key `vp.myPlaylist` holding `{v: 1, ids: [numbers]}` (ids only, so titles never go stale). Limit **300 songs**. Reading is defensive: invalid JSON, a wrong shape, duplicates or non-integers are dropped. If `localStorage` throws (private mode), the list lives in memory for the session and the page says it will not be saved. Changes sync across tabs via the `storage` event.
- **State module** (pure, node-tested): `utils/myPlaylist.js` with `parseStored`, `addIds(ids, list, max)` (appends new ids in order, returns `{list, added, blocked}`), `removeId`, `clear`, and `parseShared(search)`. A tiny store and `useMyPlaylist` hook (`useSyncExternalStore`) sit on top.
- **YouTube links** (pure): `utils/playlistExport.js` `youtubeParts(songs, perList)` takes `{id, title, youtube_id}` rows, skips rows with no `youtube_id`, drops duplicate video ids, splits into parts of `perList` (the constant set by task 1) and returns `[{url, from, to, count}]` plus `skipped`. `listText(songs)` returns `Title – Artist` lines. Copy uses `navigator.clipboard` with a fallback to a selected `<textarea>` and a polite "Copied" status.
- **Which video:** the same one the song page shows: the primary `youtube_videos` row, else the lowest id. The builder reads how `routes/youtube.js` / the song page choose and matches it (a test pins parity). A song with `no_video_display` set and no video is simply skipped.

### Backend

Two read-only public routes on the existing `/api/spotify` router, both gated `status = 'included' AND published = true`:

1. `GET /api/spotify/songs/by-ids?ids=1,2,3` returns `{songs: [{id, title, artists: [names], year, youtube_id}]}` for the live songs among the ids, **in the order given**. `ids` must be digits and commas only, 1 to 300 ids, else 400 `{error: 'Bad request'}` (reuse `utils/params.js` `parseId`). Unknown or non-live ids are silently absent.
2. `GET /api/spotify/search/export?<the same filter params as /search>` returns `{total, songs: [{id, title, artists, youtube_id}]}` for **every** matching song (no paging; hard ceiling 2000, far above the 1,347 live songs, `total` is the real match count). It builds its WHERE with `browse.buildWhere(req.query)` exactly as `/search` does, and orders with `browse.buildOrderBy`. **Parity is a test:** for several filter sets (none, a genre, a query, a year range) its `total` equals `/search`'s `pagination.total` and its ids equal the union of `/search`'s pages. To avoid two copies of the join logic drifting, the builder moves the join assembly into a small shared function used by both routes.

Both are covered by the existing per-IP public limiter, never return a message or SQL on error (the shared `errorHandler` / fixed 500), and are added to `scripts/publicSmoke.js` with real ids. No migration, no new table, nothing to classify in `dataBoundary.js`.

### Accessibility requirements specific to this feature

- Toggles use `aria-pressed`; the announcement region is polite and one per app (not per button).
- Remove and Clear are native buttons; focus is moved deliberately after Remove (above).
- "Open in YouTube" parts are real links with visible, distinct text; the link opens in the same tab unless the curator prefers a new one (the builder says which in the PR notes; if a new tab, the link text says "(opens YouTube)").
- The count badge in the nav does not make the link name mismatch its visible text.
- The page has one `h1`, a title via `pageTitles.js` (`/my-playlist` -> "My playlist"), no sideways scroll at 320 px, targets of 24 px or more.
- The final task sweeps `/my-playlist` (empty, with songs, shared view) and Browse with the new buttons at 1280 and a real 375 px viewport and records them in `docs/ACCESSIBILITY_CHECK.md`.

### What is left to the builder

Exact button styling and copy within the constraints above; the order and spacing of the new controls on each card; whether the shared helper for join assembly is a function or a module; naming inside the files.

## Risks and how they are handled

| Risk | Handling |
| --- | --- |
| YouTube stops honouring `watch_videos` | Undocumented feature; code comment says so; Copy list remains; the page text does not promise a count it cannot keep |
| The real per-list cap differs from 50 | Task 1 tests it live and sets the constant |
| A big "Add all" fills the 300 limit | The status says how many were added and the limit; nothing silently dropped |
| Card buttons collide with the stretched link or crowd the card | z-index rule and the 24 px target rule; checked on a phone-width card by axe and by eye |
| An export leaks a song that is not live | Every read filters live songs; a test inserts a pending and an unpublished song and asserts neither appears |
| A shared link carries junk | Ids parsed as positive integers, capped at 300, then validated against the database |

## Tests

Backend (sentinel per file): by-ids order, live-only, bad input 400, limit; export parity with `/search`, live-only (pending and unpublished songs excluded), video choice parity with the song page, ceiling. Frontend (node): `myPlaylist.js` (parse, add with limit, remove, shared parse), `playlistExport.js` (skip, dedupe, split at the cap, text lines). Manual: the live YouTube cap test, the smoke steps, axe sweeps.

## Plan shape (for the plan, roughly 9 tasks)

1. Live YouTube cap test and `playlistExport.js` + `myPlaylist.js` pure modules with tests.
2. Backend `by-ids` and `search/export` (+ shared join helper, parity tests, smoke script).
3. Store, hook, announcement region, `AddToPlaylistButton`.
4. Add button on cards, similar-song cards, artist rows, song page.
5. `/my-playlist` page (own list and shared view), nav item and badge, redirect, remove the old public Playlists pages.
6. Browse bulk buttons and the YouTube parts list; artist "Add all".
7. Accessibility sweep and fixes for the new surfaces; `ACCESSIBILITY_CHECK.md`.
8. Docs (`CLAUDE.md`, `PROJECT_STATE.md`, `PROJECT_PLAN.md`), full verification.

Also in the same branch (a separate small commit, curator-approved 2026-12-20): hide the public nav's **Admin** link outside development (`import.meta.env.DEV`), so the curator still sees it under `npm run dev`; `/admin` stays reachable by URL; and correct the CLAUDE.md note about re-dating the accessibility statement (date only when a review is done).
