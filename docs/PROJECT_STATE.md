# The Vegan Playlist — Project State

_This is th- **2026-11-09 (Artist links + homepage Artists strip)** - song page: each credited artist now links to `/artist/:id` (`SongDetailPage.jsx`). Homepage: when the search text matches artist names, an "Artists" strip of up to 5 chips (name + song count) shows above the song results with a "See all artists" link to `/artists?q=`; nothing shows for topic searches. `/api/spotify/artists/search` gained `name_only=1` (the artist page still searches bios and notes). Live-checked `?q=kold` (1 chip), `?q=vivisection` (none), `?q=the` (5 chips). Data note: two artist rows are both named "xapothecaryx" (9 and 8 songs), a likely duplicate to merge in the admin. Not committed yet.

e **living document**. Read it at the start of every session; update it at the end._
_See [`PROJECT_PLAN.md`](./PROJECT_PLAN.md) for the full roadmap._

---

## Current State

- **Latest (2026-12-26, newest): BROKEN VIDEO ALSO LISTS VIDEOS VISITORS CAN'T WATCH.** A song is listed when none of its videos plays (age restricted, embedding off, removed), with the reason on the row; **Check videos** on the rail asks YouTube again. Migration 038 is applied to the curator's local database (two new columns; row counts unchanged). First check: 1415 videos, 17 blocked, 4 songs with none that works (Arch Enemy, Anti-System, Social Stigma, Street Justice).
- **Latest (2026-12-26, newest): ADMIN RAILS KEEP THEIR SEARCH.** Back from a song or artist returns to the same search, page and filters (song rails, the Spotify lists, artist rails). Checked on a temporary copy of the screens with made-up lists, not in the logged-in app.

- **Latest (2026-12-26, newest): YOUTUBE MUSIC LINKS - LIVE IN CODE (merged and pushed from `session-youtube-music`); the links reach the site with the next snapshot publish.** Plan `docs/superpowers/plans/2026-12-26-youtube-music-links.md`, design `docs/superpowers/specs/2026-12-26-youtube-music-links-design.md`. **Find links** now also finds each song's official YouTube Music track (official YouTube API only): from the song's own videos, then by search until the day's allowance is used up (about 5 days for the first pass). Migration 037 is applied to the curator's local database (it adds only; row counts were unchanged); the live database gets it with the next snapshot publish. Review items 19-25 in `docs/DEFERRED_MINORS.md` are all fixed. First run done: 856 YouTube Music links confirmed and 58 to check; press **Find links** daily until the search is complete (98 songs searched so far). Also fixed: songs could never leave **Broken video** (failed analysis rows carry no date). **For the curator:** 15 live songs show an age-restricted video (To The Grave - Found Footage and Der W - Fleisch have unrestricted official uploads), and video `eTUTs_UzmzA` is on three different bands' songs. Found on the way: songs 91, 293 and 578 played the wrong video; the curator has fixed them locally, and the live site needs the next snapshot publish.
- **Latest (2026-12-26): BEING FOUND ON SEARCH ENGINES - BUILT on `session-seo`; MERGED to `main` and pushed (curator "merge and push", 2026-12-26).** Plan `docs/superpowers/plans/2026-12-26-search-findability.md`, design `docs/superpowers/specs/2026-12-26-search-findability-design.md`. Each song, artist, genre and subject address now arrives with its own title, description and a short text version, with `/sitemap.xml` (about 2,050 addresses), `/robots.txt`, real "not found" answers and a "Page not found" page. A fresh reviewer read the branch (no critical findings); its one important finding, pages waiting while the genre and subject list was refreshed, is fixed. Next: the curator's Google Search Console task at the top of Next Tasks. Found on the way: the restricted database user on the curator's PC cannot read `site_text` (the live site can), so `npm run smoke:public` fails that one check until `node scripts/webRoleSql.js --grants-only` is run against the local database.
- **Latest (2026-12-26): PLAYLIST SONGS AND CHECK SONGS on the artist page - BUILT on `session-artist-links` (with the links table); MERGED and pushed (curator "merge and push", 2026-12-26).** Plan `docs/superpowers/plans/2026-12-26-artist-song-check.md`, design `docs/superpowers/specs/2026-12-26-artist-song-check-design.md`. The published songs are listed above the links; "Check songs" on a saved or suggested Bandcamp page says which it has. Each kind of link button now sits in its own column. **Curator smoke (2026-12-26) found two reader faults, both fixed:** `sectxvx` IS Sect's page (an earlier note here calling it a different band was wrong): its `/music` redirects to one album and the others, on a `sectsl` account, are linked from its front page, which the reader now follows. A band's own page of collaborations (Homeboy Sandman) is no longer called a label page.
- **Latest (2026-12-25): ARTIST PAGE LINKS TABLE - BUILT on `session-artist-links`; MERGED and pushed (curator "merge and push", 2026-12-26).** Plan `docs/superpowers/plans/2026-12-25-artist-links-table.md`, design `docs/superpowers/specs/2026-12-25-artist-links-table-design.md`. Section 1 of the artist page is now one table (Bandcamp, Website, Wikipedia, MusicBrainz, Spotify, Metal Archives) with suggested pages to accept or skip, and the same links sit in the pinned bar. Accept all and Fill safe facts no longer fill Bandcamp; a link is saved one at a time. Later, designed separately: a bulk link confirm list and a "Missing links" queue; SoundCloud awaits the curator's decision. A fresh reviewer read the branch (no critical findings); its important finding and three it rated minor are fixed.
- **Latest (2026-12-25): FEATURED SONGS SWIPE ROW ON PHONES - BUILT on `session-featured-carousel`, MERGED to `main` and pushed 2026-12-25 on the curator's "merge and push".** Curator approved option A from a mock-up: at 600px and narrower the home page shows 8 featured songs as one swipeable row with dots; wider screens keep four cards. `/songs/featured` allows up to 8. Checked at 390px and 320px in a same-size frame (swipe by wheel, end of row, keyboard focus, axe 0 violations), not on a real touch screen. Plan `docs/superpowers/plans/2026-12-25-featured-carousel.md`.
- **Latest (2026-12-23, newest): RENDER HOSTING CODE - BUILT on `session-render-hosting` (Tasks 1-5 and 7, plus the cost-protection Tasks 4a-4d, run natively; Task 6 was not needed), after a fresh whole-branch review (no Critical; the Important findings fixed) and the curator's local look at the guards, MERGED to `main` and pushed 2026-12-23 on the curator's "Merge"; not deployed yet.** Plan `docs/superpowers/plans/2026-12-09-render-hosting.md`, spec `docs/superpowers/specs/2026-12-09-render-hosting-design.md`. What now exists: `DB_SSL=private`; an explicit Content-Security-Policy (`middleware/csp.js`) and Referrer-Policy; `SERVE_FRONTEND=true` (the server serves the built site and page routes); three cost guards that are dashboard switches only (heavy-payload limit, daily bandwidth budget with log/enforce, CDN cache headers); `render.yaml`; and the Render routine, cost-guard table and custom-domain notes in `docs/PUBLISH_SNAPSHOT.md`. The curator looked at the guards locally (Task 4d): the load-error text is now one shared centred state, and an already-open page turns into the resting page when the budget runs out (`utils/busyGuard.js`); the heavy limit is off whenever the admin is on (the curator's PC). NEXT: the whole-branch review, the first deploy on the free address (Task 8, curator-assisted: create the Render Blueprint from `main`, set `DB_PASSWORD`, restore the snapshot), then the domain, Cloudflare and the guard values (Task 8b).
- **Latest (2026-12-21): LAST ITEMS BEFORE RENDER HOSTING + SITE TEXT EDITOR - BUILT on `session-last-items` (plan tasks 1-9 plus the Site text plan, run natively; the final review is a self-review, no subagent tool), curator-smoked (all working), awaiting the curator's explicit "Merge"; not pushed.** Plans `docs/superpowers/plans/2026-12-20-last-items.md` and `2026-12-20-site-text-review.md` (designs alongside, the Site text design carries a revision note). What shipped: Explore tab order and "Song map"; one footer link **Feedback on this page** instead of per-page Suggest nudges; **Review languages** bulk queue (Language suggested rail retired); **Confirm exact Apple matches** (brackets and suffixes count, so 874 of ~966 proposed links qualify today); **Fill safe facts** batch over the To review queue (745 fillable, dry run first); `dataProgress.js`; `docs/CURATOR_DATA_WORK.md` (ordered data work + the data-lock routine); `docs/DEFERRED_MINORS.md` sweep (dead CSS, two undefined tokens, two public 500s fixed); and **Admin > Site text** (page-by-page editor: 22 static lines over the `site_text` table with code-text fallback, the three Markdown pages, the three stories checked by `loadStory` before saving; song and artist pages excluded). The shared playlist view lost its "Add these to my playlist" button. Axe sweep of the touched public routes at 1280 and 375 px: 0 violations. **Hosting-day additions:** re-run `scripts/webRoleSql.js` (the web role needs SELECT on `site_text`), and the snapshot carries `site_text`. **Incident (disclosed):** an early unscoped test confirmed 929 real Apple links; all were reverted to `proposed` (including the 3 the curator had confirmed). **Data-lock date: still TBD.**
- **Latest (2026-12-20, newest): PRE-FREEZE ITEM (vii), EXPLORE > WORLD - BUILT on `session-explore-world` (10 tasks, run natively; the final review is a self-review, no subagent tool), curator-smoked (with follow-ups) and MERGED to `main` (fast-forward, `63ea81b`) and pushed 2026-12-20.** Design `docs/superpowers/specs/2026-12-20-explore-world-design.md`, plan `docs/superpowers/plans/2026-12-20-explore-world.md`. `/explore/world` (the landing's World card is live, with a screenshot) is a globe that unfurls into a flat Equal Earth map, plus the World Hex, over `GET /api/analytics/world`; countries come only from confirmed `artists.country`, so it fills as the curator confirms countries (today 759 of 1,347 songs placed, 265 of 643 artists). Songs | Artists, colour by Genre / Vocals / Tone, legend spotlight and solo, heat surfaces, year range with Play, country dossier, keyboard Finder, Table view, URL state; phone-first. Backend 1230+ tests pass; frontend tests, lint, build and bundle check pass; axe 0 violations at 1200 and 390 px on every state tried. **Atlas drift today: 41 countries out of step (atlas baked 2026-12-13); expected to clear after the analysis project's re-export.** Details in CLAUDE.md (Explore > World bullet). **Smoke follow-ups done (curator's feedback):** page opens on Artists; one-bar year range; Play sweeps inside the chosen years; Add / Add all / Open all in YouTube on every song drawer (Data lenses, World, Words).
- **Earlier (2026-12-20): PRE-FREEZE ITEM (vi), MY PLAYLIST - BUILT on `session-my-playlist` (9 tasks, run natively; the final review is a self-review, no subagent tool), smoked by the curator (with tweaks) and MERGED to `main` 2026-12-20 (`366c3f7`, pushed).** Design `docs/superpowers/specs/2026-12-20-my-playlist-design.md`, plan `docs/superpowers/plans/2026-12-20-my-playlist.md`. The site plays nothing; a visitor builds a list in their own browser and opens it as a YouTube list or copies it. Built: Add buttons on song cards, similar songs, artist rows and the song page; Add all on the artist page; **Add all N / Open all N in YouTube** under any filtered Browse result (every match, not just the page); the **My playlist** page (`/my-playlist`: Open in YouTube, Copy list, Copy share link, Remove, Clear, shared view) replacing the empty public Playlists pages; backend `GET /api/spotify/songs/by-ids` and `/search/export` (shared `browseQuery.liveSearchParts`, parity-tested against `/search`); the public **Admin nav link now shows only under `npm run dev`**. YouTube's per-link cap measured live: **50**. Verification: backend 1212/1212, `smoke:public` passed with both new routes, frontend 775/775, lint 0 errors, build and `check:bundle` ok, axe sweep of every new surface at 1280/375 clean (0 violations, 0 best-practice, no horizontal scroll, 320 px checked). The accessibility statement's "Last reviewed" date was NOT changed (this was a sweep, not a review).
- **Earlier (2026-12-20): PRE-FREEZE ITEM (v), ACCESSIBILITY REVIEW - BUILT on `session-accessibility` (10 tasks, run natively; the final review is a self-review, no subagent tool), smoked by the curator and MERGED to `main` 2026-12-20 (pushed).** Every public route (27, `docs/ACCESSIBILITY_CHECK.md`) was swept with axe-core (WCAG 2.2 A/AA and best-practice) at 1280 px and in a true 375 px viewport: 0 violations everywhere, no horizontal scroll, and the 320 px reflow check passes on every route. Built: `jsx-a11y` lint guard; skip link, one `main#main-content`, focus moved on route change, a title for every route; cards are real stretched links (`.card-link`) instead of `role=button` divs; the 2D map is keyboard operable and announces the selected song; the mobile filter drawer is a proper dialog; pagination `nav`, a results-count status, 24 px hit areas, text-spacing and reflow fixes, a global reduced-motion rule; Story 2 mark names match their visible text; and a public **`/accessibility`** statement (footer link; copy `backend/data/accessibility.md`; contact `theveganplaylist@gmail.com`, confirmed by the curator). **Not done and stated in the statement:** no real screen reader, no physical phone, Chrome only. Design `docs/superpowers/specs/2026-12-19-accessibility-review-design.md`, plan `docs/superpowers/plans/2026-12-19-accessibility-review.md`.
- **Previous (2026-12-19): PRE-FREEZE ITEM (iv), DATA STORY 1 "Who do we hear from?" - BUILT on `session-data-stories`, awaiting the curator's smoke and "Merge"; not pushed.** Story 2 ("Who gets named?") is NOT started: it needs its own brainstorm and plan, and ships after the 23 Dec freeze unless there is time. What was built: the story file `backend/data/stories/who-do-we-hear-from.md` (the handoff draft verbatim, order 2), a live cohort read with five cross-dimension tokens and the 10-song rule (`services/storyCohort.js`, `stories.js`), three chart variants (`services/storyCharts.js`: `unit-field`, `profile-shift`, `contrast-mirror`) and their panels on `/explore/stories/who-do-we-hear-from`, each with a Table view. Every figure in the prose and pictures is derived from the data. **For the curator to re-read against live figures:** the draft's wording (the sentence "half aimed directly at perpetrators" is typed, not derived; the 'nearly two-thirds' for critic + activist matches 43% + 22% = 65%); the chart shows 1012 dots while the prose says 1013 coded songs (one lyric-coded song has no point of view). Design `docs/superpowers/specs/2026-12-19-data-story-1-design.md`, plan `docs/superpowers/plans/2026-12-19-data-story-1.md`.
- **Previous (2026-12-19): PRE-FREEZE ITEM (iii), LOOSE ENDS - BUILT on `session-loose-ends` (frontend only; no backend, migration or payload change), awaiting the curator's smoke and "Merge"; not pushed.** The curator picked three items: (1) **clickable stat tiles** - on the homepage the Songs tile jumps to "Browse the collection" (`#browse`), the Artists tile opens `/artists`, Hours stays plain; (2) **Previous / Next on the song page** (option A, curator-chosen: follow the list the song was opened from, not nearest-similar) - `utils/songListNav.js` (`listState`, `readList`, `neighbours`, cap 2000), sources are browse results (current page only), playlists, an artist's songs, the Data `SongDrawer` and the Words drawer; the buttons replace the history entry so Back still returns to the list; a direct link, story card, similar-song link or map card shows no buttons; (3) **song workbench layout** (curator: the play sources and video are where a song starts, and were far down the page) - the side column is now Play sources & links, Video, Details, Audio, Notes; the separate **Summaries** panel is retired, the lyrics "In short" editor now sits at the bottom of the Lyrics panel and the sound one in the Audio panel where the AI summary was (`SummaryEditor.jsx`; `allDecided` removed). The Links / Platform links panels already follow `docs/ADMIN_UI.md`, so the "tidy the admin panels" backlog line shrinks to Lyrics and Details, to be done only when the curator names a pain point. Deleted the merged local branches and the obsolete `session-triage-1a-key-focus` (a July spec for a superseded key-focus switch). Frontend 698/698, lint 0 errors, build clean; clicked through on the live data in Chrome (tiles, Next / Previous, the admin layout and both editors); nothing was saved in the admin check. **Not done in (iii):** audio previews (folded into the new item (vi) background-play brainstorm). **Next: curator smoke, "Merge", then item (iv) Data Stories 1 and 2.**
- **Latest (2026-12-16): PRE-FREEZE ITEM (ii), PUBLIC SUGGESTIONS - BUILT on `session-public-suggestions` (12 tasks, run natively), awaiting the curator's local smoke and an explicit "Merge"; nothing is pushed.** Visitors can send five kinds (new song, broken link, song details, artist details, band's vegan stance) from `/suggest` or a "Spotted a mistake?" link on a song or artist page; the old Submit form and `/api/submissions` are gone. **Secure and spam-resistant, in layers:** invisible honeypot, input allow-lists (http(s) links only, plain text, length caps), a signed form token (4 s to 2 h old), Cloudflare Turnstile checked on the server (fails closed), a waiting cap of 500, a daily cap of 200 and 5 an hour per address; nothing about the sender is stored. **Option 1 storage, as the curator chose:** an insert-only hosted table `visitor_suggestions` (the live role can add and count, never read), a hosted pull role `vegan_playlist_pull`, and a local pull script that saves first and deletes from the host second. **Two locks so a restore or update cannot lose suggestions:** the dump excludes the table, and `scripts/publishGate.js` must pull and see an empty box before `snapshotCommand.js` will print anything. New songs reach the Inbox; the other four kinds reach a new **Reports** queue (Admin > Songs, rail item in Capture): link to the song or artist, what the site says now, the visitor's note as plain text, Done / Dismiss only; nothing is ever applied automatically. Migrations 034 (hosted + local) and 035 (local only) applied to the dev database. Verification: backend `npm test` 1127/1127, `smoke:public` passed with the new insert-and-count checks, frontend suite, lint, build and `check:bundle` clean; one end-to-end run in a browser against a second backend with Cloudflare's published test keys (send, pull, report). Design `docs/superpowers/specs/2026-12-16-public-suggestions-design.md`, plan `docs/superpowers/plans/2026-12-16-public-suggestions.md`; see the `CLAUDE.md` bullet "Public suggestions" and `docs/PUBLISH_SNAPSHOT.md` (which now holds the numbered hosting-day steps: Turnstile widget, migration 034 on the host, pull role, live-role SQL, `SUGGESTIONS_PULL_DB_*`, host settings and CSP). **Author's calls are in the Decision Log (2026-12-16). Next: curator smoke, "Merge", then item (iii).**
- **Latest (2026-12-14): PRE-FREEZE ITEM (i), THE BULK COUNTRY-REVIEW QUEUE - BUILT on `session-country-review`, curator-smoked (steps passed; follow-ups done: Accept a locked country in Basics, Back to Review countries, the International choice) and MERGED to `main` 2026-12-14.** Artists rail group **Countries** > Review countries (`/admin/artists?queue=countries&tier=`): five trust tiers (Exact / Likely / Guess / Conflict / None) over artists with a live song and no stored country, a country select per row, a Google Search link per artist, and one pinned Save. Saves go only through `artistFacts.saveFacts` with a server-derived source; nothing public changed; no migration. Backend 1068/1068 (+34), frontend 675/675, lint 0 errors, build clean, `smoke:public` passed. Browser-checked in a throwaway mock harness only (no real country saved); the real-data check is the curator's smoke. Plan `docs/superpowers/plans/2026-12-13-country-review-queue.md`, design `docs/superpowers/specs/2026-12-13-country-review-queue-design.md`. See the `CLAUDE.md` bullet "Country review queue".
- **Latest (2026-12-13, latest): EXPLORE > DATA, PHASE 7 CLEANUP (launch sequence step 5) - DONE on `main`.** The dataset payload (`GET /api/analytics/dataset`) lost everything no lens reads: the per-song `aud` field, `labels.aud` and the whole `coverage` block (their only reader, the old Arguments tab, went in Phase 4); the SQL no longer selects `sla.target_audience`. Payload is now `{songs, labels, meta}`. Checked first: no source file in `explore/data` or `utils` is imported by nothing, and only one CSS class (`explore-tabs`, a comment) is unused, so there was no other dead code to remove; a handful of exports (`isNarrow`, `DEFAULT_CMP`, `DEFAULT_IDEA`, `clearDatasetCache`) are only used in tests or as documented kit and were left (YAGNI, no behaviour change). Backend `npm test` 1034/1034 (the `coverage` test went), `npm run smoke:public` all pass; frontend `node --test` 665/665, lint 0 errors, build and `check:bundle` ok; all six Data lenses render against the live payload. **Next: the 23 December feature freeze (nothing new on the website after that), then Phase 5.2 host on Render.**
- **2026-12-13: EXPLORE > DATA, PHASE 6b (Theme Arcs lens; launch sequence step 4, second half) - BUILT on `session-explore-data-phase6b`, curator-smoked (all steps passed; two follow-ups done: full x-axis labels and a clearer dashed-arc key) and MERGED to `main` (fast-forward, `4e376db`) 2026-12-13.** Spec `docs/superpowers/specs/2026-12-13-explore-data-phase6b-theme-arcs-design.md`, plan `docs/superpowers/plans/2026-12-13-explore-data-phase6b-theme-arcs.md` (7 tasks, native execution). `/explore/data/themes`: a dot per theme (15 on the live data) or, on the **Ideas** toggle, per moral argument (19), on a baseline in family order; an arc over each pairing that shares 5+ songs and stands out by the Punchcard's lift rule; hover, keyboard focus or selection shows every pairing of that idea that shares 5+ songs (non-standouts dashed blue and described as about or below chance), an idea card (how often it stands alone, up to six partners, `Open N songs`), drawers per idea or arc with an exact Browse link (checked: 33 songs in the Ecological Devastation + Wildlife Extinction drawer and in Browse), a Table view of the pairs that also replaces the picture below 720 px, URL state `ide sel drw` (forged values are dropped and the URL cleaned), a live landing card with a miniature. Frontend only (no backend, payload or migration change). Checks: frontend `node --test` 664/664, lint 0 errors (4 old warnings), build and `check:bundle` ok; backend `npm test` 1035/1035; `npm run smoke:public` all pass. A fresh whole-branch reviewer found no Critical issue and three Important ones, all fixed with tests (wide arcs could mostly not be hovered or clicked; a hovered idea's dashed partner arcs vanished when the pointer reached one; dot labels lost their song count), plus clipped bottom labels (chart box 430 -> 445 px, then sized from the longest label); eight minors are deferred (clicking a label's text does nothing; a one-dot family heading is cut short; a shared pair link closes if a data update swaps the two ideas' order; the phone table has no explanation when no pair reaches 5 songs; a non-string family name would throw; keyboard focus shows no tooltip and uses 15-19 tab stops; thin arc targets on touch; `arcsFor(null, ...)` throws). **Launch sequence step 4 is complete. Next: Phase 7 cleanup, then the 23 December feature freeze.**
- **2026-12-13: EXPLORE > DATA, PHASE 6a (Holding the Mic lens; launch sequence step 4, first half) - BUILT on `session-explore-data-phase6a`, curator-smoked (all steps passed; one follow-up done: up to seven columns per comparison) and MERGED to `main` (fast-forward, `cb4272f`) 2026-12-13.** Spec `docs/superpowers/specs/2026-12-13-explore-data-phase6a-holding-the-mic-design.md`, plan `docs/superpowers/plans/2026-12-13-explore-data-phase6a-holding-the-mic.md` (7 tasks, native execution). `/explore/data/voices`: a row per voice (perspective with 10+ lyric-coded songs, 7 on the live data; Clinical Analyst, 7 songs, is a count chip), a one-line description, a share bar, up to seven dots for the traits the voice shows most (raised from five after the curator's smoke) with **Compare across** Emotions | Vocal delivery | Genres, orange + ringed where the Punchcard's lift rule says it stands out, typical BPM and LUFS, a drawer per voice or dot with a Browse link, a stacked card layout below 760 px, URL state `cmp drw`, a live landing card with a miniature. Frontend only (no backend, payload or migration change); the Punchcard model gained an `emo` dimension (not in the Build-your-own menu) and optional row and column caps. **Phase 6b (Theme Arcs, "Which ideas travel together?") is next after the smoke and merge.** A fresh whole-branch reviewer found one Important issue (a listed voice the comparison cannot measure printed 0% under every dot), fixed with a test (such a voice now says "Too few songs with ... to compare"); six minors are deferred (a forged `cmp` stays in the URL until the next click; dot percentages are a share of songs carrying the trait while the key says "of the voice"; an eighth voice with 10+ songs would be neither a row nor a chip; voices are ranked separately from the Punchcard rows; screen-reader wording ("1 songs", Typical sound without a header); the Table header says "Share of row").
- **Latest (2026-12-13, later): EXPLORE > DATA, PHASE 5 (Animals & Industries lens; launch sequence step 3) - BUILT on `session-explore-data-phase5`, curator-smoked (all steps passed; one follow-up done: a bubble's label acts as its ring) and MERGED to `main` (fast-forward, `7702763`) 2026-12-13.** Spec `docs/superpowers/specs/2026-12-13-explore-data-phase5-animals-design.md`, plan `docs/superpowers/plans/2026-12-13-explore-data-phase5-animals.md` (8 tasks, native execution). `/explore/data/animals`: a ring per subject with one dot per song packed inside (a Vogel spiral), three group clusters, labels beside the ring or on leader lines, Show (Named animals | Industries), Highlight songs pills (None + the commonest genres, attitudes and musical moods) that pull matching songs to the centre, the dots flying 1.15 s between layouts, a fingerprint card for the selected bubble with an Open N songs drawer, a click on a ring (or any dot in it) selecting it and a second click on a dot opening the song page, a bubble list below 760 px, URL state `shw hl sel drw`, a live landing card with a miniature. Frontend only (no backend, payload or migration change); the one kit change is that `dotDiff` keeps a leaving dot's extra fields. Browser-checked on the live data at 775, 925 and 1133 px chart widths, forged URLs cleaned, narrow card falls to the list. A fresh whole-branch reviewer found two Important issues (a click inside a ring usually landed on a dot; leader lines crossed other rings and labels), both fixed with tests; six minors are deferred (rings can overlap for 10+ equal tiny bubbles per group; forged hl/shw/sel values stay in the URL until the next click; rings and labels do not cross-fade on a Show change; the mood note is generic; the muted colour is steel blue not the spec's blue; caption percentages print under 10 lyric songs). **NEXT: step 4 (Phase 6).**
- **Latest (2026-12-13): EXPLORE > DATA, PHASE 4 (Punchcard lens; launch sequence step 2) - BUILT on `session-explore-data-phase4`, curator-smoked (steps 2-9 passed; two follow-ups done) and MERGED to `main` (fast-forward, `b6a0909`) 2026-12-13.** Spec `docs/superpowers/specs/2026-12-12-explore-data-phase4-punchcard-design.md`, plan `docs/superpowers/plans/2026-12-12-explore-data-phase4-punchcard.md`. `/explore/data/punchcard`: five comparisons (Voice × Attitude default, Genre × Attitude, Mood × Attitude, Decade × Actions, Build your own over twelve dimensions), dot size `% of row` | `Song count`, orange + ringed "stands out" (lift >= 1.35 and >= 5 songs), a song drawer per cell with a Browse link, a pairs list below the grid's minimum width, URL state `pre row col siz drw`, a live landing card with a dot-grid miniature. **The old Arguments tab is gone** (curator's choice 2026-12-12): `/explore/data/arguments` redirects to the Punchcard, and `ArgumentsTab`, the flow chart, `SliceLayout`, `dataModel.js`, `legacyDataset.js`, `utils/dataUrlState.js` and their CSS were deleted; "Themes that travel together" is off the site until Phase 6 Theme Arcs. Frontend only (no backend, payload or migration change). Verified: frontend suite, lint 0 errors, build, `check:bundle`, browser pass (grid, drawer and reload, Build your own, redirect, Over Time / Sound Shape / Stories still work). A real 390 px phone window could not be opened from here (the browser tool ignored the resize), so the phone form was checked by narrowing the card; please check it on a real phone width in the smoke.
- **Latest (2026-12-12): CURATOR-EDITED "IN SHORT" SUMMARIES (launch sequence step 1) - BUILT on `session-curator-summaries`, curator-smoked (steps 1-9 passed; the Words blurb step was not tested) and MERGED to `main` (fast-forward, `a93da2f`) and pushed. The grant on `song_summaries` for `vegan_playlist_web` was run on this machine and `smoke:public` passes. The curator kept the edits made during the smoke (they are real rows in `song_summaries`). NEXT: sequence step 2.** Design `docs/superpowers/specs/2026-12-12-curator-summaries-design.md`, plan `docs/superpowers/plans/2026-12-12-curator-summaries.md` (7 tasks, run natively). **What it does:** the curator can rewrite or accept the AI summary on each side of a song (lyrics, sound) from a new **Polish summaries** rail queue (1,315 live songs today) through a **Summaries** panel under Analysis in the song workbench; the song page, Explore > Words blurb and the workbench show the curator's wording, which survives analysis re-runs (it lives in the new web-owned public table `song_summaries`, migration 033, applied to the dev database); Revert to AI deletes the decision. **Verification:** backend `npm test` 1035/1035 serial, frontend 534/534, lint 0 errors, build and `check:bundle` clean. **`smoke:public` FAILS 2 checks until the curator re-runs the restricted-role SQL:** `GET /api/analysis/song/1` and `GET /api/analytics/words` answer 500 because `vegan_playlist_web` has no SELECT on `song_summaries` (`has_table_privilege` false; `scripts/webRoleSql.js` already emits the grant, so run `GRANT SELECT ON song_summaries TO vegan_playlist_web;` or re-run its SQL, then `npm run smoke:public`); every other public check passes. **The UI has not been seen in a browser by me** (login-gated admin; the curator's smoke covers it). **Curator smoke steps:** (1) Songs > Polish summaries: the rail shows about 1,315. (2) Open a song: Analysis, then Summaries with the AI text and an editor per side. (3) Edit the lyrics side, Save; the tag says Edited and the text stays after a reload. (4) Open that song's public page: "In short" shows your wording on that side and the AI text on the other. (5) Click AI text is fine on the other side; the song leaves the queue and Next goes on. (6) Revert one side; the song returns to the queue and the public page shows the AI text again. (7) Explore > Words: that song's blurb shows your wording (the Words payload is cached for 60 s, so wait a minute or reload twice). Revert any test edits afterwards.
- **Latest (2026-12-10, evening): EXPLORE > DATA SKETCHBOOK, PHASE 3 (Sound Shape lens) - BUILT on `session-explore-data-phase3`, curator-smoked (steps 1-9 and 11-13 working, 10 reduced motion not tested) and MERGED to `main`.** Plan `docs/superpowers/plans/2026-12-10-explore-data-phase3-sound-shape.md` (6 tasks, run as subagent-driven development with a review after each task and a final whole-branch review that returned "Ready to merge: Yes", no Critical or Important findings). **What the curator sees:** `/explore/data/sound` is the Sound Shape lens: every sound-analysed song is one dot placed by **Speed (BPM)** or **Loudness (LUFS)**, in lanes by **Genre** (the 7 largest genres) or **Vocal style** (the 6 largest), each lane needing 10 measured songs, with a white median line and label per lane. Hovering a dot names the song, artist and value; hovering empty lane space gives the lane's count and median; clicking a lane (or a Table row) opens the song drawer (songs sorted by the measure, a Browse link and a note about how Browse can differ); the drawer is in the URL (`drw`), so Back from a song reopens it. Switching Measure or Group by glides the dots over 1,050 ms (CSS transitions, no per-frame React work; a second occurrence of a song, when it sits in several vocal lanes, flies out of its first dot). Below 560 px the lens shows its table (Group, Songs, Median, Middle half) and no chart, with no sideways scroll. The **Sound card on `/explore/data` is now live** with a miniature of four genre lanes drawn from the same data, so two cards are live and four say "Coming soon". The strip gains a Sound Shape pill. **The axis follows the data and is never clamped** (live data: 58 to 273 BPM, -28 to -3 LUFS; the template clamped to 55-225 and -30 to -3). Captions state both denominators ("1,282 of 1,294 sound-analysed songs have a measured speed. 12 songs have no steady beat and are not drawn.") and, when a cap applies, "7 lanes: the 7 largest genres ... 112 songs belong to smaller groups and are not drawn"; for Vocal style "2,097 dots stand for 1,292 songs, not tags". **New files** (all in `frontend/src/components/explore/data/`): `beeswarmModel.js` (lanes, axis `axisFor`, deterministic `placeLane` / `layoutSound`), `soundText.js` (captions, table, tooltip, drawer, Browse note), `dotFlight.js` + `useDotFlight.js` (which dots enter or leave, the glide hook), `BeeswarmChart.jsx`, `SoundLens.jsx`, `SoundPreview.jsx`, `previewModel.js` (`soundPreview`), and `deriveSound` / `formatSound` in `utils/lensUrlState.js` (URL params `met=bpm|lufs`, `grp=genre|voice`, `drw=<lane code>`; invalid values fall back; `formatSound` keeps every param it does not own). **Verified (2026-12-10):** frontend 524/524, lint 0 errors (the 4 old warnings), build and `check:bundle` clean, backend 1005/1005 serial, `npm run smoke:public` all PASS; the privacy and legacy-audio scans pass. **Seen in the browser (Chrome, live database):** the lens at its default (7 genre lanes, medians, axis to 270 BPM), Loudness + Vocal style (6 lanes, tooltip, caption), lane click opening the drawer with `drw=RAW_SHOUTED` and the note, the landing's Sound miniature, no console messages, dots gliding and the leaving dots fading (measured by the implementer in JS). **Not seen:** real touch, the CSS `prefers-reduced-motion` rule (the JS side was checked with a `matchMedia` override), the song page's "Back to Data" label after the drawer, Safari, the 768 px layout, a keyboard-only pass. **Curator smoke test (do these in a browser, on the Phase 3 branch):** (1) Open `/explore/data`: six cards, two live (Sound with a coloured dot picture, Over Time with the stream) and four "Coming soon" that cannot be clicked. (2) Click Sound: seven genre lanes with white median lines; the caption says how many songs are measured and how many are left out; the axis runs past 270 BPM (nothing is clipped). (3) Click Loudness (LUFS): the dots glide to the new axis, the address gains `met=lufs`, and Back does not step through each toggle. (4) Click Vocal style: six lanes; a song with several vocal styles appears in each of its lanes, and the caption says the dots outnumber the songs. (5) Hover a dot (tooltip with song, artist, value) and then empty space in a lane (the lane's count and median). (6) Click a lane: the drawer lists its songs with a Browse link and a note; press Escape (focus returns); reopen it, open a song, then press "Back to Data": the drawer reopens (the address carries `drw=...`). (7) Press Table: one row per lane (Group, Songs, Median, Middle half); use only the keyboard (Tab to a row button, Enter opens the drawer, Escape closes it). (8) Edit the address to `?met=zzz&grp=x&drw=<script>`: the defaults show and no stray markup. (9) Narrow the window to about 390 px and 768 px: below 560 px you get the table and no sideways scroll; at 768 px the chart has shorter lane labels. (10) Turn on "reduce motion" in the system settings (or DevTools > Rendering > Emulate prefers-reduced-motion): switching Measure jumps with no glide. (11) In a fresh tab with DevTools closed, click Measure and Group by about ten times quickly: no freeze, no stuck faded dots (the implementer saw one unreproduced tab freeze after a hot update plus a heavy debugging probe). (12) **Look at the dense BPM lanes and tell me whether you want them different:** tempos cluster on round numbers (120, 140, 160, 200), so Metal, Punk and Hardcore show vertical stripes of dots; the brief's dot size was kept. (13) Over Time, Arguments and a Story still look as before; the console shows no errors on each page. **Deferred minor findings (none block the merge):** (T1) the axis test is weak (it checks the median x, not that the axis brackets every lane); jitter assumes a non-negative id; `buildLanes(songs, null)` throws; `layoutSound` needs `width >= gutter + rightPad` (the table form guards it). (T2) `dotTip` repeats the genre in Genre grouping; the genre drawer note says "fewer" then "also lists more" (both true). (T3/T4) a second Measure or Group by change within 1.1 s snaps the first change's fading dots out; `from` and `data-entering` stay on a dot after its flight (harmless); reduced motion is read per render, not subscribed; the hover ring and tooltip objects are recreated on every pointer move (the dots are memoised, so it is cheap) and hit-test the target positions during a glide; no test of the hook's mid-flight resize branch. (Final review) the caption's "belong to smaller groups" also counts the rare measured song with no genre or vocal style at all; in Vocal style grouping a song's two dots can swap lanes (colour snaps) if two lanes swap rank between measures; at 560-799 px a very dense lane under-draws its peak (every lane still states its count and median); the lane label "Screamed / Growled" is cut at 12 characters (the tooltip and table have the full name). **Curator feedback from the smoke test (2026-12-10), to do:** (a) **DONE (2026-12-10, on `main`): a one-line LUFS description** under the Measure toggle, shown only for Loudness (`soundText.measureNote`, no typed figures; "closer to 0 is louder"); (b) **phones:** the curator asked whether the Data pages need a note that visuals may not view well on a phone, or whether stories' visuals can be forced to work well on a phone, and said people will mostly search the site on their phone, so **every design must be phone-first**. Phase 3 already shows a table below 560 px with no sideways scroll; the Story panels (`story/`) have not had a phone-first pass beyond a 390 px check, so audit them. Not decided yet whether to add a note. **Next: Phase 4 (Punchcard, retires Arguments), after (a) and (b) are scoped.**
- **Earlier (2026-12-10, later): EXPLORE > DATA SKETCHBOOK, PHASE 2 (shell, shared kit, Over Time lens) - BUILT on `session-explore-data-phase2`, curator-smoked and MERGED to `main` (`09383db`, pushed).** Plan `docs/superpowers/plans/2026-12-10-explore-data-phase2-shell-over-time.md` (7 tasks, run as subagent-driven development with a review after each). **What the curator sees:** `/explore/data` is now a landing of six question cards (one live, five "Coming soon"; the live card carries a miniature of the real Flowing stream drawn from the payload, and each card's eyebrow line comes from `meta`); every page under it gets a strip (a way back to the cards, a pill per built lens, and the earlier Arguments view). **`/explore/data/over-time` is the Over Time lens:** a Track toggle (Genres | Voices | Attitudes), a Stream style toggle (Flowing stream | 100% share), a stream chart, an era scrubber between the charts (a native range input over the five-year eras with a live readout of that era's top codes and a View era songs button), a rank "bump" chart by decade, a legend that spotlights a code, a Table view on every chart, and a song drawer (a modal dialog) listing the era's songs with a Browse link. State is in the URL with `replace` (`trk`, `sty`, `era`, `foc`), every value validated against an allow-list. Below a measured width of 560 px each chart is replaced by its table (rows are real buttons that open the drawer); there is no horizontal scroll. Motion is a 950 ms glide, skipped under reduced motion. **Retired in this phase:** the old Over time tab (`OverTimeTab.jsx`, `EraChart.jsx`), `buildEraSeries`, `buildToneByDecade`, `topGenreSentence`, `insightSentences` (7 tests removed), the `era_m` / `era_b` URL params and their constants, the now unused `niceMax` / `seriesColour` helpers and the `.data-band` rule. **Kept on purpose:** `LineChart` and `Legend` (the Stories decade-lines panel uses them), `Toggle` (the Over Time lens uses it; Arguments has its own inline toggle markup), `legacyDataset.js` and `SliceLayout` (Arguments, until Phase 4 and Phase 7). **Shared kit** (new, for Phases 3-6 to reuse): `lensCommon.js` (`MIN_N = 10`, `MIN_CHART_WIDTH = 560`, `isNarrow`, `share`, `countSongsBy`, `rankKeys`, `topCodes`), `utils/lensUrlState.js` (`deriveOverTime` / `formatOverTime`), `overTimeDrawer.js` builds the Browse link through `utils/browseUrlState.js` `browseHref`, `overTimeModel.js` / `overTimeGeometry.js` / `overTimeText.js` / `overTimeDrawer.js`, `tween.js` + `useTweenedArray`, `useEraDraft`, `SongDrawer` and `LensTooltip` (both portalled to `body`), `ChartFrame` (new optional props `minChartWidth` and `table.onRow`), `Toggle`, `LensLegend`, `utils/dataLenses.js` (the six lens definitions), `previewModel.js`, and a module-cached `useDataset` so the page and `SliceLayout` share one fetch. **Verified (2026-12-10):** frontend 457/457 (464 before the retired tests were removed), lint 0 errors (the 4 old warnings), build and `check:bundle` clean, backend 1005/1005 serial, `npm run smoke:public` all PASS (including `/api/analytics/dataset` as the restricted role). **Seen in the browser by the controller (Chrome, live database):** the landing (six cards, one live); the lens at its default (Genres, Flowing stream, era 2015-19); Voices + 100% share (URL `trk=voice&sty=share`, history length unchanged, so `replace`); captions that state their denominator, with Voices saying tags and the share caption naming the left-out era; forged params (`trk=zzz sty=zzz era=999 foc=<script>`) fall back to the defaults with nothing rendered as HTML; a legend click dims both charts; View era songs opens the dialog (focus inside, Tab wraps, Escape closes and focus returns to the opener); a song link then Back to Data returns to the same state; a 390 px wrapper (the window itself did not resize) shows tables with a note, no toggle, row buttons that open the drawer and no horizontal overflow; reduced motion changes the geometry at once while normal motion differs mid-glide; Arguments and a Story look unchanged; `/explore/data/sound`, `/dashboard` and `/explore/data/stories[/slug]` redirect; the dataset is requested once across navigation; the console shows only extension noise from before the session. **Not yet seen:** the stream hover tooltip and era hover scrub, touch, the 768 px layout, a keyboard-only pass, Safari, and a re-check of the polish round (tween order, focus scroll, touch-action, debounced hover URL) in the browser; these are in the curator's smoke test below. **Curator smoke test (do these in a browser, on the Phase 2 branch):** (1) Open `/explore/data`: six cards show, one live (Over Time with a small stream picture) and five "Coming soon" that are not clickable. (2) Click the live card: the Over Time lens opens with Genres and Flowing stream: a legend, then from top to bottom the bump chart, the era scrubber and the stream chart. (3) Switch Track to Voices and Stream style to 100% share: both charts update, the address bar gains `trk=voice&sty=share`, and the Back button does not step through each toggle. (4) Drag the scrubber, and hover across the stream: the readout names the era's top codes and the tooltip follows. (5) Click View era songs (and, in the Table view, an era row): a dialog lists the era's songs; press Escape and focus returns to where you were. (6) Open a song from the dialog, then press "Back to Data": the lens returns with the same track, style and era, and the song dialog is open again (the address carries `drw=...`). (7) Edit the address to `?trk=zzz&sty=zzz&era=999&foc=<script>`: the lens shows its defaults and no stray markup. (8) Use only the keyboard: Tab reaches the toggles, the scrubber, the legend buttons and, in Table view, the row buttons; Enter opens the dialog and Escape closes it. (9) Narrow the window to about 390 px and then 768 px (or use the browser's device mode): below 560 px each chart becomes a table and there is no sideways scroll. (10) Turn on "reduce motion" in the system settings: switching track jumps with no glide. (11) Open "Earlier view" (Arguments) from the strip, then a Story from `/explore/stories`: both look as they did before. (12) Check the console on each page. **Deferred minor findings (from the task reviews; none block the merge):** (T1) `rankKeys` called with a plain-object counts map reads inherited properties such as a `constructor` code, so callers must pass Maps; `formatOverTime` does not validate on write (callers pass validated state); `browseHref({})` (from `browseUrlState.js`) returns `/`, which restores the stored browse filters, so lens links always carry year params; `dataUrlState.js` also exports a different `browseHref`, so import by module. (T2) `useTweenedArray` runs a 950 ms animation frame loop and a re-render per frame on mount or when the target has equal content; its instant path leaves `shown` stale when reduced motion is switched off mid-run; the first-frame `t` can be marginally negative (clamped); era counts ignore songs outside `meta.years` (commented); the share-mode tests lack a multi-valued (Voices) case. (T3) The drawer has `overscroll-behavior: contain` and a `div` dialog now, but focus return when the opener left the DOM falls back to the chart container and was not checked in a browser. (T4) The narrow rule lives twice (`ChartFrame`'s `minChartWidth` prop and `lensCommon.isNarrow`, both 560); the frame's note is a `<p>`, not `role="status"`; the table row button's hover affordance is subtle. (T5) Legend still shows when both frames are tables; the tooltip may linger if a chart unmounts under the pointer; the dots' y values pair by position during a glide when the decade count changes (settles at the end). (T6) `previewModel`'s "inside the box" test is meaningful for x only; the landing card's accessible name is verbose; `SliceLayout` refetches after the 5-minute cache TTL. **Next: Phase 3 (Sound Shape).**
- **Earlier (2026-12-10): EXPLORE > DATA SKETCHBOOK, PHASE 1 (backend payload) - BUILT on `session-explore-data-phase1`, since MERGED to `main` (`0dde408`).** Design `docs/superpowers/specs/2026-12-10-explore-data-sketchbook-design.md` (the review of `docs/MAIN_PROJECT_EXPLORE_DATA_HANDOFF.md` + `docs/explore_data_sketchbook_template.html`; curator approved it and ruled phones = redraw at the measured width, a simpler list where a chart cannot be legible, **never sideways scroll**), plan `docs/superpowers/plans/2026-12-10-explore-data-phase1-backend.md` (6 tasks, run natively). **Built:** `GET /api/analytics/dataset` now carries `bpm`, `lufs`, `aint`, `atex`, `amood`, `persp`, `tgt` per song, FULL deduplicated code arrays for `frm`, `act`, `emo`, `avoc` (`aud` stays a first-code scalar until Phase 7), a `meta` block (`total, audio, lyric, both, years`) beside the old `coverage`, label dictionaries for the new fields, and static lens groupings from the taxonomy (`labels.target_groups`, `target_group_names`, `thm_group`, `thm_group_names`; `services/datasetGroups.js`, with the three lab/companion ids `mice_rats`, `primates`, `rabbits_hares` named server-side). The cache now shares one in-flight build and serves the last good payload when a rebuild fails (retry after 10 s), like Words. Responses are gzipped (`compression`, a new backend dependency; `npm audit` 0 vulnerabilities). The current Over time and Arguments tabs read first codes through the temporary `frontend/src/components/explore/data/legacyDataset.js` (used only by `SliceLayout`; deleted in Phase 7). **Measured on the live database (2026-12-10):** 1,347 live songs, 1,294 with sound, 941 lyric-coded, 921 both; payload 652 KB raw, **81 KB gzipped**, 114 ms uncached build (was ~351 KB raw); 1,282 songs have a BPM (the 12 missing are `UNMETERED`), 940 a perspective, 813 a target; 44 targets grouped (agri 7, testing 3, other_ind 12, farmed 8, wildlife 9, companion 5). **Verified:** backend 1005/1005 serial, frontend 377/377, lint 0 errors (4 old warnings), build and `check:bundle` clean, `npm run smoke:public` all PASS (including `/api/analytics/dataset` as the restricted role); browser: Over time and all three Arguments presets render as before, no console errors, the dataset arrives gzipped (81,741 of 651,752 bytes). **Phases still to build (each its own session):** 2 shell + shared kit + Over Time lens; 3 Sound Shape; 4 Punchcard (retires Arguments); 5 Animals & Industries; 6 Holding the Mic + Theme Arcs; 7 cleanup (delete `legacyDataset.js`, `aud`, `coverage`, `FlowChart`, `ThemePairs`, `DataFilterBar`, `SliceLayout`, `flowModel`; retake the landing screenshot). Findings the later phases must honour are in the design's "Honest-data rules" (floors at n >= 10, songs-not-tags captions, the template's 1980 decade clamp is not ported, hide Browse links the filters cannot express).
- **Latest (2026-12-09, evening): EXPLORE LANDING PAGE (cards) - BUILT on `session-explore-landing`, curator-smoked and MERGED to `main` (`867da38`) 2026-12-09.** Spec `docs/superpowers/specs/2026-12-09-explore-landing-design.md`, plan `docs/superpowers/plans/2026-12-09-explore-landing.md` (4 tasks, run natively). `/explore` is now a landing page of five cards (Map, Stories, Data, Words, and a dashed non-clickable "Coming soon" World map), each with a small fixed preview drawing and a one-line hint; the four tabs are gone. The map moved to `/explore/map`; every page under `/explore` has a slim "← Explore" header with the option's name as its `h1`. **Curator decisions:** layout B (cards with previews), header option 1 (back link + title, no switcher), World map shown as coming soon and not clickable. **Rules built:** a `/explore` URL with any query string redirects to `/explore/map` with it (old shared map links keep working); an unknown `/explore/...` path goes to `/explore`; the site nav's Explore item now lights on every Explore page (it matched `window.location` exactly before, so it was lit only on `/explore`; `utils/navActive.js`). Frontend only: lint 0 errors (4 existing warnings), build clean, frontend 374/374 (12 new: `exploreOptions`, `navActive`, `contentLinks`). The final reviewer found the About copy's "Explore map" link (`backend/data/analysis.md`) now opened the landing page; it points at `/explore/map?space=thematic` and `contentLinks.test.js` checks every Explore link in the shipped Markdown. **Deferred minors:** the "Coming soon" tag sits before the card's `h2` (a screen reader jumping by heading does not hear it); the story page has two `h1`s (the shell title and the story's own, as before); any query string, even `?utm_...`, redirects `/explore` to the map; the redirect drops a `#hash`; the nav now also lights Admin and About on their sub-pages (a side effect of `isNavActive`); the `.about-head` CSS comment still mentions `.explore-tabs`. Checked in Chrome: landing grid at desktop width and one column at about 455 px, the coming-soon card has no link or tab stop, previews are `aria-hidden`, Back from a song opened from the map returns to `/explore/map?song=...`, Stories and "All stories" links, Data sub-tabs keep the slice query, old links redirect. **Curator smoke feedback (2026-12-09), built the same day:** steps 3-7 working; (1) the cards now use a large cropped screenshot of the real page (2:1, edge to edge) instead of the small drawings, with the coming-soon card as an empty dashed panel; (2) the header is the one-line "Explore › Name" breadcrumb on every Explore page (first built for Data only, then extended to all at the curator's request; the `header` option field was dropped). Frontend 374/374. **To do when countries are confirmed:** build the World map page and flip its `EXPLORE_OPTIONS` entry (`to`, `soon: false`).
- **Latest (2026-12-09, later): STORIES IS NOW ITS OWN EXPLORE TAB - BUILT on `session-stories-top-tab`, curator-smoked (all working) and MERGED to `main` (`527a73b`) 2026-12-09.** Curator request: Stories should be a top-level Explore tab, not nested under Data. Tabs are now Map, Stories, Data, Words. URLs: `/explore/stories` and `/explore/stories/:slug`; the old `/explore/data/stories` and `/explore/data/stories/:slug` redirect to them (`OldStoryLink` in `App.jsx` carries the slug), and `/explore/data` (and so `/dashboard`) now lands on `/explore/data/over-time` instead of Stories. `DataPage` lists only Over time and Arguments and always carries the slice query string between them. Frontend only (no backend change): lint 0 errors (4 existing warnings), build clean, 362/362 frontend tests; checked in Chrome (tab row, index card link, story page back link, the three redirects). **Author's calls:** Stories sits before Data in the tab order (the guided view before the explore-it-yourself one); old links redirect rather than 404. Also written this session: `docs/DATA_STORIES_GUIDE.md` (guide for the analysis agent drafting stories) and the Next Tasks section was rewritten (old text in `docs/NEXT_TASKS_ARCHIVE.md`).
- **Latest (2026-12-09): SIMPLER BROWSE FILTERS + ADMIN DASHBOARD SNAPSHOT - BUILT on `session-simpler-filters-dashboard`, curator-smoked and MERGED to `main` (`ffb8b16`) 2026-12-09.** Spec `docs/superpowers/specs/2026-12-09-filters-and-dashboard-design.md`, plan `docs/superpowers/plans/2026-12-09-filters-and-dashboard.md`. **Filters:** the sidebar has no always-on descriptions and no group labels; every heading shows its description on hover and every option shows its codebook definition on hover (`InfoTip` with a `block` row wrapper, keyboard focus on the checkbox opens it, no extra tab stops). Order: Genre, Year + Length (always visible), Themes, The lyrics, Sound, Show only (On Spotify, Has YouTube, Has song analysis), Language. **Renamed at the source** (`metadataCodebook.js` / `acousticCodebook.js`, so the song page and About > Reference follow): Point of view, Attitude, How direct, How central, Speaking to, Emotions, Musical mood. `getSongAnalysis` attributes carry a `key` so the page hides Clarity and Focus amount by key, not label. **Dashboard:** Spotify check bar first (same logic, now a one-line bar with a Retry), then one card per area (Songs, Artists, Leads, Playlists, Data quality) from ONE new read-only route `GET /api/admin/curation/overview` (`services/overview.js`), then Jump back in tiles, the platform-links line and recent activity; `utils/dashboardModel.js` decides every row. Verified: backend 983/983 serial, frontend 362/362, `check:bundle` ok, hover, keyboard, shared-link and dashboard (including a faked Spotify failure) checked in real Chrome. **Not exercised:** the mobile drawer / narrow widths, and Add a song then refresh. **Curator notes:** the Data quality figure sums review backlogs and defects (Check links alone is 951), and the Playlists card is thin because the public playlists table is empty.
- **NEXT (start here, 2026-12-06): Phase 5.2 (deploy pipeline and DB hosting) - brainstorming begun, nothing built, one question open for the curator.** The analysis project's export handoff is done and the curator's pipeline run since left `frontend/public/` holding only `vite.svg`. **Findings so far:** public tables are about 59 MB (embeddings 31, lyric analysis 16, audio analysis 5), the built frontend under 1 MB, so any free Postgres tier fits; the frontend uses relative `/api` URLs (the host must route `/api`); the About pages' `?raw` import of `backend/data/*.md` means the frontend must be built from the repo root; free-tier terms (sleep behaviour, database size caps and expiry) are from memory and must be re-checked before choosing. **Proposed (not decided):** option 1, one free Node service that also serves the built frontend plus a free hosted Postgres (one origin, no CORS, one CSP); alternatives were a static host plus separate API (proxy rule for `/api`) and a small paid always-on instance (breaks the no-paid-services rule). **Open question for the curator:** is a slow first visit after idle (about 30-60 s on a free tier) acceptable at launch, or does it need a keep-alive ping or a small spend? Then: confirm the platform from current free-tier terms, add the deploy config, decide the snapshot load method (`docs/PUBLISH_SNAPSHOT.md`), set the CSP, `TRUST_PROXY`, `HOST=0.0.0.0`, and never set `ENABLE_ADMIN` or `SUBMISSIONS_ENABLED` on the host.
- **Latest (2026-12-06, end of day): the analysis project reports `docs/MAIN_PROJECT_ANALYSIS_EXPORT_HANDOFF.md` DONE** (no export into `frontend/`, the guard and test, docs updated, the prompt-injection allow-list). **Checked from this side:** `frontend/public/` holds only `vite.svg` and `frontend/scripts/checkPublic.js` prints clean; `git status` is clean (no stray files in `backend/data` or `docs`); `song_lyric_flags` has 1206 rows for 1206 lyric rows with the trigger present. **Not re-verified here:** a real `process_new_*` run without `--skip-project` (confirm `frontend/public/` is still clean after the analysis project's next run) and that the analysis project's DB role may write `song_lyrics` with the `song_lyric_flags` trigger (it ran against the local DB as the owner, so this only matters in a hosted setup).
- **Latest (2026-12-06, late): SECURITY HARDENING REVIEW-FIX PASS (fresh-reviewer findings on Parts A-C) - BUILT on `session-security-review-fixes`, curator-smoked (role SQL re-run, `smoke:public` all PASS, launcher and read-only mode checked) and MERGED to `main` (`cc55b0d`) 2026-12-06.** The whole-branch reviewer (opus) said yes with fixes. **Fixed, each test-first:** (C1) public text search no longer reads `songs.your_review` (the hidden column), `%` and `_` in a search are literal (`escapeLike`), a repeated `?q=` is ignored, and the public smoke now exercises search and filters; (I2) the role-SQL GRANT tests use a real word boundary (`String.raw`) and can fail (a self-test proves it); (I4) wrong `X-Admin-Password` guesses on any admin route count towards the 5-per-15-minutes limit (a good session or no credential is never counted); also the 5 MB admin body parser exists only when the admin is mounted, `TRUST_PROXY` accepts only a hop count (never `true`), the `adminAuth` instance key has no NUL byte; (I1) **submissions are off unless `SUBMISSIONS_ENABLED=true`** (`createApp({submissions})`, `GET /api/submissions/status` always answers, `start-vegan-playlist.bat` sets it for the local site; the page hides the Submit Song link and `/submit` says "not open yet"), so the hosted role needs **no** access to `song_submissions` (`INSERT_ONLY = []`; the role SQL grants nothing that writes) and `verifySnapshot` counts every private table; (I3) `verifySnapshot` also fails when the role is missing or can touch a private table or read a hidden column (`findPrivilegeProblems`, fails closed) and prints song counts by status, and `PUBLISH_SNAPSHOT.md` says to re-run the role SQL after EVERY restore (the dump carries no privileges). **Verified:** backend 974/974 serial, frontend 352/352, lint 0 errors (4 old warnings), build clean, `check:bundle` ok. **Curator steps before merging:** (1) from `backend`, re-run the role SQL on your local database (`node scripts/webRoleSql.js` into `psql -v web_password=...`; the grants changed: submissions removed), then `npm run smoke:public` (every line PASS, including "POST submit is 404" and "cannot add to the submissions inbox"); (2) restart through `start-vegan-playlist.bat`; the Submit Song link and `/submit` must still work locally; (3) optional: start the backend with `SUBMISSIONS_ENABLED` unset and confirm the Submit link disappears and `/submit` shows "not open yet". **Deferred minors:** role SQL does not REVOKE CREATE/TEMP; `artists.manual_data`, `albums.manual_data`, `songs.audio_review_url` are empty public columns not in the hidden list; remaining input-handling 500s (`/songs/featured?limit=-1`, `/artists/search?min_songs=abc`); migration 032 has no TRUNCATE trigger and nothing warns when it is unapplied; `verifySnapshot` assumes the public schema; the privacy runtime test accepts any 404 and exact key names; `checkBundle` scans only the top-level `dist/assets`; `/search` logs raw `req.query`; the analysis project's role may need permission to the `song_lyric_flags` trigger; CSP and hosting are Phase 5.2.
- **Latest (2026-12-05): Explore > Words tab - BUILT on `session-explore-words`, curator-smoked (all steps working except reduced motion, not checked) and MERGED to `main` (`2e15689`) 2026-12-05.** Handoff `docs/MAIN_PROJECT_EXPLORE_WORDS_HANDOFF.md`, design `docs/superpowers/specs/2026-12-05-explore-words-design.md`, plan `docs/superpowers/plans/2026-12-05-explore-words.md`. `GET /api/analytics/words` (`services/words.js`: one cached payload, one `REPEATABLE READ READ ONLY` snapshot, 60 s TTL, stale-if-error, defensive assembly so a changed lexicon never breaks the page) and `/explore/words` (a hand-rolled canvas of 8 literal-word islands, AND-narrowing by clicking words, a right Songs drawer that shifts the cloud left, a bottom-right dock, song cards linking to `/song/:id`). **URL is the only state** (`?w=cow,milk&drawer=1&sort=newest`, `utils/wordsUrlState.js`; updates `replace`, so six clicks leave no six Back steps; stale words in a link are cleaned in place), so **Back from a song returns to the exact cloud, drawer, sort and list scroll** (`SongDetailPage` now says `← Back to Words`, via `utils/backNav.js`; scroll saved in `sessionStorage`, restored only on POP). Generic over the number of islands, so a lexicon with 5 or 9 types lays out too. **Accessibility (curator chose option a):** a visually hidden mirror of real `aria-pressed` buttons (`WordsA11yMirror`, one tab stop per island, arrows/Home/End, focus drawn as a ring on the canvas) plus a polite live region; closed drawer and dock are `inert`; Escape closes; `prefers-reduced-motion` snaps the springs. **Narrow screens (<820 px) keep each island's most-used words, as many as fit** (caption reads `32 of 369 words`; curator chose this over a list fallback). Verified: backend 879/879, frontend 343/343, lint 0 errors (4 old warnings in `ArtistSearchAndFilter`/`SearchAndFilter`), build clean, `lyrics_privacy.test.js` scans `services/words.js`; browser smoke at desktop and an emulated 390 px stage (a real phone width, touch and the real fixed-position phone drawer were NOT exercised by automation). **Production note: the web role needs `GRANT SELECT ON word_cloud_words, song_word_cloud`** (written by the analysis project; local dev already works). Details: 932 live songs have word data against the handoff's 940 (the handoff counted unpublished ones); the translated tag is kept as is; `serializeWordsQuery` writes literal commas so the URL stays readable. Deferred minors: layout at 768-820 px costs ~0.5 s per recompute; desktop is not capped if the vocabulary grows a lot.
- **Latest (2026-12-06, night): SECURITY HARDENING PART C (the data boundary) - BUILT on `session-security-c-data-boundary`, the curator created the role and ran `npm run smoke:public` (all PASS after the `song_lyric_flags` fix) and MERGED to `main` on the curator's "Merge" 2026-12-06. Curator decision: KEEP the public `lyrics_highlights` passages (more will be added to more songs).** Backend 953/953 serial. `database/dataBoundary.js` (every table PUBLIC or PRIVATE, test-enforced), `scripts/webRoleSql.js` (restricted role generator, password only as a psql variable), `database/poolConfig.js` (`DB_SSL`, `DB_STATEMENT_TIMEOUT_MS`), `scripts/publicSmoke.js` (`npm run smoke:public`), `scripts/snapshotCommand.js` + `verifySnapshot.js`, and `docs/PUBLISH_SNAPSHOT.md`. **First public smoke (curator ran it): 9 public routes failed because the junk/stale and "has real lyrics" checks read `song_lyrics`; fixed with migration 032 `song_lyric_flags` (a trigger-maintained public table of derived flags; applied to the local database, backfilled 1206 = 1206; the same file must be applied to the hosted database, and a snapshot carries it); the role SQL was regenerated, so the curator re-runs it and the smoke.** **Finding: `songs.lyrics_highlights` holds curator-chosen lyric passages (75 songs, up to 545 characters) that the public song page shows by design; they are not blocked by the boundary and will be in a snapshot.** Whether that stays is the curator's copyright call (the design's non-goal). **The whole-branch review of Parts A to C (fresh reviewer, curator-approved) runs after the merge.**
- **Earlier (2026-12-06, later): SECURITY HARDENING PART B (server-side admin login and `ENABLE_ADMIN`) - BUILT on `session-security-b-admin-auth`, curator-smoked 2026-12-06 (steps 1-4, 6-9 working; step 7 returned the 401 JSON; the restart step 5 was asked to be touched by the assistant; the rate-limit step 10 looked broken because the login form labelled a 429 as "Invalid admin password" - fixed: `adminLogin` now returns ok / denied / limited / error and the form says "Too many failed attempts. Wait 15 minutes and try again.") and MERGED to `main` on the curator's "Merge".** Backend 936/936 serial, frontend 349/349, lint 0 errors, build clean, `check:bundle` ok. `middleware/adminAuth.js` (signed stateless cookie, constant-time password check), one guard for `/api/admin` and `/api/spotify-auth` (query and body passwords refused; the `X-Admin-Password` header still works for curl and tests), login/logout/session routes with a 5-per-15-minutes failed-login limit, `ENABLE_ADMIN` (off = those routes are 404 and the admin services are never loaded), startup refusal for a password under 12 characters, `HOST` default `127.0.0.1`, Vite proxy to `127.0.0.1`, the frontend logs in through the server, a 401 returns to the login form, and the password and `VITE_ADMIN_PASSWORD` are gone from the frontend (`npm run check:bundle`). **The launcher now sets `ENABLE_ADMIN=true`; until the curator restarts through it, a backend started with plain `npm run dev` has no admin (404), by design.** **The curator did the rotation (new `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, `VITE_ADMIN_PASSWORD` removed). Part C (data boundary) is next.**
- **Earlier (2026-12-06): SECURITY HARDENING PART A (close the public holes) - BUILT on `session-security-a-public` (9 commits from `main` at `e31e379`), NOT yet curator-smoked or merged; do NOT merge before the curator's smoke and an explicit "Merge".** Backend 915/915 serial, frontend 345/345, lint 0 errors, build clean, `npm audit` 0 vulnerabilities in both packages. Done: shared validators (`utils/params.js`, `safeUrl.js`, `submissionInput.js`); `app.js` `createApp` with helmet, CORS allow-list (`CORS_ALLOWED_ORIGINS`), per-IP rate limits, body limits and one central error handler (no stacks, messages or SQL ever reach a client or the log); the public playlist/YouTube write routes, `GET /api/spotify/playlist/:id` and `/bulk-upload` deleted (admin playlist delete moved to `DELETE /api/admin/playlists/:id`); `/api/analysis/song/:id` and `/songs/:id/similar` serve live songs only; paging clamped and ids validated on public routes; `details: error.message` removed; submissions validated and capped; frontend renders only http(s) links and calls relative `/api` URLs; `multer`/`csv-parser` removed, dependencies patched, `frontend/dist`, `uploads/` and `vector_space.json` deleted, `frontend/scripts/checkPublic.js` prebuild guard; privacy tests expanded (private-table allow-list, runtime forbidden-key scan of seven public payloads). **Findings for the curator:** (1) **the analysis project's `src/core/project_and_export.py` (`EXPORT_JSON_PATH`) re-creates `frontend/public/vector_space.json` every time `process_new_audio.py` / `process_new_lyrics.py` runs without `--skip-project`; the new prebuild guard will then fail the frontend build, which is intended (that file is a publication-staging leak: it carries unpublished songs), so tell the analysis project to stop exporting there or always pass `--skip-project`.** (2) The long-evidence report (`node backend/scripts/longEvidenceReport.js`, writes to a file in the OS temp dir, prints only a count and the path) found **0 evidence quotes over 400 characters in the currently served coding pass**; 20 exist in older passes (max 799), which no public read serves. **Next: Part B (server-side admin login, `ENABLE_ADMIN`) and Part C (data boundary) start only on the curator's word;** curator-only actions there (rotate `ADMIN_PASSWORD`, add `ADMIN_SESSION_SECRET`, delete `VITE_ADMIN_PASSWORD`, the role SQL) are NOT done by the assistant.
- **Latest (2026-11-29, end of day): SECURITY HARDENING - reviewed, designed and planned; NOT STARTED; this is the NEXT IMMEDIATE TASK (curator, 2026-11-29: "come back to this as our next immediate task", ahead of Data phase 3 Sound).** The curator supplied an outside review, `docs/MAIN_PROJECT_SECURITY_REVIEW.md` (untracked on purpose: it is the analysis agent's/outside document, not ours to commit). I checked every finding against the code, the running server and the live database; the verdicts, the extra issues found and the fix design are in **`docs/superpowers/specs/2026-11-29-security-hardening-design.md`** and the task-by-task plan is **`docs/superpowers/plans/2026-11-29-security-hardening.md`** (both committed, no product code changed yet). **Curator decision: approach A - the admin stays on the curator's PC and is never hosted;** only the public site is hosted (admin routes off, a least-privilege DB role, a database copy with no lyrics); the live site is a SNAPSHOT of the local database, published at times the curator chooses (local = admin and site share one database, so edits show locally at once, apart from the 60 s dataset cache). **Verified facts:** (1) the admin password IS in the built bundle (`frontend/dist` contained it; the login screen is only a browser-side compare, and `adminFetch` sends the header regardless); (2) public `POST/PUT/DELETE /api/playlists*`, `POST /api/youtube/songs/:id/videos`, `GET /api/youtube/songs/missing-videos` and `GET /api/spotify/playlist/:id` are unauthenticated and unused by the public UI; (3) 17 of the 20 unpublished songs with lyric analysis are served by `GET /api/analysis/song/:id`, and `/similar` serves unpublished songs even without analysis (the review's fix location, `getSongAnalysis`, would break the admin workbench: the check goes in the route); (4) a malformed JSON body returns a stack trace with local paths; `?limit=100000` returned 920 KB and `?limit=abc` leaked a Postgres error; (5) `npm audit`: backend 1 critical + 5 high + 2 moderate (`proxy-addr`, `axios`, `body-parser`, `form-data`, `multer`, `path-to-regexp`, `qs`, `follow-redirects`), frontend 2 high (`react-router`), all `npm audit fix`able; (6) the server binds all interfaces; (7) `frontend/public/vector_space.json` was rewritten on 2026-11-29 21:21 by something unknown (find it in task A8). **Three parts, three branches, each merged only on the curator's smoke + "Merge":** A = close the public holes (9 tasks, independent of B and C), B = server-side admin login (signed cookie, `ENABLE_ADMIN`, localhost binding, launcher sets `ENABLE_ADMIN=true`, `start-vegan-playlist.bat` otherwise unchanged) (5 tasks), C = the data boundary (table classification test, `vegan_playlist_web` role SQL, `smoke:public`, snapshot dump + verify scripts and `docs/PUBLISH_SNAPSHOT.md`) (5 tasks). **Two points to confirm with the curator when starting (the design assumes yes to both):** keep the `X-Admin-Password` header (server-side only, for curl/scripts and the four existing route tests) beside the cookie; leave `details` in admin (not public) error responses. **Curator actions (the assistant must not do these):** after Part B merges, rotate `ADMIN_PASSWORD`, add `ADMIN_SESSION_SECRET`, delete the `VITE_ADMIN_PASSWORD` line from `frontend/.env.local` (exact steps in plan task B5); in Part C run the generated role SQL and choose the web role's password (task C3); judge the evidence-quote report (20 quotes over 400 characters) from task A9. **Deferred to Phase 5.2:** hosting platform, the static host's CSP (allow `i.scdn.co`, `img.youtube.com`, `www.youtube.com`, the font host), `CORS_ALLOWED_ORIGINS`, `TRUST_PROXY`, `HOST=0.0.0.0`, `DB_SSL`, and bringing live-site submissions back to the local Inbox (hosted `song_submissions` vs the local Inbox is unsolved). **To start:** read the design and plan, say so ("start Part A"), branch `session-security-a-public` from `main`, execute natively with TDD.
- **Previous session (2026-11-29): Enrichment fix pass - BUILT on `session-enrichment-fix-pass`, backend 860/860, frontend 293/293, lint 0 errors, build clean; MERGED to `main` on the curator's instruction ("do the fix pass first, then merge, commit and push"); not separately browser-reviewed or curator-smoked (small UI changes: one warning line, labels).** Origin: the curator asked for a review of the analysis agent's updated `docs/MAIN_PROJECT_ARTIST_ENRICHMENT_HANDOFF.md` (left uncommitted and untouched); I checked each suggestion against the code and live staged data and built the ones that held up. **(1) Conflicting facts are never bulk-accepted:** `buildWarnings` warns on a fact whose name is a key of `field_conflicts` (69 live: 37 last-release, 28 first-release, 4 country) or whose confidence is `CONFLICT`, so Accept all skips it; the per-row Accept still works. Live read-only check: 69 warnings, 0 errors over all 801 proposals. **(2) Accept all no longer marks an artist reviewed while a Story suggestion waits** (791 staged bios, 595 staged advocacy notes are still open): the section lists "Story suggestions (section 3)" under "rows need your check" (pure `storyText.storyPending`, shared with the status pill). The Enrichment queue predicate (`HAS_SOMETHING`) is deliberately unchanged: adding Story would put ~790 artists in the queue (Story has its own Needs bio / Needs notes queues). **(3) Accept all fills an empty member role** for a stored member (fill-only; a status change or a typed role is still left for the per-row Accept). **(4) Bio grounding:** 99 offered bios have `bio_grounded = false` (live); the Story suggestion now says so. **(5) Confidence labels:** Medium / Low / Sources disagree (`enrichmentText.confidenceLabel`). **Left out on purpose (offered to the curator, not asked for):** the staged website URL (208; the reader excludes that column and the Website row already exists), `mbid_match_evidence` (149), scene tags and the staleness badge, member tenure and vegan evidence notes, public member roles (roles are not public by decision). New test `test/enrichmentFixPass.test.js` (sentinel `ZZZENF`); `enrichmentRole.test.js` acceptAll test rewritten. **Curator smoke (optional):** (1) Accept all on an artist with a flagged year or country: that row stays, with a "sources disagree" warning, and "rows need your check" names it; (2) Accept all on an artist with a staged bio and an empty summary: the artist is not marked reviewed and the list says Story suggestions; (3) a bio the analysis could not ground shows a warning under its Use this button; (4) Accept all fills an empty member role.
- **Previous session (2026-11-29, night): Artist workbench redesign, SLICE 4 (Catalogue tab) - BUILT on `session-artist-workbench-catalogue`, browser-reviewed in a mock harness, curator-smoked (all steps working) and MERGED to `main` 2026-11-29. This finishes the workbench redesign (slices 1-4).** **Smoke fixes (curator, artists 83 and 3609):** MusicBrainz rate-limits back-to-back reads (a fresh read of artist 83 took 11 s and the second one in a row came back `RATE_LIMITED`), so Apply, which forces its own fresh read, failed with 'MusicBrainz could not be read' while the screen (cached) showed no problem, and the immediate fresh reload after a good Apply also hit the limit, so the one-line message did not appear. Now the read after Apply (and after a failed Apply) comes from the cache the apply just filled (what is held comes from the database, so it is current), a failed source is never cached so its error pill shows why, the add's own message stays on screen and the choices are kept; and a quiet 'Catalogue reviewed, nothing new.' line shows when the artist is marked reviewed with nothing new. The back end's rule is unchanged: any source that cannot be read aborts an add, so retry after a minute. Plan `docs/superpowers/plans/2026-11-29-artist-workbench-slice-4-catalogue.md` (spec 5.4), run natively. Front end only; the band-check back end, lyrics fetch and apply are unchanged. The Catalogue tab is now: a **status strip** (source-health pills, the counts line, Refresh, Fetch lyrics, Mark catalogue reviewed, the one-line reviewed message, the Bandcamp label note), a **New | All** switch, **one aligned grid table** (Process, Reject, Song, Release, Year, Found on, Lyrics; a long list of new songs is one flat list; All groups by release with per-release Process / Reject all new; a container query stacks each row when narrow) and a **pinned Apply bar** ("Apply: process p · reject r"). New pure `utils/catalogueModel.js` (9 tests). The dead `.band-toolbar / -counts / -release-head / -song / -choice / -footer / -pager` (and unused `band-row / -search / -dot / -note-btn`) CSS is deleted. **Verified:** frontend 292/292 (after the final review: the suspect-source warning now compares a source only with the catalogue or ANOTHER source that has songs, the "also on" text is back under the title, the table switches to stacked rows below 48rem and the Song column has a 10rem minimum), lint 0 errors (4 old warnings), build clean, and a real-browser review of a mock harness (60 new songs: Process all new, sticky Apply bar, Apply result; mixed health: partial / failed / suspect pills; label note; nothing new + reviewed prompts; Fetch lyrics chips with Read and Add lyrics opening a full-width row; All view; 390px stacked rows). **Curator smoke steps:** (1) `cd frontend && npm run dev` (no back end change); (2) open an artist with many new songs, Catalogue tab: the strip, the New | All switch and the table read cleanly; (3) tick Process / Reject on a few songs (ticking the same box again clears it), then Process all new / Reject all new, Apply, and follow the Open To be processed link; (4) an artist with a failing or partial source: the coloured pill says so, a suspect source's pill opens its Links row; (5) Fetch lyrics, then Read / Add lyrics on a row, and Save lyrics on a held song; (6) Mark catalogue reviewed and the prompt that appears after a clean read; (7) the All view with release rows; (8) a narrow window.
- **Current session (2026-11-29, evening): Workbench UI polish - BUILT on `session-workbench-ui-polish`, browser-reviewed in the mock harness (wide and 390px), curator-smoked ("all working") and MERGED to `main` 2026-11-29.** The curator found the "Proposed role" line and Accept buttons bulky and the text boxes needlessly full width. Proposals (Basics facts, member changes, the MusicBrainz fill, Story suggestions) are now one quiet `.aw-prop` line with a small outlined **Accept** pill and a text-style **Skip** (new members put them at the right edge of their row, the role in italics, the "proposed" tag beside the name); the Story suggestion block puts its button in a header row; paragraph boxes cap at 46rem, year/country at 14rem, Genres at 28rem. Rules 7 and 8 added to `docs/ADMIN_UI.md`. CSS and markup only: frontend 281/281, lint 0 errors, build clean. **Curator smoke:** open an artist with proposals and check the Basics rows, the Members table (a role proposal, a status proposal, a new member), Accept all shown, and Story suggestions (Use this / Confirm) at a normal and a narrow width.
- **Previous session (2026-11-29): Member role pass-through - BUILT, curator-smoked and MERGED to `main` (`8a350cc`).** The analysis project now stages a MusicBrainz `role` on `proposed_members` (863 entries across 140 artists; handoff section C). `artistEnrichment` now passes it through: `cleanMembers` keeps a trimmed role <= 80 chars, `buildMembers` carries it and adds `change: 'role'` (a stored member with an empty role; a typed role is never replaced), `applyMember` writes it through `addMember` / `updateMember` (a status change fills an empty role too), `HAS_SOMETHING` surfaces an artist whose only pending update is a role fill, and `acceptAll` adds new members with their role but leaves a role-only change for the per-row Accept. Front end: `basicsModel.memberRows` carries the role and `memberChangeText` words the proposal; `MembersTable` shows a proposed member's role and 'Proposed role: bass (MusicBrainz)'. Verified: backend 856/856, frontend 281/281, lint 0 errors, build clean; a read-only live check shows 139 of the 140 artists with staged roles have something to review (841 new members with a role, 20 role fills). **Curator smoke steps:** (1) restart the backend, `cd frontend && npm run dev`; (2) open an artist from the Enrichment queue whose staged members have roles (the Gojira example, artist 3544): new members show their role beside 'proposed'; (3) Accept a new member: it is added with that role; (4) a stored member with an empty role shows 'Proposed role: ...': Accept fills it; a role you typed is never offered a replacement; (5) **Accept all shown** adds new members with their roles; (6) an artist whose only pending update is a role appears in the Enrichment review queue.
- **Previous session (2026-11-29): Artist workbench redesign, SLICE 3 (Story) - MERGED to `main` 2026-11-29 (`3fdae85`) after the curator smoke (all nine steps working).** Spec `docs/superpowers/specs/2026-11-27-artist-workbench-redesign-design.md` (5.2 "3 Story", 5.5, 5.6), plan `docs/superpowers/plans/2026-11-29-artist-workbench-slice-3-story.md` (6 tasks, run natively). **Back end:** migration 031 `artists.vegan_stance` (CHECK of the six values, `NULL` = Not set; applied to the dev database), written only by `artists.update` (`STANCES` exported); `artistEnrichment.getReview` returns a read-only `story` block (`buildStory`: the staged bio, advocacy notes and stance, each only when non-empty and different from what is stored; a stance only if it is one of the six and not `NOT_SEARCHED`, so the 5 staged `UNVERIFIED` rows offer nothing; `stance_confidence`; `evidence` via `cleanEvidence`: http(s) only, search placeholders dropped, deduplicated, text capped, 20 rows) and `acceptStory` / `POST /api/admin/artists/:id/enrichment/accept-story {field}` writes the server-re-read staged value through `artists.update` (replacing a different stored value), never part of `acceptAll`. The scan test now allows exactly the six story columns and still excludes bio source, no-notes suggestion, website, Wikidata, Wikipedia and raw Bandcamp text; the public site never reads `vegan_stance` (test). **Front end:** section **3 Story** (`StorySection`): editable Short summary and Advocacy notes (autosave) with the No-advocacy-notes-needed box, a Vegan stance select with "Not set", each with a "Suggested by the analysis" block and one explicit button (**Use this** / **Replace with this** when text is already saved / **Confirm** for the stance), and `EvidenceList` (domain link, claim, quoted snippet; five rows, "+ n more"); pure `utils/storyText.js` (stance labels, status pill, evidence helpers); `ArtistDetailsPanel` is deleted. **Calls made:** a staged `UNVERIFIED` stance is no suggestion (the live column holds 5 of them, outside the six); evidence URLs containing `placeholder` are dropped (1 staged); left out as not in the spec: `bio_grounded`, bio source chips, scene tags, the staged "no notes needed" suggestion, the Stage 4C verdict text. **Final review fixes:** artist merge now carries `vegan_stance` (a blank keeper stance is filled from the loser, a differing one is a conflict and the keeper wins; before, a merge silently dropped the loser's stance), and the Story status pill counts a suggestion as "to review" only while the curator's own field is blank (a filled field no longer blocks "done"). **Verified:** backend 849/849, frontend 279/279, lint 0 errors (4 old warnings), build clean, a read-only check of the live reader (rich artist: bio, notes, stance, 9 evidence rows, no placeholder), and a real-browser review of a mock harness (rich / filled / same / none / empty / failed-save scenarios: Use this and Confirm fill and the block goes, Replace with this on a filled box, hand edit saves, stance select saves and a failed save keeps the old value and shows the message, checkbox, "+ 2 more" expands in place, no artist-proposal artist is fully editable with no suggestions or evidence, no overflow at 390px). **Curator smoke steps:** (1) check the :5000 process tree, restart the backend (new route; migration 031 is already applied here, apply it with psql on any other environment) and `cd frontend && npm run dev`; (2) an artist with staged story (for example artist 3): section 3 shows the summary and advocacy notes with "Suggested by the analysis" blocks, a stance select with a suggestion and its confidence, and evidence rows; (3) **Use this** on an empty summary, **Replace with this** on a filled one (the box updates and the block goes); (4) edit a summary by hand and tab away (it saves); (5) change the stance, then **Confirm** a suggested stance on another artist; set it back to Not set; (6) tick No advocacy notes needed; (7) evidence: links open the source in a new tab, "+ n more" expands, no placeholder YouTube links; (8) an artist with no staged proposal: Story is editable with no suggestions; (9) **Accept all shown** in Basics leaves Story untouched.
- **Current session (2026-11-29): Bandcamp row - Search Bandcamp button and label-page note - BUILT on `session-bandcamp-search` (from `main` after slice 2 was merged as `a47531d`), curator-smoked 2026-11-29 (steps 2-6 working: only Stinkbrute's releases listed, no note on a band's own page; step 7, the warning, not checked) and MERGED to `main` 2026-11-29.** The curator opted out of the brainstorm questions ("just build the button and the label note"). **Why:** the Bandcamp row does not always find a band's page, and Stinkbrute lives on Slaughter Industry Records' page (the Find list offered the label address but nothing said it was a label's). **What:** (1) a **Search Bandcamp ↗** link on the Bandcamp row opens `bandcamp.com/search?q=<name>` in the curator's browser (Bandcamp answers our server's search with 403, so no scraping and no workaround). (2) a **label note** under the saved address and on each candidate in the Find list: "Label page: Band check will read 3 of its 41 releases (the ones credited to X)" plus "Other credits: ...", or an ember warning "none of its N releases are credited to X" when nothing matches. Back end: `classifyItems` (the one label decision, shared with `fetchCatalogue`), `probePage` (one `/music` request), `bandCheck.bandcampPage` + `GET /api/admin/band-check/bands/:id/bandcamp-page`, `identifyCandidates` adds `page: {label}` (5-minute cache, any failure shows nothing); front end `utils/bandcampLabelNote.js` + `IdentifyPanel`. No migration. Verified: backend band-check suites 129/129 (new: 4 adapter + 2 service tests), frontend 272/272, lint 0 errors (4 old warnings), build clean, and a live probe of `slaughterindustryrecords.bandcamp.com` for Stinkbrute (label recognised: 5 of 8 releases). **Not seen:** the row in a real browser against the real admin (password-gated). **Curator smoke steps:** (1) check the :5000 process tree and restart the backend (new route), `cd frontend && npm run dev`; (2) open Stinkbrute's workbench (`/admin/artist/<id>`), Identity and links: click **Search Bandcamp** (a Bandcamp search for the name opens in a new tab); (3) click **Find** on Bandcamp: the Slaughter Industry Records address should say "Label page: Band check will read 5 of its 8 releases ..." beside Choose; (4) Choose it: the saved row shows the same note under it; (5) open the Catalogue tab and check it lists only Stinkbrute's releases; (6) a band with its own Bandcamp page shows no note; (7) on a label page, change the band name to something not credited there to see the warning (then change it back).
- **Current session (2026-11-27, night): Artist workbench redesign, SLICE 2 (Basics and members) - BUILT on `session-artist-workbench-basics` (from `main` after slice 1), browser-reviewed in a mock harness, curator-smoked 2026-11-29 (steps 2-6 and 8 working; step 7, Fill from MusicBrainz, "working somewhat": it only fills empty values, which is the fill-only design) and MERGED to `main` 2026-11-29.** Plan `docs/superpowers/plans/2026-11-27-artist-workbench-slice-2-basics.md` (spec section 5.2 "2 Basics", 5.5, 5.6). **Back end:** migration 030 `artist_members.role` (applied to the dev database); `artistFacts` stores a trimmed free-text role (max 80, null clears) and is still the only writer; the merge snapshot of the loser's members records it and moving members keep it; `musicbrainzFacts` parses a role from the member relation attributes (tenure words such as original/founding/guest dropped) and `proposeFromMusicBrainz` carries it, with a new `change: 'role'` that fills an EMPTY role only (a typed role is never offered a replacement); the enrichment reader returns `vegan_hints` (staged members the analysis marked vegan with an http(s) evidence link: name, url, confidence only; the staged vegan flag is never returned, so nothing can be ticked for the curator). **Front end:** section **2 Basics** (`BasicsSection`): a facts table (Country, Formed, Disbanded, First release, Last release, each with its stored value, source and the analysis's proposal with Accept / Skip, locked rows saying to approve the match first, row warnings), a Genres row, the **members table** (`MembersTable`: name, role, Current, Vegan tick with an "evidence" link where staged, source, remove, proposed members and status changes, Add), the live **Fill from MusicBrainz** (`MusicBrainzFill`, now also proposes a role) and the fill-only **Accept all shown** (slice 1's auto-finish when nothing is left over is unchanged). New pure `utils/basicsModel.js` (9 tests) and hook `useArtistFacts`. `EnrichmentPanel` and `ArtistFactsPanel` are deleted; Genres moved out of the details panel. Bio, advocacy notes and the no-notes box stay in the temporary details panel until slice 3 (Story). Calls made: hints only for staged-vegan members; the live MusicBrainz fill kept (it is the only role source and the only enrichment for artists with no staged proposal); the staged Bandcamp-link proposal stays as a read-only extra row in Basics. Verified: lint 0 errors (4 old warnings), build clean, frontend 267/267, backend 826/826, and a real-browser review of a mock harness (rich / locked / none / clean: edit and save a year, a bad year, vegan tick sends only vegan, role trimmed, duplicate rename and duplicate add show the server message and restore the name, Accept / Skip / Accept all hides after a skip, status change and new member accept, Add with a role, Fill from MusicBrainz with a role, no-proposal artist editable with no proposal lines or hints, no overflow at 390px). **Curator smoke steps:** (1) check the :5000 process tree, restart the backend (migration 030 is already applied) and `cd frontend && npm run dev`; (2) an artist with staged proposals: section 2 lists the five facts with sources, proposals show under their rows, a locked row says to approve the match first; (3) edit a year and tab away (saves), edit Genres; (4) Accept one proposal, Skip another, use Accept all shown where offered; (5) members: tick Vegan, set a role, untick Current, add a member, rename one to an existing name (the row says it exists), remove one; (6) an artist whose staged member has vegan evidence: the evidence link opens the source and nothing is ticked for you; (7) Fill from MusicBrainz on an artist with a MusicBrainz link (a role appears where MusicBrainz states one); (8) an artist with no staged proposal: Basics is fully editable and Mark artist done works.
- **Current session (2026-11-27, night): Artist workbench redesign, SLICE 1 (shell) - BUILT on `session-artist-workbench`, browser-reviewed in a mock harness, curator-smoked (steps 2, 4-7 working; step 3 had no shared-id artist to try; step 8 not exercised, the merge search showed only Disl Automatic) and MERGED to `main` 2026-11-27.** Spec `docs/superpowers/specs/2026-11-27-artist-workbench-redesign-design.md`, plan `docs/superpowers/plans/2026-11-27-artist-workbench-slice-1-shell.md`. The curator's smoke of enrichment found the artist page awkward (the shared-id warning was orange text inside the proposal, Merge was a panel at the bottom), so the page is rebuilt in four slices, each smoked: (1) shell, (2) Basics + members (migration 030 `artist_members.role`), (3) Story (migration 031 `artists.vegan_stance`, reader `story` block, accept-story), (4) Catalogue tab + retire the old panels. **Slice 1:** `ArtistWorkbench` is now a loader plus a keyed `WorkbenchBody` with an editable name in the header, a red **Needs you** banner (shared MusicBrainz id -> Review merge; wrong-identity verdict -> Check match), **Details | Catalogue** tabs (`?tab=catalogue` in the URL; the Catalogue tab reads sources only while shown), section 1 **Identity and links** (`IdentitySection`: Spotify / Bandcamp / MusicBrainz / Website as `.adm-list` rows, the match step `MatchStep` under MusicBrainz, a status pill) and a **Mark artist done · Next artist** footer (Reviewed / Reopen / Next after). Merge is now a **dialog** (`MergeDialog`: Stays / Disappears cards, Swap direction, plain preview, a button that names what it deletes, no `window.confirm`, focus trap, Escape/backdrop close unless a merge is running; `?mergeWith=` opens it). `useEnrichmentReview` holds the one copy of the staged review. Backend: `getReview` returns `{has_proposal: false, finished_at}` for an artist with no proposal and `match.wrong_identity`; `finish` works without a proposal. `ArtistLinksPanel` and `ArtistMergePanel` are deleted. Bio, notes, enrichment rows and facts stay as a temporary stack until slices 2-3. Verified: lint 0 errors (4 old warnings), build clean, frontend 258/258, backend 818/818, and a real-browser review of a mock harness (shared / wrong / none / finished / clean scenarios; banner, tabs, dialog trap/Escape/backdrop/busy, `?mergeWith=` self/junk/missing, no overflow at 390px). **Curator smoke steps:** (1) restart the backend (check the :5000 process tree first) and `cd frontend && npm run dev`; (2) open `/admin/artist/81`: editable name, tabs, section 1 rows; (3) an artist with a shared id: banner, Review merge opens the dialog, Escape closes; (4) Culture Shock (#3625): banner says the id belongs to a different act, Check match scrolls to the MusicBrainz row; (5) change a link, paste a MusicBrainz link, Approve/Reject a match, edit Website; (6) Catalogue tab (`?tab=catalogue`, survives reload, notes beneath); (7) Accept all shown, Mark artist done moves on, reopen shows Reviewed/Reopen, an artist with no proposal can be marked done; (8) merge a real duplicate (Disl Auto into Disl Automatic).
- **Current session (2026-11-26): Platform links on the song page (Deezer, Apple Music; Tidal later) - BUILT on `session-platform-links`, curator-smoked ("all working well") and MERGED to `main` (`2413129`) 2026-11-27.** Spec `docs/superpowers/specs/2026-11-26-platform-links-design.md`, plan `docs/superpowers/plans/2026-11-26-platform-links.md` (6 tasks, run natively). **Why:** a prospective listener does not use Spotify and asked for other platforms. **What it does:** the song page's big "Open in Spotify" button is replaced by a small **Listen on** row of plain text buttons (no logos, so nothing to license): Spotify, Apple Music, Deezer, and Tidal once it exists, shown only for links the curator has confirmed; YouTube is left out (the videos are already on the page). Spotify keeps its old rule (hidden when the song is marked dormant). **How the links are found:** one admin button, **Find links** (Dashboard > Platform links), runs a paced in-memory job over included songs with a Spotify id: Spotify gives the ISRC (a recording's international code), **Deezer is looked up by ISRC and is exact, so it is saved confirmed**, and **Apple Music is found by title + first artist on Apple's free iTunes search and saved as PROPOSED**; the curator confirms each Apple match one by one in the new **Check links** rail (Songs > Needs work; also a Dashboard tile) or in the workbench Links panel (Other platforms: shows what Apple called the track beside ours, then Confirm / Reject; a rejected link is never proposed again). Public reads serve confirmed links only (`platform_links` on `GET /api/spotify/songs/:id`). **Files:** migration `backend/database/migrations/028_platform_links.sql` (`songs.isrc`, table `song_platform_links`), `backend/services/platformLinks.js`, `curation.js` (`check-links` queue), `routes/admin.js` (`/api/admin/platform-links/*`), `routes/spotify.js`; frontend `utils/platformLinks.js`, `SongDetailPage.jsx`, `PlatformLinksCard.jsx`, `PlatformLinksSection.jsx`, `Dashboard.jsx`, `QueueRail.jsx`, `SongsArea.jsx`, `SongQueueList.jsx`, `LinksPanel.jsx`. **Verified:** backend 715/718 serial (the 3 known `artistFacts` propose failures on this baseline, unrelated; `lyrics_privacy.test.js` passes), frontend 230/230, lint 0 errors (4 old warnings), build clean; the admin UI and the song page row checked in throwaway mock harnesses. Dry run on 60 random live songs (read-only, nothing saved): ISRC 60/60, Deezer 57/60 (misses: *You Suffer*/Napalm Death, *Desensitized*/Escalate, *Mas que una dieta*/Fuerza de Voluntad), Apple by search 39/60. **Not seen:** a real Find links run against the live APIs and the real admin page (the admin is password-gated, so the UI was checked against mocks only); Tidal is untested (needs the curator's developer registration). **Curator smoke steps:** (1) Apply migration 028 on any other environment and restart the backend (check how :5000 was launched; a nodemon restart mid-run loses the job). (2) Admin > Dashboard > Platform links > **Find links**; it takes **about 70+ minutes for the whole catalogue** because Apple is paced at ~3.2 s a call, so leave the backend running and the tab open (progress shows; a restart loses the run, and re-running is safe since existing rows are never replaced). (3) Open Songs > **Check links** and confirm or reject a handful of Apple matches (look for a live/remaster/different-version title). (4) Open a song page with a confirmed link: the **Listen on** row shows Spotify, Apple Music, Deezer as small buttons and each opens the right track; a song with none confirmed shows only Spotify. (5) A song marked "Spotify link no longer plays" shows no Spotify button.
- **Current session (2026-11-27, later still): Band website row + conditional link actions - BUILT on `session-band-website`, curator-smoked and MERGED to `main` (`b93eb6d`) 2026-11-27 together with the Links panel work; **song 54 (jah-lyrics.com) was then cleared at the curator's request.** Spec `docs/superpowers/specs/2026-11-27-band-website-and-link-actions-design.md`, plan `docs/superpowers/plans/2026-11-27-band-website-and-link-actions.md` (3 tasks, run natively). **Curator asked for (after smoking the Links panel):** split a band's own website from Bandcamp, review the existing links, and show **Add to Spotify playlist** only when the song is not already on the playlist and **Search Bandcamp** only when there is no Bandcamp link. **What changed:** (1) the song Links panel's "Bandcamp / website" is now **Bandcamp** (the play link), and each credited artist gets a **Band website** row (their name when there are several): an autosaving field that saves `artists.website_url` through the existing artist update (the artist page already shows it; the artist workbench's Website field edits the same value). (2) **Add to Spotify playlist** is replaced by a muted "On the Spotify playlist" when the song is on the live playlist (new `spotifyPush.isOnPlaylist`, `GET /api/admin/spotify/on-playlist/:songId`, sharing compare's 60 s cached read; the date column `playlist_added_at` cannot say, 681 of 1,353 included Spotify songs have none); if the check fails or is slow the button still shows, and a successful push flips it. (3) **Search Bandcamp** shows only when the song has no Bandcamp link. **Data review and move (done on the dev DB):** of 233 songs with a link in `songs.bandcamp_url`, 229 are Bandcamp (all band subdomains) and 4 were not: **moved** the band websites of songs 3 (Maria Daines, maria-daines.com), 4 (Antagonist A.D, www.antagonistad.net) and 329 (Benjamin Zephaniah, benjaminzephaniah.com) onto those artists' `website_url` and cleared them from the songs; **song 54 (Jah Sun, `https://www.jah-lyrics.com/`) was left as is: it looks like a lyrics site, not the band's own, so it is the curator's call** (it still shows as that song's Bandcamp link; clear it or tell me to move it). The public song page lost the "website" button for songs 3, 4 and 329; the band sites now show on their artist pages. **Files:** `backend/services/spotifyPush.js`, `routes/admin.js`, `test/spotifyOnPlaylist.test.js` (sentinel `ZZZOPL`), `frontend/src/components/admin/LinksPanel.jsx`. **Verified:** new backend tests, backend suite (see the Changelog), frontend 234/234, lint, build; the panel checked in a throwaway mock page (on-playlist, not-on-playlist, a failing check, one and two artists, with and without Bandcamp; a Website edit sent `PUT /api/admin/artists/4`). **Not seen:** the real admin page and the live Spotify read. **Curator smoke steps:** (1) Open a song that is on the playlist: "On the Spotify playlist" shows instead of the button (the first check can take a couple of seconds). (2) Open a live song that is not on it: the button shows, click it, and it becomes "On the Spotify playlist". (3) A song with a Bandcamp link shows no Search Bandcamp; clear the field and it appears. (4) Set a Band website on a song: it saves and appears on the artist's page and in the artist workbench. (5) Songs 3, 4, 329 show their band site in the Band website row; decide about song 54.
- **Current session (2026-11-27, later still): Links panel on the admin standard - BUILT on `session-links-panel`, curator-smoked and MERGED to `main` (`b93eb6d`) 2026-11-27.** Spec `docs/superpowers/specs/2026-11-27-links-panel-standard-design.md`, plan `docs/superpowers/plans/2026-11-27-links-panel-standard.md` (1 task, run natively). **What changed (look only, no behaviour, route or data change):** the song workbench **Links** panel is now a compact table (Site | Link): Spotify, Bandcamp / website and SoundCloud each have a short label, the URL as the flexible input (autosaves, tag after it) and a small **Open** link when a URL is set; one **actions line** holds Attach Spotify by search (no Spotify id only), Add to Spotify playlist, **Search Bandcamp**, and the checkbox **Spotify link no longer plays** (the long explanation is its tooltip); **Other platforms** is a second table (Platform | Link): a confirmed link says "On the song page", a proposed one shows Open, **Confirm**, **Reject** with what the platform found on a line beneath ("ours is ..." was dropped, the song is in the top bar). `AutoText` gained an `inline` prop (input only); new shared classes `.adm-col-label`, `.adm-col-field`, `.adm-col-open`, `.adm-wrap`, `.adm-sub`, `.adm-actions` are in `docs/ADMIN_UI.md`. **Files:** `frontend/src/components/admin/{LinksPanel,PlatformLinksSection,SavedField}.jsx`, `styles/admin.css`, `docs/ADMIN_UI.md`. **Verified:** lint (0 errors, 4 old warnings), build, frontend tests; the panel checked in a throwaway mock page at a 420px panel width (spotify set and empty, a confirmed and a proposed platform row; Confirm and Attach sent the right requests). **Not seen:** the real admin page. **Curator smoke steps:** (1) Open a song with Spotify and Bandcamp links: the rows are compact and the inputs line up. (2) Edit a URL: the Saved tag shows and it persists. (3) A song with no Spotify link shows Attach Spotify by search; Add to Spotify playlist and the dormant checkbox still work. (4) A song with a proposed Apple Music link: Confirm and Reject work and the "Found ..." line is readable. (5) Say which panel is next (Lyrics, Details), or go to the artist work below.
- **Current session (2026-11-27, later): Admin video panel as a table + Listen link + an admin list standard - BUILT on `session-audio-video`, curator-smoked ("far more simple to navigate") and MERGED to `main` (`e87e298`) 2026-11-27 together with the audio analysis video.** Spec `docs/superpowers/specs/2026-11-27-admin-video-panel-and-ui-standard-design.md`, plan `docs/superpowers/plans/2026-11-27-admin-video-panel-and-ui-standard.md` (2 tasks, run natively; layouts chosen by the curator from mockups). **Why:** the audio-video buttons crowded each video row and squeezed the link the curator clicks; the curator also scrolls to the Video panel just to listen while reading lyrics. **What changed:** (1) each video is now a **table row**: Show (primary) and Audio radios (only when the song has 2+ videos), the title link taking all remaining width, a small type pill and a small ✕ delete; the "Use for audio" / "Use primary" buttons and the tag are gone (the radios are the state; Audio on the primary's row clears the override). (2) A small **Listen** link in the pinned workbench top bar, in the same row and style as "See song page", opening the video the audio analysis uses (the marked one, else the primary, else the first; hidden with no video). (3) **`docs/ADMIN_UI.md`**, the admin list standard (six rules), plus reusable `.adm-list` classes in `admin.css`; the artist workbench and other panels adopt it when next touched. **Files:** `frontend/src/utils/videoSource.js` (+ test), `components/admin/VideoPanel.jsx`, `WorkbenchTopBar.jsx`, `styles/admin.css`, `docs/ADMIN_UI.md`. **Verified:** frontend tests, lint (0 errors, 4 old warnings), build; the panel and top bar checked in a throwaway mock page (3 videos, 1 video, none; radios and delete sent the right requests; Listen opened the audio-source video). **Not seen:** the real admin page (password-gated). **Curator smoke steps:** (1) Open a song with 2+ videos: the table shows Show and Audio columns with the title readable, and Listen sits with "See song page" in the top bar (small, not a button). (2) Click Listen: the audio video opens in a new tab. (3) Change Show, then Audio; delete one (confirm appears). (4) A song with one video shows no radios; a song with none shows no Listen. (5) Say which other panel to bring into line next.
- **Current session (2026-11-27): Audio analysis video - BUILT on `session-audio-video` (from `main` at `c72ee11`), curator-smoked and MERGED to `main` (`e87e298`) 2026-11-27.** Spec `docs/superpowers/specs/2026-11-27-audio-analysis-video-design.md`, plan `docs/superpowers/plans/2026-11-27-audio-analysis-video.md` (2 tasks, run natively), handoff `docs/MAIN_PROJECT_AUDIO_VIDEO_HANDOFF.md`. **Why:** the analysis downloads the primary video, but the curator sometimes wants a live video as primary and the album recording analysed. **What it does:** in the admin Video panel (a song with 2+ videos) each row has a small **Use for audio** button; the video the analysis will hear shows an "audio analysis" tag (the primary unless overridden) and an overridden song also gets **Use primary** to go back. Stored as `songs.audio_video_id` (nullable pointer to `youtube_videos`, NULL = the primary, so every existing song is already on the default) plus `audio_video_set_at` (migration 029; stamped on every change). Choosing the primary video clears the pointer; deleting the chosen video falls back to the primary (FK `ON DELETE SET NULL`). The analysis project resolves the video as `COALESCE(audio_video_id, primary)` (see the handoff). The **Broken video** rail also treats a later `audio_video_set_at` as a fix (like adding a replacement link). **Files:** `backend/database/migrations/029_audio_video.sql`, `services/videos.js` (`setAudioVideo`, the only writer), `services/curation.js` (workbench videos carry `is_audio_source`), `services/audioAnalysis.js` (`BROKEN_VIDEO_SQL`), `routes/admin.js` (`PUT /api/admin/workbench/:id/audio-video`, body `{video_id: id|null}`), `frontend/src/components/admin/VideoPanel.jsx`. **Verified:** backend 722/725 serial (the 3 known `artistFacts` propose failures), new `test/audioVideo.test.js` 6/6 (sentinel `ZZZAVD`), lint and build. **Not seen:** the button in the real admin page (not browser-checked), and the analysis project actually reading the column (its change is its own). **Curator smoke steps:** (1) Apply migration 029 on any other environment and restart the backend. (2) Open a song with two videos in the workbench; the primary shows "audio analysis". (3) Click **Use for audio** on the other video: its row gets the tag, the primary loses it and **Use primary** appears. (4) Click **Use primary**: back to the default. (5) Delete the marked video: the tag returns to the primary. (6) Tell the analysis project to read the handoff.
- **Update (2026-11-27, night): reader guard BUILT on `main`: a `WRONG_MBID_IDENTITY_CORRECTED` verdict (`field_conflicts.l4c2_resolution.status`) can no longer be `pretrusted`.** Culture Shock (#3625) now opens as 'Match needs your approval' with its MusicBrainz country locked and a warning; Accept all skips it. Backend 815/815. The curator signed off the analysis drain (so the 'ran ahead of sign-off' point in the pilot review is withdrawn: it was approved) and said spend over the cap is fine. `enrichmentWrite.test.js` 'none of these touch artist_enrichment_proposals' is now scoped to its sentinel artists, because the analysis project writes the rest of that table while a run is open. Next: artist-admin redesign brainstorm.
- **Update (2026-11-27, evening): V2 PILOT REPORT REVIEWED - NOT signed off; review in `docs/ARTIST_ENRICHMENT_V2_PILOT_REVIEW.md` (for the curator to relay to the analysis project).** The pilot's claims hold (Earth Crisis restored by L4C-2, finding #2 fixed, all 801 staged rows read cleanly through our reader, sources inside the allow-list, `artists.bio` empty), but: (1) the analysis project has already run the full L4C-1 drain (334 rows, $2.24) and started a 235-row L4C-2 drain (run `ca9fdc11`, open at time of writing) although the report awaited sign-off, and there is no pre-image of the old rows in the database; (2) projected spend is about $6.9 against the approved cap of about $4.30; (3) **BLOCKER: artist 3625 (Culture Shock), resolved `WRONG_MBID_IDENTITY_CORRECTED`, still has `MB_SPOTIFY_URL / EXACT_ID` and the wrong MusicBrainz id, so our reader shows it as `pretrusted` and Accept all would write the wrong id**; (4) 59 of 61 `note_claims_vegan_without_snippet` demotions stand (personally-vegan individuals such as Jerry Heil, Max Rage, Vermintide), about two dozen never escalated; (5) data consistency items (Sole has VEGAN_MEMBERS with no members, 3 vegan members without evidence URL, 8 non-V2 rows incl. 5 with stance `UNVERIFIED`). **Main-project TODO:** reader guard so a `WRONG_MBID_IDENTITY_CORRECTED` verdict can never be `pretrusted`; V2-aware review (evidence, confidence, `field_conflicts`, stance) as part of the artist-admin redesign; merge Disl Auto (#272) into Disl Automatic (#259) when convenient. Re-run the review when run `ca9fdc11` finishes.
- **Update (2026-11-27, later): curator smoke of `session-enrichment-review` PASSED (queues, fill-only accept, lock, reject/undo, merge preview and a real merge, public facts line) and the branch is MERGED to `main`.** Migrations 025 and 026 are applied on this DB; apply them (psql, in order) on any other environment and restart the backend. **Curator UI findings, input to the artist-admin redesign brainstorm (NEXT, after the pilot-report review):** (1) the 'Another artist has this id' shared-id notice is orange text inside Proposed enrichment, so a serious problem does not stand out; (2) the **Merge...** link is not clear as an action; (3) the Merge panel opens at the bottom of the side column and the page has to scroll to it; (4) the whole Artists admin page and the public artist page need a UI and design overhaul. Standing decisions unchanged: per-artist review (no bulk approve), `artist_members.vegan` curator-only.
- **Update (2026-11-27, `session-enrichment-review`): branch merged with `main` (`d0e7aa6`; migrations 025/026 here, 027-029 on main, no clash) and the enrichment reader now covers `first_release_year`.** `artistEnrichment.js` adds a **First release** row (between Disbanded and Last release; same lock and source rules as the others), counts it in the review-queue predicate, and warns when the proposed first release is later than the catalogue's earliest album (real data: artist 163 proposes 1983 against a 1977 album). Frontend label `First release (year)` in `enrichmentText.js`. Backend 812/812 (`--test-concurrency=1`), frontend 251/251, lint 0 errors, build clean. **Still NOT pushed or merged: waiting for the curator's smoke and 'Merge'.** Analysis project is running its V2 pilot meanwhile; it must not overwrite the live staging rows until we have confirmed the pilot results.
- **Update (2026-11-26, same branch, after the curator's smoke): smoke steps 1-5 passed; four follow-ups built, curator-approved ("looks good"), and the whole Check transcripts work is MERGED to `main` (`6673b2f`) and pushed.** (1) The sort and tier selects are smaller (`input-sm`). (2) Rail rows now show **one small coloured score** (the score, or the tier word when unscored) with the full detail (`LOW · 40/100 · Muddy / Buried · ~55% words · 6 [inaudible]`) in its tooltip, so the song title is no longer pushed out; the draft panel keeps the full badge and pills. (3) **Back to Songs** returns to the rail the song was opened from (`utils/songsBackLink.js`, from the navigation state's `from`); the sort and tier selections are still not remembered. (4) **Reject draft** button in the draft panel: `PUT /api/admin/workbench/:id/draft-rejected` `{rejected: true|false}` (`curation.setDraftRejected`, explicit boolean required) stamps the new web-owned `songs.transcript_rejected_at` (**migration 027**, applied to the dev DB; apply it on any other environment). A rejected draft leaves the rail, its tile count and the workbench, the song stays in Needs lyrics, and it only returns if the analysis writes a NEWER transcript (`transcribed_at` after the stamp). There is no restore button (the API takes `rejected: false`); the `role="alert"` was also dropped from the unintelligible warning. Verified: backend serial 696/699 (the same 3 known `artistFacts` failures), frontend 226/226, lint 0 errors, build clean, rail seen in the mock harness. **Re-smoke:** the selects and rows look right in the real admin; open an UNINTELLIGIBLE draft, click Reject draft: it disappears, the song leaves Check transcripts and stays in Needs lyrics; Back to Songs lands on Check transcripts.
- **Current session (2026-11-26): Check transcripts - confidence details, sort and filter - BUILT on `session-check-transcripts`, curator-smoked and MERGED to `main` 2026-11-26 (`6673b2f`).** Spec `docs/superpowers/specs/2026-11-26-check-transcripts-confidence-design.md`, plan `docs/superpowers/plans/2026-11-26-check-transcripts-confidence.md`, handoff `docs/MAIN_PROJECT_LYRIC_V2_HANDOFF.md`. The analysis project now scores every AI draft transcript (`confidence_score`, `estimated_word_accuracy_pct`, `audio_clarity`, `inaudible_segments`, `confidence_notes`), so the **Songs > Check transcripts** rail shows a colour-coded badge (`HIGH · 95/100`) and small pills (clarity, `~96% words`, `6 [inaudible]`) on every row, sorts by confidence (UI default **Highest confidence first**, or Lowest) and filters by tier (All / High / Medium / Low / Unintelligible). The workbench draft panel shows the same badge and pills, the analysis note above the textarea, and a warning on an UNINTELLIGIBLE draft (Save as lyrics stays available). **A draft is now an `OK` or `UNINTELLIGIBLE` transcript with text**, so the rail and its Dashboard tile count rose by the 52 unintelligible drafts (496 to 548 on the dev data). Files: `backend/services/curation.js` (`HAS_DRAFT_SQL`, `TRANSCRIPT_JOIN_SQL`, `listCurationQueue` `sort`/`tier`, `draftTranscript`), `backend/routes/admin.js` (passes `sort`/`tier`), `frontend/src/utils/transcriptConfidence.js` (+test), `SongQueueList.jsx`, `DraftTranscript.jsx`, `admin.css`, `components.css`. Tests: `backend/test/checkTranscripts.test.js` (sentinel `ZZZCKT`, 12 tests) and an updated `languageCapture.test.js`. **Verified:** backend serial 691/694 (the 3 failures are the `artistFacts` propose tests that the dev DB's migration-025 unique index trips, a fixture problem fixed on the enrichment branch, not caused here), `lyrics_privacy.test.js` 5/5, frontend 221/221, lint 0 errors (4 old warnings), build clean; the rail and draft panel were looked at in a browser through a throwaway mock harness (all three tones, null fields leave no gaps, selects change the request). **Not seen:** the real API against the real rail in the real admin (the mock stood in), and the running :5000 backend needs a restart to serve the new `sort`/`tier` params. **Curator smoke:** (1) restart the backend, open Songs > Check transcripts: rows show badges and pills and the order is Highest confidence first. (2) Switch to Lowest confidence first, then each tier; UNINTELLIGIBLE rows appear under All and under their own filter. (3) Open a HIGH draft and an UNINTELLIGIBLE one: the note sits above the text, the warning shows only on the unintelligible one. (4) Prev/Next on a song page follows the sorted order. (5) The Dashboard Check transcripts tile count rose by the unintelligible drafts.
- **Current session (2026-11-26): Enrichment smoke fixes + ARTIST MERGE (piece 3) - BUILT on `session-enrichment-review` (six commits after piece 2), NOT yet curator-smoked or merged. Do NOT merge before the curator says "Merge".** Plan `docs/superpowers/plans/2026-11-25-artist-enrichment-smoke-fixes-and-merge.md` (7 tasks, run inline). **Curator smoke of piece 2 (2026-11-24), as recorded in the plan (re-asked of nobody; correct this if wrong):** steps 1-4, 6 and 8-11 worked; five findings: (1) Accept all jumped to the next artist, so what it accepted could not be seen; (2) no way to paste a MusicBrainz link or id under Links; (3) the enrichment's proposed id was not offered there; (4) Clear was hard to find; (5) the shared-id pairs could not be resolved (no merge). A layout finding (the Catalogue panel is about 12,000px tall and pushes Details / Links / Proposed enrichment / Facts to the bottom of the single-column layout under 900px) is NOT fixed here; it is the next brainstorm. **What changed:** (1) **Accept all never navigates** (button now `Accept all shown`): it shows `Just accepted: ...` (pure `acceptedSummary` in `utils/enrichmentText.js`) and, when nothing was left over, marks the artist reviewed and offers an explicit **Next artist →**; `Done with this artist` still moves on. (2) **Links panel:** the MusicBrainz row takes a pasted link or id (`utils/musicbrainzId.js` `parseMusicBrainzId`: bare id or `musicbrainz.org/artist/<id>`, any case, trailing slash, `/edit`, `?query`, `#hash`; a release URL is refused), offers the enrichment-proposed id first as `Proposed by the enrichment`, and Clear is a normal ghost button that asks to confirm (MusicBrainz and Bandcamp). (3) **Artist merge** (the only code that moves `song_artists`): migration **026** (`artist_merges`, snapshot rows, no foreign keys), `services/artistMerge.js` (`preview` read-only, `merge` one transaction), routes `GET /api/admin/artists/:id/merge-preview?keeper=` and `POST /api/admin/artists/:id/merge` (`:id` is the duplicate that disappears; body `{keeper, hash}`), and `ArtistMergePanel` last in the workbench side column (find the other artist by name, default keeper = more songs then more live songs then lower id, **Swap**, a plain-sentence preview of exactly the direction shown, confirm, then lands on the keeper). The shared-id notice in the enrichment panel now links `Merge...` per partner (`?mergeWith=<id>` opens the panel with that artist chosen). **How a merge behaves:** the keeper's values win; a blank keeper field takes the loser's value with its `*_source`; differing values are listed in the preview and kept as the keeper's; the loser's songs move by UPDATE (each `song_artists` row keeps its id, so a song's artist order holds) and a song both are on keeps the keeper once; non-duplicate members move with their vegan mark and source; leads are repointed; review notes get a `Merged from <name> (<date>): ...` line; identity ids reach a blank keeper through `bandCheck.saveIdentity` after the loser is deleted; a stale preview (either artist, its songs, members or leads changed) is refused with 409 and writes nothing; any failure rolls back everything including the snapshot. **Verified:** backend **759/759** serial (26 new: `artistMergePreview` 8, `artistMerge` 12, `artistMergeRoutes` 6), frontend `node --test` **232/232** (`acceptedSummary`, `musicbrainzId`, `mergeText` added), lint 0 errors (4 pre-existing warnings), build clean; no leftover fixture rows in the dev DB. Browser-checked through a throwaway mock harness (port 5199, stopped; `confirm` stubbed): opening via `?mergeWith`, the default keeper, the preview sentences, Swap re-fetching the other direction, the POST body (loser in the URL, keeper and hash in the body), name search excluding the current artist, and the stale-hash error with Refresh preview. A live read-only `preview` on The Instigators (3777) / Instigators (3878) gave 1 song moving, genres as a conflict (keeper kept) and the Spotify id kept. **NOT seen:** the real panel against the real backend, a real 390px viewport, the real `window.confirm` dialog, and any real merge (every write ran against test fixtures). **Before the curator smoke:** (a) **apply migration 026 on any other environment** (the dev DB has it); (b) **restart the :5000 backend** (new routes; check first how it was launched, plain `node` vs nodemon, see the backend-stale-server hazard). **Curator smoke steps:** (1) restart :5000 and apply migration 026. (2) Open an artist with a proposal and press **Accept all shown**: you stay on the artist and see `Just accepted: ...`; when it was clean the artist reads Reviewed and **Next artist →** opens the next one; **Reopen** clears the line. (3) Under Links, open the MusicBrainz row: the proposed id is first with Choose; paste a MusicBrainz artist address (try a trailing slash) and press Use; press Clear and confirm. (4) Admin -> Artists -> Enrichment -> Possible duplicates: open The Instigators (3777); its shared-id notice offers **Merge...** for Instigators. (5) The merge panel opens with Instigators chosen: it keeps The Instigators (more songs), the preview says 1 song moves and that the Spotify link and genres are kept as on the keeper; press **Swap** and see the preview change. (6) With the direction you want, press **Merge**, read the confirmation, accept: you land on the keeper, the other artist's address and public page now show not found, the moved song lists the keeper in the same position, and the Enrichment queue counts drop. **This is a real merge and cannot be undone from the screen** (a snapshot of the removed artist is saved in `artist_merges`, and I can read it back for you). The four known pairs (Tenastelin / Tena Stelin 208 / 129; the two `xapothecaryx` 324 / 339; The Instigators / Instigators 3777 / 3878; Melanie Safka / Melanie 32 / 3896) are likely duplicate rows, but check each preview. (7) Check the panel at phone width. **Next:** smoke, then "Merge" (merges the whole branch: piece 2, the fixes and piece 3), then the **artist admin layout redesign** (brainstorm first).
- **Current session (2026-11-24): Artist enrichment PIECE 2 (match and facts review) - BUILT on `session-enrichment-review`, curator-smoked 2026-11-24 (findings fixed in the newer entry above), NOT yet merged. Do NOT merge before the curator says "Merge".** Spec `docs/superpowers/specs/2026-11-23-artist-enrichment-design.md` (piece 2), plan `docs/superpowers/plans/2026-11-24-artist-enrichment-2-review.md`, subagent-driven (8 tasks). **What it does:** the Artists rail has a new **Enrichment** group (To review / Match to approve / Possible duplicates / Done) over the analysis project's staged proposals (803 artists). Each artist's workbench gets a **Proposed enrichment** panel: first the MusicBrainz **match step** (the proposed match with your own catalogue's albums beside it, a "Check on MusicBrainz" link, Approve match / Reject match / Not sure), then one row per proposed fact (country, formed, disbanded, last release, Bandcamp link) and per member change, each with current vs proposed, source link, confidence and Accept / Skip. A MusicBrainz or Wikidata row is locked ("Approve the match first") until the match is trusted (the proposed id is the one stored, or an `EXACT_ID` match with no id stored is pre-trusted; `HIGH` title-verified needs your Approve). **Accept all shown, next artist** fills empty values with the unlocked rows and moves on when nothing is left; **Done with this artist** / **Reopen**. Order: title-verified matches first, then shared-id duplicates, then songs descending. Nothing is applied without a click; accepted values go through the existing single writers (`saveIdentity`, `saveFacts`, `addMember`, `updateMember`), so the Facts panel, sources and the public artist page follow without new code. **Files:** migration `backend/database/migrations/025_artist_enrichment_review.sql`; `backend/services/artistEnrichment.js` (new); 7 routes in `routes/admin.js` (`GET /api/admin/enrichment/queues|queue`, `GET /api/admin/artists/:id/enrichment`, `PUT .../enrichment/match|finish`, `POST .../enrichment/accept|accept-all`); `bandCheck/index.js` (`saveIdentity` CONFLICT on a taken MusicBrainz id); frontend `EnrichmentPanel.jsx`, `ArtistsArea.jsx`, `ArtistQueueList.jsx`, `ArtistWorkbench.jsx`, `ArtistFactsPanel.jsx`, `utils/enrichmentText.js`(+test), `admin.css`; tests `enrichmentMigration|Read|Write|Routes.test.js`. **Behaviour decisions (curator-visible; none were in the spec):** (1) **Accept all is fill-only** (final-review ruling 10): it applies an unlocked row with no warning of its own only when the stored value is empty, adds only new members (never a member status change), never replaces a stored identity, fills the Bandcamp link only once the match is approved (the proposed link is a name match too), and never auto-approves a match that carries a shared-id warning; every other row is listed as needing your check (replacing a value is a per-row Accept) and the artist is not finished; the button is offered only when at least one row would be filled (an unlocked row with no warning of its own and an empty stored value; the Bandcamp link only with an approved or pre-trusted match) or a new member added, so it is hidden when there is nothing for it to fill, even for a pre-trusted match (Approve match is still available). (2) A pre-trusted (`EXACT_ID`) match whose id is shared with another artist is shown as **needs approval** (a shared id is a duplicate signal) and appears under Possible duplicates. (3) Once any row is skipped in the panel, "Accept all shown, next artist" is not offered (the server takes no row list), including after Approve match or a Bandcamp accept: the panel is keyed on the artist only and re-reads when the stored ids change, so a Skip survives an identity change until the curator leaves the artist. (4) **The match state follows the MusicBrainz id stored now, not the decision history** (final-review ruling 11): the proposed id stored = approved; a different id stored, an approval whose id was since cleared or changed, or an `EXISTING` match whose id is not the stored one = needs approval (the panel shows "Saved id ... differs from the proposed one"); pre-trusted only for `EXACT_ID` with no id stored. So clearing or changing the id under Links **locks the MusicBrainz/Wikidata rows again** (the panel re-reads on any identity change). **Undo decision** exists only for a rejected match (the server refuses `clear` on any other decision with BAD_INPUT); an approval is the stored id, changed or cleared under Links. (5) Migration 025 adds a **unique index on `artists.musicbrainz_id`** (a DB-level guard against one MusicBrainz id on two artists; the migration refuses with a clear message if duplicates exist); `test/artistFacts.test.js` fixtures now use distinct ids because of it. (6) `artist_enrichment_proposals` stays read-only to the web app; only `services/artistEnrichment.js` may reference it or `artist_enrichment_review` (test-enforced in `test/enrichmentRoutes.test.js`). **Deferred / known limits:** artist merge (piece 3) was not built at that point, so approving the second artist of a shared-id pair was refused by the unique index (merge is built in the newer entry above; approving the second of a pair is still refused until the pair is merged); the queue SQL's "has something to review" is an approximation of the panel, so an artist can open to "Nothing new to review"; the proposals table has no `first_release_year` proposal yet (analysis project still asked to stage `proposed_first_release_year` with source and confidence); the Possible duplicates queue holds the 4 known pairs (Tenastelin / Tena Stelin 208 / 129; two `xapothecaryx` 324 / 339; The Instigators / Instigators 3777 / 3878; Melanie Safka / Melanie 32 / 3896). **Verified (after the final-review fix wave):** backend **733/733** serial; frontend **222/222** (`node --test` over every `*.test.js` under `src`; the `src/utils/*.test.js` glob alone runs 78); lint 0 errors (4 pre-existing warnings); build clean. **Live read-only check against the real DB** (service functions only, SELECTs, row counts and `max(updated_at)` identical before and after): 803 proposals, 150 HIGH, 272 EXACT_ID; counts **enr-review 726, enr-match 151, enr-dupes 8, enr-done 0** (match states over all 803: 265 pretrusted, 155 needs-approval, 2 approved, 381 none; artist 10, an `EXISTING` match with no id stored, now needs approval; 68 proposed Bandcamp links on untrusted matches are no longer filled by Accept all); Antillectual (1, EXACT_ID) pretrusted with 4 fields and 1 member; Wil Wagner (2, HIGH) needs-approval with 2 locked rows; all 8 shared-id artists need-approval with a `match` warning and the right partner named; `artist_enrichment_review` empty (nothing decided yet). **NOT seen:** the admin was only seen through a throwaway mock harness at <=775px (a real two-column grid, a real 390px viewport and the real backend were never viewed together); no click-through of the real panel. **Before the curator smoke:** (a) **apply migration 025 on any other environment** (the dev DB has it); (b) **restart the :5000 backend** since there are new routes (check first how it was launched, plain `node` vs nodemon, see the backend-stale-server hazard). **Curator smoke steps:** (1) restart :5000 and apply migration 025. (2) Admin -> Artists: the rail shows an Enrichment group with four counts (about 726 / 151 / 8 / 0). (3) Open the first "Match to approve" artist: the match block shows the proposed MusicBrainz match with your catalogue's albums beside it; click "Check on MusicBrainz" to verify, then Approve match or Reject match. (4) Accept one fact and Skip one; the Facts panel updates with the source on the accepted one, the skipped one stays unchanged. (5) Before approving a title-verified match, its MusicBrainz rows are locked and say "Approve the match first". (6) Open an exact-match artist with no MusicBrainz id saved (e.g. Antillectual) and click Accept all shown, next artist: it approves the match and fills only the empty values; if nothing is left it moves to the next artist, otherwise it stays and lists the rows that need your check (a row that would replace a saved value, or a member status change, needs its own Accept); after you Skip a row the Accept all button is gone (on a title-verified match, Skip a locked row and then Approve match: the button stays gone and the skipped row stays hidden). Then on an approved artist clear the MusicBrainz id under Links: the panel re-reads, the match needs approval again and its MusicBrainz/Wikidata rows are locked. (7) Open a shared-id artist (e.g. Tenastelin, id 208): the shared-id notice names the other artist with links, the match needs approval, Accept all leaves the match, its rows and the proposed Bandcamp link alone, and approving the second of the pair is refused. (8) Done with this artist moves it to Done; Reopen puts it back. (9) The public artist page of an accepted artist shows only country / release range / members, no source. (10) Check the panel at phone width. **Next:** curator smoke, then "Merge"; then piece 3 (artist merge) and the artist admin section.** Piece 1 is MERGED (below).
- **Earlier (2026-11-23, later): Artist enrichment PIECE 1 (provenance + published-work range) - BUILT, MERGED to `main` (`461000c`, merge of `session-enrichment-provenance`).** _(Original build entry:)_ BUILT on `session-enrichment-provenance`. Spec `docs/superpowers/specs/2026-11-23-artist-enrichment-design.md` (Piece 1, amended), plan `docs/superpowers/plans/2026-11-23-artist-enrichment-1-provenance.md` (3 build tasks, run natively). **Curator decision: no Active/Inactive indicator anywhere; show the range of published work instead.** What changed: (1) `artistFacts.SOURCES` allows `MusicBrainz`, `Wikidata`, `Bandcamp`, `Catalogue Albums`, `Gemini Web Search`, `Added by curator` (`SOURCE_NAMES` exported; piece 2 uses them); (2) new fact `artists.first_release_year` + `first_release_source` (**migration 024, applied to the dev DB; apply on any other environment**), editable in the Facts panel and proposed by "Fill from MusicBrainz" (earliest Album/EP/Single release group); (3) `activeStatus`, `facts.active`, the public `active_label` and the Active override buttons are removed (the `active_override` column is left dormant; live data had 0 overrides and 0 stored disbanded years, and only 1 artist with any stored fact); (4) the public artist page's summary line is now `Germany · Released 1996–2024` (`Released 1999` when equal, `Last release 2024` / `First release 1996` when only one is known, never a backwards range); **Added after the first look (curator): the formed year is no longer on the public page (it often clashes with releases); it is still stored and editable in the admin Facts panel, and the public payload no longer carries it.** (5) in the admin Facts panel a `MusicBrainz` or `Bandcamp` source is a link to check it (valid UUID / http(s) only; Wikidata links wait for piece 2 because no QID is stored). **Verified:** backend **681/681** serial, frontend `node --test` 215/215, lint 0 errors (4 pre-existing warnings), build clean. **Not browser-checked** (admin is login-gated). **For the analysis project:** please also stage `proposed_first_release_year` with a source and confidence (same release-group filter as last release) so piece 2 can propose it for all artists. **Curator smoke:** (1) open an artist with stored facts -> Facts panel: the Active line and its buttons are gone; a MusicBrainz source (if the artist has a MusicBrainz link and a MusicBrainz-sourced fact) is a link that opens the right MusicBrainz page in a new tab, Bandcamp likewise, "Added by curator" is plain text; (2) type a First release year and a Last release year, open the public artist page: the line reads `... · Released 1996–2024`; the same year in both -> `Released 1999`; clear First -> `Last release 2024`; (3) type a first year later than the last: only the last release shows; (4) on an artist with a MusicBrainz link press Fill from MusicBrainz: a First release row can appear beside Last release; Accept one; (5) the public page shows no source, link or Active text. **Restart the :5000 backend** (check how it was launched first).
- **Current session (2026-11-23): Sample source edit - MERGED to `main` (`f5cbce0`) and pushed after curator smoke; this was its build entry.** Spec `docs/superpowers/specs/2026-11-23-sample-source-edit-design.md`, plan `docs/superpowers/plans/2026-11-23-sample-source-edit.md` (3 build tasks, run natively). The curator can name the source of a quoted audio sample that the analysis left as "Unidentified source": the workbench **Audio** panel shows **Add source** / **Edit source** under each quoted sample (Save, Clear, Cancel), an admin-only **"AI guessed: X"** hint for the analysis' lower-confidence guess, and a list of **saved sources that no longer match a sample** (clearable; this happens if the analysis re-runs and a timestamp moves). A saved source shows on the public song page as `- <source>` exactly like a HIGH-confidence one, only on songs whose samples are approved. Stored in the new web-owned `song_sample_sources` (**migration 023, must be applied on any other environment; applied to the dev DB**), overlaid in `audioAnalysis.buildSamples`; writer `curation.setSampleSource`, route `PUT /api/admin/workbench/:id/sample-source`; the analysis table is never written. **Verified:** backend **681/681** serial (9 new in `test/sampleSources.test.js`, sentinel `ZZZSMS`), lint 0 errors (4 pre-existing warnings), build clean, the editor exercised in a throwaway mock harness (add, save, hint disappears, request body right). **Not done:** the real-data write path (the curator owns the data) and a phone-width look. **Restart the :5000 backend** (check how it was launched first; an unauthenticated PUT answered 401, which does not prove the route is registered). **Curator smoke:** (1) open a song with an unidentified quoted sample in the workbench Audio panel (Songs, search a song with samples, e.g. one from Needs sample approval); (2) click **Add source**, type a name, **Save**, see it replace "Unidentified source"; (3) open that song's public page (it must show the name only if the song's samples are set to Show); (4) **Edit source**, then **Clear**: it returns to Unidentified; (5) a song with an AI guess shows "AI guessed: ..." only here, never on the public page.
- **Current session (2026-11-22): Explore > Data ARGUMENTS, phase 2 - BUILT on `session-data-arguments`, NOT yet curator-smoked or merged.** Spec `docs/superpowers/specs/2026-11-22-data-arguments-design.md`, plan `docs/superpowers/plans/2026-11-22-data-arguments.md` (5 tasks, subagent-driven, each task reviewed). A new Data tab after Over time (`/explore/data/arguments`, inside the shared slice bar) answers "what do the songs argue, and how?" with two pieces. **Flow:** a three-column Sankey-style SVG with three presets (Genre > Lyrical tone > Advocacy action; Speaking to > Moral frame > Advocacy action; Vocal style > Lyrical tone > Emotion), the top six nodes per column plus a folded grey **Other**, colour on the first column only (its ribbons take its colours), ribbons between the second and third columns neutral grey; hover fades the rest, click or Enter pins a node or ribbon and shows its count, share and a Browse link (an Other node, or a ribbon touching one, has no link); a "strongest link" sentence names the biggest named pathway (hidden below 30 songs); a slice with fewer than 10 songs carrying all three fields (`MIN_FLOW_N`) shows a "Too few songs" message instead of a chart; a Table view and a phone pathway list replace the picture for screen readers and narrow widths. **Themes that travel together:** the top theme pairs (a pair needs enough songs; each links to Browse with both themes). State: the `flow` URL param (default omitted; an unknown id falls back to the first preset), carried with the slice query between Over time and Arguments only. Backend: the dataset payload gained `aud, frm, act, emo, avoc, thm` (first valid code after gating; `thm` is every theme; no evidence text) plus matching `labels`: payload 315 KB (was ~185 KB), ~46 ms uncached over 1,343 live songs. **Verified counts (live data):** coverage aud 639 songs, frm 649, act 253, emo 668, avoc 1,267, thm 662; the default preset shows 249 of 1,344 songs (every column needs a value, and the Table sums match the caption); strongest sentence on the default slice "Metal to Resistance, 48 songs (about 19%)" matched its Table row; top theme pair animal suffering + slaughter and killing 61 songs (9%), link landing on 61. Tests at hand-off: backend 672/672 (`--test-concurrency=1`), frontend 209/209, lint 0 errors (4 pre-existing warnings), build OK. **Known limits:** Advocacy action is coded on only ~38% of lyric-coded songs, so the Genre/tone/action and Audience/frame/action presets rest on ~250 songs (the captions say so); Browse ANDs individual codes within a dimension, so a Browse link counts songs carrying the code anywhere on the song (101 pinned vs 113 in Browse for one voice-tone ribbon) and the Themes note says so; for a Genre pick Browse matches catalogue genres only (the flow's genre includes audio-inferred genres), so it can list fewer, and the detail note says so; a node outside the whole-catalogue top six borrows the next free colour slot (Over time folds such genres into grey Other instead); the tone-to-action half of the flow is still a fairly dense grey web (ribbons are ordered by counterpart position, which helped, but they are not crossing-minimised); ~98 tab stops in the chart (every ribbon and node; the Table view is the alternative); phone width was verified by emulation only (a 380px-constrained container), NOT at a real 390px viewport, and the `<=640px` media-query rules and tab-row scrolling were not seen. **Curator smoke steps (please run, then say "Merge" or list problems):** (1) Open `/explore/data/arguments`: the tab sits after Over time and the slice bar (genre, years) is present. (2) Switch the three presets (Genre, tone, action / Audience, frame, action / Voice, tone, emotion): the URL gets `flow=...` (the default preset omits it) and a reload keeps the chosen preset. (3) Read the flow: six nodes per column plus a grey Other, colour on the first column only, and the number in the caption matches the sums in the Table view. (4) Hover a node and a ribbon (unrelated ribbons fade, the ribbon shows a tooltip), click to pin, and follow the pinned Browse link (Browse may show a few more songs than the pin, because it counts the code anywhere on the song; the Other node has no link). (5) Check the strongest-link sentence appears under the chart, then narrow the slice (for example one genre with a short year range) and confirm the sentence goes away when too few songs remain. (6) "Themes that travel together": the top pair should be animal suffering + slaughter and killing (61 songs, 9%), and its link lists songs that carry both themes. (7) Go to Over time and back: the slice is kept. (8) Check at a real 390px phone width (a phone, or the browser at 390px): the pathway list replaces the ribbons, the pinned detail still works, and there is no horizontal scroll. Phone width was verified only by emulation (a 380px-constrained container) because the Chrome window would not resize, so step 8 is the one that really needs your eyes.
- **Current session (2026-11-22): Explore > Data STORIES, phase 1 - BUILT on `session-data-stories`, curator-approved and MERGED to `main` 2026-11-22 (`51fe481`); further stories PARKED.** **Derived-values rule (curator, 2026-11-22): every figure in a story comes from the data, never typed by hand, so stories stay true as songs are added.** Enforced in `parseStory`: prose with a `%` or any digit outside a `{{token}}` (four-digit years and decades like 1980 / 1980s are allowed as scope labels) is `BAD_FORMAT`, a `@songs` caption may contain no digits (the card shows the year from the data), and `storiesLoad.test.js` loads every shipped story so a bad edit fails a test. **Known limits, not enforced:** the author's interpretive words (e.g. 'the growl had arrived', 'held its ground') and a caption's claim about a song's coding (e.g. 'shouted, with a chant') are authored; re-read them when the catalogue grows or a song is re-analysed. A later idea: tag a `@songs` row with the code it illustrates and verify it at load. Spec `docs/superpowers/specs/2026-11-22-data-stories-design.md`, plan `docs/superpowers/plans/2026-11-22-data-stories.md` (8 tasks in 3 phases, run inline; this entry covers phase 1 = Tasks 1-5). Stories are the new **first Data tab** (`/explore/data` now redirects to `/explore/data/stories`): a column of narrative that fades and rises in as you scroll, placed BETWEEN full-width visual panels (ABC Story Lab style), never over or beside a chart. Panels in phase 1: an opening (album-art mosaic, title), **decade bars** (grow in; a grey tick marks where each code stood in the previous decade, with a '+43 points since the 1980s' line), **decade lines** (draw in), **song cards** (album art, title, band, year, the curator's caption; each links to the song page) and a closing pill that opens Browse with a filter (`/?vocal_style=HARSH_SCREAMED_GROWL`). Every chart keeps its Table view and a denominator caption. **Stories are curator-editable Markdown** in `backend/data/stories/<slug>.md`, served live (edit, refresh, no rebuild): `---` front matter (title, subtitle, order), `@opening` / `@chart` / `@songs` / `@closing` block lines, everything else is prose, and `{{pct vocal_style HARSH_SCREAMED_GROWL 1990}}` / `{{n vocal_style 1990}}` tokens are resolved on the server from the same data as the charts, so a sentence's number cannot disagree with its chart; an unresolved token is an error, never raw text (the story is skipped in the list and 500s on its own page with the reason logged). `services/stories.js` (parser, tokens, `decadeShares`, `songCards`, loader) + `routes/stories.js` (`GET /api/stories`, `GET /api/stories/:slug`, slug looked up in a Map built from the files that exist, so traversal is impossible by construction). A decade with fewer than 10 songs is withheld and never quoted; vocal style is multi-value so its shares can add to more than 100% and the caption says so. **Story 1, 'From shouts to growls' (vocal style by decade), is drafted from the live data** (shouted 74% in the 1980s to 20% in the 2020s; growl 3% to 46% in the 1990s to 60%; group chant 64% to 25%; rap 16% in the 2010s); the exemplar songs are my starting set and the **curator is expected to rewrite the prose and swap songs**. **Verified:** backend **664/664** serial, frontend `node --test` 171/171, lint 0 errors (4 pre-existing warnings), build clean; browser-checked at desktop and 390px (index with cover art, no slice bar on Stories, reveal while scrolling, bars grow with previous-decade ticks, lines draw in, Table toggle, closing link lands on Browse with the Screamed / Growled filter, Over time unchanged with its slice bar, no horizontal overflow). **Not seen by eye:** `prefers-reduced-motion` (CSS only shows content, tested by reasoning), a very slow connection, Safari. **Curator smoke:** (1) open `/explore/data` and confirm it lands on Stories with one card (album-art cover) and no slice bar; (2) open the story and scroll slowly: the text should fade up between panels, the bars should grow when they arrive and the lines should draw in; (3) press Table on a chart and check the numbers match the text; (4) click a song card (opens that song) and the closing button (opens Browse filtered to Screamed / Growled); (5) open the Over time tab (slice bar still there) and go back; (6) read the story and tell me which sentences and songs to change - or edit `backend/data/stories/from-shouts-to-growls.md` yourself and refresh; (7) view on a phone width. **Then phase 2:** story 2 (From accusation to resistance, lyrical tone by decade) and story 4 (The long road from 1967, a year-columns panel), then phase 3: story 3 (What the songs are angry about, ranked bars). Explorer phases 2-5 stay paused until stories are smoked.
- **Current session (2026-11-22): Explore > Data redesign, PHASE 1 - BUILT on `session-explore-data-phase1`, curator-smoked (7/7 working) and MERGED to `main` 2026-11-22 (`25497c1`).** Spec `docs/superpowers/specs/2026-11-22-explore-data-redesign-design.md` (layout A: sub-tabs inside Data; one combined genre with NO public provenance), plan `docs/superpowers/plans/2026-11-22-explore-data-phase1.md`. Built: `services/dataset.js` + `GET /api/analytics/dataset` (the five old analytics routes deleted), pure `dataUrlState.js` / `dataModel.js` (+ tests), `DataPage` shell with the shared slice bar (parent genre, two-handle year range, one-line counts, Browse link with no count), the **Over time** tab (songs by era and genre as **stacked bars** with Songs|Share and 5 years|Each year; lyrical tone by decade; each with a legend where needed, Table view, denominator caption, thin decades withheld at n < 10, "led with about N%" sentences only at n >= 30 and not in a single-genre slice). `DataDashboard.jsx`, `chart.js` and `react-chartjs-2` removed. Backend 641/641 serial, frontend 165/165, lint 0 errors, build clean; browser-checked at desktop and phone width (no console errors, no horizontal overflow, `/dashboard` redirects, URL state round-trips). **Known limit:** Browse filters on catalogue genres only, so "Browse these songs" in a genre-filtered slice can list slightly fewer songs than the chart counts (no count is shown beside the link). The newest era bucket is partial (2025 only), so its bar is short. **Curator smoke 2026-11-22: all 7 steps working; feedback applied: stacked bars instead of the filled area, median tempo and loudness charts removed (and `bpm`/`lufs` dropped from the payload until the Sound tab needs them). OPEN: the page layout / storytelling approach (charts do not flow with the story text between them; curator suggests staged stories that integrate text with select visuals) - to be designed before phase 2.**
- **Current session (2026-11-22): Language and lyrics capture - BUILT on `session-language-lyrics-capture`, curator-smoked and MERGED to `main` 2026-11-22 (with `session-sample-quotes`; merged `main` re-verified backend 631/631, frontend 144/144).** Junk lyrics rows now open the song in the workbench (curator smoke fix). Implements the analysis project's `docs/MAIN_PROJECT_LYRIC_V2_HANDOFF.md`, brainstormed and approved in chat. All curator-approved, nothing automatic (Option B provenance: the analysis never writes `songs.language` or `song_lyrics`). (1) **Language suggestions:** the workbench lists `language_suggestions` (the latest lyric-analysis row with `detected_languages`, then the OK audio transcript's; each with confidence and a `differs` flag against a language already recorded). `curation.chooseLanguage` (`PUT /workbench/:id/language-choice`) takes only a source name (`analysis` | `transcript`) and the server reads the languages and replaces `songs.language`, like `chooseGenre`. New rail **Language suggested** (a subset of Needs language: included, no language yet, a suggestion exists; rows show the detected languages). Live at build: 92 songs. (2) **Draft transcripts:** the workbench carries `draft_transcript` (an OK `song_audio_transcripts` row with text) only while the song has no real lyrics; the Lyrics panel shows it in an editable box with model, word count, languages, confidence and a 'Listen to check' link, and **Save as lyrics** goes through the existing `saveLyrics` with source 'AI transcript, curator-checked' (no new write route). New rail **Check transcripts** (included, a draft, no real lyrics; live: 88). The web app never writes `song_audio_transcripts` (including its `promoted_to_lyrics` column, which stays the analysis project's). (3) **Privacy:** `song_audio_transcripts` is referenced only by `services/curation.js`; `lyrics_privacy.test.js` scans every route, service and util file for it, so a public route can never select a transcript. (4) **'Similar message'** now reads `lyric_hybrid_embedding` (`dims: 1188`, the same vector as the Thematic map space); the mixed-width `lyric_embedding` is no longer compared. (5) **Placeholder lyrics:** a third junk kind `placeholder` (whole text is 'NA', 'N/A', '[object Object]', 'Lyrics on spotify' or 'Transcribe from song'); migration `022_junk_placeholder.sql` widens the CHECK (applied to the dev database). **Run the Junk lyrics scan** to flag the 9 existing stubs (not run automatically). The '
' stub (song 4807) is whitespace, so it already counted as no lyrics. Backend 631/631 serial, frontend 144/144, lint 0 errors, build clean.
- **Current session (2026-11-22): Step B - switch the site and admin to the new audio analysis - BUILT on `session-audio-switch` (from `main` at `ddfc3b8`), NOT yet curator-smoked or merged.** Spec `docs/superpowers/specs/2026-11-22-audio-switch-design.md`, plan `docs/superpowers/plans/2026-11-22-audio-switch.md` (10 tasks, run inline). The website and admin now read the analysis project's `song_audio_analysis` and every old audio connection is removed: the Spotify-era audio features (`energy`, `danceability`, `valence`, ...), `custom_mood`, the first six-dimension acoustic analysis on `song_lyric_analysis`, the 6-dim/1024-dim `audio_embedding`, and `utils/audioFeatures.js`. **What changed:** the song page's "In the sound" group became a full-width **The Sound** section (summary, two columns, a fold for sample moments); the browse **Sound** group has eight dimensions (Mood, Intensity, Production, Dynamics, Vocals, Rhythm, Instruments, Audio samples) plus Tempo; the card **mood badge** is the first musical mood; **Similar sound** is cosine over the 574-dim `audio_hybrid_embedding`; the Explore colour-by menu offers Intensity / Production / Dynamics (default Intensity); the Reference and explainer pages describe the new analysis (curator-approved copy in `backend/data/analysis.md`, four new tokens). **Samples are hidden until the curator approves them per song** (`songs.show_audio_samples`, migration **021**; workbench **Audio** panel; **Needs sample approval** rail + Dashboard tile). **Verified:** backend **601/601** serial, frontend `node --test` 130/130, lint 0 errors (5 pre-existing warnings), build clean, headless renders of the Audio panel (6 states) and The Sound (full / no samples / sparse / null), and live spare-port checks (a hidden-sample song serves `samples: null`; sample facet counts 0 with none approved; bogus Sound params still 200; no retired field name in `/search`, `/songs/featured`, a song response). **Self-review only (no subagent tool).** **To apply on other environments:** migration `021_show_audio_samples.sql`. **Known gap:** the Explore map's stored Sound/Holistic coordinates still come from the older analysis run until Step C.
- **Current session (2026-11-07): Explorer upgrade, ROUND 2 (labels, year scrubber, neighbour lines, guided walk) - BUILT on `session-explorer-round2`, curator-smoked and MERGED to `main` 2026-11-09 (`b457bee`), together with Codebook V2.1 and the song-page analysis restyle.** Plan `docs/superpowers/plans/2026-11-06-explorer-round2.md` (spec revisions in the design doc's "Round 2 revisions"). **What it does:** (1) **Cluster labels**: each space's 2D and 3D layout is cut into 8 regions (k-means, deterministic) and each is named by what is over-represented in it (most distinctive theme code + most distinctive parent genre, e.g. "Total Liberation · Hardcore"); drawn on the map, larger regions first, colliding ones dropped (zoom in to see more), depth-faded in 3D; **Labels** toggle (`labels=0`). Naming is automatic and subjective: the curator said to see how it reads, and the thresholds are constants in `exploreRegions.js`. (2) **Year strip** along the bottom: a single "up to this year" cutoff (`yr=`); later songs dim like a spotlight miss (still hoverable), songs with no release year stay at half strength with a count note, **Play** sweeps a year per ~350ms and resets to all years. (3) **Neighbour lines**: selecting a song draws thin lines to its 8 nearest songs in the map's own coordinates (depth-faded in 3D); **Lines** toggle (`lines=0`). (4) **Guided walk**: **Next similar** / **Back** on the selected-song card; it never revisits a song, shows "Step N", clicking another dot restarts it, and the view or camera eases to centre the next song only when it is near or past the plot edge. **Backend:** `services/exploreRegions.js` (new, pure), `explore.js` `labelItems`/`labelsFor`, `spaces[i].labels2d/labels3d`; no migration. **Frontend:** `mapLabels.js`, `neighbours.js`, `walk.js`, `YearStrip.jsx`, helpers in `mapGeometry.js`/`camera3d.js`/`exploreUrlState.js`, `moveTo` on both camera hooks. **Verified:** backend 552/552 serial, frontend node tests 106/106, lint 0 errors, build clean, live Chrome checks of labels (2D and 3D), toggles, the year strip and Play, and 2D and 3D walks. **Not seen by eye:** labels hiding during a glide, Pause mid-sweep, dragging the year handle, Escape or another dot mid-walk (pure-tested), touch and phone width. **Curator smoke:** see the steps in the end-of-session message; then the artist location map.
- **Earlier (2026-11-06): Explorer upgrade, ROUND 1 (3D map + Themes colouring) - MERGED to `main` 2026-11-06 (`d0abe0a`) after the curator's first look (default 3D view zoomed in, camera presets moved under the 2D|3D pill).** _(Original entry:)_ **BUILT on branch `session-explorer-3d` (from `main`)** Spec `docs/superpowers/specs/2026-11-06-explorer-3d-design.md`, plan `docs/superpowers/plans/2026-11-06-explorer-3d-round1.md`. **What it does:** Explore gets a floating pill over the map (**2D | 3D**, in 3D also **Iso / Top / Front / Side** and **Drift**). 3D orbits on left-drag, pans on right- or Shift-drag, zooms on the wheel / +/- buttons, arrow keys orbit when the canvas is focused; nearer dots are larger and brighter, a small X/Y/Z gizmo sits bottom-right, 2D<->3D and space switches glide (the existing last-frame tween). **Colour by** gains **Themes / Targets & species / Actions & advocacy / Moral frames**, each coloured by *sub-dimension*: a song takes the sub-dimension with the **most distinct codes**; a tie goes to the sub-dimension **fewer songs touch** (then taxonomy order), so there is no Mixed bucket; none is **Not coded**; spotlighting a sub-dimension lights every song that touches it, and a usage note under the legend says so. New URL params `dim=3d` and `cam=<preset>|yaw,pitch,zoom,panX,panY` (default stays 2D, so every old link is unchanged; invalid values fall back to the default). **Backend:** `services/explore.js` (`column3dFor`, `normaliseCloud`, `coords3`/`has3d`, `THEME_DIMENSIONS`, `themeSubCounts`, `themeBucket`, `subs`); no migration. **Frontend:** `camera3d.js`, `useOrbitCamera.js`, `MapToolbar.jsx`, `exploreUrlState.js`, `ExploreMap.jsx`, `components.css`. **Hand-off note** for the analysis project (tighter UMAP clusters): `docs/ANALYSIS_UMAP_HANDOFF.md`. **Verified:** backend **541/541** serial; frontend node tests **78/78**; lint 0 errors (5 pre-existing warnings); build clean; payload 373 KB; live check in Chrome: 3D render, Top preset, orbit drag (writes `cam`, no stray select), Drift, theme colour + spotlight in 3D, click-select, 2D switch, an old 2D link unchanged, no console errors. **Not checked:** the animated glide / preset easing by eye, the wheel, touch, a phone width. **Observations for the curator:** (1) on the live data **Mixed was the largest Themes bucket (311 of 612 songs)**, so at the curator's request a **tie-break was added (the rarer sub-dimension wins) and Mixed is gone**; the whole-branch review (opus-class) also led to fixes for 3D click-picking (the dot under the cursor wins, lit over dimmed) and an unbounded pan (clamped to the plot; absurd `cam` links fall back to the default); (2) the real cloud fills only ~45% of the plot height at default zoom. **Round 2 (NEXT, needs its own plan after the smoke):** cluster labels (separate 2D/3D k-means, over-represented code + genre), year scrubber, neighbour lines, guided walk. **Then:** the artist location map (separate brainstorm; only 1 of 923 artists has a country today). **Curator smoke:** (1) restart nothing - the :5000 backend runs under nodemon, but confirm `/api/analysis/explore/points` carries `coords3`; (2) open `/explore`, press **3D**, orbit, pan (right-drag), zoom, try each preset and Drift; (3) press 2D and watch the glide; (4) Colour by each theme dimension, spotlight a sub-dimension, confirm a song lights up when either of its sub-dimensions is picked; (5) open an old link such as `/explore?space=audio&colour=genre` and check it looks as before; (6) share a 3D URL and reload it.
- **Update (2026-10-30, same branch): lyrics now live INSIDE the Catalogue review - BUILT, not yet curator-smoked.** Spec `docs/superpowers/specs/2026-10-30-catalogue-lyrics-review-design.md`, plan `docs/superpowers/plans/2026-10-30-catalogue-lyrics-review.md`. **What changed:** the artist workbench's Catalogue panel has a **Fetch lyrics** button (shown when the artist has a Bandcamp link) with a progress bar; every new song and every held (non-rejected, no real lyrics) song then carries a chip - *lyrics found* (**Read** opens it in place) or *no lyrics found* (**Add lyrics** opens a paste box); a song not listed on Bandcamp reads no lyrics found and makes no request. Fetched or pasted lyrics for new songs are saved **when Apply is pressed**, for Process and Reject alike (best-effort: a failed save never undoes the added songs; the message says `lyrics saved for N` / `lyrics not saved for: ...`); a held song has its own **Save lyrics**. Pasted text beats fetched text; sources are `Bandcamp` / `Added by curator`. **The separate bottom "Lyrics from Bandcamp" panel is removed**; the song-level Fetch from Bandcamp and More sites stay. Backend: `bandCheck.catalogueForLyrics`, `bandcampLyrics.startCatalogueRun / resolveForApply / saveHeldLyrics`, `addSelected` takes a `lyrics` Map (never onto a pre-existing song), routes `POST /bandcamp-lyrics/catalogue/:id` and `.../save`, and `/band-check/bands/:id/add` accepts `lyricsRunId` + `pastedLyrics`. **Verified:** backend **473/473** serial; lint 0 errors; build clean; live read-only run on a real band (35 songs: 12 new found, 17+6 no lyrics, 2 not on Bandcamp) left `song_lyrics` unchanged (948 rows, same total length); UI checked in headless Chrome through the mock harness. **Deferred cleanup:** `startArtistRun` and `POST /bandcamp-lyrics/artist/:id` are now unused by the UI. **Restart the :5000 backend** (`cd backend; npm run dev`) for the new routes. **Curator smoke:** open an artist's Catalogue with new songs on Bandcamp -> Fetch lyrics -> progress -> chips; Read a found one, paste into a not-found one, tick Process/Reject, Apply, then open a processed song to see its lyrics and source; on a held song press Save lyrics; confirm the old bottom panel is gone and the song page's Fetch from Bandcamp still works.
- **Current session (2026-10-31): Bandcamp label pages - DONE, curator-smoked (xElegyx) and merged to main.** Some bands have no Bandcamp page of their own and sit on a record label's page, so the Band check pulled the label's whole catalogue (and, capped at 40, mostly other bands' releases). **Fix, automatic with a visible note:** the Bandcamp reader now takes the band's name and, when the `/music` page credits more than one artist (a label page), keeps only releases credited to that band and never fetches the others. A real label page keeps its catalogue in two places - the first screen's `<li data-item-id>` grid items (artist in `.artist-override`) and the embedded `data-client-items` JSON (the other ~380 on Ripple Music) - and both are read, which also means the old reader only ever saw the grid's first screen. Names match ignoring case, accents, punctuation and a leading 'The', and inside a collaboration credit (`&`, `/`, `,`, `+`, `x`, `and`, `with`, `feat.`); a release the page gives no credit for is kept. The Catalogue panel shows a note, e.g. 'Bandcamp: label page. Showing releases credited to X; 395 by other artists hidden', that opens to list the other credits (so a different spelling is easy to spot). **If nothing on a label page is credited to the band, nothing is read** (so another band's songs cannot land in New) and the note says so. A single-credit page is not a label page: nothing hidden, no note. Live check on ripplemusic.bandcamp.com: Lord Velvet 1 release in ~2s, Wo Fat 6 releases (was 40 unrelated releases in ~54s). **Verified:** backend **533/533** serial; lint 0 errors; build clean. **Curator smoke:** (1) open an artist whose Bandcamp page is a label's and pick Refresh: the Catalogue shows only that band's releases plus the 'label page' note; (2) open the note and see the other credits; (3) set a label-page link on a band the label does not carry: the note says nothing was read; (4) a band with its own Bandcamp page looks exactly as before. **Restart the :5000 backend** (`cd backend; npm run dev`). **Smoke follow-up (xElegyx):** two releases the label page listed with no artist were really by another band, so a release with no credit in the list is now opened and checked against the credit on its own page (dropped and counted in the note if it is someone else's). Not done: a per-band override for a band credited under a very different name (the note lists the credits so the cause is visible).
- **Current session (2026-10-31): Leads queue (piece 3 of 4) - DONE, curator-smoked and merged to main (with the catalogue-refresh loading state and no-Delete-on-promoted-lead fixes). **NEXT: piece 4, the Claude Code skills (Reddit thread extractor feeding Leads and the cross-check; artist-facts proposer). Open: delete leftover test artists Blink 182 (id 28106) and ZZZWB (ids 4785-4788, 4849) only if the curator says so.** Spec `docs/superpowers/specs/2026-10-31-leads-queue-design.md`, plan `docs/superpowers/plans/2026-10-31-leads-queue.md`. **What it does:** a top-level admin tab **Leads** (visible inside every workbench) for capturing a band in seconds: type a name and press Enter (the box clears and keeps focus); **More** reveals an optional song and link; a note is optional too. The list has To look into / Checked / Dismissed filters with counts, newest first; a row shows the note, song, link (opens in a new tab) and an **already an artist** chip (computed live) and offers **Promote**, **Mark checked**, **Dismiss**, **Restore**, inline note edit and a two-click **Delete**. The Leads tab label carries the To-look-into count and the Dashboard has a **Leads to look into** tile. **Rules (design's 'Settled' section):** names match ignoring case, accents, punctuation and a leading 'The', against lead names and `artists.name` only; a lead in **any** status (including Checked and Dismissed) blocks a re-add and says so (a dismissed one offers Restore); an existing artist is reported with an Open link, never duplicated. **Promote** is one transaction: it uses the same-key artist if there is one, else creates a `manual` artist, appends one dated line `Lead (date): note · song: s · link` to the artist's Catalogue review notes (never overwriting, and a second Promote of the same lead adds nothing), marks the lead Checked and records `artist_id` (`ON DELETE SET NULL`, so deleting the artist leaves the lead). Leads are never read by a public route. `addLead` takes `{name, note, song, url, origin}` so the later Reddit-thread skill can feed it (origin `manual` for the form). **Backend:** migrations `017_leads.sql` and `018_leads_unique_key.sql` (**must be applied, in order, on any other environment**; both already applied to the local DB), `services/leads.js`, routes `GET|POST /api/admin/leads`, `PUT|DELETE /api/admin/leads/:id`, `POST /api/admin/leads/:id/promote`. **Frontend:** `LeadsArea`, nav entry and count in `AdminLayout`, Dashboard tile. **Verified:** backend **522/522** serial; lint 0 errors; build clean; spare-port routes (401 unauth, 200 list, 400 empty, 201 add, 200 duplicate, 404 bad id); the Leads tab (Enter adds and refocuses, the three duplicate messages, More, Promote navigates) and the Dashboard tile checked in headless Chrome through mock harnesses; a live read-only check re-adding an existing artist's name in another case reported a duplicate artist and changed no rows. **Restart the :5000 backend** (`cd backend; npm run dev`) for the new routes. **Curator smoke:** open the Leads tab from inside an artist workbench via the menu; type a band and press Enter; add it again in another case and see the message; add one with a note, song and link via More; Dismiss one and try to re-add it (Restore offered); Promote one (it opens the new artist's workbench with the dated line in Catalogue review notes); Promote a lead whose band is already an artist (it opens that artist, no second one); check the count in the menu and the Dashboard tile. **NEXT:** piece 4, the Claude Code skills (Reddit thread extractor feeding Leads and the cross-check; artist-facts proposer).
- **Current session (2026-10-31): Artist facts (piece 2 of 4) - BUILT on branch `session-artist-facts`, NOT yet curator-smoked or merged.** Spec `docs/superpowers/specs/2026-10-31-artist-facts-design.md`, plan `docs/superpowers/plans/2026-10-31-artist-facts.md`. **What it does:** the artist workbench gets a **Facts** panel (side column, under Links): country, formed / disbanded / last-release year, each saved with its source (`MusicBrainz` or `Added by curator`); an **Active** line that is automatic (last release within 3 years = Active, disbanded = Inactive) with an Automatic / Active / Not active override that wins; **Members** (current/former, a circled-V vegan mark that only the curator sets); and **Fill from MusicBrainz** (needs the MusicBrainz link under Links) which lists proposals, one row each with Accept / Skip - nothing is stored until Accept, Skip stores nothing, an equal value is not shown, a differing hand-typed value shows current -> proposed. A fill never deletes a member or touches a vegan mark. **Public artist page:** a summary line under the name (`Germany · Formed 2009 · Active, last release 2024`) and a Members line after the Biography with a small circled V per vegan member and `(former)`; every element hides when empty, and only stored facts are public (`artist.facts` on `GET /api/spotify/artists/:id`, null when none). **Rules (design's 'Settled' section):** last release counts Album/EP/Single only, excluding Live/Compilation/Remix/Demo; country is MusicBrainz's ISO code shown as an English name; disbanded year only when MusicBrainz marks the band ended; members are 'member of band' relations, live/touring skipped; names match ignoring case and accents. **Backend:** migration `016_artist_facts.sql` (**must be applied on any other environment**; already applied to the local DB), `services/artistFacts.js`, `services/bandCheck/musicbrainzFacts.js` (pure parse) + `fetchFacts` on the MusicBrainz adapter, routes `GET|PUT /api/admin/artists/:id/facts`, `GET .../facts/proposals`, `POST|PUT|DELETE .../facts/members[/:memberId]`. **Frontend:** `ArtistFactsPanel`, `utils/artistFactsText.js`. **Verified:** backend **502/502** serial; frontend util tests 27/27; lint 0 errors; build clean; spare-port routes (401 unauth, 404 bad id, 200 authed, public `facts` key null); panel and public page checked in headless Chrome through mock harnesses; a live read-only MusicBrainz run on the one artist that has a link proposed country, formed year and last release and changed no rows (one earlier attempt answered UPSTREAM, a transient MusicBrainz miss that passed on retry). Only **1 artist** has a MusicBrainz link today, so Fill is mostly useful after linking more. **Restart the :5000 backend** (`cd backend; npm run dev`) for the new routes. **Curator smoke:** open an artist with a MusicBrainz link -> Facts -> Fill from MusicBrainz -> Accept a few, Skip one -> type a country by hand -> toggle a member's V -> set an Active override -> open the public artist page (summary line + Members with V) -> clear everything and confirm the page hides it all -> re-Fill and confirm a hand-typed value shows current beside proposed.
- **Current session (2026-10-30): Bandcamp lyrics fetch (piece 1 of 4) - BUILT on branch `session-bandcamp-lyrics`, NOT yet curator-smoked or merged.** Brainstormed with the curator (visual companion mockups for piece 2 settled too). Spec `docs/superpowers/specs/2026-10-30-bandcamp-lyrics-fetch-design.md`, plan `docs/superpowers/plans/2026-10-30-bandcamp-lyrics-fetch.md`. **What it does:** the artist workbench gets a **Lyrics from Bandcamp** panel (needs the artist's saved Bandcamp link): fetch lyrics for every song of the artist that has none, with a progress bar, then a full review list - **Save lyrics** per row, nothing saved until pressed. The song **Lyrics** panel gets **Fetch from Bandcamp** (first), with the broader search second; the long row of site buttons is now behind a **More sites** toggle. Backend: `services/bandcampLyrics/` (`match.js` pure title matching + credit check; `index.js` in-memory runs, eligibility, guarded save), `bandcamp.js` adapter gained `fetchTrack`, `curation` exports `HAS_LYRICS_SQL`, four routes under `/api/admin/bandcamp-lyrics/...`. Frontend: `useBandcampLyricsRun`, `BandcampLyricsPanel`, `LyricsPanel` edits. No migration. **Rules:** eligible = no real lyrics (a junk-flagged song counts as none, Save replaces the junk); real lyrics never overwritten (Save re-checks, `CONFLICT` if lyrics appeared meanwhile); titles match by normalised key with apostrophes dropped, two same-title Bandcamp tracks = 'more than one match', a track credited to a different artist is listed, never offered; one run at a time (`BUSY`); runs live in memory only (a server restart loses a run). Metal Archives is Cloudflare-blocked (403) so it stays manual. **Verified:** backend **455/455** serial (29 new; the final opus review's fixes are in); lint 0 errors; build clean; admin routes checked on a separate instance (401/404/400, no 500s); live read-only runs on real bands changed no `song_lyrics` rows (xRISALEx 9 of 9 found; Animals Killing People 0 of 5; Bloodmouth 0 of 6); UI checked in headless Chrome through a throwaway mock harness (the browser extension was not connected). **Deferred minors (final review):** the same track URL listed twice reads as 'more than one match'; a song's own `http://` Bandcamp link is fetched as stored; run expiry is 30 min from finish, not sliding (Save after a long review can answer 'no longer available'); one failed status poll ends tracking while the run still holds BUSY; no tests for run expiry or a track-page failure mid-loop. **Restart the :5000 backend to pick up the new routes** (check how it was launched first). **Curator smoke:** open an artist with a Bandcamp link and songs without lyrics -> Fetch lyrics from Bandcamp -> watch progress -> Save one row and see it in the song's Lyrics panel with source Bandcamp; open a song with no lyrics -> Fetch from Bandcamp; check More sites collapses the buttons. **NEXT (agreed order):** piece 2 **Artist facts** (country, year formed, active status, members with a vegan mark, each with a source; LLM may only *propose*, the curator checks; public artist page shows a one-line hero summary 'Germany · Formed 2009 · Active, last release 2024' and a plain Members line under the Biography with a small circled-V for vegan members, every element hidden when empty; MusicBrainz is already wired and may supply some facts), then piece 3 **Leads queue** in the Artists area (like To be processed), then piece 4 the Claude Code skills (Reddit thread extractor, artist-facts proposer). Brainstorm notes: `docs/superpowers/specs/2026-10-29-leads-and-thread-tool-brainstorm-notes.md`.
- **END OF SESSION 2026-10-29 (night) - where we stopped.** `main` is clean (apart from the deliberately untracked `backend/docs/` and `docs/examples/`) and pushed. **Done and merged this session:** Playlist cross-check (see the next entry; curator-smoked, "working well", moved to a top-level admin tab at `/admin/crosscheck`). **In flight, NOT built: tool 2, the Reddit-thread suggestion finder, which grew into three pieces** (1. a **Leads list** - bands to look into - plus **vegan-member information on artists**; 2. a Claude Code skill that extracts leads / vegan claims / named songs from pasted thread text, free, no paid API; 3. public display of confirmed vegan info). The brainstorm is saved in `docs/superpowers/specs/2026-10-29-leads-and-thread-tool-brainstorm-notes.md` (decisions, the example thread's patterns, open questions). **NEXT SESSION:** resume that brainstorm (confirm the three-piece order and the vegan-information shape), then write the spec for piece 1 and get the curator's approval before any plan or code. Reddit blocks direct fetches from this machine (403), so threads are pasted. Parked: editable Artists control on the workbench Details panel; the cross-check deferred minors listed in the entry below.
- **Current session (2026-10-29, latest): Playlist cross-check (tool 1 of 2) - BUILT, curator-smoked (passed 2026-10-29) and MERGED to `main`.** Spec `docs/superpowers/specs/2026-10-29-playlist-crosscheck-design.md`, plan `docs/superpowers/plans/2026-10-29-playlist-crosscheck.md`. **Playlist cross-check** (top-level admin tab, `/admin/crosscheck`, beside Songs and Artists): paste a public Spotify playlist link, every track is classified against the whole catalogue (**Already have it** by Spotify id, shown with its status; **Possible duplicate** = same normalised title + first artist, other id; **New**), then per-track **Import** / **Reject** (nothing pre-ticked; "Import all new" / "Reject all new" touch New rows only), applied in one action (max 100). Import -> pending, origin tag **"From playlist cross-check"** (note `added via playlist cross-check (<playlist>)`); Reject -> `rejected` row (I2 trick: only rows this apply created are flipped), so later playlists show it as already decided. A chosen Possible duplicate is imported as a second song via the new `staging.insertCandidates` option `allowTitleDuplicates` (Spotify-id dedupe still applies). Each row has **Add lyrics** (collapsed by default: search links + paste box); pasted lyrics are saved on apply for Import and Reject via `curation.saveLyrics`. New `services/playlistCrosscheck.js` (`parsePlaylistId`, `classifyTracks`, `compare`, `apply`; Spotify read injected; 60s read cache; `BUSY` lock; apply re-classifies server-side and takes titles from Spotify, never the client; best-effort per song, skipped rows and lyrics failures reported), routes `GET /api/admin/playlist-crosscheck` + `POST .../apply`, components `PlaylistCrosscheck.jsx` + `CrosscheckRow.jsx`, `fetchPlaylistTracks` gained an optional `retryOpts`. No migration. **Final review (opus) fixes, all in:** an imported or rejected stranger's artist is never name-merged into an existing artist (`noNameBackfill`, so no Spotify id is stamped onto our artists); the other playlist owner's `added_at` is not copied onto imported songs; Express body limit raised to 5mb so a big lyrics paste cannot 413 the apply; a non-Latin artist name no longer makes false Possible duplicates; Apply sends the compared playlist's id, not the text box. **Deferred minors:** reject insert + flip is not one transaction; one bad track rolls back its whole insert batch (not per-song best effort); bad Spotify credentials show as "is it public?"; the 60s read cache never evicts; link parsing is unanchored; double-click Apply race (server BUSY covers it); `first artist` for lyrics search is split from the joined string; a11y labels on Import/Reject and the lyrics textarea. **Verified:** backend **426/426** serial (26 new: `playlistCrosscheck{Staging,Compare,Apply}.test.js`, sentinels ZZZXCHKS/C/A); lint 0 errors; build clean; **live read-only compare** of the curator's playlist (Animal Liberation Songs, 394 tracks: 172 have / 146 possible duplicate / 76 new); UI checked in headless Chrome via a throwaway mock harness at desktop width only (the Chrome extension was not connected; true 390px not checked). The live check caught a lost `retryOpts` parameter that tests had missed (fixed with a test). **`apply` was never run against real data.** **Curator smoke:** Admin -> Playlist cross-check tab, paste the playlist link, Compare; import one New song with lyrics, reject another, import one Possible duplicate; see the import in To be processed tagged "From playlist cross-check" and the rejected one under All songs; re-paste and see them as Already have it. **Next:** tool 2, the Reddit-thread suggestion finder (needs its own brainstorm).
- **Current session (2026-10-29): Needs genre queue - BUILT, curator-smoked (passed) and MERGED to `main`.** Curator request: genre is key for search and filtering and must be set on every song. Decisions (brainstormed in chat): **Needs genre** = included songs with no genre on the song AND none on the first artist (the public filter's effective-genre fallback), live count **352** (330 live); a new rail-only queue **Genre from artist** lists the **525** songs covered only by inheritance, so they can be reviewed; the Details panel gets a **Genre** field (datalist of the existing parent + sub-genres, Enter/blur saves, **Clear**, and a "Use <artist genre> for this song" button) with a line saying where the genre comes from (song / artist / none). `curation.saveDetails` accepts `genre` (lower-cased; `parent_genre` derived: a parent is its own parent, a known sub-genre maps up, else `other`; blank clears both); `getWorkbench` serves `genre`, `parent_genre`, `artist_genre {value, artist}`; queue rows carry `genre` + `genre_source`. Dashboard tile + rail entries for Needs genre. No migration, no public-site change. **Verified:** backend **400/400** serial (7 new, `test/genreQueues.test.js`, sentinel `ZZZGEN`); lint 0 errors; build clean; live counts match SQL. **Curator smoke 2026-10-29 passed.** (Original checklist:) Dashboard shows a Needs genre tile (352); open a song in Needs genre, type/pick a genre, Enter, see it leave the queue and appear under the public Genre filter; open a Genre from artist song, click "Use ... for this song", then Clear; confirm the source line. **Next: item 4 (song page chips).**
- **Current session (2026-10-29, later): item 4 - song page "What it's about" without colour - BUILT, curator-smoked (passed) and MERGED to `main`.** Mockups A/B/C were shown in the visual companion; the curator first chose C (neutral pills), smoked it, then **switched to A (running text)**. Under Themes / Subjects / Actions & advocacy / Moral frames each code is now plain text, dot-separated, with a dotted underline for the hover definition (no pills, no colour), grouped under a small grey **sub-dimension caption** (groups in order of first appearance; a dimension with one sub-dimension still shows its caption). Hover definition and the "Show quotes" toggle are unchanged; Style & tone / Sound untouched. `styles/subDimensionPalette.js` deleted (its only user was this component) and the dot CSS removed. Frontend only (`LyricalAnalysis.jsx`, `components.css`). **Verified:** lint 0 errors, build clean, real headless-Chrome screenshot of song 1 at desktop width (no phone-width check, no "Show quotes" check). **Curator smoke of A passed.** All four logged public-site design items are now built.
- **END OF SESSION 2026-10-29 - where we stopped.** `session-home-design` was **curator-smoked (all four checks passed: home stat boxes 1,330 / 634 / 69 and sub-heading; flat filter sidebar on desktop incl. expanded Themes / Lyric metadata / Sound; phone Filters drawer; Attach-Spotify no-match message) and MERGED to `main`** (no-ff merge `c0e95ea`, pushed). `main` is clean apart from the deliberately untracked `backend/docs/` and `docs/examples/`. Shipped: exact live home stats (`db-stats` now returns `hours`), sub-heading repeat removed, flat filter sidebar (design B), "No confident match found on Spotify" message. Backend test suite was not re-run on merged `main` (backend change is one extra query in `db-stats`, verified live). **NEXT SESSION: item 4** (song page "What it's about": remove the coloured chips under Themes / Subjects / Actions / Advocacy & moral frames, keep all the detail, minimalist; `LyricalAnalysis.jsx` still uses `subDimensionColor`; the Sound section shares the cell shape so keep it consistent; needs a short brainstorm with mockups first, as item 3 did). Parked: editable Artists control on the workbench Details panel (low priority).
- **Current session (2026-10-27, later): "Fill from Spotify link" - BUILT, curator-smoked and MERGED to `main`.** Trigger: song 5582 had the wrong artist (Scared Earth, should be Safe And Sound) and the workbench had no way to change a song's artists or re-read its Spotify link. **Data fix done** (guarded one-row `song_artists` swap, verified; Scared Earth 4->3 songs, Safe And Sound 2->3). New `services/spotifyFill.js`: `preview` (read-only: current vs Spotify for Spotify id / title / artists / album+released, plus a `conflict` if another song already owns the track id) and `apply` (re-reads the track itself, writes only the chosen fields in one transaction: id also fills duration/popularity/explicit/track+disc number and the canonical URL; title; album via `upsertAlbum`; artists replaced via `upsertArtist` - reuses an artist with the same Spotify id or claims a same-named one with none; old artist rows are never deleted; curated fields never touched). Routes `GET|PUT /api/admin/workbench/:id/spotify-fill`; errors are fixed strings (UPSTREAM 502 / RATE_LIMITED 429), no Spotify error text is logged or returned. UI: a **Fill from Spotify link** button in the Details panel (shown when the song has a Spotify URL) opens a Now-vs-Spotify table with a tick per field (differing fields ticked, **title unticked by default**, Spotify id disabled on a conflict) and **Apply ticked**. Closes the "editing a Spotify URL does not derive `spotify_id`" risk for songs that use this button. **Verified:** backend **393/393** serial (11 new, `test/spotifyFill.test.js`, sentinel `ZZZSFL`, Spotify injected so tests never hit the network); lint 0 errors; build clean; live read-only preview of song 5582 against real Spotify. **Not browser-checked or applied to real data.** **Still to do (curator priority, backup):** option 1, an editable Artists control on the Details panel (search/add/remove/create) for songs with no usable Spotify link. **Curator smoke:** open song 5582 -> Fill from Spotify link -> expect Spotify id and Album ticked, Apply, confirm the Spotify id and real album appear; try a song with a wrong artist.
- **Session 2026-10-27 (earlier): Album / Released / Language gap queues - BUILT, curator-smoked and MERGED to `main` (merge `8860b08`).**
  Brainstormed and approved in chat (small change, no separate spec). Three gap-filling queues on the Songs dashboard and rail: **Needs album** (no album row or blank name), **Needs released** (album has no release date, or no album), **Needs language** (empty `songs.language` = "not yet checked"). All cover every `included` song, live or not (gap-filling, not publishing gates). New `curation.saveAlbum` + `PUT /api/admin/workbench/:id/album`: creates or edits a **manual** album only (Spotify-owned albums are refused, so Spotify data is never overwritten); full `YYYY-MM-DD` date, `''` clears it; a song with no album gets one named for the song. The Details panel's Album and Released lines are editable for manual/no album, read-only for Spotify albums. No "it's a single" tick (curator: a single's album is just the single's name). Language reuses the existing chips. `getWorkbench` now serves `release_date` as a `YYYY-MM-DD` string and `album.source`. No migration. **Verified:** backend **382/382** serial (10 new, `test/albumQueues.test.js`, sentinel `ZZZALB`); lint 0 errors; build clean. **Not browser-checked** (admin is behind the password login). Live counts: Needs album 20, Needs released 38, Needs language 1,290 (the 20 are included-but-unpublished songs with no album row). **Curator smoke:** dashboard tiles and rail show the three queues; open a Needs released song, type an album and date, see it leave the queue; confirm a Spotify-album song stays read-only; add a language and see it leave Needs language.
- **Current session (2026-10-26): Sub-project I2 - Reject in the catalogue check - BUILT, curator-smoked and MERGED to `main` (no-ff merge `2a5fff0`; merged `main` re-verified backend 372/372).**
  Spec `docs/superpowers/specs/2026-10-25-I2-catalogue-reject-design.md`, plan `docs/superpowers/plans/2026-10-25-I2-catalogue-reject.md`. In the artist workbench's Catalogue panel each *new* song can be ticked **Process** or **Reject** (mutually exclusive; per-release and header "Process all new / Reject all new"), applied in one action: Process -> pending (To be processed), Reject -> `rejected` song rows (never public, never "new" again). Backend: `addSelected` accepts `rejectKeys`; the flip is limited to pending rows with this call's note and ids, so no existing catalogue song is touched; a key in both lists is `BAD_INPUT`; response gains `rejected`. Reviewed prompts ("Nothing new left. Mark catalogue reviewed" / "N new since you marked this reviewed") only show after a complete, error-free read. **Verified:** backend 372/372; lint 0 errors; build clean; real headless Chrome through a throwaway mock harness (all checklist items passed). **Deferred minors:** insert and reject-flip are not one transaction (a crash would leave rows pending with a "rejected via band check" note); per-release buttons share identical accessible names; Apply is not sticky; rejected Spotify collaborators can create admin-only artist rows with no live songs. **Curator smoke:** open a catalogue, tick a mix of Process/Reject, Apply, see the rejected chips and the song under Songs > All songs as rejected, mark reviewed via the prompt. **Next:** the logged album/released/language task (Next Tasks).
- **Current session (2026-10-25): Sub-project I1 - Artists area - BUILT, curator-smoked and MERGED to `main` (no-ff; merged `main` re-verified backend 369/369, lint 0 errors, build clean).**
  Spec `docs/superpowers/specs/2026-10-24-I-artists-area-design.md`, plan `docs/superpowers/plans/2026-10-24-I1-artists-area.md`. The old Artists Management page and Songs > Band check are replaced by one **Artists area**: a queue rail
  (Needs identity / Needs catalogue check / Needs bio / Needs advocacy notes / Done / All) and an **artist workbench** (Details, Links = Spotify/Bandcamp/MusicBrainz identity + Website, Catalogue = Band check, Notes).
  Fixes the "Failed to fetch artists" search error (count query reused a `$3` placeholder), the cramped stats header, and the Bandcamp URL not showing in artist management. Bandcamp and Website stay distinct fields; the public artist page shows both.
  New `services/artists.js` + migration **015** (`artists.no_advocacy_notes_needed`, applied to the dev DB); `ArtistsManager.jsx` and `BandCheck.jsx` deleted. **Verified:** backend **368/368** serial; lint 0 errors (5 warnings); build clean; real headless Chrome through a
  throwaway mock harness (found and fixed a broken checkbox layout and no phone stacking); live read-only API check (850 artists, counts match SQL). Per-task reviews + an opus whole-branch review (fixed: search box dropped-keystroke regression, past-the-end page, stale checkbox after a superseded save, long-website 500); one fix of the fix was caught by the re-review. **Curator smoke 2026-10-25 (mostly good):** rail counts, search incl. apostrophe, mark/clear reviewed all fine. Follow-ups done on the branch: admin artist queues now **ordered by total song count** (all songs, every queue); the **public artist page 404s unless the artist has a live song** (`GET /api/spotify/artists/:id`; the other public artist routes already filtered to live; 633 artists public). Curator still to check: bands in Needs identity have no live pages (expected). **I2 next (curator workflow):** in the catalogue list tick each song as *process* or *reject* and apply both in one action (rejected = `rejected` song rows), plus the "N new since reviewed" prompt. **Earlier note:** Exclude in Band check (saved as `rejected` songs), the "N new since reviewed" prompt.
- **Band check follow-up (2026-10-14, after the curator's first smoke: identify/review/add worked; "Identify sources" was too busy) - DONE and MERGED to `main` (merge `12cc1c8`, no-ff, pushed; merged `main` re-verified backend 361/361, lint 0 errors, build clean).**
  UI: Identify is now one bordered card of three compact accordion rows (saved value or "not set", Change/Find/Close, Clear inside its row, Bandcamp paste on one inline line, Done),
  "Select all new" moved onto the counts line, admin-standard `input`/`btn-secondary|ghost btn-sm`, source chips only when they say something (partial / error / "shares no songs"),
  the Add result lives in the sticky footer, and the band list keeps its search text and page in the URL (`bq`/`bp`) so Back restores them. A design-review agent drove the REAL
  component in Chrome through a throwaway mock harness (outside the repo) over three rounds and signed off. Backend: MusicBrainz requests queue through the shared adapter
  (1.1s apart); Bandcamp follows redirects manually (<=3 hops, same `*.bandcamp.com` origin only; a `/music` that lands on one album/track page is read as the only release - untested
  against a real single-release band); `quickCapture` and the legacy manual add match an existing artist by name regardless of `data_source`. **Verified:** backend **361/361**, lint 0 errors,
  build clean. **Curator smoke 2026-10-24 PASSED:** Identify card, URL-kept search/page + Back restore, Bandcamp-only add (Bandcamp URL becomes the play link). **Still to smoke (no band found yet; curator watching for one):** the *partial* note (Bandcamp 40-release / MusicBrainz 1,000-recording cap) and a single-release Bandcamp band (`/music` redirect path).
- **Current session (2026-10-14): Sub-project H - multi-source Band check - BUILT on `session-band-check` and MERGED to `main` (merge `12cc1c8`) after the curator's first smoke (identify / review / add worked); remaining smoke items are listed in the follow-up entry above.**
  Spec `docs/superpowers/specs/2026-10-13-H-band-check-design.md`, plan `docs/superpowers/plans/2026-10-14-H-band-check.md`. Backend `services/bandCheck/` (Spotify /
  Bandcamp / MusicBrainz adapters, pure `merge.js`, orchestrator), migration **014** (`artists.bandcamp_url`, `artists.musicbrainz_id`; applied to the dev DB), five routes
  under `/api/admin/band-check/...`, `staging.insertManualCandidate` + the `bandcheck` origin tag, and the admin view Songs > Band check. **Verified:** backend **341/341**
  serial (**346/346 after the final-review fixes**); frontend lint 0 errors / 6 pre-existing warnings; build clean. **Final whole-branch review (opus) fixes, all in:** a per-source
  *shares no songs with the other sources or the catalogue* warning plus Spotify/Bandcamp song chips that link out (the wrong-band risk below), the add-abort message names the
  failed source, Spotify paging follows `next`, scraped Bandcamp track URLs must be https, a *partial* note when the Bandcamp 40-release / MusicBrainz 1,000-recording caps cut a list
  short, and a confirm before replacing an existing Spotify match. **Not browser-checked:** the admin UI sits behind the password login. **Live read-only check on Bloodmouth** (real adapters, no DB writes): Spotify 11
  releases / 43 tracks; Bandcamp (`bloodmouth.bandcamp.com`) 9 releases / 37 tracks parsed fine; MusicBrainz identify returned both same-named bands (US `bd59cf43...`,
  8 tracks; AU "Vegan" `6d9f3695...`, 36 tracks). Merged Spotify+Bandcamp = 73 songs: 69 new, 4 held (all live, matched by Spotify id), 0 pending/rejected; 36 Spotify-only,
  37 Bandcamp-only, **0 on both** - because `bloodmouth.bandcamp.com` is evidently the other (US) Bloodmouth, not the vegan AU band: exactly why identity is
  curator-confirmed. **Curator smoke to do:** Songs > Band check, search Bloodmouth, Identify sources on Spotify / Bandcamp / MusicBrainz (two Bloodmouths on MusicBrainz -
  pick the right one; find the right Bandcamp), review the merged list, add a couple, see them under To be processed tagged *From band check*, a Bandcamp-only one carrying
  its Bandcamp link as play link. Then merge. The "END OF SESSION 2026-10-13" bullet below is superseded where it says H's spec awaits review.
- **END OF SESSION 2026-10-13 - where we stopped.** _(H part superseded 2026-10-14: spec approved, plan written, built.)_ `main` is at `068cafa`, pushed, clean, backend **303/303** (serial), build clean. Merged and curator-confirmed this
  session: **No video available**, **Dormant Spotify + own-site links first**, **Junk-lyrics checker** (+ cleared-lyrics hiding, Explore map eligibility, lyric-similarity
  eligibility, review minors) and the **video picker**. **In flight: sub-project H - Band check.** Brainstorm done, **design spec written and committed on branch
  `session-band-check` (`f26ec1e`, pushed, NOT merged)**: `docs/superpowers/specs/2026-10-13-H-band-check-design.md`. **Awaiting the curator's review of the spec**, then
  `writing-plans` -> plan -> execute (curator chose native inline last time). Decisions already taken: per-band on demand; the Band check view lists ALL 850 bands with a name
  search; unlinked bands (210 of 850 have no Spotify id) are listed but not checkable in v1; tracks filtered by *credit*; versions collapsed by normalised title; held songs
  muted with live/pending/rejected chip; add via `staging.insertCandidates` with a "From band check" tag. **Planned follow-up (spec section 8, not built):** bands without a
  Spotify link - first check whether they are on Spotify (name search + confirm, save `artists.spotify_id`), then, if not, search other free repositories (Bandcamp etc.) for
  their songs. Everything else still open: the **29 pulled Spotify songs** need an include-or-reject call (Songs > To be processed); junk-lyrics and band-check smoke notes below are historical.
  **Dev note:** scratchpad Node scripts must load `.env` explicitly (`require('<abs>/backend/node_modules/dotenv').config({path})`) - without it Spotify answers `invalid_client`,
  which looks like bad credentials but is not (the server's own reads work).
- **Current session (2026-10-13, last): Song-page video picker - BUILT on branch `session-video-picker`, NOT yet merged.** A song with more than one video now shows
  a row of buttons above the player labelled **by type** (Official video / Live / Lyric video / Fan-made / Other; same-type videos numbered "Lyric video 1/2"), default = the
  primary video, switching swaps the player (no autoplay); full title as hover text. One video or none: unchanged. Frontend only: `SongDetailPage.jsx` now reads the existing
  public `GET /api/youtube/songs/:id/videos` (primary first) instead of `/video/primary`; 42 live-catalogue songs have 2-3 videos. **Verified live** on song 4855 (official +
  2 lyric): default primary, labels, click-through changes the iframe src and pressed state; song 1 (one video) has no picker; lint 0 errors, build clean. No new tests (no frontend runner).
- **Current session (2026-10-13, newest): Sub-project G - Junk-lyrics checker - curator-smoked ("all works well"), follow-ups done, MERGED to `main`.**
  Spec `63c0439`, plan `b437bcb` (`docs/superpowers/{specs/2026-10-13-G-junk-lyrics-design,plans/2026-10-13-G-junk-lyrics}.md`). Pure detector
  `services/lyricsQuality.js` (`classify` -> `error` | `youtube_description` | null; strong patterns alone, two weak markers together, a `[Verse`
  header vetoes); migration **012** (`song_lyrics.junk_kind`, `junk_dismissed`, applied to the dev DB); `services/junkLyrics.js` (scan / listJunk /
  dismiss / recheck; `saveLyrics` re-checks on every text change). **A flagged song's analysis is hidden on every public read** via one
  `NOT EXISTS` in the shared `LATEST_ANALYSIS` + `hasAnalysisExists` (`NOT_JUNK` in `analysis.js`), and a flagged song counts as having **no
  lyrics** (`HAS_LYRICS_SQL`), so it lands in **Needs lyrics** and never **Needs analysis**. Admin: **Songs > Junk lyrics** queue (Scan for junk
  lyrics, per-row **Not junk** / **Clear lyrics**, kind chip + snippet) and a banner in the workbench Lyrics panel. **Nothing is flagged yet** -
  the curator must press **Scan** once. A dry run over the real catalogue: 177 error stubs + 26 YouTube descriptions would flag, **30 live
  songs with an analysis would have it hidden**; ids 43 (real Genius page), 2584 and 4897 (blurbs containing real lyrics) are deliberately
  NOT flagged. **Verified:** backend **294/294** serial; lint 0 errors; build clean; live: flagging song 2592 made the public analysis endpoint
  answer "No analysis" and restoring brought it back (row left as found); shared-query timings tens of ms. **Not browser-checked:** the admin
  queue/banner (login gate). Review: see Changelog.
- **Current session (2026-10-13, latest): Dormant Spotify link + surfaced own-site links - curator-smoked ("working") and MERGED to `main` (`da01c94`); "No video available" likewise curator-confirmed working.** ("No video available" below was merged to `main` as `eec6e55` and pushed.)
  New `songs.spotify_dormant` (migration **011**, applied to the dev DB). Admin Links panel: checkbox **"Spotify link no longer plays (hide it
  on the song page)"**. Song page hero: the artist's **Bandcamp / website** link now shows **first** (primary button; "Listen on Bandcamp" for
  a bandcamp.com host, else "Listen online"), then **SoundCloud**, then **Spotify** (hidden when dormant), then lyrics. The public song read
  now serves `bandcamp_url`, `soundcloud_url`, `spotify_dormant` (it served neither link before - they were admin-only). A dormant Spotify
  URL no longer counts as a play link (queue "missing: play link" chips, workbench completeness) and the Spotify push skips the song
  (`spotify_dormant` reason; compare's pushable excludes it). **Verified:** backend **277/277** serial (2 new tests); lint 0 errors; build
  clean; live on song 237 (set, viewed Bandcamp-first, viewed dormant + generic website, restored). **Not browser-checked:** the admin
  checkbox (login gate). A Vite stale transform blanked the page once mid-check (touch the file + reload fixed it).
- **Current session (2026-10-13, later): "No video available" - BUILT on branch `session-no-video`, NOT yet merged / curator-smoked.**
  Video panel gains **No video available: Show album cover / Hide video section / Clear** (shown only while the song has no videos).
  Marked songs leave **Needs video** (and its Dashboard count) and appear in a new rail queue **No video available**, so the dozens the
  curator had ruled out stop clogging the top. New column `songs.no_video_display` (`hide`|`cover`|NULL; migration **010**, applied to the
  dev DB), exposed by the public song read. Song page: video plays if one exists; else `cover` shows the album art in a 16:9 slot, `hide`
  omits the section, unmarked keeps the old message. **Verified:** backend **275/275** run serially (3 new tests; a plain parallel
  `node --test` shows flaky count races between files, e.g. queue counts vs list lengths); lint 0 errors; build clean; live API check on
  a real song (counts moved, public API served the value) and the song page rendered in the browser for both `cover` and `hide`, then
  restored. **Not checked:** the admin Video panel buttons in a browser (admin login is password-gated; curator to smoke).
- **Current session (2026-10-13): Sub-project F — Spotify sync — BUILT, curator-smoked (connect, counts, a real push: "it worked") and MERGED to `main` (merge `3edac04`, no-ff); merged `main` re-verified backend 272/272, build clean.**
  Branch `session-F-spotify-push` (from `main` at `ddc5304`; spec `80e5c9a`, plan `8ec9bdb`, tasks `b9d9174`..`a2dfd5d`, smoke
  follow-ups `bfa2d00` + review fixes `731818d`). The website stays master. **Pull** (the existing import-only sync, which had *no UI and
  no schedule* — it was only reachable by script/API) is now a button on a new Dashboard **Spotify playlist** card; **Push** is new:
  add-only, click-only, never writes the DB, per song (workbench Links panel) or bulk (card, with a confirm list of the exact ids).
  One-time Spotify sign-in (`/api/spotify-auth`, refresh token in gitignored `backend/.spotify-token.json`). Smoke follow-ups the
  curator asked for: a **possible-duplicate check** (New Ethic / Earth Crisis was offered for push although the playlist already
  carried another version of it), a faster compare (slim parallel read + 60s cache: ~7.5s -> ~3s, repeat ~10ms), a **Songs > Spotify
  sync** view (five lists), and **"From Spotify" / "From submit form"** tags on pending songs. Subagent-driven: 5 tasks each
  reviewed; the final opus review found a Critical (Pull always 500'd: `adminFetch` sent no body and Express 5 leaves `req.body`
  undefined) and 2 Important, all fixed; a second opus review of the follow-up found 3 Important (false-positive duplicates,
  unbounded rate-limit wait, wrong origin tag), all fixed. **Verified:** backend **272/272**; lint 0 errors (6 pre-existing
  warnings); build clean; live checks of the Dashboard card, the Spotify lists and the origin tags in a real browser; compare
  against the real playlist (1,220 tracks; 0 to pull, 136 to push, 2 possible duplicates, 7 no link, 34 on the playlist but not
  live). **Curator-confirmed:** connect, counts, one real push + the count updating. **Not yet curator-confirmed:** the second-click
  "Already on the playlist", judging the two flagged duplicates, and the bulk push (deliberately not run — ~136 tracks; read the
  confirm list first). A dev-server hazard bit mid-session: Vite served a stale transform of `LinksPanel.jsx` (blank workbench,
  "useEffect is not defined") — see the Decision Log.
- **Previous session (2026-10-12): Sub-project E - lyrics assist - curator-smoked (all good) and MERGED to `main` (merge `086cdf8`, no-ff); merged `main` re-verified backend 230/230, utils 22/22, build clean.**
  Branch `session-E-lyrics-assist`. Lyrics panel: **Search all lyric sites** (one Google tab ORing `site:` over an
  editable list) plus per-site links that mark the avenue tried; **Could transcribe by ear / Put on hold / Clear**
  actions. Admin Songs rail gains **To transcribe** and **Lyrics on hold** (replacing *Awaiting community*);
  shelved songs leave *To be processed* and *Needs lyrics*; saving real lyrics takes a song off the shelf. Brave was
  rejected, so there are no inline results. Also: public-page links on their own row, Analysis panel moved under
  Lyrics. Backend 230/230, utils 20/20, lint 0, build clean, live smoke (a)-(h) PASS, opus review 0C/0I.
  **Curator smoke to try:** open a pending song with no lyrics -> Search all lyric sites; mark *Could transcribe by
  ear* -> it shows under Songs -> Parked -> To transcribe and leaves To be processed; paste lyrics -> it leaves the
  queue and its source reads "Transcribed by curator". **NEXT: F (Spotify push)**, then the logged requests (no-video
  option, band/album catalogue checker).
- **Previous session (2026-10-02): Sub-project D — YouTube assist — curator-smoked (all working) and MERGED to
  `main` (merge `f995358`, no-ff); merged `main` re-verified backend 222/222, build clean. NEXT: sub-project E (spec written, see below).** Branch `session-D-youtube-assist` (from `main` at `ce2fb8c`). The workbench Video panel gains
  **Find videos**: real candidates from the official YouTube Data API (thumbnail, title, channel, duration, an
  "won't embed on the site" warning, "Already added"), tick several, edit each row's type (pre-guessed from the
  title/channel), **Add N selected** in one transaction. Add-by-URL stays. New `services/youtubeSearch.js`,
  `videos.addVideos`, two authed routes (`GET /workbench/:id/video-search`, `POST /workbench/:id/videos/bulk`);
  the dead mock `POST /api/youtube/search` is deleted. Needs `YOUTUBE_API_KEY` in `backend/.env` (the curator
  added it; a 1-unit check confirmed it works). No migration. **Verified:** backend **222/222**; lint 0 errors
  (6 pre-existing warnings); build clean (735.25 kB); Puppeteer smoke **19/19** with one real search, real
  titles, two videos added with exactly one primary, then removed (902 -> 902 videos), plus a stub-only rerun
  **13/13** after the review fixes. A fresh opus whole-branch review found **0 Critical / 1 Important / 8 Minor**;
  the Important and one promoted Minor are fixed. **Quota spent building this: ~3 real searches (~300 of 10,000
  daily units).** Spec/plan: `docs/superpowers/specs/2026-10-01-D-youtube-assist-design.md`,
  `docs/superpowers/plans/2026-10-01-D-youtube-assist.md`.
- **Previous session (2026-10-01): Sub-project C — Submissions Inbox — DONE, curator-smoke-confirmed (4/4) and
  MERGED to `main` (merge `4cc0284`, no-ff).** Merged `main` re-verified: backend 200/200, build clean. Branch
  `session-C-submissions-inbox` (from `main` at `153919f`) deleted local + remote. The admin Songs area gains an
  **Inbox** queue (oldest first) over `song_submissions`: **Add to To be processed** (bridges via
  `staging.addSubmissionAsPending`) or **Dismiss** (optional note). Catalogue matches stay in the Inbox with an
  "Already in catalogue (live / not live)" badge and a link. The public form now tells a submitter when the
  song is already **live** (it never did before: it read `result.already_exists` but the API nests it under
  `result.submission`). New `services/inbox.js` + 3 authed routes; the unauthenticated
  `/api/submissions/admin*` routes, the superseded `add-to-pending` route and the unmounted
  `SubmissionsManager.jsx` (+ ~380 lines of its CSS) are deleted — the auth gap is closed by removal. No
  migration. **Verified:** backend **200/200**; lint 0 errors (6 pre-existing warnings); build clean (731.73 kB);
  Puppeteer smoke **21/21** (FIFO order, accept/dismiss, live badge, exact-duplicate accept, 390px layout, and
  cleanup that left the two real submissions 13 and 14 untouched). A fresh opus whole-branch review found
  **0 Critical / 4 Important / 7 Minor**; all four Important are fixed (see the Decision Log). Spec/plan:
  `docs/superpowers/specs/2026-10-01-C-submissions-inbox-design.md`,
  `docs/superpowers/plans/2026-10-01-C-submissions-inbox.md`.
- **Phase:** **Phase 4 — Admin Rebuild (in progress).** Phases 0–3 complete (Phase 3 —
  Brand & UI Rebuild merged 2026-07-12, merge `48a4529`). Deployment Hardening moved to
  **Phase 5**.
- **Previous session:** _**Triage 6 — About: analysis explainer, AI disclosure, and editable page
  copy — BUILT (2026-08-04), branch `session-triage-6-about-analysis` (from `main` at `84e0841`).
  HELD FOR THE CURATOR'S SMOKE — NOT merged.** `/about` becomes a three-tab section (About · "How
  the analysis works" · Reference) over a shell mirroring `ExplorePage`. Two new backend reads:
  `GET /api/content/:slug` (curator-editable Markdown from `backend/data/{about,analysis}.md`) and
  `GET /api/analysis/codebook` (the full reference catalogue — 141 thematic terms including
  zero-count ones, 7 lyric-metadata components, 6 acoustic dimensions with derivation sources and
  thresholds — plus a coverage block), built by a new `services/referenceCodebook.js` that composes
  the existing codebook services rather than re-reading their JSON. Frontend: a shared
  `<MarkdownPage>` with a build-time bundled fallback, `contentTokens.js` for `{{token}}`
  substitution, `termHref` on `browseUrlState.js`, `useCodebook.js`, and three page components under
  `src/pages/about/`. One new dependency pair: **`react-markdown` + `remark-gfm`** — a deliberate
  exception to the project's avoid-a-dependency habit (see Decision Log). Ten tasks, subagent-driven,
  each per-task reviewed; Task 8 surfaced two Important findings that were **plan-mandated** defects
  (a two-meaning count badge on the Reference page, an unreused `Term` component), both fixed in one
  round. **Verified:** backend **179/179**; frontend module tests **36** (9 utils + 27 explore); lint
  **0 errors** (6 pre-existing warnings); build clean, JS bundle **726.27 kB**; Puppeteer smoke
  **10/10** — the first browser verification of all nine build tasks: real DOM, real navigation, a
  real filter-click round-trip to the browse grid, real fallback-with-API-blocked behaviour, and a
  real 390px layout check, not just build/lint/payload-shape proxies. **One open question for the
  curator, unresolved:** `analysis.md`'s "Where the rest of the information comes from" section
  claims genre/album data come from Spotify and moods/languages/lyric highlights are entered by
  hand — that reading came from the schema, not from the curator, and needs their confirmation
  before merge. See [`TRIAGE_6_CURATOR_SMOKE.md`](./TRIAGE_6_CURATOR_SMOKE.md). **Next up: the
  curator's own smoke, then merge** — see "Next Tasks" below. Spec:
  [`2026-08-04-triage-6-about-analysis-explainer-design.md`](./superpowers/specs/2026-08-04-triage-6-about-analysis-explainer-design.md).
  **Everything from here to the end of this bullet is prior-session history**, newest first, kept
  for context and NOT a description of current state — this field had drifted several sessions out
  of date before 2026-08-04, so treat any "HELD FOR SMOKE" wording below (other than triage 6's own,
  above) as historical._
  _Prior session:_ **Batch B — the Explore map's interaction layer**, curator-smoked and **merged to
  `main` on 2026-08-04** (merge **`2acbe77`**, no-ff, branch deleted local + remote).
  _Prior session:_ **B4 — Explore vector map: the map half built 2026-07-27 on branch
  `session-B4-explore-map` (since merged as `16629c5`).**
  The paused brainstorm resumed and finished (spec `491733c`, plan `3f479c7`), then Tasks 1–7 of 12 were
  executed subagent-driven, each per-task reviewed. **Shipped:** a new read-only `services/explore.js`
  (catalogue-driven space discovery, publish-filtered `song_coordinates` read, colour-by legends, coverage);
  `GET /api/analysis/explore/points` serving the whole map in **one** response so switching space, colour,
  spotlight and search need no further request; an **Explore** nav section **after Playlists** with `Map` /
  `Data` tabs, into which the standalone **Dashboard is retired** (`/dashboard` redirects to
  `/explore/data`); a hand-rolled **canvas scatter** over 640 points, rescaled per space; and the full
  interaction layer — cursor-following hover card, click-to-select filling a **docked rail card** that
  carries the link (**clicking a dot never navigates** — curator's call, it would break exploration flow),
  a clickable legend as spotlight, a song search whose result list is also the keyboard route into the
  canvas, and all five view params in the URL so a map is shareable and Back restores it.
  **Gates: backend 159/159 · lint 0 errors · build clean.** **NOT built (Tasks 8–12, deliberately after the
  smoke because they touch the song page):** the two similarity tabs, the genre fallback, deleting
  `vector_space.json`, the doc pass. **Two curator decisions taken mid-build:** the colour-by menu's parent
  genre turned out to carry **13 values against a 5-slot palette**, so it folds to **top 3 + "Other
  genres"** (the alternative was a legend that silently rendered metal and blues the same colour); and the
  palette is the `dataviz`-validated **blue/yellow/magenta/green** — one of only **2 of 70** four-hue subsets
  clearing every contrast gate in both light and dark. Prior session: **Acoustic dimensions (2026-07-26) — DONE, merged to `main`, curator-smoke-confirmed.**
  Branch `session-acoustic-dimensions`, 10 commits from base `d5517e6`. The pipeline
  added **six acoustic dimensions** to `song_lyric_analysis` (`sonic_energy`, `emotional_mood`,
  `rhythmic_style`, `acoustic_type`, `vocal_delivery`, `tempo_bpm`), derived from audio via Librosa and
  described by a new curator artifact `backend/data/acoustic_codebook.json`. Shipped: a pure
  **`services/acousticCodebook.js`** mirroring `metadataCodebook.js`; `getSongAnalysis` returning an
  **`acoustic`** array in the same cell shape as `attributes`; the song page's **"Style & tone" split into
  "In the lyrics" / "In the sound"**; **five acoustic browse filters + a BPM range** under a new **"Sound"**
  sidebar group (reusing the existing `sca` latest-analysis join — no new SQL join anywhere); and three
  renames — **"Key lyrics" → "Lyric highlights"**, **"Lyrical analysis" → "Song analysis"**, sidebar
  **"Has lyrics analysis" → "Has song analysis"**. **Display is ungated, filter selections are gated** —
  deliberately the reverse of the lyrical rule (curator's call; see the Decision Log). **The data changed
  mid-session:** it began as a placeholder fill (one identical value per dimension, tempo always 120) and
  the curator ran the real derivation while the branch was being built — the live 692 analysed songs now
  carry a full distribution (sonic_energy 478/139/71/4 … tempo 45–235, mean 123), all on-codebook. No code
  changed as a result; the spec carries a dated correction. Backend **151/151**; lint 0 errors; build clean;
  isolated live smoke **11/11**. Final opus whole-branch review **READY TO MERGE = with fixes → fixed**:
  it caught a **real new 500 vector** (a non-numeric `tempo_from` in a shared URL bound `NaN` to an
  `integer` column, 500ing both `/search` and `/browse-facets`; the analogous year path survives only
  because `EXTRACT(YEAR…)` is `numeric`) — fixed in `192e4d9` with a test. 0 Critical / 0 remaining
  Important / 6 Minor → triage backlog. **The curator's smoke passed and produced two UI fixes**
  (`d478521`): the tempo range's placeholders clipped (both bounds now render bare — `45` / `235` — with
  `aria-label`s, since a bare number is not an accessible name), and the tempo chip's ellipsis fallback
  made a single-ended range read as truncated (`150–… BPM`), so the three cases are now spelled out
  (`150–235 BPM` / `From 150 BPM` / `Up to 235 BPM`). Prior session: **Lyrical-analysis layout rework (2026-07-25) — DONE, merged to `main` (merge
  `47229bb`), curator-smoke-confirmed.** Display-only song-page rework (spec `66a1b52`, plan `3b87553`;
  subagent-driven, 8 commits from `11cdbf7`, branch `session-lyrical-analysis-layout`). The **whole
  analysis surface** now reads each song's **latest coding pass** (`MAX(analyzed_at)` via a shared
  `LATEST_ANALYSIS` fragment; `CODE_MODEL`/`SCALAR_MODEL`/`ANY_TIER_SQL` **deleted** — no hard-coded model
  string remains). Song page **codebook-gates thematic codes** (matches the browse filters), renders
  **Option C** (conditional **"In short"** summary from `song_lyric_analysis.lyric_summary` — 668/672 live
  songs — beside **"Style & tone"** / **"What it's about"** sections + a per-section **"Show quotes"**
  toggle), and renames **Audience→"Speaking to"** / **Targets→"Subjects"**. Curator correction mid-flight:
  the summary lives in `lyric_summary`, not `explanation` (fixed `e25d300`; exposed as the API field
  `summary`). Backend **131/131**; lint 0 errors; build clean; isolated dev smoke 8/8; **curator smoke
  confirmed** ("In short" appears, layout works). Final opus whole-branch review **READY TO MERGE = YES**
  (0 Critical / 0 Important / **5 Minor** → triage backlog; see Decision Log 2026-07-25). Prior session:
  **Triage 5 (2026-07-23) — translation highlights + multi-language `songs.language` — DONE, merged to
  `main` (merge `577d139`), curator-confirmed.** Two curator requests built together because they meet on the
  non-English songs. **(1) `songs.language` → `text[]`** (migration 009; the 38 existing values converted,
  the `Mouri`→`Māori` typo fixed): a bilingual song now carries several languages, the browse Language
  facet `unnest`s so it counts under **each** of them, the filter is array-overlap (`&&`) so ticking
  either finds it, and the workbench Details panel gets a **chip editor** (removable chips, add-on-Enter,
  one-click suggestions from a new read-only `GET /api/admin/languages`). **(2) Translation highlights:**
  the workbench Lyrics panel gets a second **"+ Add selection"** on the Translation field — a public
  key-lyric highlight can now be taken from the English translation (flat list, no schema change). The
  public song page gains a **"Sung in" hero cell** and a translation-aware Key-lyrics note. Backend
  **130/130**; frontend lint 0 errors + build clean; **puppeteer live smoke of all four curator flows
  ALL PASS**, with the curated songs 4691/4692/4693 verified byte-restored afterward. Six tasks, each
  per-task reviewed; **two real defects the reviewers caught (not in the plan)** were fixed on branch: a
  dropped accessible name on the `label=""` translation field, and a **data-loss save race** in the chip
  editor (two rounds — a promise-chain queue, then a pending-counter guard against an unrelated workbench
  replacement clobbering the optimistic list). Final whole-branch opus review: **READY TO MERGE = YES**,
  0 Critical / 0 Important / 5 deferrable Minor — reviewer independently re-queried the live DB to confirm
  the migration lost nothing. Handled like triage 1–4: **held for the curator's own smoke before merge.**
  Prior session: **Triage 1a + 1b (2026-07-22) — two-tier analysis read + scalar browse filters —
  DONE, merged to `main` (merge `a6eb05a`), curator-smoke-confirmed.** Merged main re-verified: backend
  **114/114**, frontend build clean. The curator's smoke confirmed labels, filter behaviour, both sidebar
  counts and the admin surfaces; its two follow-ups (uniform collapsible sidebar sections with
  descriptions, and faster tooltips) were **not** treated as defects but specced and planned as a separate
  presentation batch. The DB-cleaning gate
  that parked triage 1a is **resolved**: the curator's reanalysis added `gemini-3.5-flash-lite` (679 rows /
  661 live), whose seven scalar components are **100% valid codebook enums** (0 unknown values), alongside a
  vendored `backend/data/master_metadata_codebook.json`. That made the work a **genuine two-tier split** —
  code dimensions from `gemma4:key_focus_pipeline`, scalars from `gemini-3.5-flash-lite` — and **un-deferred
  item 1b**, which the 2026-07-20 spec had kicked back to the pipeline as unbuildable on free-text scalars.
  Shipped: `DEFAULT_MODEL` split into `CODE_MODEL`/`SCALAR_MODEL` (removed, not aliased, so every consumer
  states its tier); a new pure `services/metadataCodebook.js`; `getSongAnalysis` reading both tiers in one
  query (returns whatever exists — 613 live songs have both, 4 code-only, 48 scalar-only); **all seven
  components as browse filters** (OR within a component, AND across) with exclude-self counts via
  `analysis.scalarFacets` + a `scalar_facets` block on `/browse-facets`; seven collapsed sidebar groups
  riding the existing URL/sessionStorage state; the song-page attributes card gaining an **Audience** row,
  codebook labels and definition tooltips. **"Has analysis" is now either-tier: 640 → 665 live songs** —
  a net figure, not a pure gain: **+32 songs gain a section and 7 lose one** (they had a `gemma4:latest`
  row but are in neither new tier). The final review checked all seven: every one is an empty row — zero
  codes in all five dimensions, explanation _"No lyrics were provided for analysis."_ — so their
  disappearance is a correction, not a loss (ids 4846, 5493, 5539, 5540, 5541, 5570, 5571).
  Backend **114/114**; frontend lint/build clean; live puppeteer smoke on the sidebar (129→203 OR, →87 AND)
  and on all three coverage cases of the song page. Prior session: **Triage 3b (Featured management view) —
  DONE, merged to
  `main` (merge `f3936b1`), curator-confirmed working** (branch `session-triage-3b-featured-manage`; a
  follow-up to triage 3 from the curator's
  smoke): a **"Featured" scope** in the admin Songs area (rail item + count + Dashboard tile) listing every
  `featured=true` song, each with a **quick "Unfeature" button** (reuses `POST /songs/:id/unfeature`), plus
  a **Featured badge** on rows in any scope — so the curator can see the whole featured set and rotate it
  without opening each workbench (curator chose unfeature-only; turning on stays in the workbench). Backend
  **90/90** (new featured-queue test); backend API smoke all-pass (counts/scope/row-field/unfeature/badge
  on a temp :5001, original featured set restored); admin UI click-through left for curator smoke.
  **Triage 3 (featured-songs redesign) — DONE, merged to
  `main` (merge `6718cec`), curator-confirmed working** (smoke-tested with triage 3b): featured model is
  now curated pins with a
  deterministic recency fill (`ORDER BY COALESCE(playlist_added_at, date_added) DESC`) instead of
  random-from-catalogue, and **cycles a random 4 when >4 are pinned** (pinned query `ORDER BY RANDOM()
  LIMIT 4`); restored a **"Featured" toggle** in the workbench top bar (`curation.setFeatured` +
  `POST /songs/:id/feature|unfeature`, mirroring publish/unpublish; `getWorkbench` returns `featured`);
  **dropped the inconsistent added-date from `SongCard`** (mood chip kept as-is per decision). Backend
  **89/89** (new `setFeatured` node:test); featured-endpoint + routes smoke all-pass (ran a temp backend
  on :5001 against the same DB, original featured set restored); card-date puppeteer check 0/24. **Triage
  1a (`key_focus_pipeline` adoption) — spec + plan written, EXECUTION
  PARKED** pending the curator's DB-cleaning signal (branch `session-triage-1a-key-focus`; spec+plan
  `faf1818`/`0e15bc9`). A pre-design DB check invalidated the handoff's premises: the six scalars are
  populated **identically across all tiers** and are **free-text, not the taxonomy enums**
  (intensity/focus_amount **0/637** match) — so the planned two-tier "split read" is **unnecessary**
  (key_focus already carries everything) and the **scalar browse filters (1b) can't be built as
  specced** (deferred + kicked to the analysis pipeline). Scope narrowed to a one-constant flip
  `analysis.DEFAULT_MODEL` → `gemma4:key_focus_pipeline` (clean 1–3 codes/dim; the code dims are
  near-perfectly clean in key_focus vs noisy prompt-leak codes in `gemma4:latest`; ~23 live songs lose
  their analysis section, no fallback — accepted). **Triage 2 (persist browse state) — DONE, merged to
  `main` (merge `bf2f1da`), curator-confirmed:** homepage browse filters/sort/search/page now live in the
  URL (react-router v7 `useSearchParams`; hydrate-on-mount + mirror-on-change with `replace`; new pure
  `utils/browseUrlState.js`) — shareable/bookmarkable — with a **sessionStorage layer under the URL** so a
  param-less nav to `/` (the Home link/site title) restores the last browse state (curator-caught).
  Headless (puppeteer) smoke **15/15**; caught + fixed a StrictMode page-reset bug (value-signature ref).
  Also committed a refreshed `vector_space.json` (key-focus coding, B4 input, `2a22e37`). Prior: Fixes
  Round 1 merged to `main` 2026-07-20 (merge `2a07339`)._
- **✅ NO BRANCHES PENDING — the whole triage backlog 1–4 is merged and curator-confirmed.** Triage 4
  (browse/search polish) merged 2026-07-22 (`d3887ad`) and was smoke-confirmed on all three checks
  (direction toggle, independent sidebar scroll, and the two branches coexisting). It could not be
  smoked from `main` — it wasn't there — so rather than smoke a stale branch the merge was prepared on
  an integration branch and the curator smoked **exactly what landed**; `main` then fast-forwarded.
  The three conflicts were all **additive, resolved by keeping both sides**:
  `frontend/src/utils/browseUrlState.js` (triage 4's `dir` string key alongside 1a+1b's seven array
  keys), `backend/test/browseFilters.test.js` (both suites appended), and this file.
  `SearchAndFilter.jsx` and `components.css` auto-merged. Merged `main`: backend **117/117**, lint 0
  errors, build clean. Branches `session-triage-4-browse-polish`, `session-triage-1a1b-analysis-tiers`
  and `integration-triage-4` deleted (local + remote).
- **✅ NOTHING PENDING — Triage 5 is merged.** `songs.language` → `text[]` (migration 009, applied to
  the live dev DB) with a workbench chip editor, `unnest` facets and array-overlap filtering; the
  "+ Add from lyrics" / "+ Add from translation" highlight picker with tight-verse line-break
  preservation; a song-page "Sung in" cell + translation-aware note. Merged no-ff to `main` (merge
  `577d139`) after curator smoke, which drove three on-branch fixes (button labels, button grouping,
  line-break preservation) — see the Decision Log. **A one-time reshape of 25 songs' `lyrics_highlights`
  was applied to the live DB** (`\n`→`\n\n` so separate highlights stayed separate; not a migration
  file — see the Decision Log). Merged `main`: backend **130/130**, build clean.
- **✅ NOTHING PENDING — B4 is MERGED.** `session-B4-explore-map` (30 commits from `3f479c7`) merged
  **no-ff to `main`** as merge **`16629c5`** on 2026-08-03, after **two curator smoke rounds both passing**.
  Round 1 (2026-08-02) passed §1–§3 and §6/§6.4 outright — the first end-to-end human confirmation — and
  produced nine items, split into **Batch A** (shipped on the branch) and **Batch B** (specced, next
  session). Round 2 passed §7 and found one gap: a selected song could not be cleared, fixed in `76ffb1f`
  with a **×** on the rail card and **Escape**, both deleting the `song` URL param so a cleared view is as
  shareable as a selected one. Merged `main` re-verified: backend **165/165**, lint 0 errors, build clean.
  Branch deleted local + remote.
- **✅ NOTHING PENDING — the acoustic dimensions are merged.** `session-acoustic-dimensions` merged
  no-ff to `main` after the curator's smoke; merged `main` re-verified backend **151/151**, lint 0 errors,
  build clean. Branch deleted local + remote. **Two curator-known follow-ups deliberately NOT done:**
  the pre-existing **Year range** control shares both patterns the tempo fixes addressed (clipping
  `From 1970` placeholders and an ellipsis chip for a single-ended range) — a two-line change whenever
  wanted; and the **acoustic derivation itself needs a pipeline re-run** (see the Decision Log).
- **✅ NOTHING PENDING — BATCH B IS MERGED.** `session-B4-batch-b` (14 commits from `0d9763a`) merged
  **no-ff to `main`** as merge **`2acbe77`** on 2026-08-04, after the curator's smoke
  ([`BATCH_B_CURATOR_SMOKE.md`](./BATCH_B_CURATOR_SMOKE.md)) **passed all four judgement sections** —
  the tween, the narrow layout, zoom + the URL, and the dimmed-dot hover call. It produced **one
  change**: the sideways page scroll at narrow width was rejected in favour of the page reflowing
  and the map handling its own space by panning. Fixed on branch in `8339ff7` before the merge —
  and the fix mattered twice over, because the first diagnosis was wrong and the correct one
  uncovered an older bug beneath it (see the Decision Log). Merged `main` re-verified: backend
  **165/165**, 27 frontend module tests, lint 0 errors, build clean. Branch deleted local + remote.
- ~~**BATCH B — BUILT, held for the curator's smoke**~~ — superseded by the entry above.
  Plan [`2026-08-03-B4-batch-b-map-interaction.md`](./superpowers/plans/2026-08-03-B4-batch-b-map-interaction.md),
  six tasks subagent-driven from
  [`specs/2026-08-02-B4-map-refinements-design.md`](./superpowers/specs/2026-08-02-B4-map-refinements-design.md)
  §4. Shipped: **zoom/pan** (wheel toward the cursor + drag + `+`/`−`/Reset buttons, 1×–12×, dot radius
  constant under zoom, a 4px drag-vs-click threshold, and the viewport in the URL as `view=k,tx,ty`);
  **motion** (hover growth and a ~450ms tween between spaces, interruptible mid-flight, snapping instead
  under `prefers-reduced-motion`); and the **narrow-width layout** (legend above, song card as a capped
  ~30vh bottom sheet). `exploreUrlState.js` and `mapGeometry.js` were extracted first, as the final B4
  review asked, before the `view` param landed. **Three of the five code tasks had review findings that
  were defects in the plan's own sample code** (a wheel listener that never attached on a normal page
  load, a hover halo ignoring the dim/lit split, a CSS media block that lost the cascade), all fixed on
  branch. Task 6's Puppeteer smoke (17/17) found two more issues, both in the smoke script itself —
  see the 2026-08-04 Decision Log entry. **The final whole-branch opus review then found 2 Important**
  (a mount-time clamp against the placeholder plot size silently truncating a shared high-zoom link,
  and no `pointercancel` handling leaving a stuck-pan state) **plus 7 Minor, all fixed in one wave**
  (`141eff9`) and re-review-confirmed. **That review's out-of-scope note then led to the branch's
  fourth plan-independent defect, and the worst of them:** the plot's `ResizeObserver` never attached
  at all — its effect has `[]` deps and reads a ref belonging to a div that does not exist during
  `loading`, so `ro.observe` was never called, the canvas never sized itself to the plot, and the
  clamp fix minutes earlier was **inert** because the observer callback is the only writer of the
  flag gating it. Confirmed by live instrumentation and fixed in `7d6d378` with the element-in-state
  pattern the same file already used for the canvas. **Pre-existing since the original B4 map and
  already on `main`.** Backend **165/165** unchanged, 27 frontend module tests, lint 0, build clean. Real
  touchscreen pinch remains deliberately deferred. **Next session: triage 6 —
  the About analysis-explainer + AI-disclosure page** (the seven metadata-component + five
  thematic-dimension descriptions are served by the API and deliberately unused in browse — that page is
  where they land; now with the renamed **"Speaking to"** / **"Subjects"** labels). **`vector_space.json`
  is now DELETED** (Task 12 of the original B4 plan) — superseded by `song_coordinates`, and a real
  publication-staging leak while it lived. The untracked `docs/examples/` remains in the working tree,
  left as-is per the curator. Its two
  screenshots were **opened 2026-07-27 and are NOT
  new triage items** — both are already fixed: `Themes Filter Dimension Text Missalignment.png` is the B3
  theme-tree centring bug, fixed at `components.css:875` (a `<button>` defaults to `text-align:center`),
  and `Filter Chips Location.png` circles the strip above the results grid, which is exactly where
  `FilterChips` now renders (`SearchAndFilter.jsx:506`; the old applied-filter summary was removed — see
  `HomePage.jsx:200`). Both screenshots predate triage 4; the files are left in place.
- **Reprioritised order (2026-07-20):** triage **1a+1b** (analysis tiers + scalar filters — ☑ **merged `a6eb05a`, confirmed
  2026-07-22**) · **2** (persist
  browse state — ☑ **merged `bf2f1da`**) · **3** (featured redesign — ☑ **merged `6718cec`**, confirmed) ·
  **3b** (Featured management view — ☑ **merged `f3936b1`**, confirmed) · **4** (browse/search polish — ☑
  **merged `d3887ad`**, confirmed) · **5**
  (lyric highlights from translation + multi-language — ☑ **merged `577d139`, curator-confirmed**) →
  **song-page Lyrical Analysis / Themes layout** (☑ **merged `47229bb` 2026-07-25, curator-confirmed**;
  latest-pass source + Option C + renames + summary from `lyric_summary`) → **B4**
  (Explore vector map, with the vector "You might also like" — ☑ **merged `2acbe77` 2026-08-04,
  curator-confirmed**) → triage **6** (About
  analysis-explainer + AI disclosure — ◐ **BUILT 2026-08-04, held for curator smoke, not yet
  merged**) → sub-projects **C–F**.
- **Last updated:** 2026-08-04 _(**Triage 6 — About analysis explainer + AI disclosure — BUILT,
  every gate green, HELD FOR THE CURATOR'S SMOKE.** Branch `session-triage-6-about-analysis`, NOT
  merged. `/about` is now a three-tab section (About · How the analysis works · Reference) over an
  `ExplorePage`-mirroring shell, backed by two new read-only routes (`GET /api/content/:slug` for
  curator-editable Markdown, `GET /api/analysis/codebook` for the full 141-term/7-component/
  6-dimension reference catalogue) and a new dependency, `react-markdown` + `remark-gfm`, added as a
  deliberate exception to the project's avoid-a-dependency habit. Backend **179/179**; frontend
  module tests **36** (9 utils + 27 explore); lint **0 errors**; build clean, **726.27 kB**;
  Puppeteer smoke **10/10** — the first live-browser check of every task this session built.
  **The genre/mood provenance question is settled, and the curator overruled an automated
  finding to settle it.** The final review measured 491 live songs carrying `songs.genre` — which
  `EFFECTIVE_GENRE_EXPR` prefers over the Spotify artist genre — and inferred from "only admin
  routes write that column" that a third of the catalogue was hand-set, then rewrote the public
  page to say so. The curator said no genre is curator-set. **The data agrees with the curator:**
  all 491 rows are `data_source='spotify'`, all added 2025-07-21..29 by the import, holding
  Spotify's own vocabulary (`death metal`, `hardcore punk`, `groove metal`). `songs.genre` is a
  denormalised copy from the 2025 import; the admin UI *can* write it and nothing has. The original
  sentence was right and is restored. **The mood half of that finding was real and stands:** "Moods
  are entered by hand" is true of the song-card mood badge but collided with the Reference tab's
  Librosa-measured **"Mood"** dimension, so the page now names the badge specifically. See
  [`TRIAGE_6_CURATOR_SMOKE.md`](./TRIAGE_6_CURATOR_SMOKE.md) §7. **Next: the curator's own smoke,
  then merge.**)_
- **Previously updated:** 2026-08-04 _(**Batch B BUILT, CURATOR-SMOKED and MERGED.** Zoom/pan with the
  viewport in the URL, hover growth + a tweened space switch, and the narrow-width bottom-sheet
  layout — all of §4 of the spec. **The curator's smoke passed all four judgement sections**
  (tween, narrow layout, zoom/URL, dimmed-dot hover) and produced **one call**: the sideways page
  scroll at narrow width should not be the answer — the page should reflow and the map should
  handle its own space by panning. Fixed during the smoke, and the diagnosis mattered: the first
  explanation (a non-wrapping toolbar row) was **wrong**, and measuring found **the canvas was
  pinning its own container** — sized from `.explore-plot` by ResizeObserver, then floored that
  same container at 800px from 390px to 1440px. Moving it out of flow exposed an older bug
  beneath: `.explore-page` had never filled its 1200px max-width, because a flex item with
  `margin: 0 auto` does not stretch. Both fixed; the desktop map is now **920px rather than
  800px**. Three of five code tasks, plus two post-review rounds, had findings that were defects
  in the plan's own sample code — including the plot's ResizeObserver never attaching at all, which
  had made an earlier fix inert. Backend **165/165** unchanged, 27 frontend module tests, lint 0,
  build clean, Puppeteer smoke 17/17 plus a 10/10 layout regression check. **Next: triage 6** — the
  About analysis-explainer + AI-disclosure page.)_
- **Previously updated:** 2026-08-03 _(**B4 MERGED to `main`** — merge **`16629c5`**, no-ff, branch
  `session-B4-explore-map` (30 commits) deleted local + remote. **Both curator smoke rounds passed**;
  round 2 found only that a selected song couldn't be cleared, fixed with a **×** and **Escape**
  (`76ffb1f`). Merged `main` re-verified: backend **165/165**, lint 0, build clean. **Next: Batch B** —
  zoom/pan with the viewport in the URL, hover growth + a tweened space switch, and the narrow-width
  bottom-sheet layout; already specced, so it starts at the plan.)_
- **Previously updated:** 2026-08-03 _(**The B4 curator smoke PASSED §1–§3 and §6; Batch A of its
  follow-ups is built and the final whole-branch opus review is done.** Semantic space dropped (a named `HIDDEN_SPACES` exception, with the
  `space` param now validated); genre's legend names **every** value with the top 3 coloured and the rest as
  spotlightable children sharing slot 4; per-space descriptions; dots 3.2 → 4; a quieter coverage line.
  **Two of my own premises were measured false and are dated in the spec:** the 11-colour palette I specced
  is impossible (5 colours score 9.8 against a floor of 15; four is the hard ceiling), and the "genre is 59%
  uncoded" figure was wrong — it is **13.9%**, because I measured raw `songs.genre` instead of
  `EFFECTIVE_GENRE_EXPR`. Final review verified every invariant against code and found 2 Important — a
  zero-result search dimmed all 640 dots, and the `colour` param was unvalidated — both fixed in `d6fc20a`.
  17 carried minors triaged: all carry. Backend **165/165**, lint 0, build clean. **Batch B** (zoom/pan,
  motion, narrow-width bottom sheet) is specced and waiting.)_
- **Previously updated:** 2026-07-27 _(**B4 COMPLETE — all 12 tasks built**; branch `session-B4-explore-map`,
  15 commits, held for the curator's smoke of **both** halves. Tasks 8–12 added the similarity registry,
  768-dim cosine, z-scored 6-dim sound distance, the "More in this genre" fallback,
  `GET /api/analysis/songs/:id/similar`, the song page's `SimilarSongs`, and deleted both the dead
  `/api/spotify/songs/:id/similar` and `frontend/public/vector_space.json`. **The plan's sound-metric test
  was passing for the wrong reason and was rebuilt to actually flip between raw and z-scored ranking**,
  proven by deleting the z-score and watching it fail. Cosine measured **224ms** median → no cache, per the
  plan's decision rule. `B4_CURATOR_SMOKE.md` §0's "restart the backend" step was **wrong and is removed** —
  that backend is nodemon. Backend **162/162**, lint 0, build clean, headless smoke **15/15**.)_
- **Previously updated:** 2026-07-27 _(**B4 brainstorm finished and the MAP HALF BUILT** — branch
  `session-B4-explore-map`, 8 commits, pushed, **held for the curator's smoke**
  ([`B4_CURATOR_SMOKE.md`](./B4_CURATOR_SMOKE.md); its §0 restarts the `:5000` backend, which otherwise
  serves old code without the new route). Explore section with Map/Data tabs, the Dashboard retired into it,
  a canvas scatter over 640 songs in four spaces, and the full interaction layer with the view in the URL.
  Backend **159/159**, lint 0 errors, build clean; 0 Critical / 2 Important (both fixed) / 17 Minor carried
  to the final review. Genre folded to top 3 + "Other genres" after a subagent found the spec's
  low-cardinality premise false for that one dimension; palette is `dataviz`-validated for both themes with
  one documented WARN-band pair whose safety depends on the legend's text labels. Tasks 8–12 not started —
  they touch the song page and wait on the smoke.)_
- **Previously updated:** 2026-07-27 _(**B4 brainstorm started and paused mid-way at the curator's request** —
  resume it as the **first task** next session from
  [`.superpowers/sdd/b4-brainstorm-handoff.md`](../.superpowers/sdd/b4-brainstorm-handoff.md). No code, no
  spec yet; six design decisions taken, five questions open. The session's substance was **read-only
  discovery**: the analysis project's new **`song_coordinates`** table landed mid-session (664 rows, one per
  song, eight fully-populated `float8[]` coordinate columns — semantic/thematic/audio/holistic × 2D/3D),
  which supersedes `frontend/public/vector_space.json` and turns B4 into an API reader. Also found: the
  static file **leaks 24 non-live songs** (22 unpublished + 2 pending); the map can only cover **640 of
  1,333 live songs (48%)**; `audio_embedding` holds **two incompatible vector shapes** in one column
  (6D vs 1024D) and its 6D dimensions need standardisation before any distance is taken; and
  `lyric_embedding` measures 768 dims, not the 384 the curator expected. Docs corrected: `CLAUDE.md` +
  `README.md` documented a `DATABASE_URL` the code never reads. No code changed, so no smoke test._)
- **Previously updated:** 2026-07-26 _(**acoustic dimensions BUILT + MERGED** to `main` after the curator's
  smoke; branch `session-acoustic-dimensions`, 10 commits from `d5517e6`, deleted after merge. Six audio-derived dimensions reach the
  song page as an **"In the sound"** group inside Style & tone and the browse sidebar as a **"Sound"**
  filter group with a BPM range; three headings renamed. New pure `services/acousticCodebook.js` over the
  curator's `acoustic_codebook.json`. **No new SQL join** — acoustic columns ride the existing `sca`
  latest-analysis join. **Display ungated / filters gated**, deliberately the reverse of the lyrical rule.
  The acoustic data went from placeholder to real mid-session (the curator ran the derivation); spec §2/§6/§7
  carry dated corrections. Backend **151/151**; lint 0; build clean; isolated live smoke **11/11**; final
  opus review's one real finding — a `NaN` tempo bound 500ing both browse endpoints — fixed in `192e4d9`.
  6 Minors → triage backlog. The curator's smoke passed and added two UI fixes (`d478521`). Read-only, no
  migrations. **Next: B4 — Explore vector map.** Pre-existing uncommitted `vector_space.json` + untracked
  `docs/examples/` still left as-is.)_
- **Previously updated:** 2026-07-25 _(**lyrical-analysis layout rework BUILT + merged** to `main`, merge
  `47229bb` — subagent-driven, 8 commits from `11cdbf7`. The whole analysis surface now reads each song's
  **latest coding pass** (`MAX(analyzed_at)` via `LATEST_ANALYSIS`; `CODE_MODEL`/`SCALAR_MODEL`/
  `ANY_TIER_SQL` deleted — no hard-coded model string remains), the song page codebook-gates thematic
  codes, renders **Option C**, and renames Audience→"Speaking to" / Targets→"Subjects". The **"In short"**
  summary reads `song_lyric_analysis.lyric_summary` (668/672 live songs; curator correction `e25d300` —
  the plan had wrongly used `explanation`), exposed as the API field `summary`. Backend **131/131**; lint
  0; build clean; **curator-smoke-confirmed**. Final opus review READY TO MERGE = YES (0C/0I/**5 Minor** →
  triage backlog, see Decision Log). Read-only, no migrations. Next: **B4 — Explore vector map.**
  Pre-existing uncommitted `frontend/public/vector_space.json` + untracked `docs/examples/` left as-is.)_

### Next Tasks (start here)

**☐ YOUR TASK (curator, added 2026-12-26): tell Google about the new pages.** The search engine pages were pushed on 2026-12-26. You do not need to wait for Google to index the site first: the sitemap is what helps it find the pages.
1. In your web browser, open https://search.google.com/search-console and pick `veganplaylist.org` at the top left.
2. Click the search bar at the top, paste `https://veganplaylist.org/song/1` and press Enter. Then click **Test live URL**. Expected: "URL is available to Google".
3. In the left menu click **Sitemaps**. In "Add a new sitemap" type `https://veganplaylist.org/sitemap.xml` (if the box already shows the site address, type only `sitemap.xml`) and click **Submit**. Expected: "Sitemap submitted successfully"; within a few days its status reads "Success" with about 2,000 pages found.
4. A day or so later, open https://dashboard.render.com, click the `vegan-playlist` web service, click **Logs** and search for `PAGE_TIMEOUT`. Expected: nothing, or only one or two. If there are many, tell Claude.

_Rewritten 2026-12-09. The previous, accumulated notes (2026-07 to 2026-12: superseded NEXT lines, smoke steps, deferred minors from sub-projects C/D/F, the enrichment recon) are kept verbatim in [`NEXT_TASKS_ARCHIVE.md`](./NEXT_TASKS_ARCHIVE.md). Detailed history of each piece is in the Current State bullets above, the Decision Log and the Changelog._

**SEQUENCE TO LAUNCH (curator agreed 2026-12-12; work in this order, do not jump ahead; goal: public by end of year).** Each step is its own branch with a curator smoke and an explicit "Merge".
0. ☑ Tidy this list (this edit).
1. ☑ **Editable lyric and audio "In short" summaries** (built, smoked and merged 2026-12-12; see Current State). Goes first because it adds a table the public site reads, which changes the data boundary and the snapshot.
2. ☑ **Data lens "Which sounds carry which messages?"** (Phase 4) - built, smoked and merged 2026-12-13; the Arguments tab was retired in the same phase. Step 3 (Phase 5, Animals & Industries) is merged.
3. ☑ **Data lens "Which animals and industries do songs talk about?"** (Phase 5) - built, smoked and merged 2026-12-13. NEXT: step 4 (Phase 6).
4. **Data lenses "Who is holding the mic?" (Phase 6a, built, smoked and merged 2026-12-13) and "Which ideas travel together?" (Phase 6b Theme Arcs: built, smoked and merged 2026-12-13; step 4 complete).**
5. ☑ **Data Phase 7 cleanup** (done 2026-12-13: payload fields `aud`, `labels.aud` and `coverage` removed; no other leftovers found).
5a. **Explore > World (item vii) - BUILT, smoked and MERGED 2026-12-20.** Next after the merge: finish confirming countries (Review countries), fix the stray "USA" artist spelling, ask the analysis project for the atlas re-export (drift is 41 countries today), decide whether to publish stance. **2026-12-25:** confirming countries will not clear the drift on its own: the analysis export counts proposed countries, so its exporter needs fixing first (see Changelog). Backlog: Lenses 07/08, Compare mode, Story Lenses, scene rings, Languages layer. Launch checklist (Session 5.3) should include the atlas check.
5a2. **Last items + Site text editor - BUILT and curator-smoked 2026-12-21 on `session-last-items`; awaiting "Merge".** Then: the curator's data passes (`docs/CURATOR_DATA_WORK.md`), name the data-lock date, text edits through Admin > Site text, and on hosting day re-run `scripts/webRoleSql.js` for `site_text`.
5b. **Pre-freeze work, curator's order (2026-12-13; each its own brainstorm, branch, smoke and explicit "Merge"; these now come BEFORE Render hosting):** (i) **bulk country-review queue** (BUILT, smoked and MERGED 2026-12-14; admin only; prerequisite for the geography lenses; lets the curator confirm artists' countries quickly, countries are public only once confirmed); (ii) **public suggestions** (BUILT 2026-12-16 on `session-public-suggestions`, awaiting the curator's smoke and "Merge"; see the Latest bullet); (iii) **smaller backlog items and loose ends** (BUILT 2026-12-19 on `session-loose-ends`, awaiting smoke and "Merge"; see the Latest bullet; original list: delete the merged branch `session-simpler-filters-dashboard`, the LUFS description, test the Words blurb, audio previews, clickable stat tiles, Next/Back on the song page, the admin-panel tidy-ups; pick from the backlog with the curator); (iv) **Data Stories 1 and 2** ("Who do we hear from?", "Who gets named?"); (v) **accessibility review** (WCAG 2.2 AA; the Data lenses are SVG; includes the open phone-first audit of Stories); (vi) **brainstorm only (curator, 2026-12-16): a background "play" function** - put the site on and have it play through songs, perhaps those in a particular search, or turn a search into a playlist the visitor can add to YouTube, Spotify and so on (open: what plays - the site has no audio of its own, only Spotify and YouTube links and embeds; export routes and their account/auth limits; phone background-play limits; it touches the 'Audio previews / embedded player' and 'Public playlist creation' backlog items). Decide in the brainstorm whether any of it can fit before the 23 December freeze or becomes a 'Coming soon' card. Render hosting code and the curator's hosting steps follow, but the curator's hosting steps still have to fit 23-31 December.
   **Update 2026-12-16:** item (ii) is BUILT, smoked, merged and pushed (`6432f9a`); item (iii) is next. **Update 2026-12-14:** item (i) is DONE and merged (see the Latest bullet); next: item (ii), the public-suggestions approach (brainstorm first). The paragraph below is the earlier stop point, kept for history.
   **Where we stopped (end of 2026-12-13 session):** item (i) is designed and planned, NOT started. Design approved: `docs/superpowers/specs/2026-12-13-country-review-queue-design.md`; plan written and committed (`a68e010`): `docs/superpowers/plans/2026-12-13-country-review-queue.md` (7 tasks; backend tiers/queue/save/routes, then the frontend model and `CountriesReview` screen under Artists > Countries, then docs and verification). **Next step: the curator reviews the plan and chooses native or subagent-driven execution (Claude recommends native), then run it on a branch, curator smoke, wait for "Merge".** Items (ii)-(v) follow in the curator's order: public-suggestions approach, smaller backlog items and loose ends, Data Stories 1 and 2, accessibility review; then Render hosting. Local-only commits not yet pushed: `2bfef25`, `2e5cd0a`, `a68e010` (and this note). Untracked `backend/data/world_hex_atlas.json` stays uncommitted until the geography work reads it.
6. **WEBSITE FEATURE FREEZE on 23 December 2026.** Anything not merged by then ships as a "Coming soon" card (the Data landing already supports it) or waits until after launch.
7. **Phase 5.2: host on Render** (item 1 below). The curator-only parts (Render account, database check, snapshot restore) must land in the 23-31 December window.
After launch (or sooner if the curator reprioritises; see the geography paragraph below): Geography and Artists lenses and the World tab, Data Stories 1 and 2, Tidal links, accessibility review, the remaining admin-panel tidy-ups.

**Queued after Explore > Data (curator, 2026-12-10): new stories for Explore > Stories. (Data Story 1 and Data Story 2 built 2026-12-19 and MERGED to `main` on the curator's "Merge" the same day, Story 1 first; not pushed.)** The analysis project is creating stories; the first handoff (Data Story 1, "Who do we hear from?") and its data-free template are committed in `docs/` (`MAIN_PROJECT_STORY_WHO_DO_WE_HEAR_FROM_HANDOFF.md`, `story1_who_do_we_hear_from_template.html`), and so is Data Story 2, "Who gets named?" (`MAIN_PROJECT_STORY_WHO_GETS_NAMED_HANDOFF.md`, `story2_who_gets_named_template.html`; it overlaps Data Phase 5, so reuse that grouping); both are tracked in `PROJECT_PLAN.md` under "To implement later (curator, 2026-12-10)". Come back to them once the Explore > Data phases (4-7) are done; brainstorm and plan first, as for the Data phases.

**Queued after Explore > Data (curator, 2026-12-13): geography, world map and artists lenses from the analysis project, REVIEWED AND DECIDED.** Handoffs [`MAIN_PROJECT_EXPLORE_DATA_GEO_ARTISTS_HANDOFF.md`](./MAIN_PROJECT_EXPLORE_DATA_GEO_ARTISTS_HANDOFF.md) (Data lenses 07 Geography and 08 Artists) and [`MAIN_PROJECT_EXPLORE_WORLD_HANDOFF.md`](./MAIN_PROJECT_EXPLORE_WORLD_HANDOFF.md) (Explore > World globe and hex atlas), with templates and the atlas `backend/data/world_hex_atlas.json` (untracked until built). Review: the design and atlas are sound and match the live counts (1,347 songs, 643 artists, 43 countries), but they read countries, stances and scene tags from the **private, unreviewed `artist_enrichment_proposals`**: only 15 of 643 artists have a curator-confirmed country and 5 a curator stance, `vegan_stance` is a hidden curator-only column, and claims about real artists need the curator's check (rule 2026-12-06). Tasks, with the full detail in `PROJECT_PLAN.md` "To implement later (curator, 2026-12-13)": (1) DECIDED 2026-12-13: publish curator-confirmed countries only, no public stance or scene tags; (2) a bulk country-review queue; (3) atlas service and payload fields; (4) Geography lens; (5) Artists lens (stance parts only after 1); (6) the World tab. **Curator agreed (2026-12-13): finish Theme Arcs and Phase 7 first; country-based lenses and the World tab are a post-release option shown as "Coming soon", though they may be built ahead of the data.**

**1. Phase 5.2: host on Render (sequence step 7, AFTER the website work above; designed and planned 2026-12-09, no code written yet).**
- Spec [`specs/2026-12-09-render-hosting-design.md`](./superpowers/specs/2026-12-09-render-hosting-design.md) (approved), plan [`plans/2026-12-09-render-hosting.md`](./superpowers/plans/2026-12-09-render-hosting.md) (written; **the curator has not yet chosen the execution method: recommended Native, as for the Explore landing**). Branch `session-render-hosting` not yet created.
- Eight tasks: (1) curator-assisted check of what Render's database allows (free throwaway DB: can the login `CREATE ROLE` and grant on columns, verified TLS, storage); (2) `DB_SSL=private`; (3) explicit Content-Security-Policy; (4) `SERVE_FRONTEND` (server serves the built site + page fallback); (5) `render.yaml`; (6) conditional private-column fallback; (7) docs; (8) first deploy, snapshot restore and browser smoke with the curator.
- **Curator does:** create the Render account and connect GitHub, run the Task 1 SQL in their own terminal (paste back outputs only, never the connection string), set the restricted role's password in the dashboard, restore the snapshot from their PC. Region defaults to `singapore` (service and database must match; the curator may change it before Task 8).
- **Cost protection added 2026-12-23 (curator: a known monthly fee, no surprise bill; judge each guard's effect on visitors and be able to roll it back).** Plan gains Tasks 4a (heavy-payload rate limit), 4b (daily bandwidth budget, log then enforce), 4c (CDN cache headers), 4d (curator looks at each guard locally before any deploy) and 8b (domain, Cloudflare free plan, Cache Rule, `TRUST_PROXY` check from two networks, budget to enforce, monthly check), so the plan is now Tasks 1-8 plus 4a-4d and 8b. All four switches (`HEAVY_LIMIT_PER_MIN`, `BANDWIDTH_BUDGET_MB`, `BANDWIDTH_BUDGET_MODE`, `CDN_CACHE`) live in the Render dashboard, never in `render.yaml`. Spec section 7 holds the measurements and the table of guards.
- **Domain:** the first deploy and smoke run on the `onrender.com` address, but `theveganplaylist.org` (looked free on 2026-12-09; the curator registers it at a registrar that is not Render, about US$10 a year) is now needed **before launch**, because Cloudflare's free plan cannot proxy an `onrender.com` address. Adding it is a dashboard step plus DNS records, no code change.
- **Unknowns the plan resolves:** whether Render's database login can create the restricted role (Render's docs do not say); TLS on Render's private network (self-signed, hence `DB_SSL=private`); the storage the US$6 database tier includes; whether GST is added (first invoice).

**2. Before the public site is hosted (all curator or deploy-time actions).**
- Production `GRANT SELECT ON word_cloud_words, song_word_cloud` (Explore > Words needs it), and SELECT on `song_summaries` (without it the song analysis route and Words answer 500). **Add a check to `scripts/verifySnapshot.js` that the web role has SELECT on EVERY `PUBLIC_TABLES` entry** (today it only detects grants the role should not have, so a restore with a missing grant passes and still breaks the site; found by the 2026-12-12 summaries review).
- Re-run the restricted-role SQL (`scripts/webRoleSql.js`) after every restore; follow `docs/PUBLISH_SNAPSHOT.md`; `verifySnapshot.js` must pass.
- Apply migrations 027-032 on any other environment.
- Security hardening Parts A-C and the review-fix pass are merged (2026-12-06), so nothing there blocks hosting. Admin stays on the curator's PC and is never hosted (`ENABLE_ADMIN` off, `SUBMISSIONS_ENABLED` off).
- Confirm `frontend/public/` is still clean after the analysis project's next `process_new_*` run (`npm run build` runs `checkPublic.js`).

**3. Feature queue (each on its own branch with a curator smoke and an explicit "Merge").**
- **Explore > Data:** Phases 1-3 are merged (payload, Over Time, Sound Shape). The sequence above covers Phases 4-7. Later (post-launch): a Data World Map once artist countries are filled.
- **Tidal platform links:** waiting for the curator to register a Tidal developer app and put the credentials in `backend/.env` (never typed or seen by me). The adapter is untested.

**4. Waiting on the analysis project.**
- ~~Full Lyric V2 run~~ **done** (checked 2026-12-12: 1,012 of 1,036 live songs have `detected_languages` on their latest pass; the Language suggested rail fills with no code change).
- Step C: Explore map on the new audio (needs regenerated `audio_2d/3d` and `holistic_*` coordinates).
- MusicBrainz member roles for Fill from MusicBrainz (the curator will report how it goes).
- Artist enrichment V2: do not let the analysis project overwrite the live staging rows until we have confirmed the pilot and dry-run results (additive-only contract in `docs/ARTIST_ENRICHMENT_V2_MAIN_PROJECT_REPLY.md`).
- The audio-video handoff (`docs/MAIN_PROJECT_AUDIO_VIDEO_HANDOFF.md`): the analysis project must read `COALESCE(audio_video_id, primary)`.

**5. Backlog and ideas (each needs its own brainstorm; the list with detail is in `PROJECT_PLAN.md` > Backlog / Deferred).**
- Site-wide accessibility review (WCAG 2.2 AA; reuse Words' hidden-button mirror for the canvas and SVG charts).
- **Curator-editable lyric and audio "In short" summaries: now SEQUENCE STEP 1.** Curator's purpose (2026-12-12): make the AI summaries sound better and make sure they convey the key things that matter about each song (polish and emphasis, not mainly error correction). Decided and built: the edit survives an analysis re-run (web-owned overlay table `song_summaries`).
- Public suggestions: built 2026-12-16 (pre-freeze item (ii)); only the hosting-day steps remain.
- Better artist search and filters; artist analysis section; conversational / semantic search; Next/Back on the song page; Reddit thread song finder; more data stories; public playlist creation with accounts.
- Bring the Links, Platform links, Lyrics and Details admin panels in line with `docs/ADMIN_UI.md` (each its own small session).
- Small: audio previews, clickable stat tiles, analytics events.

**6. Loose ends from the filters and dashboard session (2026-12-09).**
- The merged branch `session-simpler-filters-dashboard` still exists locally and on origin (delete when the curator says).
- Not tested: the filter hover text on a real phone (touch), and the Spotify check bar's layout when the Spotify read fails.
- The Dashboard's Playlists card is thin because the public playlists table is empty.
- Data quality headline sums review backlogs and defects (Check links is about 951); change it only if it reads wrong in use.

**Still-open optional curator to-dos** (carried forward):
- Populate `artists.website_url` per artist when ready (the song page's own-site link).
- Songs not on the Spotify playlist can be added one by one from the workbench Links panel, or the Dashboard's Spotify check Push.
- Two source spreadsheets in `docs/playlist/` are fully imported and can retire after a site spot-check (gitignored; lyrics).
- The 2026-10 deferred minors from the Spotify push and the D/C reviews are in the archive; none block anything.

**RENDER FIRST DEPLOY (2026-12-23): DONE up to the smoke test.** Blueprint created from `main`; web service `https://vegan-playlist.onrender.com`; the snapshot (2,020 songs: 1,371 live) was restored, the restricted role created, `verifySnapshot.js` ended `clean`. The suggestions box and pull role exist on the hosted database (migration 034, `pullRoleSql.js`), suggestions stay OFF (no `SUGGESTIONS_ENABLED`). Found on the first restore: the dump included the box's id sequence (fixed in `snapshotCommand.js`). **NEXT: the curator works through `docs/RENDER_SMOKE_TEST.md` (tomorrow), then Task 8b (domain, Cloudflare, guards), then opening suggestions.**

**BEFORE THE NEXT WEBSITE UPDATE (curator, 2026-12-23, after the first Render deploy; each is its own small design + plan, none started):**
- ~~**Explore > Data card image**~~ replaced 2026-12-24 with the six pictures from the current Data page (retake it when a view is added or changes noticeably).
- ~~**Artist pages redesign**~~ built, merged to `main` and pushed 2026-12-24 (see Artist pages below).
- ~~**Home page song cards**~~ built 2026-12-24 (see Home page review below).
- ~~**Logo for the site**~~ adopted 2026-12-24: the F2 mark beside the title and as the tab icon (see the Changelog).
- ~~**After the domain is connected:** home-screen icon and shared-link picture~~ built 2026-12-24 (no logo in the footer, curator). **Domain: `veganplaylist.org`** (not the planned `theveganplaylist.org`), bought by the curator, on Cloudflare (DNS only, grey cloud) and verified in Render the same day; `www` and `http` forward to it. Still to do (plan Task 8b, steps 3-7): Cloudflare proxy, the two-network limit test, Cache Rule and `CDN_CACHE`, rate rule, closing the `onrender.com` address.

**HOME PAGE REVIEW (2026-12-24): decided, built, merged to `main` and pushed (Render deploys it).** Review: `docs/design/2026-12-24-home-page-review/index.html` (also a private artifact, https://claude.ai/artifact/KSqfzbVh5sw1RCPhfsTDDz). Built:
- Less space above the heading; the three stats sit to its right, level with the sub-heading; one-row nav on phones (it wraps at 320px).
- Song cards: cover to the top and side edges, year and length on the genre line. Under 600px the card is sideways (96px cover) with no mood tag; wide screens keep the tag.
- Filter heading +/− is right-aligned.
- **Filter by country** (any credited artist; "588 songs have no country yet" locally, 759 of 1,347 have one).
- 24 test songs titled `(((` deleted from the LOCAL database (backup `backups/removed-test-songs-2026-12-24.json`). **The live site still has them until the next snapshot publish** (its header says 1,371).
- Two leaking tests fixed (`platformLinksConfirmExact`, `albumQueues`): the backend suite now leaves every table's row count unchanged.

Open from this session:
- Publish a database snapshot so the live site loses the 24 `(((` songs.
- The hex atlas is out of step for 41 countries (`scripts/checkWorldAtlas.js`; atlas of 2026-12-13): ask the analysis project for a re-export.
- `npm run smoke:public` fails one check locally: the local web role has no SELECT on `site_text` (re-run the `scripts/webRoleSql.js` SQL). The same route answers 200 on the live site.
- ~~Next design work: the artist page review.~~ Written, see below.

**ARTIST PAGES (2026-12-24): reviewed, decided, BUILT, merged to `main` and pushed.** Review `docs/design/2026-12-24-artist-page-review/index.html` (also a private artifact, https://claude.ai/artifact/6ijRK7hEi8Rhqx4BjiynmB), plan `docs/superpowers/plans/2026-12-24-artist-pages-redesign.md`. The phone header fault (names cut off) was fixed, pushed and verified live first (`785249b`). Built:
- Artist page: short header with the photo to the card's edges; vegan advocacy above the songs; songs by release, newest first; About (biography, members) at the bottom. Spotify follower counts and the stat boxes are gone.
- Artists list: compact rows; Genre, **Active years** (first to last release on the playlist) and Country filters; sort Most songs or A–Z. Minimum songs, Followers and Popularity filters are gone, and so are the biography and advocacy previews on the list.
- Search, filters, sort and page are in the address, so Back returns to the same list; the genre search no longer loses focus.
- Checks: backend 1,346 tests (one Node test-runner transport error on `searchExport.test.js`, which passed 8/8 when run alone; row counts unchanged afterwards), frontend 865/865, lint 0 errors, build ok, browser at 320 to 1280px with no sideways scroll. The review of the branch was a self-review.
- Seen, not changed: a wide band logo is cropped at the sides by the header photo column (as in the mock-up); the header's "Released a–b" is the recorded facts (the band's whole work, 15 artists), while the Active years filter uses only releases on the playlist.

### Known Context / Watch-outs
- ~~Two undefined CSS custom properties in `components.css` (`--accent-ember`, `--text-body`)~~ fixed 2026-12-20 in the deferred-minors sweep (`docs/DEFERRED_MINORS.md`); `var(--radius-full, 999px)` is still undefined but degrades through its own fallback.
- ~~**`/explore` has a ~1080px content-driven minimum width**~~ **Fixed 2026-08-04 during the
  curator's smoke** (`.explore-canvas` out of flow + `width:100%` on `.explore-page`). Two things
  worth keeping from it. **(1) A canvas sized from its own container is a ratchet.** ResizeObserver
  measured `.explore-plot` and JS wrote that pixel width onto an in-flow canvas, which then floored
  the container's intrinsic width — it could grow, never shrink, so the plot measured exactly 800px
  at every viewport from 390 to 1440 and the page scrolled sideways below that. Any future canvas
  sized from its parent must be out of flow. **(2) A flex item with `margin: 0 auto` does not
  stretch.** `.app-container` is a column flex container, so every page component is a flex item,
  and auto cross-axis margins switch off the default `align-items: stretch` — `.explore-page` had
  never filled its 1200px max-width, and the canvas floor was the only thing that had ever given it
  a width. **The other page components share the `max-width` + `margin: 0 auto` pattern and may
  have the same latent bug**; they look right today only because their grid content fills the space.
  Worth a sweep when a page next gets touched.
- **A React effect with `[]` deps that reads a ref is unreliable on any page with a loading gate.**
  This bit `/explore` twice in one branch — the wheel listener (`32ee2ea`) and then the plot's
  `ResizeObserver` (`7d6d378`, the more serious of the two: the canvas had never sized itself to its
  container). Both times the element belongs to markup that does not exist on the first commit,
  because the component early-returns a loading div while `useExplorePoints` fetches, so the ref is
  `null` on the only render the effect ever sees. The fix both times is to hold the element in state
  via a callback ref, making its arrival a dependency. **Worth checking any other component that
  pairs a loading early-return with a mount-only effect over a ref.**
- **Truth source is live (1.1) + publication staging (1.2b):** the public site shows
  `status='included' AND published=true` — **1,341 live / 39 to-finalise / 177 to-process
  (pending) / 243 rejected** (1,380 included total; 1,800 songs after the 1.3 dedup).
  Publishing is an explicit curator click (admin endpoints
  `POST /api/admin/songs/:id/publish|unpublish`); the 1.4 admin UI presents the three
  queues. Full lyrics for 947 songs live in the **local-only** `song_lyrics` table — no API
  route may ever SELECT it (grep before deploy), and Phase 4 production dumps must use
  `--exclude-table-data=song_lyrics`. `backups/` and `backend/logs/` are gitignored because
  they can contain lyrics.
- ~~The 190 new manual songs have no album/spotify data yet~~ **Solved (1.2):** 151 attached
  to Spotify (full album/artist enrichment); 39 remain manual-only (5 confirmed not on
  Spotify, 34 in review for typos). Public queries use `LEFT JOIN albums` so non-Spotify
  songs render; keep it that way.
- **Schema check constraints matter for enrichment:** `artists`/`albums` require
  `data_source='spotify'` whenever `spotify_id` is set (so attaching an id flips
  `data_source`); `songs` may stay `manual` with a spotify_id (provenance preserved).
- ~~Frontend is a ~2,000-line `App.jsx` monolith with inline pages~~ **Solved (2.1):**
  `App.jsx` is a 49-line router shell; pages live in `src/pages/`, shared pieces in
  `src/components/`. Dead `ArtistsPage` + `DescriptionSection` deleted.
- ~~Backend has duplicate route files (`admin.js` / `admin_simple.js`)~~ **Solved (2.2):**
  `admin_simple.js`, `lyrics.js`, 17 dead admin routes, 2 DDL-over-HTTP routes and ~14 other
  dead endpoints deleted; `admin.js` reads as six named domains. The ~40 one-off scripts
  remain — Session 2.3 target.
- ~~**`/api/submissions/admin*` endpoints have no auth**~~ **Fixed in sub-project C (2026-10-01) by
  deleting them** — moderation now lives behind the admin middleware at `/api/admin/curation/inbox*`.
  _(Original finding from 2.2:)_ the whole submissions
  router is mounted without the admin password middleware. Since 2.2b the frontend sends
  `X-Admin-Password` on every admin call (including submissions, via the shared
  `adminFetch` helper), so the backend can start enforcing it without frontend changes —
  fold submissions-admin auth into the Phase 4 real-auth work (local-only until then).
- **Staging queue counts drift as the curator works them** — smoke tests should treat the
  totals as informational, not fixed expectations (2.2 observed 172 pending / 42 to-finalise /
  1,342 live vs 1.4's 177/39/1,341).
- ~~**Vegan-themes analysis is future work, not a bug:** `analytics/vegan-themes` reports 0
  because the thematic coding of songs hasn't been done yet~~ **Stale — corrected 2026-07-27.**
  The route now reads `analysis.themeCounts(pool, 15)`, so it reflects the real thematic coding
  from each song's latest analysis pass. Worth knowing because B4 moves this dashboard behind the
  new **Explore → Data** tab, making it more visible than it was.
- Deployment must be cheap and GitHub-driven — decided in Phase 4.
- **The DB holds no curatorial data** (all categorisation/review/rating fields empty across
  1,208 songs) — the curated dataset lives in the curator's external files. Protecting "the
  650-song dataset" means protecting those files + the DB's enrichment (671 YouTube videos,
  654 moods, 493 genres, 10 lyric links). See `DATABASE_AUDIT.md`.
- ~~The `songs` table holds 1,208 rows, not ~650~~ **Solved (0.2/0.3):** 674 from the 2025
  imports + 534 synced 2026-04-06 after the Spotify playlist grew (curator: a vetted batch).
  ~~18 true duplicate pairs to merge~~ **merged (1.3):** kept the 2025 canonical each time.
  A 19th dup (CLEARxCUT 80/5804, surfaced by the 1.2 diff) was merged after the curator's
  "default to include" ruling. Songs 1,819 → **1,800**.
- ~~2 orphan artists + 14 orphan albums~~ **Solved (1.3):** swept 19 orphan albums (13 old +
  6 freed by the merge) + 1 orphan artist (Flaex); Queen V had already been re-linked in 1.2.
  0 orphans remain.
- ~~450 songs are missing album covers~~ **Solved (1.2):** every album with a spotify_id now
  has images + release date (1,359/1,398 included songs have covers; the 39 without are the
  manual-only songs). Artists with genres 218 → 432 (the rest have no genres on Spotify's
  side).
- The old DB password remains in public GitHub history (rotated 2026-07-06, so harmless for the DB) — **user to change it anywhere else it was reused**.
- Admin auth is still a shared password shipped in the frontend bundle (env var now, but visible to any visitor once deployed) — real auth is a Phase 4 requirement before the admin routes go public.
- **Known cosmetic debt for the Phase 4 admin pass** (found in the 3.3 final review, not
  fixed — admin is out of scope until Phase 4): the admin loading spinner has a 3px
  cascade shift, and 8 pre-existing undefined legacy vars are used in admin `App.css`
  blocks (`--color-card-bg`, `--color-primary-dark`, `--shadow-sm/md/lg`,
  `--border-radius-full`, `--color-bg-quaternary`, `--color-text-light`) — fold into the
  Phase 4 admin restyle.
- **`DataDashboard.jsx`, `spotifyService.js`, `playlistService.js` hardcode
  `http://localhost:5000`** (2.2b only fixed admin code, per the changelog above) — Phase
  4 deployment (Session 4.2) breaks every public page until these go through the Vite
  proxy or an env-based base URL; name it explicitly for 4.1/4.2 planning.

---

## Decision Log

- **2027-01-01 - The World atlas is the pipeline's to get right: curator's decision.** Whatever the analysis pipeline produces for `backend/data/world_hex_atlas.json` is correct and is updated by the pipeline. This project uses and commits it as it is: no drift check before publishing, no request for a re-export, no holding a publish. `checkWorldAtlas.js` stays as information only. (Claude had raised 9 differing countries as something to fix.)
- **2026-12-30 - Song map region labels removed: curator's decision.** A k-means region could be named after a code that only a fifth of its songs carried, and Sound space was labelled with lyric terms. Removed rather than reworked. Author's note: on the default view (Thematic, coloured by Intensity) nothing now says what an area is about; making Themes the default colour was offered as a separate change and not taken up.
- **2026-12-26 - YouTube Music links: curator's decisions and author's calls.** (1) Curator: use the official YouTube API, not YouTube Music's private interface that the analysis project's handoff used (its terms ban automated access). (2) Curator: no daily search limit; they will not use Find videos while the first pass runs. (3) Author: each song is searched once, found or not; a track released later is not looked for again. (4) Author: a video on an official channel under another name waits in Check links; a removed video's link is deleted by the database itself; Listen on gets YouTube Music but still not plain YouTube.
- **2026-12-26 - Being found on search engines: curator's decisions and author's calls.** (1) Curator chose the middle way of three: the server writes each page's title, description and a short text version; the site is not rebuilt to render on the server. (2) Author: genre and subject pages are the existing filtered home addresses (`/?parent_genres=punk`, `/?targets=cows`) with 10 or more songs; groups about people and attitudes get none. (3) Author: any failure or slow database sends the plain page, never "not found" or "do not list". (4) Author: capital letters in an address find the same page, as the app's router does.
- **2026-12-24 - One-term groups in the filter: curator's decision.** A group with only one term is a single plain tick box named after the term (chosen from a preview over a heading-styled box). Author's call: "one term" is read from the taxonomy, not from which terms have songs, so rows do not change shape while filtering; the group names stay everywhere outside the filter.
- **2026-12-24 - Analysis filter depth: curator's decisions and author's calls.** (1) Curator: four levels is too deep for a filter; "Targets & Species" becomes two categories, Species and Industries & Ideologies; the other categories are flattened the same way. (2) Author's calls: the change is presentation only (`taxonomy.json`, stored codes and the `targets` link parameter are untouched, so an analysis re-export cannot undo it); Industries & Ideologies holds all eight non-animal groups; the Song map colours by the same group headings, smallest folded into "Other"; Theme Arcs keeps its four colour families.
- **2026-12-24 - Logo: curator's decision.** The analysis project's F2 mark beside the existing title text, plus an enlarged ring-less tab icon; the handoff's full wordmark is not used (the name came out smaller than the old title and "THE" was unreadable at header height).
- **2026-12-24 - Artist pages: curator's decisions and author's calls.** (1) Curator: build the artist page as mocked; vegan advocacy above the songs, About at the bottom; compact rows (option B) for the list; filters Genre, Country and Active years (first to last release on the playlist). (2) Author: a band matches Active years when its span overlaps the chosen years; two years the wrong way round mean the range between them; phone rows use 96px photos, as in the screenshot shown; sidebar counts are totals, not cross-filtered; `International` is not offered as a country.
- **2026-12-24 - Home page: curator's decisions and author's calls.** (1) Curator: fix the leaking test and delete the 24 songs; make the header and card changes, with the stat cards to the right of the sub-heading; remove the mood tag (read as phone cards only); keep the current order on phones; no logo from the review, the curator will work on one. (2) Author's calls: the country filter matches a song when ANY credited artist is from a ticked country; only real country names are listed ("International" is not); six countries show before "Show more"; the address parameter is `countries`.
- **2026-12-23 - Render build: decisions and spike results.** (1) Render chosen (decided 2026-12-09), about US$13/month (web 0.5c-512mb plus Postgres 0.1c-256mb, US$0 Hobby workspace) and a domain of about US$10/year; region Singapore for both. (2) `DB_SSL=private` added so the server can use Render's private database address (TLS, no certificate verification); `true` keeps verified TLS. (3) Task 1 spike on Render Postgres 18.7: the account can create roles (`CREATEROLE`), column-level grants, the insert-only table with its sequence grant and `ALTER ROLE ... SET statement_timeout` all work, and Node `pg` verified TLS works; **so Task 6 (a fallback if column grants failed) did not run.** psql on Windows failed `sslrootcert=system` only because the local OpenSSL has no system CA store, so use `sslmode=require` for psql and `pg_restore` from this PC. Included Postgres storage was not reported (extra is US$0.30/GB). (4) Content-Security-Policy gets the cover-art hosts the live catalogue uses plus Turnstile only when suggestions are on; Referrer-Policy `strict-origin-when-cross-origin` (the default broke YouTube embeds). (5) Cost guards are dashboard switches, never in `render.yaml`, so rollback is a setting change; `/api/test` is exempt from the budget. (6) Unverified until the first deploy: Render's `fromDatabase` accepting `host` / `port` / `database` (fallback: `sync: false` for those three non-secret values) and whether `NODE_VERSION` is honoured (check the build log). (7) `postgresMajorVersion: "18"` pinned to what the spike ran.
- **2026-12-23 - Render cost protection: author's calls (curator may overrule).** (1) Curator's requirement: a known monthly fee and no surprise bill from use or abuse; still most likely Render; each protection must be visible to the curator before launch and reversible. (2) Facts read from Render's docs: no spending cap, Hobby includes 5 GB outbound, then US$0.15/GB, a workspace with no card is suspended instead of billed, DDoS traffic Cloudflare classifies is not billed. (3) Measured (compressed, local): first visit about 350 KB, Explore map data 161 KB, World 118 KB, Words 106 KB, Data 79 KB, a search 2-11 KB, a song page about 7 KB; YouTube and album art cost nothing here. (4) Three guards, switchable from the dashboard: heavy-payload limit (20 a minute per address on six paths), a daily bandwidth budget that starts in log mode, and Cloudflare's free plan with cache headers. (5) Domain moves before launch; `TRUST_PROXY` may become 2 behind Cloudflare and is tested from two networks without logging addresses. (6) A flat-price host (Hetzner, DigitalOcean) is the fallback, not chosen. (7) Not now: splitting the 312 KB script (the cheapest further saving). Spec section 7, plan Tasks 4a-4d and 8b.
- **2026-12-21 - Last items and Site text: author's calls (curator may overrule).** (1) Curator's choices: tighten the Apple match so brackets count; retire Language suggested; remove "Add these to my playlist" from the shared view; leave the Reddit branch, the Flat-map width and the phone-only checks; data-lock date TBD; Site text as a page-by-page editor (not a block tracker) including stories and general pages, excluding song and artist pages. (2) Static page lines become editable through `siteText` keys with the code text as fallback, so a page is never blank and nothing changes until a line is edited; text built from live data stays in code. (3) Story edits are saved only if the story still loads (checked in a temporary copy), because a bad block would break the public story page; the Markdown pages are saved as given. (4) The `text_review` table was dropped with the rejected tracker (it held one smoke-test tick). (5) Bulk writers are tested only against fixtures after the Apple-link incident. (6) `site_text` is PUBLIC (travels in the snapshot; the web role needs SELECT).
- **2026-12-20 - Explore > World: author's calls (curator may overrule).** (1) Curator's choices: build it now, keep the countries rule (confirmed countries only; the map updates as countries are confirmed), and the hex map should draw on published details as they are published; the hex atlas refresh is a regular requirement of the analysis pipeline (request `docs/ANALYSIS_PIPELINE_WORLD_ATLAS_REQUEST.md`, checked by `backend/scripts/checkWorldAtlas.js`, a step in the publish routine and the End-Session guide). (2) `artists.vegan_stance` stays unpublished: the payload carries it only with `getWorldPayload(db,{stance:true})` (default false), so a Stance layer needs a deliberate publish step (wording, `HIDDEN_COLUMNS`, web-role SQL). (3) The handoff's SQL read the private enrichment proposals; the endpoint reads confirmed `artists.country` through the shared dataset instead. (4) Out for now: Compare mode, Story Lenses, parchment theme, scene rings, Languages layer, Lenses 07/08 (backlog). (5) Legend = top 7 categories + Other + Not coded on the site's own categorical palette; insights speak only from 10+ songs; a country the atlas has no room for is named, never silently dropped. (6) The design doc's example of a country with no hexes (Venezuela) was wrong: Venezuela has 7 hexes; Fiji is the example.
- **2026-12-20 - My playlist: author's calls (curator may overrule).** (1) Curator's choices: no player on the site; visitors build a playlist and take it to another platform; both an export from the current Browse view and a hand-picked list; the Playlists tab becomes My playlist; on Browse both **Add all N** and **Open all N in YouTube**; hide the public Admin link (kept for the curator under `npm run dev`); the statement's "Last reviewed" date changes only when a real accessibility review is done. (2) The list is ids in `localStorage` (max 300), no accounts, nothing sent to the server; no reordering in v1 (drag would need a keyboard alternative). (3) **Open all is two steps** (load, then press the revealed link) because a link opened after a network wait is blocked by phone pop-up blockers. (4) `by-ids` returns the same slim rows as the export and no year (nothing displays it). (5) YouTube's `watch_videos` link is undocumented; its cap was measured at 50 on 2026-12-20 and longer lists split into "Part 1, Part 2" links; Copy list is the fallback if YouTube changes it. (6) The part links open in a new tab so the list page stays. (7) `by-ids` uses `bigint[]`, so a valid-but-huge id is "not found", not a 500. (9) After the curator's smoke (2026-12-20): the Add button became a quiet "+" / "✓" icon with a tooltip on the artist line (all surfaces), Remove on the page is a dark-orange outline button, Copy share link has a tooltip, and Clear list moved to the top button row; the new surfaces were re-swept (14 runs, 0 violations). (8) The retired public playlist pages' CSS (`.playlists-grid`, `.playlist-card`...) was left in `components.css` (deferred minor).
- **2026-12-20 - Accessibility review: author's calls (curator may overrule).** (1) Curator's choices: fix everything found, add an accessibility statement, automated sweep first then manual passes, public routes only (admin out of scope), contact = a site address the curator named (`theveganplaylist@gmail.com`). (2) Cards use the stretched-link pattern (title is the only link; its `::after` covers the card) rather than `role=button` plus `aria-label`; it fixes the label-in-name failures and gives real link semantics (open in new tab). Cost: a card's inner links would need a higher `z-index`; none has one today. (3) Narrow checks use a real 375/320 px iframe because `body{max-width}` capping does not fire `@media (max-width)` rules; the first three tasks' phone sweeps were done by capping and were re-run in iframes in the final sweep. (4) A global `prefers-reduced-motion` rule makes every CSS animation and transition instant; the JavaScript animations already read the same setting. The year strip's Play sweep is user-started and stays a stepped sweep (Pause exists). (5) Removed `body{min-width:320px}`: with a desktop scrollbar it made the page 22 px too wide in a 320 px window. (6) The Words drawer is a non-modal side panel (inert while closed, Escape closes, focus returns) and does not trap focus by design. (7) The public nav still shows an "Admin" link to every visitor: a finding left alone as out of scope (the curator may want to hide it before hosting). (8) The statement is deliberately modest: it lists limitations (map dots, Words canvas, chart pictures, YouTube and Turnstile) with what to do instead, says what was and was not tested, and avoids "compliant" wording. Re-check it when a public page changes, but change its "Last reviewed" date only when an accessibility review has actually been done (curator, 2026-12-20).
- **2026-12-19 - Data Story 2: author's calls (curator may overrule).** (1) Typed claims the data cannot back were dropped from the story file: the Beat 4 paragraph about British punk bands and "six of the twenty-eight" (artist country is empty for 415 of 1013 coded songs); the count words "twenty-two" and "four different animals" became tokens or "several". (2) The handoff's `exclude=` lists are not typed: `storyExamples.usedSongIds` reads every other story's `@opening` and `@songs` ids and every chart's example picker skips them, so Story 2 can never repeat a song another story shows. (3) The story's own animal and industry worlds (farmed incl. rabbits and hares, companions = dogs and cats, ocean, wild land; industries by taxonomy group) live in `storyCohort.js`, deliberately separate from `datasetGroups.js` (the Data lenses' grouping), which was not touched. (4) A song's focus group (`animal_only | both | industry_only`) comes from the taxonomy targets; a song naming neither is counted in `{{n_total targets}}` and left out of every focus figure. (5) The template's typed per-trend sentences ("triple", "over twice") are not shipped: the slopegraph's selected trend reads `down from 46% to 20%` and a gap in whole percentage points, both derived. (6) Three of the author's interpretive sentences were checked against live figures and flagged for the curator, not edited: hip-hop and pop "zoos and whales near the top" is only partly backed; the ribbon picture beside "dogs, primates, mice and rats, rabbits" shows cats where the text says rabbits (rabbits are not among the ten most-named animals); metal's "minks and furbearers near the top" is true of the Most distinctive view only. (7) The Browse link is `targets:cows` (the real filter key), not the handoff's `topic:cows`. (8) Correction: Story 1 DOES use song 5060 (in `@songs`); the only real overlap in the handoff's exclusion lists was song 76, shared by Stories 0 and 1.
- **2026-12-19 - Data Story 1: author's calls (curator may overrule).** (1) The handoff's `{{pct_in ... advocacy vegan_practice}}` needed a dimension the design had left out, so `advocacy` was added as a **cohort-only** dimension (taxonomy codes only, evidence never read) instead of rewording the author's sentence; decade-bars cannot name it. (2) A group under 10 songs on the basis a figure needs is withheld everywhere (token = `BAD_TOKEN`, chart value = null, "too few songs"); nothing is rounded up into a claim. (3) The unit-field dots are mouse/touch only; the tray, lists and Table are the keyboard path (1,000 tab stops would be worse). (4) The tempo axis follows the data rather than a fixed 80-170. (5) Chart fixtures in the new tests use album year 1855 so they cannot collide with the other story tests when run in parallel.

- **2026-12-16 - Public suggestions: author's calls (curator may overrule).** Curator's own choices: all five kinds in the first version; Option 1 (a hosted box the live site can only add to, pulled to the curator's computer, and no restore or update without pulling first); Cloudflare Turnstile; the "Spotted a mistake?" link goes to the song or artist page only. Mine: (1) a filled honeypot gets a fake success and no row (a bot learns nothing); (2) order of checks is honeypot, validate, form token, Turnstile, waiting cap, target exists, daily cap, insert, so a cheap check always runs before a network or database one; (3) the caps are 500 waiting and 200 a day, and a suggestion that arrives after a cap gets a fixed "try again later" reply, never a stored row; (4) a pulled row that fails the same validation again is dropped, counted and still deleted from the host, so one bad row cannot block the box; (5) a year outside 1900..next year is left off the Inbox row, not rejected; (6) Reports show the visitor's words as plain text and their links only when http(s), and Done / Dismiss never touch a song or artist (every change is the curator's own, through the existing writers); (7) the publish gate stamp lasts 60 minutes and code deploys are not gated (a code deploy cannot touch the table); (8) `SUGGESTIONS_ENABLED` is off by default and the launcher does not set it, so a local run never exposes the form by accident; with it on the server refuses to start without the Turnstile keys and a 32+ character signing secret; (9) the Suggest page without a target offers only "A song to add"; with a target, that target's two kinds. **Not stopped:** deleting the whole hosted database by hand removes the waiting suggestions (written in `PUBLISH_SNAPSHOT.md`).
- **2026-12-14 - Country review queue: author's calls (curator may overrule).** (1) **Picking a country ticks the row in every tier** (the design said it for None only), because the select is the curator's explicit action; only Exact rows start ticked. (2) **The rail count is the sum of all five tiers** (everything still unconfirmed). (3) A blank-string item country falls back to the proposal and a padded name is trimmed; a name must still be on the standard list. (4) A Bandcamp or Wikidata `EXACT_ID`-style proposal that is not MusicBrainz/Wikidata-exact is Likely, never Exact. (5) **Known loose end:** one stored country is the hand-typed `USA` (not a standard name; it has a country, so it is not listed here); fix it in the artist workbench or in the atlas task.
- **2026-12-10 - Explore > Data Phase 3 (Sound Shape): author's calls (curator may overrule).** (1) **The axis is the data's own range, never clamped** (the template clamps to 55-225 BPM and -30 to -3 LUFS; the live data runs 58-273 BPM; your 2026-11-22 ruling was no clipping); ticks come from `axisFor` (a "nice" step so there are at most 8 ticks). (2) **The Browse link filters by the group only (genre -> `parent_genres`, vocal style -> `vocal_style`) for BOTH measures**, with a note that Browse also lists songs without a measured speed or loudness; the spec said to omit the link for LUFS, but the link never filtered by the measure, so omitting it would have removed a useful link for no honesty gain. (3) **Lane counts:** Genre = the 7 largest, Vocal style = the 6 largest (never more than the 7 palette colours), each needing 10 measured songs; the genre `other` is NOT excluded (the spec forbids hard-coded genre names; it is not in the top 7 today). The captions say "the N largest" and count the measured songs left out, because the first draft said every genre over the floor had a lane, which was untrue (reggae, electronic and spoken-word have 24 to 28 songs and no lane). (4) **A song with several vocal styles is one dot in each of its lanes** (dots > songs; the caption says so, in songs not tags). (5) **Dots move with CSS transitions on `transform` and a mount keyframe, not per-frame React renders** (about 1,300 dots for Genre, about 2,100 for Vocal style); a second occurrence flies out of the song's first dot; dots are drawn in a stable song-id order because React moving a DOM node cancels its CSS transition. A canvas version stays the fallback if a phone janks. (6) **One transparent overlay takes every pointer event** (nearest dot within 8 px, else the lane), the same pattern as Over Time's stream chart; touch gets no tooltip and a tap opens the lane. (7) **Below 560 px the lens shows its table** (Group, Songs, Median, Middle half), consistent with Phase 2 (the spec's "reduced-label chart on phones" is not built). (8) **The Sound card's miniature is four genre lanes of Speed dots drawn as one path per lane** (4 elements, not about 1,000). (9) The drawer lists a lane's songs sorted by the measure, highest first.
- **2026-12-13 - Geography, World and Artists lenses: curator's decisions.** (1) Only curator-confirmed countries are ever shown publicly; no public stance, no scene tags (so `vegan_stance` stays hidden and `artist_enrichment_proposals` stays private). (2) A bulk country-review queue is wanted (it is the prerequisite). (3) The Geography and Artists lenses and the World tab are a post-release option with "Coming soon" cards, but may be built ahead of the data; the stance alluvial, stance colouring and scene colouring are dropped from the Artists lens. (4) Order: Theme Arcs, then Phase 7, then the freeze; the country work is not on the launch path.
- **2026-12-13 - Explore > Data Phase 6a: author's calls (curator may overrule).** Curator's own choices: Phase 6 is split into 6a Holding the Mic first and 6b Theme Arcs later; a drawer instead of example-song chips. Mine: (1) the voice list and order come from perspective counts, so they are identical for all three comparisons (Vocal delivery is limited to songs with audio, which would otherwise reshuffle the rows); (2) orange means the Punchcard's lift rule (>= 1.35 and >= 5 songs), not the template's absolute 40%, because Outrage is in about 65% of songs and would make every row orange; (3) the dots are the seven commonest traits (five at first, raised after the curator's smoke) among the shown voices, not a fixed list; (4) typical sound is the median of the voice's audio songs, shown only from 10 such songs; (5) voices under 10 songs are a count chip with a drawer, never a row; (6) `emo` joins the Punchcard `DIMENSIONS` but not the Build-your-own menu, so the Punchcard stays as smoked; (7) a plain HTML grid, not SVG, so text wraps and the phone form is a card layout; (8) Animal Revolutionary (10 songs) has no description line because only six voices have written copy.
- **2026-12-13 - Explore > Data Phase 6b: author's calls (curator may overrule).** Curator's own choices: drop the template's "Most frequent" toggle; Themes | Moral arguments is the only switch. Mine: (1) a dot needs 15 songs and a pair 5 shared songs, so nothing is drawn from a handful of songs; (2) an arc is drawn at rest only when it stands out by the Punchcard's rule (>= 1.35 and >= 5 songs, integer arithmetic), because the biggest ideas overlap with everything about as often as chance and would otherwise draw a hairball (the Themes caption says so); (3) hover, focus or selection reveals every 5+ partner, and a partner that is about or below chance is dashed and worded honestly ("less often than chance"); (4) the "stands alone" sentence appears only when the top share among ideas of 25+ songs is at least 15% (Human Health & Wellness, 22%); (5) each dot is also a focusable button group so the keyboard reaches the chart; (6) below 720 px the pairs table replaces the picture (phone-first), with the table's cell padding tightened so it fits 340 px; (7) labels are rotated 70 degrees and shown IN FULL (after the curator's smoke the 20-character cut was dropped; the chart box grows with the longest label and the left margin widens if the first label would run off the edge), family headings wrap to two lines; (8) a Moral arguments dot uses one colour, Themes dots take their family's colour.
  The chart box was raised from 430 to 445 px after the reviewer's note proved true in the browser (rotated label starts were clipped). Curator's smoke follow-ups (done): x-axis labels shown in full, and the dashed-blue key now reads "shares 5+ songs, but under 1.35× chance (not a standout)" (the curator suggested "about even chance or less"; a 1.1x-1.34x partner is above chance, so the exact bar is stated instead).
- **2026-12-13 - Explore > Data Phase 5: author's calls (curator may overrule).** (1) SVG plus the existing dot-flight kit, not a canvas. (2) A click inside an unselected ring selects it (the fresh reviewer measured that dots cover 75-95% of a ring, so a plain dot-opens-song rule left almost no way to select); a click on a dot of the selected ring opens that song's page (with Back to Data) - the spec said a dot click opens the song at once. (3) The Highlight pills come from the data (commonest genres, attitudes and moods), so a catalogue change moves them with no code edit. (4) Counts are printed under 10 songs and percentages from 10. (5) Below 760 px the bubble list replaces the picture. (6) The largest bubble is selected by default; changing Show resets the selection and closes the drawer. (7) A label that fits nowhere is left to the tooltip and Table. (8) The payload is unchanged (the Phase 7 leftovers stay for Phase 7).
- **2026-12-13 - Explore > Data Phase 4: author's calls (curator may overrule).** (1) If more than six decades pass the floor of 10, the six with the most songs are kept and shown oldest to newest; real decades, never clamped. (2) Build your own starts on Genre (rows) x Themes (columns); the two selects exclude each other's choice. (3) The phone and Table forms are a list of pairs, not a wide matrix, and a `<=640px` rule shrinks every Data table's type and padding so the five columns fit a phone card without sideways scroll. (4) Row and column totals and "the average" are counted among songs carrying BOTH traits, so a row's number can differ between comparisons. (5) The payload fields `aud` and `coverage` stay until Phase 7. (6) The Browse link appears only where Browse can filter both traits (all twelve dimensions can). (7) Addition to the spec for honesty: the caption also says "Only the largest groups are drawn" when a dimension's maximum cut groups that passed the floor.
- **2026-12-10 - Explore > Data Phase 2: author's calls for the shared kit (curator may overrule).** (1) **`ChartFrame` is reused, not replaced by a new `LensTable`:** it gained `minChartWidth` (below that measured width the table replaces the chart and the Chart/Table button is hidden) and `table.onRow` (the first cell of each row becomes a real button), so the Table view stays the keyboard and screen-reader path on every lens. (2) **Era bins come from `meta.years`**, five-year bins, with everything before 1980 merged into one `≤1979` bin; **share mode drops any era with fewer than 10 songs and the caption names the eras it left out.** Decades are derived from the data; no decade, genre or code name is hard-coded in lens code. (3) **The lens has no slice bar** (it owns its own `trk` / `sty` / `era` / `foc` params, so the strip carries no query string between pages); **Arguments stays reachable** through the strip and an "Earlier view" text link on the landing until Phase 4 retires it. (4) **An out-of-range `era` falls back to the default** rather than clamping, and an unknown track falls back to Genres. (5) **An unmeasured width (0) draws nothing**, because the first frame has no real width; only a measured width under 560 switches to table form. This overrides the plan's Review Focus 5 wording ("width 0 shows the table form"), which contradicted the global rule that `isNarrow(0)` is false. (6) **In 100% share a click on the stream toggles the spotlight**; the era drawer opens from the era label strip, the View era songs button or a Table row. (7) **The Genre Browse note shows only when a code is chosen** (Browse matches catalogue genres, the lens includes audio-inferred genres). (8) **The song drawer and the tooltip are portalled to `body`** so no transformed or `contain`-ed ancestor can break their fixed positioning. (9) **Voices share mode normalises by tags**, so a song with several vocal styles counts once per style and the caption says so. (10) Retiring the old tab removed only code with no importer left; `LineChart` and `Legend` stay because the Stories decade-lines panel uses them, and `Toggle` stays because the Over Time lens uses it (Arguments has its own inline toggle markup).
- **2026-12-10 - Explore > Data sketchbook: curator's decision plus author's calls (curator may overrule).** (1) **Curator's choice:** on phones each lens is redrawn at the measured width (real-pixel text) and falls back to a simpler list/table where it cannot be legible; no horizontal scrolling. (2) **Author's calls:** the template is a geometry/look reference only (React + pure models + CSS transitions, not a port of its `innerHTML` code); `mode` is not in the payload; `aud` stays until the old Arguments tab goes; lens groupings and the three lab/companion animal ids live server-side in `services/datasetGroups.js` (a test fails if a target is ungrouped or an id is renamed); every lens gets a Table view and URL state; gzip added at app level because the payload is ~650 KB and the host's compression was not confirmed; `tempo_bpm` is an integer column, so BPM needs no rounding.
- **2026-12-09 - Hosting: Render, curator's decision, plus author's calls (curator may overrule).** (1) **Curator's choices:** host on Render (one Web Service plus Render Postgres, about US$13/month, roughly A$20, plus possible GST); launch on the free `onrender.com` address and move to a purchased domain later (candidate `theveganplaylist.org`); paid hosting is acceptable (see memory `no-paid-services-and-smoke-real-data`). Compared and set aside: Fly.io (more setup, a tunnel step on every snapshot), Railway, Neon, DigitalOcean, Hetzner. (2) **Author's calls:** one service serves the API and the built site (same origin, no CORS, no second deploy); **no free tier** for the live site (the free web service sleeps); CSP is an explicit allow-list (`i.scdn.co`, `img.youtube.com`, `www.youtube.com`, Google Fonts) plus four lock-down directives and no `upgrade-insecure-requests`; `DB_SSL=private` (encrypted, certificate unchecked) for Render's private network; the frontend build installs dev dependencies because Render sets `NODE_ENV=production`; if Render's login cannot create the restricted role, the fallback blanks the curator's private note columns in the snapshot and `verifySnapshot.js` checks they are empty. Render's list prices were read from its own pages on 2026-12-09; the pages do not mention Australian GST.
- **2026-12-09 - Filters and dashboard: curator's decisions, plus author's calls (curator may overrule).** (1) **Curator's choices:** descriptions move from under the sections to hover on every heading and option; lyric-metadata names become clearer; the Lyrics & sound and Availability group labels go; the dashboard becomes a health check (Spotify check first) plus a quick status per area (songs, artists, leads, playlists, data quality), with tools one click away. (2) **Author's calls:** the renames are made at the source, so the song page and About > Reference change too (one name everywhere); Available on and Analysis merge into one **Show only** group; area-card contents are a first guess; the Playlists card is thin by design (the public playlists table is empty); **the Data quality card uses only cheap counts** (broken video, genre conflicts, sample approval, check links, junk lyrics) and leaves out the duplicate scan and Spotify validation so the page stays fast; its headline is "OK" or the sum of those counts. (3) **`InfoTip` gained `block` and `focusable`**: option tooltips wrap the whole row and the checkbox keeps the one tab stop. (4) **The overview route gets enrichment counts by injection** (`overview(db, {enrichmentCounts})` from `routes/admin.js`), because only that file may name `artistEnrichment` (test-enforced). (5) `.filter-note` CSS stays because `GenreFilterTree` still uses it.
- **2026-12-06 - Live-site model and submissions: curator's decisions.** (1) **The hosted site is a read-only snapshot:** the admin, analysis pipeline, Spotify push and lyrics stay on the curator's PC; data reaches visitors only when the curator publishes a snapshot (public tables only, lyrics and private tables excluded), and code and written content (`about.md`, stories, codebook files) deploy through git. (2) **Launch read-only: live submissions are switched off at first (the Submit Song form is hidden or disabled on the hosted site).** (3) **Suggestions are a separate later project**, not part of Phase 5: one general suggestions table (new song, correction to a song, broken link, artist info, evidence of an artist's vegan stance), structured choices plus one short note and an evidence URL, a "Suggest a correction" link on song and artist pages, side-by-side review in the Inbox, applied only through the existing single writers; a local pull script (separate credential, the hosted role is insert-only) is the screening checkpoint and imports rows as inbox rows, never as songs. Claims about real artists never publish without an evidence link and the curator's check. (4) **Prompt-injection rule for the analysis pipeline (to put in the next handoff):** only an allow-list of fields (title, artist, album, year) may be passed to a model, as quoted data, control characters stripped and length-capped, output validated against the codebook; `submission_reason` and `lyrics_excerpt` never reach a model. (5) Open for the suggestions project: submitter email optional or dropped (privacy), a pending-row cap, a honeypot and a free bot check (Cloudflare Turnstile) instead of anything paid. Author's note: Parts B and C of the security plan do not depend on this; adding the suggestions table to the insert-only list later is one line.
- **2026-12-03 - Duplicate songs screen rejects instead of deleting: curator's call, plus author's calls (curator may overrule).** (1) **Curator's choice: the per-song action is Reject, not a permanent delete**, so nothing is destroyed (lyrics, analysis, videos and the Spotify id stay, and a Spotify pull cannot re-add the track). It reuses `staging.rejectSong` through `POST /api/admin/songs/:id/reject`. (2) **The scan now skips rejected songs** (`duplicates.loadSongs`), otherwise a rejected duplicate would be flagged forever; a group that already had a rejected member stops being flagged. (3) No song is pre-marked keep or remove (the old "Recommended to Keep" oldest-first rule is gone; groups are still listed oldest first). (4) Reject has no confirm and no undo button, **except for a Live song**: Reject unpublishes (`published=false, published_at=NULL`) and Re-include (`staging.includeSong`) sets only `status='included'`, so a live song needs a confirm, and the success message tells the curator to publish it again after Re-include (found by the final review; a rejected Pending song also comes back as Included, not Pending). An undo button would have to remember the earlier status and publish state. Songs are found again under Songs > All songs. (5) The Spotify Issues tab, in the same file, got the same table styling but **keeps its permanent delete and its confirm**. Spec `docs/superpowers/specs/2026-12-03-duplicate-detection-redesign-design.md`, plan `docs/superpowers/plans/2026-12-03-duplicate-detection-redesign.md`.
- **2026-11-27 - Band website and link actions: author's calls (curator may overrule).** (1) **The band website is an artist field** (`artists.website_url`, which already existed and is shown on the artist page), edited from the song's Links panel per credited artist, not a new song column: a band's site is about the band, not the song. (2) The three clear band sites in `songs.bandcamp_url` were moved to their artists; **jah-lyrics.com was not** (looks like a lyrics site). (3) "Already on the playlist" comes from the live, 60 s cached playlist read, because `playlist_added_at` is empty for about half of the songs that are on it; a failed or slow read leaves the Add button showing (a push is idempotent). (4) Search Bandcamp hides when any Bandcamp URL is set. (5) The old "Artist website on file" line was removed because the Website rows replace it.
- **2026-11-27 - Links panel on the standard: author's calls (curator may overrule).** (1) Applied as a pure look change: no route, data or behaviour change. (2) A Bandcamp "Search" link moved to the actions line so every row's Open cell is the same width and the inputs line up. (3) The "ours is ..." comparison text was dropped from Other platforms (the song title is already in the top bar); the found title and artist sit on a line under the row. (4) The dormant checkbox keeps its explanation as a tooltip, with a short visible label.
- **2026-11-27 - Admin video panel and UI standard: author's calls (curator may overrule).** (1) Curator chose from mockups: the **table with two radio columns** for videos, and **Listen in the top bar**. (2) **Listen is a small text link**, not a button (curator: it must not be obnoxious or large), placed in the existing "See song page" row. (3) It opens the video the audio analysis uses, because the curator listens while checking lyrics (the studio version). (4) The Show and Audio columns and header appear only when a song has 2+ videos. (5) The standard is documented once (`docs/ADMIN_UI.md`) with shared `.adm-list` classes; other panels adopt it when next touched, not in a sweeping restyle. (6) No embedded player now (a possible later upgrade).
- **2026-11-27 - Audio analysis video: author's calls (curator may overrule).** (1) **Approach A (curator's choice): a nullable pointer on the song**, `songs.audio_video_id`, NULL = the primary; chosen over a second flag on each video because the default needs no backfill and deleting the video falls back by itself (`ON DELETE SET NULL`). (2) Choosing the **primary** video clears the pointer, so a non-NULL value is always a deliberate override of a non-primary video. (3) `audio_video_set_at` is stamped on every change, including clearing, so the Broken video rail and the analysis project can tell the source changed. (4) The buttons show only when a song has 2+ videos. (5) Deleting the chosen video is not stamped (the FK does it); the analysis' resolved-video comparison covers that.
- **2026-11-26 - Platform links: author's calls (curator may overrule).** (1) **Apple matches are confirmed one by one by the curator (curator's choice, option 1)**: Apple's free search is a title + artist guess, so it is saved `proposed` and never shown publicly until confirmed; a wrong-version match (live, remaster) is the risk it guards. (2) **ISRC first:** Spotify supplies the ISRC and **Deezer is looked up by ISRC, which is exact**, so Deezer links are saved `confirmed` with no review; Apple's lookup API does not accept ISRC, which is why Apple needs the search. (3) **Odesli / song.link is closed** (its public API now returns `PUBLIC_API_ACCESS_DEPRECATED`), so one-call resolvers are off the table. (4) **No logos** (curator: not licensing them): plain small text buttons with the platform names. (5) **YouTube left out** (videos are already shown). (6) The run covers `included` songs with a Spotify id (not only published ones, so links are ready when a song is published); a Spotify ISRC failure skips only the Deezer step. (7) Inserts are `ON CONFLICT DO NOTHING`, so a confirmed or rejected row is never replaced by a re-run. (8) Nothing logs or rethrows a URL or a fetch error's message. (9) `listProposed` was not built (YAGNI): `counts()` plus the `check-links` queue serve.
- **2026-11-26 - Reject draft transcript: author's calls (curator may overrule).** The analysis table is read-only here, so a rejection is a timestamp on `songs` (`transcript_rejected_at`, migration 027, numbered after 026 which the enrichment branch owns), not a status change or a delete. It hides the draft until the analysis writes a newer transcript, so a re-run is not silently swallowed. The song stays in Needs lyrics (it still has no real lyrics). No restore button yet (YAGNI); the API supports `rejected: false`.
- **2026-11-26 - Check transcripts confidence: author's calls (curator may overrule).** (1) **Tier first, then score**, not score alone: the tiers' score bands do not overlap (HIGH 82-99, MEDIUM 55-79, LOW 20-49, UNINTELLIGIBLE 0-25), and 91 older spoken-word rows have no score (77 of them HIGH), so `confidence_score DESC NULLS LAST` would sink clean HIGH drafts below every scored LOW. An unscored row is placed by its tier's midpoint (HIGH 90, MEDIUM 67, LOW 35, UNINTELLIGIBLE 10), used only for ordering and never shown. (2) **UNINTELLIGIBLE drafts are in "All"** (curator-approved): they were hidden by the old `status = 'OK'` test, nothing is silently hidden now. (3) **The UI defaults to best-first; the API default is unchanged** (no `sort` = by song id), so nothing else that reads the queue changes order. (4) `sort` and `tier` are valid only for `check-transcripts` (otherwise `BAD_QUEUE`, route 400). (5) Language suggestions stay OK-only: an unintelligible transcript's detected languages are not trusted. (6) `song_audio_transcripts` has one row per song (PK `song_id`), so "newest row" is simply that row.
- **2026-11-22 - Data Arguments: author's calls (curator may overrule).** (1) The folded **Other** node is identified by its `other: true` flag, never by key; its key becomes `_other` when a real parent genre `other` is also a node, and `browseSelectionFor` skips a part by `other`, so Other (or a ribbon touching it) has no Browse link rather than a link that silently drops that part. (2) **Palette:** the six `--explore-cat-1..6` pass the dataviz validator with `--pairs all` (CVD 9.9, normal 18.3); six plus `--explore-not-coded` pass on adjacent pairs but fail `--pairs all` (grey against pink CVD 4.8, against steel blue normal 11.3); accepted because the grey is the direct-labelled Other node, placed beside its column neighbour with gaps, and nodes carry labels (no legend). No colours were invented. (3) The Themes link note reads "...carrying both themes anywhere on the song" (not "first-listed", which is wrong for theme pairs, where every theme counts). (4) Ribbons between the second and third columns are neutral grey (the first span is coloured by its source node); each node's ribbons attach in the order of the counterpart node's position to reduce crossings. (5) Advocacy action is coded on only ~38% of lyric-coded songs, so two presets rest on ~250 songs; captions state the denominator rather than hiding the presets. (6) Each field in the payload is the **first valid code after gating** (not a majority vote or a multi-value), for a one-node-per-song flow; theme pairs use all themes. (7) Phone width was verified only by emulation (a 380px-constrained container), not at a real 390px viewport; the curator should check it. (8) Browse ANDs individual codes within a dimension (confirmed in `analysis.facetSelectionClauses`), so a link can show more songs than the pinned count, and for a Genre pick Browse matches catalogue genres only so it can show fewer (the flow's genre includes audio-inferred genres); the UI says both. (9) The pin is cleared (not just ignored) on a preset change, and the slice query string is carried between Over time and Arguments but not to Stories. (10) A node outside the whole-catalogue top six in a slice borrows the next free colour slot (Over time folds such genres into grey Other instead); direct labels soften it and it is accepted. The genre preset's colour order is `genreRanking` over all songs, so Punk, Hardcore and the rest keep the same colours as Over time. (11) A flow needs at least `MIN_FLOW_N` (10, = `MIN_POINT_N`) songs carrying all three fields, else the card shows "Too few songs in this slice carry all three (N of them; at least 10 are needed)" with no chart and no sentence. (12) A real parent genre called Other beside the folded Other node is labelled "Other genre" (the folded one stays "Other"). Newest first.
- **2026-11-22 - Data stories: every figure is derived from the data (curator).** **Derived-values rule (curator, 2026-11-22): every figure in a story comes from the data, never typed by hand, so stories stay true as songs are added.** Enforced in `parseStory`: prose with a `%` or any digit outside a `{{token}}` (four-digit years and decades like 1980 / 1980s are allowed as scope labels) is `BAD_FORMAT`, a `@songs` caption may contain no digits (the card shows the year from the data), and `storiesLoad.test.js` loads every shipped story so a bad edit fails a test. **Known limits, not enforced:** the author's interpretive words (e.g. 'the growl had arrived', 'held its ground') and a caption's claim about a song's coding (e.g. 'shouted, with a chant') are authored; re-read them when the catalogue grows or a song is re-analysed. A later idea: tag a `@songs` row with the code it illustrates and verify it at load. Newest first.
- **2026-11-22 - Data stories: author's calls (curator may overrule).** (1) Story text lives in editable Markdown with `@block` lines and server-resolved `{{tokens}}` (curator rewrites prose; numbers stay true). (2) The slice bar shows only on Over time (a story is a fixed argument over the whole catalogue): routes `/explore/data/stories[/:slug]` sit outside `SliceLayout`. (3) A broken story is skipped in the index and errors on its own page rather than rendering with a raw `{{token}}`; `storiesLoad.test.js` loads every shipped story so a bad edit fails a test. (4) Colours follow the code (first appearance across the whole story, one palette of 7), so a code keeps its colour in every panel of a story. (5) Story 1 shows five codes in the lines panel (growl, shout, group chant, melodic, rap); song cards carry only id, title, artists, year, art and the curator's caption (no lyric summary). (6) Story 4 will be framed as the catalogue's growth, not the movement's. (7) Icons of Filth (song 152) was left out of story 1 because its album date (1976/77) looks like a data error for a band formed about 1981. Newest first.
- **2026-11-22 - Explore > Data: one combined genre, no provenance, no public toggle.** A song's parent genre is its catalogue genre, else the audio analysis' inferred parent genre, in a single field `g`. The page never says where a genre came from (curator: audio-inferred genres are checked; it is an admin detail, and they are proving better than other sources). Consequence: Browse matches catalogue genres only, so a Browse link from a genre-filtered slice can differ slightly from a chart's count; the link states no count. Colours follow the entity: a genre's palette slot comes from a fixed whole-catalogue order, never from its rank in the current slice.
Newest first. Each entry: date · decision · why.
- **2026-11-26 - Enrichment: Accept all never navigates (curator finding).** It shows what it accepted and, when the artist is finished, offers an explicit **Next artist →**; `Done with this artist` still moves on. Why: Accept all used to jump away, so the curator could not see what it had applied.
- **2026-11-26 - Duplicates are resolved by merge only.** There is no "mark as duplicate" state; a shared-id pair (the unique index on `artists.musicbrainz_id` already refuses the second) is resolved by merging one artist into the other. Why: a flag would leave two rows and every query still has to cope with both.
- **2026-11-26 - Merge: the keeper is the row with more songs by default and is swappable; the keeper's values win.** Order of the default: more songs, then more live songs, then the lower id. A blank keeper field is filled from the loser (with its source); differing values are listed in the preview and the keeper's stays; the loser's full row is in `artist_merges.loser_snapshot`. Merge is never automatic and never bulk: one click per pair, after a preview of that direction, and it refuses if either artist changed since (hash). Why: it is the only code that moves `song_artists`, so it must be explicit and recoverable by hand.
- **2026-11-26 - Merge known limit: the loser's Spotify artist id disappears with its row.** A future Spotify import of a song credited to that Spotify artist would create the artist again; the snapshot records the id for that case. Why: the keeper keeps its own Spotify id when it has one (an artist has one `spotify_id`), and a second one has nowhere to live.
- **2026-11-26 - Merge: the loser's enrichment review and proposal rows go by cascade, not snapshot.** Only `services/artistEnrichment.js` may touch those tables, and a merged-away artist's staged proposals have no use. Why: keeps the privacy test (one service names those tables) true.

- **2026-11-22 · Audio samples are hidden until the curator approves them, and the SERVER enforces it.** `songs.show_audio_samples` (NULL unreviewed, TRUE show, FALSE reviewed-hidden); sample details, types, the `audio_samples` filter membership and the reference counts are withheld unless TRUE, so the page never has to hide anything. Why: the samples include slaughterhouse sounds and sampled speech, and the curator wants to see each one first. The rail is **Needs sample approval** and the control sits in the workbench Audio panel. `setAudioSamples` returns the reassembled workbench like every other panel save.
- **2026-11-22 · A song's audio is its OK row with the latest `analyzed_at`.** A newer non-OK row (UNAVAILABLE / TOO_LONG / ERROR) never hides an older OK one; the admin Audio panel shows the status when no OK row exists. Why: a failed re-run must not make a good analysis vanish.
- **2026-11-22 · The card mood badge is the first-listed `musical_mood` label.** Replaces the hand-entered `custom_mood`. The About copy says so. Production is labelled "Production" on the site (a one-constant override of the codebook name "Sound").
- **2026-11-22 · "Similar sound" and the Explore colour swap moved into Step B.** Both read data Step B removes (the old `audio_embedding`, the old acoustic columns), so leaving them for Step C would have crashed the server at load. Step C keeps the map's points, labels and multi-value colours. Retired Sound URL keys (`sonic_energy`, ...) are simply not recognised: an old shared link opens the default browse.
- **2026-11-22 · Guard against the old names coming back.** `backend/test/legacyAudio.test.js` scans routes, services, utils and `frontend/src` for the retired identifiers and fails with file:line.
- **2026-11-22 · Genre choice: sources are named, never supplied; a curator-decided song leaves the conflict queue.** `chooseGenre` takes a source name and reads the genre on the server (artist genre, or the stored audio row for a model), so a client cannot write an arbitrary genre. Copying the artist's genre stamps the new `genre_source` value `spotify_artist` (distinct from `manual`, so provenance shows it was Spotify's). The **Genre conflicts** queue only holds songs whose `genre_source` is NULL: any stamped source (including `manual` from Keep) counts as decided, so Keep existing removes a song from the queue for good. Conflicts are judged by **parent** genre only (`other` is never a conflict), because subgenre disagreement is mostly noise; the pair filter lets the curator clear one kind at a time. Own-or-inherited rule for what "the genre the site shows" means is unchanged (`EFFECTIVE_GENRE_SQL`).
- **2026-11-21 · Audio-inferred genres reach `songs` only when the curator accepts them (Option B, agreed with the analysis project).** The analysis project reads `genre_hierarchy.json` as its exact output vocabulary and stores every inferred genre (`inferred_parent_genre`, `inferred_subgenre`, `inferred_secondary_genre`, `genre_confidence` HIGH|MEDIUM|LOW, `genre_rationale`) in its own new `song_audio_analysis` table; it never writes `songs.genre` (legacy or manual rows are never touched, and nothing is auto-filled for the ~298 songs with no genre). **Why:** `songs` is the curator-owned truth source and the analysis project is a writer of analysis tables only; unreviewed model output must not reach the public filter, map or cards. **Main-project work this implies (not built; wait for the analysis project's Phase 2 handoff - song_audio_analysis DDL, finalised V2.1 acoustic_codebook.json, 512D CLAP SIMILARITY update):** a workbench compare panel (existing genre vs inferred, curator picks a source), a genre-from-audio queue with a bulk accept for HIGH confidence, and on accept the main project writes `songs.genre`, `parent_genre` (via `getParentGenre`) and `genre_source` = `audio_gemini` / `audio_local_mir` (the model that inferred it, so provenance survives curator acceptance). **Open:** whether to persist `secondary_genre` on accept (there is no `songs` column; the analysis project asks only if we want one).
- **2026-11-20 · One genre hierarchy in `backend/data/genre_hierarchy.json`; `songs.genre_source` is stamped only by writers, never backfilled.** The hierarchy (17 parents, every subgenre under exactly one, test-enforced) is shared with the analysis project, which reads the same file. `folk punk` stays under `folk` (14 stored rows say so; the curator may move it to `punk`). Four parents were added (country, classical, world, spoken-word) so real genres stop filing under `other` / "Unclassified genre". Legacy `genre_source` is left NULL: `manual_override` is false on all 544 genre rows, so it cannot separate curator edits from Spotify imports, and a wrong label is worse than none. Rule for the audio pipeline: infer a song genre **only where `songs.genre` is empty**; never overwrite a legacy or `manual` genre. No CHECK constraint on the column, so the analysis project can add a source value without a migration here.

- **2026-10-14 (H band check follow-up) - artist match ignores `data_source`.** `quickCapture` and the legacy manual add match an existing artist by name regardless of `data_source` (prefer manual, then lowest id) so a band Band check flipped to Spotify is not duplicated; a capture for a name shared by two bands attaches to the first - accepted trade-off.
- **2026-10-14 (H band check) - decisions.** (1) **Migration 014** adds `artists.bandcamp_url` and `artists.musicbrainz_id` as the curator-confirmed per-source band
  identity (Spotify reuses `artists.spotify_id`); nothing is guessed from a name match. (2) A Spotify identity can be **replaced, never cleared**, and `spotify_url` is
  written with the id (+ `data_source='spotify'`, which `artists_source_check` requires); a taken id is `CONFLICT`. (3) **Any failed source aborts an add** - no degraded
  manual rows built from a partial read. (4) `staging.insertManualCandidate` dedupes with `merge.keyOf` (Unicode-aware; `normalizeName` drops non-ASCII letters), required
  lazily to avoid a circular require. (5) **Bandcamp is read via the page's embedded JSON-LD** (scraping accepted: no free API); markup changes surface as a coded
  `UNREADABLE` error and failures are isolated per source, so the other sources still show. MusicBrainz is paced (~1.1s/request) and its recording count was dropped.

- **2026-10-13 (G junk lyrics, follow-up 2) - cleared lyrics hide the analysis; lyric-based similarity follows the map's rule.** A song whose lyrics were
  CLEARED (a blank `song_lyrics` row) but still carries an analysis has that analysis hidden everywhere (`NOT_JUNK` now also matches `btrim(lyrics) = ''`):
  36 live songs today. Real lyrics later saved over a blank or flagged row stamp `analysis_stale_since` (the caller passes `wasBlank` to `recheck`), so the old pass
  stays hidden until re-analysed. A song with NO lyrics row at all is unaffected (0 such songs have analysis). **"Similar message"** (lyric embedding) now
  requires the neighbours AND the song itself to pass the same `ELIGIBLE` test as the map (real lyrics + visible analysis); the audio-based **"Similar sound"**
  tab is deliberately unaffected. Out-of-band real lyrics written onto a blank row by another tool do not stamp the stale clock (scan cannot see the prior blank).
  Migrations 012/013 are already applied to the one dev DB; they only matter for a future deployed copy (Phase 5). Backend **303/303** serial.
- **2026-10-13 (G junk lyrics, curator follow-ups) - the Explore map shows only songs with real lyrics AND a sound analysis; flawed analysis stays hidden until re-analysed.**
  `explore.mapRows` now requires `analysis.hasRealLyricsExists('s')` (non-blank, unflagged lyrics) AND `hasAnalysisExists('s')`: 608 of 1,331 live songs
  are plotted (was ~640). **Stricter than "hidden while flagged":** when REAL lyrics replace flagged junk, `song_lyrics.analysis_stale_since` is stamped and
  every analysis pass older than it stays hidden (public site AND map) until the analysis project writes a newer pass (`NOT_JUNK` is row-level, so a new pass
  is picked up automatically). **Not junk** (a false positive) lifts the hiding immediately - no stamp. Migration **013** adds `analysis_stale_since` and
  `junk_dismissed_md5` (a dismissal now covers the exact text confirmed; if the text changes out-of-band, `scan` re-checks it). Deferred minors fixed:
  Analysis panel explains a hidden analysis; workbench banner has busy/error state and a **Clear lyrics** button; Clear also resets `lyrics_status`/`lyrics_url`
  (shared `junkLyricsActions.js`); `listJunk` pages (`limit`/`offset`, UI Prev/Next). **Still open:** lyric *embeddings* ("Similar message" tab) built from
  junk text are not hidden (the curator asked about the map only). Backend **300/300** serial; lint 0 errors; build clean; `/explore` loads clean in a browser.
- **2026-10-13 (G junk lyrics, review fix) - a cleared row KEEPS its flag.** The whole-branch review found that **Clear lyrics** (blank text ->
  `classify('')` = null) un-flagged the row and so brought the junk-derived analysis straight back on the public site. Now a blank row keeps
  `junk_kind`: `recheck` leaves it alone, `scan` skips blank rows, and the Junk queue / `listJunk` list only non-blank flagged rows - so a cleared
  song leaves the queue, sits in Needs lyrics, and its analysis stays hidden until **real lyrics are saved** (recheck then decides). Also fixed:
  the About page's `analysed_songs` bypassed the shared fragment (now `hasAnalysisExists`). **Deferred minors (not fixed):** workbench Analysis panel
  says "Not yet analysed" for a flagged-but-analysed song; workbench "Not junk" has no busy/error state; the workbench banner has no Clear button
  (use the textarea); a dismissed row overwritten outside `saveLyrics` is never re-checked (scan skips dismissed); Clear leaves `lyrics_status`/`lyrics_url`/
  `lyrics_source` pointing at the scraped page; `listJunk` has no paging (~217 rows). **Open for the curator:** lyric *embeddings* and map coordinates
  built from junk text ("Similar message" tab, Explore thematic/holistic spaces) are NOT hidden - out of scope as specced; hiding the whole analysis row
  also hides the audio-derived Sound dimensions.
- **2026-10-13 (G junk lyrics) - flag on `song_lyrics`, conservative detector, hide-while-flagged, detect-and-confirm.** The flag lives on the lyrics
  row (not `songs`) because it describes that text and resets when the text changes; a dismissal also resets on any new text. The curator chose
  to **hide a flagged song's analysis publicly** (not just list it): done once in `LATEST_ANALYSIS`/`hasAnalysisExists` so every consumer inherits it
  (admin `needs-analysis` too, via `HAS_LYRICS_SQL`). Detector errs toward missing junk: a false positive hides analysis until **Not junk**.
  `scan` takes an optional `songIds` filter and tests MUST pass it. The workbench still reports `analysed: true` for a flagged song while its
  `analysis` object is null (hidden). Description-type junk is never auto-deleted; **Clear lyrics** is a per-row curator click.
- **2026-10-13 (dormant Spotify) - flag, not delete; own site leads.** The Spotify URL/`spotify_id` stay stored when a link goes dormant
  (the Spotify tools key on them; the curator may re-enable). The curator chose the artist's own site to be **first and primary** on the
  song page ("preferencing their own sites rather than spotify") and to show Bandcamp/SoundCloud links **even when Spotify is fine**.
  `bandcamp_url` holds a Bandcamp OR a website URL (existing admin label "Bandcamp / website URL"), so the page labels by host. A dormant
  song is excluded from compare's pushable list and from push (explicit: `notEligible` reason `spotify_dormant`).
- **2026-10-13 ("No video available") - the mark lives on `songs`, not `song_processing`, and is ignored once a video exists.** The song page
  must read it, and `song_processing` is curation-only state kept off the public path. A marked song that later gains a video is in
  neither video queue (both queues require no `youtube_videos` row) and the page plays the video, so nothing needs clearing. `setNoVideo`
  refuses to mark a song that already has a video. The `cover` option repeats the hero art further down the page; the curator chose to
  keep both options (`cover` / `hide`) knowingly.
- **2026-10-13 (sub-project F follow-up) - duplicate check, cache and tag semantics.** The curator's smoke showed the push list
  offering songs the playlist already carries as a *different Spotify track id*. **Possible duplicate** = same
  `staging.normalizeName` title + first artist as a playlist track with another id. `normalizeName` is reused deliberately (it is what
  the intake dedupe uses) even though it strips parentheticals and " - …" suffixes, which made 5 distinct curated pairs collide
  (Vox 2 / Vox 3, "X" / "X - Metal Version", …) — so a playlist track that is itself a **live** catalogue song never marks a
  look-alike as a duplicate (a pending/rejected owner still does, which is exactly the just-pulled New Ethic case). Duplicates leave
  the push list and the bulk push; a per-song push is refused with the match and offers **Add anyway** (`allowDuplicates`, explicit
  ids only, never bulk). **Compare** reads the playlist with a slim parallel read and caches it 60s; **push never uses the cache** (the
  live re-read is what makes it idempotent) and clears it; `?fresh=1` bypasses the read but writes the cache; a generation counter
  stops a read that began before a push re-caching the pre-push playlist (proven by a test that fails without it). The compare/push
  read fails fast (`RATE_LIMITED`, >30s Retry-After or 3 retries) rather than hanging the request and the push lock. **Origin tags:**
  "From Spotify" = `playlist_added_by='playlist-diff'` AND the pull's `status_notes` (staging "Add candidates" shares the first but not
  the note); "From submit form" = the no-match note, or an *approved* submission pointing at a song **created after the submission**
  (an older song a submission merely resolved to is not tagged). Cost if wrong: a rare false negative/positive on the duplicate
  check — the curator can still push by hand or "Add anyway".
- **2026-10-13 (sub-project F) - Spotify sync design.** Curator decisions: push is **click-only** (never automatic on publish),
  **add-only** (rejected/unpublished songs still on the playlist are only reported), and the refresh token lives in a **gitignored
  file**, not the DB. **Auth router is separate from `admin.js`** because `admin.js` applies `X-Admin-Password` to every route and
  Spotify's redirect cannot send it; the callback is guarded by a single-use 10-minute `state` issued by the authed `/start`.
  **Writes use a direct `POST /v1/playlists/{id}/items`**, not `spotify-web-api-node`'s `addTracksToPlaylist`: Spotify's February/March
  2026 dev-mode changes reportedly 403 the old `/tracks` path (reads verified on both; the write path was verified live by the
  curator's push). **The playlist is owned by another Spotify user**; the curator signs in as a collaborator. Controller rulings: REAUTH only
  for `invalid_grant` on a *refresh* (the brief's code and tests contradicted); the card's Confirm sends the confirmed `songIds`, not
  `{}`; a `BUSY` code from the one-push-at-a-time guard maps to 409; **a Critical found at the final review** — the Pull button
  500'd because `adminFetch` sends no body for a body-less POST and Express 5 leaves `req.body` undefined while the existing route
  destructures it — was fixed on the client (`body: {}`) with the route left unchanged; a missing Reconnect after a revoked token
  (the card hid Connect whenever the token *file* existed) was fixed. **Deferred (ruled):** re-deriving `spotify_id` when a Spotify URL
  is edited (outside F's scope; see Next Tasks).
- **2026-10-13 - dev-server hazard: Vite can serve a stale transform of a subagent-edited file.** `LinksPanel.jsx` was edited to add
  `useEffect` to its React import; the already-running dev server kept serving a version declaring only `useState` while the body
  called `useEffect`, so opening any song in the workbench blanked the page (`ReferenceError: useEffect is not defined`). The source
  was right and lint/build were green. `touch` the file (or restart Vite) and load the page before declaring a frontend change ready;
  tell the curator to hard-refresh. Recorded in memory too.

- **2026-10-12 (sub-project E) - no paid search provider; lyric search is link-building only.** The curator rejected a
  Brave Search API subscription (no free tier for new accounts; Google Programmable Search is closed to new
  customers). Part 1 is therefore a pure frontend module (`utils/lyricsSearchUrls.js`): one Google query ORing
  `site:` terms over the editable `LYRIC_SITES` list, plus per-site links. No key, no backend route, no fetched
  results, no result preview. Opening a site link marks its avenue in `lyrics_tried` **add-only** (unticking stays
  with the Avenues checkboxes) rather than the spec's tick-per-site. The artist used is `wb.artists[0]` (the
  workbench orders by name), not the lowest `song_artists.id` the spec named.
- **2026-10-12 (sub-project E, curator smoke) - the first "search all lyric sites" returned nothing for an obscure song.** The query required the quoted title AND quoted artist on one of nine named sites; for "No Torture" by Decontrol Google found no documents. Fix: the primary button is now **Search the web for lyrics** (unrestricted `"title" artist lyrics`; artist no longer quoted), **Listed lyric sites only** is the secondary, per-site buttons stay, and a YouTube link joined them. The old Google/Genius/Bandcamp/YouTube quick-link row was removed as duplicate (curator prefers less UI). The restricted search can still legitimately return nothing; that is why it is secondary.
- **2026-10-12 (sub-project E) - the lyric shelves.** The `awaiting-community` queue key is **retired** (it now throws
  `BAD_QUEUE`; a stale `?queue=awaiting-community` link falls back to the default queue). `to-transcribe`
  (`needs_transcription`) and `lyrics-on-hold` (`awaiting_community` + `listened_unclear`) both require status
  pending/included **and no lyrics**; `to-process` and `needs-lyrics` exclude shelved songs. A song is "shelved"
  only while it has a lyric park reason AND no lyrics (`SHELVED_SQL`, NULL-safe via `COALESCE` for songs with no
  `song_processing` row - the plan's first draft dropped every unparked pending song, caught by the implementer's
  tests). `saveLyrics` with non-empty lyrics sets `lyrics_status='found'` (unless passed), clears the park reason, and
  labels a prior `needs_transcription` song's `lyrics_source` "Transcribed by curator" unless a source was passed.
  These are sequential statements, not one transaction (single-curator admin, each idempotent) - a deliberate
  deviation from the spec's "same transaction".
- **2026-10-12 (sub-project E) - `songs.lyrics_source` vocabulary.** The column defaults to `'other'` (not NULL), so the
  panel treats null/''/'other' as unset when suggesting a source from a pasted URL's hostname (truncated to the
  VARCHAR(50) limit). E now writes display names ("AZLyrics", hostnames, "Transcribed by curator") where
  `SongDetailPage` checks lowercase `'genius'`/`'bandcamp'`. No visible effect today: the page only uses the field
  when `lyrics_url` is set and nothing in the workbench sets it. Worth knowing before anyone wires `lyrics_url`.
- **2026-10-12 - workbench layout.** Public-page links sit on their own row under the title/artist; the Analysis
  panel moved from the right column to the left, under Lyrics (curator requests).

- **2026-10-01 (sub-project D) - the official YouTube Data API with a curator-owned key.** Chosen over scraping
  (ToS-fragile, breaks without warning) and a link-only improvement. Free quota is 10,000 units/day and a
  search here costs ~101, so ~99 searches a day — enough to work the 442-song no-video backlog in ~5 days.
  Real searches are never made by automated tests (`fetch` is injected).
- **2026-10-01 (sub-project D) - multi-select with a guessed-but-editable type; bulk add is all-or-nothing.**
  Type is guessed lyric → live → official (incl. "- Topic"/VEVO channels) → other; `fan-made` is never
  guessed. 1–10 items in one transaction through `addVideo` (so the one-primary invariant holds); a video
  the song already has, or repeated in the batch, is skipped, not an error; any invalid item rolls the batch
  back. Curator's call: option 3 (several at once).
- **2026-10-01 (sub-project D) - the key never leaves the server and is never logged.** The request URL
  contains it, so errors/logs carry only the HTTP status and Google's `reason`; the fetch error, its message
  and its `.cause` are dropped. Pinned by tests that fail if a leak is introduced (checked by mutation).
- **2026-10-01 (sub-project D) - search by the FIRST-listed artist, not every artist joined (deviates from the
  spec's `<artists> <title>`).** Found in the live smoke: a two-artist collaboration returned **zero** results
  for the joined query. The first artist is the lowest `song_artists.id` (the import keeps Spotify's
  primary-artist-first order). Only 80 of 1,333 live songs have more than one artist. Cost if wrong: lower
  recall where the second artist is what disambiguates. The workbench lists artists alphabetically, so the
  fallback "Search YouTube" link reuses the API's own query after a search rather than re-deriving it.
- **2026-10-01 (sub-project D) - a rejected/disabled key is its own error (`CONFIG`).** Without it a mistyped
  key or an un-enabled API read as "unavailable right now, try later" — the most likely first-run failure,
  and permanent until fixed. It now says to check `YOUTUBE_API_KEY` and that YouTube Data API v3 is enabled.
- **2026-10-01 (sub-project D) - the dead mock `POST /api/youtube/search` is deleted.** It returned
  placeholder results and nothing called it.

- **2026-10-01 (sub-project C) - catalogue matches stay IN the Inbox, badged, and Accept stays available on
  them.** The old count excluded matches, which made a submission nobody could see. I first hid Accept on
  matched rows (accepting an exact duplicate creates nothing), then reversed it after the final review: the
  submit-time match is a fuzzy **prefix** match, so "Free" links to a live "Freedom", and hiding Accept would
  have made a genuinely new song impossible to add. Accept now clears the match and bridges; staging's
  title|artist dedupe still resolves a true duplicate to the existing song, and the banner says so.
- **2026-10-01 (sub-project C) - accept is claim-first.** The row is flipped to `approved` BEFORE the song is
  bridged and reverted if the bridge fails or yields no song. The first version bridged then updated, so two
  tabs (or accept racing dismiss) could each create a pending song and only one would be linked.
- **2026-10-01 (sub-project C) - the submitter is told "already on the site" only for a LIVE match.** The
  existing-song check ignored `status`/`published`, so a match against a pending/rejected/unpublished song
  would have said "in our playlist" falsely. The match is still stored (`existing_song_id`) so the Inbox can
  flag it; when several songs match, the live one is preferred. Whitespace-only titles are now rejected and
  LIKE wildcards escaped (a `%` title used to match every song by the artist).
- **2026-10-01 (sub-project C) - spam: dismiss only.** No honeypot, no rate limit (YAGNI; 2 submissions in
  three months). Nothing is auto-classified, so a genuine submission can never be auto-dropped.
- **2026-10-01 (sub-project C) - the submissions-admin auth gap is closed by deletion, not by middleware.**
  Keeping `/api/submissions/admin*` and bolting auth on would have left two parallel moderation APIs.
- **2026-10-01 (sub-project C) - a plain `/submit` 400 for bad email/year.** The form already blocks both
  client-side (the browser's `type=email` check, a matching regex and a year range), so a real user doesn't
  reach the server with one; the 400 matters for API callers and for any gap between the form's rules and the
  table's CHECK constraints, which previously surfaced as an opaque 500.
- **2026-10-01 (sub-project C) - known gap, deliberately not fixed:** `staging.addSubmissionAsPending` can
  return `song_id: null` when a Spotify hit collides by title|artist with a catalogue song that has no
  `spotify_id`. `acceptSubmission` now reverts and errors (`NO_SONG`) instead of silently approving, so such a
  submission can only be dismissed. The root fix touches the Session-2.2 bridge and can't be tested offline.

- **2026-10-01 (analysis sync) - the Explore palette grew from 4 validated colours to 7, by search.**
  Vocals has 5 live codes (7 in the codebook) and the curator rejected collapsing its coding. The
  documented 8-hue palette cannot clear the `--pairs all` gates past 4 colours, so OKLCH was searched
  for well-separated sets; the chosen 7 pass every `validate_palette.js` gate in light and dark (worst
  CVD 9.5 vs target 8, worst normal-vision 18.3 vs floor 15, >= 3:1 contrast incl. the site canvas),
  and so does every prefix. Cost: the map's colours changed everywhere (they are not the skill's
  documented hues). Genre keeps its top-3 + Other split. Values and validator command are in
  `components.css`.
- **2026-10-01 (analysis sync) - `analysis.md` sound-dimension wording** now says the codes come from
  the full audio read alongside Spotify's audio measures and genre by fixed rules (the codebook
  thresholds use both), still "no AI model judgement".
- **2026-10-01 (analysis sync) - Tactics and Actions are ONE dimension, named "Actions & Advocacy"
  (definitive curator decision; the first draft of this entry said "Advocacy & Tactics").** The
  V2 taxonomy consolidated them; `taxonomy.json` keeps `tactics` as an exact mirror of `actions` only
  so legacy code that reads it does not break. The app no longer reads `tactics` anywhere (DB column,
  taxonomy list or hierarchy) and a stale `?tactics=` URL param is simply ignored. (Curator, via the
  analysis project.)
- **2026-10-01 (analysis sync) - `ABSENT` (clarity) is suppressed like the old absence codes.** The
  2026-07-22 decision to hide "nothing found" codes is carried over to the new codebook's
  `ABSENT` ("Absent / Incidental"); `focus_amount` no longer has any. Un-hiding is deleting a word
  from `metadataCodebook.SUPPRESSED`.
- **2026-10-01 (analysis sync) - taxonomy hierarchy is owned by the analysis project.** The app does
  not invent sub-dimensions/groups for themes and moral frames; they are requested at source (curator
  decision) and `taxonomy.json` is copied in, not hand-edited here.

- **2026-08-04 (triage 6) — a new endpoint rather than bending `/facets`.** `analysis.facetTree`
  keeps only codes whose count is > 0 and carries no per-term definition — right for a filter
  sidebar, wrong for a glossary, where a term no song carries is itself information. So the
  Reference page got its own read, `GET /api/analysis/codebook`, via a new
  `services/referenceCodebook.js` that composes the existing `metadataCodebook.js`/
  `acousticCodebook.js`/taxonomy rather than re-reading their JSON.
- **2026-08-04 (triage 6) — the AI-disclosure line is computed, not typed.** `{{codingModels}}` and
  `{{codingDate}}` render from each song's latest coding pass, because a hand-typed model name goes
  stale silently the moment the pipeline changes models — the exact failure the dating was meant to
  prevent.
- **2026-08-04 (triage 6) — the human/machine split is stated in that order, deliberately.** The
  codebooks were designed and iterated by a person over multiple rounds; the per-song coding is
  model-generated and **currently unchecked**, with human checking as possible future work. Both
  halves are the curator's own wording; the page says the human part first because it is what makes
  the machine part mean anything.
- **2026-08-04 (triage 6) — `react-markdown` added as a deliberate exception** to this project's
  avoid-a-dependency habit. That habit was formed against a *charting* library (the Explore
  scatter), where the hand-rolled replacement is drawing code fully under our control. A Markdown
  parser is a different problem: correctness-critical, thoroughly solved, and a hand-rolled subset
  fails by *silently* rendering a construct as literal text — the worst failure mode for a file the
  curator writes prose into. Added with `remark-gfm` only, no raw-HTML plugin, so HTML escaping
  stays on by default (load-bearing: the Markdown arrives over HTTP from a file on disk).
- **2026-08-04 (triage 6) — the content whitelist is a `Map`, not a plain object.** A plain-object
  lookup of the slug `constructor` returns a truthy inherited function that would then be used as a
  filename — a real prototype-pollution-shaped path, not a theoretical one. `routes/content.js`
  uses a `Map` instead, and a test asserts a `constructor`-shaped slug 404s rather than 500ing.
- **2026-08-04 (triage 6) — the Reference page's section headers carry no count badge** (curator
  ruling during the build). It had shown song counts for Themes but code counts for Lyric metadata
  and Sound — one visual affordance, two unrelated meanings. Per-term song counts already sit on
  every row, so the fix was to omit the `count` prop at every `FilterSection` call site on this page
  (which hides the badge at count 0) rather than modify `FilterSection` itself.
- **2026-08-04 (triage 6) — zero-count terms are listed, and their count renders as plain text, not
  a link.** A link to an empty result set is a dead end; the term itself (label + definition) still
  belongs on the page because the gap between the taxonomy's size and the coded corpus is
  information in its own right.

- **2026-08-04 (later the same day) — the Batch B smoke PASSED and produced one design call, whose
  fix required withdrawing a diagnosis I had already written into the docs.** The curator worked the
  checklist: **the tween, the narrow layout, zoom + the URL, and the dimmed-dot hover call all
  passed** — including the two questions the whole batch existed to answer, whether the tween shows
  which songs travel together (yes) and whether the capped bottom sheet covers the dots you just
  clicked (no). **The one call:** the sideways page scroll at narrow width is the wrong answer;
  the page should reflow and the map should handle its own space by **panning**, which it can since
  this batch. Merged as **`2acbe77`** (no-ff) after the fix.
  **THE DIAGNOSIS SHIPPED IN THE DOCS WAS WRONG, AND IT TOOK MEASURING TO SEE IT.** A reviewer had
  attributed the width floor to "a toolbar row that never wraps"; I recorded that in
  `PROJECT_STATE` and the smoke checklist without checking it. `.explore-toolbar` has carried
  `flex-wrap: wrap` since it was written. Probing the live page at 390/500/700/860/1000/1280/1440
  found the plot pinned at **exactly 800px at every one of them** — the real cause being a
  **ratchet**: `ResizeObserver` measures `.explore-plot`, JS writes that pixel width onto the
  canvas, and an **in-flow** canvas carrying an explicit width then floors its own container's
  intrinsic width. It could grow and never shrink, so the page held whatever width it had once had
  and scrolled below it. **Any canvas sized from its own container must be out of flow** — now
  fixed with `position: absolute` and a comment saying why.
  **That fix exposed an older bug underneath, which is the more useful finding.** With the floor
  gone, `.explore-page` collapsed to 765px inside a 1200px max-width. `.app-container` is a
  **column flex container**, so every page component is a flex item, and **`margin: 0 auto` on the
  cross axis switches off the default `align-items: stretch`** — the page had never filled its
  max-width in its life, and the canvas floor had been the only thing giving it a width. Fixed with
  `width: 100%`. **The other page components share that same pattern and may carry the same latent
  bug**; they look correct today only because their grid content fills the space. Recorded in the
  Watch-outs for the next time a page is touched, deliberately **not** swept blind at merge time.
  **Net effect the curator will see:** the page reflows at every width, no horizontal scroll from
  390px to 1440px, and the desktop map is **920px rather than 800px**. **Verified:** backend
  **165/165**, 27 frontend module tests, lint 0 errors, build clean, plus a **10/10** targeted
  regression pass over the things that CSS could plausibly have broken — canvas/plot alignment,
  hit-testing, zoom, Reset, control stacking, the narrow legend and the capped sheet.

- **2026-08-04 — Batch B built; two Puppeteer smoke FAILs turned out to be flaws in the check, not
  the app, and I proved it before touching either script or code.** The plan's own sample smoke
  script (17 checks) failed 2 reproducibly on first run: "Reset restores the fit view" and "view
  round-trips through a copied URL", both exact `canvas.toDataURL()` equality checks. Rather than
  weaken either check to green, I diagnosed both with disposable diagnostic scripts before deciding
  what to change. **Root cause 1 (affected both checks):** `topDotWidth`/`topDot` read the canvas
  back with `getImageData` to measure dot size and find a click target. Chromium quietly switches a
  canvas onto a different internal rendering path the first time it is read back that way, which
  very slightly changes anti-aliasing on every draw after that point — invisible to a person,
  fatal to byte-exact comparison against a snapshot taken *before* the first read. Fixed by moving
  those measurements onto disposable throwaway pages, so the pages whose snapshots need to match
  exactly are never read back with `getImageData`. That alone fixed "Reset restores the fit view"
  outright (Reset's target view is bit-identical to the initial fit view, so once the taint was
  removed the comparison held with zero tolerance needed). **Root cause 2 (the URL round-trip
  check only):** `formatView` deliberately rounds the pan to the nearest whole pixel and the zoom
  to 2 decimal places — the code's own comment says so ("nobody can see a hundredth of one"). I
  proved this by monkey-patching `CanvasRenderingContext2D.prototype.arc` before page load and
  diffing the actual draw calls: X coordinates matched exactly; every Y was off by precisely 0.5px.
  Hand-tracing three `zoomAtPoint` calls showed why — the live gesture lands at `ty = -617.5`,
  which the URL can only store as `-617`. That is the feature working exactly as designed and
  documented, so I did not touch the app; I changed the check from "the two canvases are
  byte-identical" to "the topmost dot's position matches within 1px", which is what the feature
  actually promises and is what a curator comparing two tabs by eye would judge it against. Smoke
  is genuinely 17/17 now, reproducibly (~5 repeat runs), not weakened. **Also confirmed:** the
  narrow-layout legend, screenshotted at 800px per the Task 5 review's carried-over request, wraps
  swatches into a labelled strip with text and counts intact rather than stacking one per line —
  the open question from that review is answered, no fix needed. Isolated-server hygiene: backend
  `:5001` needs `PORT=5001 node server.js` run **from inside `backend/`** — `dotenv.config()` has
  no explicit path, so run from the repo root it silently loads zero vars and every DB call 500s
  with a SASL error, which looks like a credentials problem but is a cwd problem. Backend
  **165/165** unchanged, lint 0, build clean; curator's `:5000`/`:5173` confirmed to survive by PID
  before and after. **Held for the curator's live smoke before merge.**

- **2026-08-02/03 — The B4 curator smoke PASSED, and its follow-ups exposed two of my own false premises.
  Batch A shipped; Batch B specced.** The curator worked the whole checklist: **§1–§3 and §6/§6.4 passed
  outright** — nav, routing, the map, all nine interaction checks, and all three song-page coverage cases.
  That is the first end-to-end human confirmation of B4. §4/§5 produced nine items, deliberately **split**:
  Batch A (cheap answers to built work) ships on this branch so it can merge, Batch B (new features that
  rewrite the canvas draw loop) becomes its own session. Spec:
  [`2026-08-02-B4-map-refinements-design.md`](./superpowers/specs/2026-08-02-B4-map-refinements-design.md).
  **Decisions:** **(1) Semantic dropped** from the map (`062b38f`) — implemented as a named `HIDDEN_SPACES`
  exception beside the data-driven discovery rather than by abandoning discovery, so a space the pipeline
  adds still appears free. The `space` URL param is now validated, because otherwise a link shared while
  Semantic existed would draw an empty plot with no chip lit, and this page's whole contract is that the
  view lives in the URL. **(2) Genre names every value but colours only three.**
  **THE 11-COLOUR PALETTE I SPECCED IS IMPOSSIBLE, AND I SPECCED IT WITHOUT CHECKING.** The curator asked
  for a palette covering every genre, hues or shades; I wrote it into an approved spec, then measured it
  against the `dataviz` validator at scatter rigor and found the worst normal-vision pair scores **19.3 at
  four colours (PASS), 9.8 at five, 7.8 at six, 7.1 at all eight documented hues** — against a floor of
  **15**, below which the skill's own wording is "hard to tell apart even with full color vision". At eight
  hues, magenta↔aqua measures CVD ΔE **1.6**. Shades are worse than hues, since a shade sits closer to its
  own base than any two hues do. **Four simultaneous categorical colours is a hard ceiling on a scatter.**
  The curator's actual objection was *visibility*, not colour count, so the fix moved channels: the legend
  **names every genre**, the top 3 keep their own colour, the rest are **named children of an "Other
  genres" group sharing slot 4**, and **every genre is individually spotlightable** — which reduces the
  plot to a legible two-colour scene and has no palette ceiling. "Other genres" takes slot 4 rather than
  the neutral, because "a smaller genre" and "no genre at all" are different claims. The literal `other`
  parent is relabelled **"Unclassified genre"** so it does not read as "Other" nested inside "Other
  genres". `GENRE_TOP_N` stays **3** — it now sets how many genres get a *colour*, not how many are
  *visible*. **(3) THE SECOND FALSE PREMISE: I reported genre as 59% uncoded on the map. It is 13.9%.**
  My scratch query read the raw `songs.genre` column; `mapRows` selects `genres.EFFECTIVE_GENRE_EXPR` (the
  B3 effective-genre fix, which falls back to artist genres and roughly doubles coverage). Real figures:
  metal 213 · hardcore 149 · punk 122 · a 67-song tail across nine genres · Not coded 89 = 640, with the
  top three carrying **75.6%**. No design changed — the palette ceiling is a property of colour, not of
  this data — but the "genre is mostly empty" reasoning is **withdrawn**, including the case it appeared
  to make for dropping Genre from the Colour by menu. Both corrections are dated in the spec rather than
  quietly edited away. **(4) Per-space descriptions** served from the backend (unknown spaces serve
  `null`), recorded as an explicit **exception** to the standing rule that definitional copy belongs on
  About pages — the curator asked for it directly, and it is not a precedent. **(5) Dots 3.2 → 4**;
  coverage line quietened to match the new space line.
  **The final whole-branch opus review verified every project invariant against the code** — `explore.js`
  read-only, the publish filter on all four read paths, `array_length(audio_embedding,1)=6`, no
  `song_lyrics`, `VALIDATED_CATS=4` with nothing reaching slot 5 — and traced the similarity maths clean.
  It found **2 Important**: a zero-result search dimmed **all 640 dots** (an empty match Set is truthy), and
  the `colour` param was unvalidated where `space` had just been fixed, rendering an all-grey map that
  reads as data loss. Both fixed in `d6fc20a` with five Minors, re-review-confirmed. The **17 Minor findings
  from Tasks 1–6 were triaged: all carry.**
  **Verified:** backend **165/165**; lint 0 errors; build clean. Read-only — no migrations, no writes to any
  analysis table. **Held for a much smaller second smoke (§7 only) before merge.**

- **2026-07-27 (third entry, same day) — B4 COMPLETED: Tasks 8–12 built while the curator was away from a
  computer. The similarity half, and a test that was passing for the wrong reason.** The map half had been
  deliberately held for the curator's smoke; they were away and asked for the next task to proceed. Judged
  low-risk and said so before starting: smoke findings would land on the map (wording, dot size, palette)
  while Tasks 8–12 are the song page and docs, so rework overlap is near-nil. **Shipped:** a similarity
  **registry** (`SIMILARITY`) — deliberately not discovery, because coordinates are interchangeable but each
  embedding needs a metric and a normalisation judgement code must not guess; **cosine** over the full
  768-dim `lyric_embedding`, matching candidates on the *target's own* dimensionality so a mixed-width
  column can never compare vectors of different lengths; **z-scored Euclidean** over the 6-dim
  `audio_embedding`; `similarFor` returning both tabs **and** the fallback in one response (so switching
  tabs costs no request); the **"More in this genre"** fallback; `GET /api/analysis/songs/:id/similar`
  (declared above `/song/:id`, with the `Number.isFinite` guard the acoustic session's one real defect
  taught); deletion of the old `/api/spotify/songs/:id/similar`, **half of which was dead** —
  `songs.energy` is NULL catalogue-wide so its audio branch never matched; the song page's `SimilarSongs`;
  and the deletion of `frontend/public/vector_space.json`.
  **THE PLAN'S OWN "SECOND MOST LIKELY DEFECT" WAS NOT ACTUALLY GUARDED.** The plan named "the sound tab
  silently becoming a danceability ranking" as the second most likely failure and asserted its fixtures
  were built so a missing z-score changes the ranking. **They were not.** As specified, the "near" song was
  closer under *both* metrics (raw 0.001 vs 0.25; z-scored 0.044 vs 0.377), so the test passed with the
  z-scoring deleted, and its comment described the effect backwards. Rebuilt from the measured live
  spreads (danceability sd **0.662**, acousticness sd **0.023** — the documented ~30×) so the ranking
  **flips** between metrics: 0.30 on the big-sd dimension vs 0.05 on the small-sd one is raw 0.30 > 0.05
  but z-scored 0.45 < 2.22. **Verified by temporarily deleting the z-score and confirming the test fails**,
  then restoring it. A test that cannot fail is not a guard, and this one protects the headline claim of a
  user-facing feature.
  **The measured decision point went the good way:** Task 8 Step 5 required stopping and reporting rather
  than silently building a cache if the cosine query medianed ≥500ms. Measured **224ms** over 5 runs on a
  real 768-dim song (240–260ms for a full two-tab `similarFor`), so **no cache was built** — that remains
  the curator's decision if it is ever needed.
  **A stale instruction was corrected rather than followed:** `B4_CURATOR_SMOKE.md` §0 told the curator to
  restart their `:5000` backend because it was "a plain `node server.js`". It is **nodemon** — proven by
  the route written minutes earlier already answering on `:5000`, and by the process tree (PID 70392 is a
  nodemon child; two nodemon instances, 20344/34528, are running against the repo). §0 now says no restart
  is needed. **Two other doc corrections:** the no-embedding population is **692** of 1,333, not the
  spec's 693; and the payload is ~393KB, not the §4.1 estimate of ~250KB (recorded earlier, applied here).
  **One data fact worth knowing before the smoke:** there is **no song with an audio embedding but no
  lyric embedding**, so the single-tab case only ever occurs as message-only. The sound-only branch is
  correct but unexercised by today's data.
  **Verified:** backend **162/162** (159 + 3 new); lint 0 errors (6 pre-existing warnings); build clean;
  isolated puppeteer smoke **15/15** on ports 5001/5199 with the curator's 5000/5173 left untouched and
  both isolated servers killed by PID — all three coverage cases render, the tab switch fires **0** network
  requests and genuinely changes the results, the map is unregressed and `/dashboard` still redirects.
  Read-only — no migrations, no writes to any analysis table. **Held for the curator's smoke before merge**,
  as every session since triage 1 has been.

- **2026-07-27 (later the same day) — B4 map half BUILT; two decisions the build forced, and one design
  error the process caught before it shipped.** The paused brainstorm was resumed and completed (four
  further decisions: **Explore absorbs the analytics dashboard** as a `Data` tab with the standalone
  Dashboard nav item retired and `/dashboard` redirecting; **toolbar-on-top layout** with the legend in a
  right rail; **a point click pins the song's card in that rail rather than navigating** — the curator's
  reasoning was that clicking through to the song page is a dead end that destroys the exploration you were
  doing, so the card carries the link instead; and **six recommendations per tab with no similarity score**,
  because a cosine value looks like a measurement a visitor can act on and is not one). Spec `491733c`,
  plan `3f479c7`; Tasks 1–7 of 12 executed subagent-driven with a per-task review gate, branch
  `session-B4-explore-map`.
  **THE PLAN'S PREMISE WAS WRONG ABOUT ONE DIMENSION, AND THE BUILD CAUGHT IT.** Task 5's implementer
  invoked the `dataviz` skill, then — instead of trusting the plan's claim that "the largest dimension has
  4 codes plus Not coded" — queried the live database and found **parent genre carries 13 values**
  (metal 357 · hardcore 239 · punk 202 · other 75 · blues 28 · folk 25 · reggae 25 · electronic 17 ·
  rock 11 · hip-hop 11 · pop 8 · soul 2 · jazz 2, plus 331 with no genre). The palette has five slots and
  the plan's own `colourScale` assigns with `cats[i % cats.length]`, so it would have **silently cycled** —
  rendering metal and blues in the same colour on a legend where metal is a third of the catalogue. This
  was my error in the spec, not the implementer's: §3 rejected the seven scalar components for exactly this
  reason (`tone` has 16 codes) and then included genre without checking it. **Curator chose to fold genre
  to its top 3 plus a single "Other genres" bucket** (rejecting both dropping Genre from the menu and
  shipping the cycling as a documented limitation) — 4 categorical entries plus the grey bucket, exactly the
  palette budget. Implemented server-side in `services/explore.js` (Task 4b, inserted): the literal `other`
  parent always folds and is excluded from the top-3 ranking, since `getParentGenre` returns it for anything
  unrecognised and a bucket called "other" beside one called "Other genres" is indefensible; `NOT_CODED`
  is deliberately **not** merged into it, because "no genre for this song" and "genre outside the top three"
  are different claims. The fold is computed **once** and the same closure passed to both the legend builder
  and the per-song code map — the invariant being protected is that a point can never carry a bucket its own
  legend does not explain.
  **The palette is `dataviz`-validated blue/yellow/magenta/green** — one of only **2 of 70** possible
  four-hue subsets clearing every hard gate in both light and dark under all-pairs testing. **One accepted
  shortfall, recorded because it is load-bearing:** in dark mode the green/yellow pair sits in the
  validator's WARN band for one form of colour blindness. That is safe **only because every legend swatch
  renders a text label beside it** — a future icon-only or label-optional legend would silently remove the
  compensating control. A second finding was fixed rather than accepted: the fifth palette slot was wired
  and reachable but validated only for four colours, guarded by nothing but a CSS comment; no fifth hue
  clears both modes, so the fallback now carries a `VALIDATED_CATS` constant and a `console.warn` naming the
  dimension and the overflowing code — chosen over dropping to four slots, which would have made the modulo
  reuse slot 1 and silently duplicate a colour instead.
  **Corrections to the spec, to be applied in Task 12:** the endpoint payload measures **~393KB**, not the
  §4.1 estimate of ~250KB (still one request, still far under the 1MB stop threshold that was set as a
  design condition, so no design change). Also verified and recorded: the two untracked screenshots in
  `docs/examples/` are **already-fixed issues, not new triage items** — the B3 theme-tree centring bug
  (fixed at `components.css:875`) and the filter-chip location (`FilterChips` now renders at the top of
  `.browse-results`, `SearchAndFilter.jsx:506`) — and the watch-out claiming `analytics/vegan-themes`
  reports 0 was **stale**: that route reads `analysis.themeCounts` and reflects the real coding.
  **Verified:** backend **159/159**; lint 0 errors (6 pre-existing warnings); build clean; every task
  per-task reviewed (0 Critical, 2 Important both fixed, 17 Minor carried to the final whole-branch review).
  Read-only — no migrations, no writes to any analysis table. **Held for the curator's smoke before Tasks
  8–12**, which touch the song page.

- **2026-07-27 — B4 is redesigned around the new `song_coordinates` table, and reads it through a
  publish-filtered API rather than a public static file. (Brainstorm paused mid-way; six decisions taken.)**
  The B4 brainstorm opened against the 2026-07-17 spec's premise — a 658-song
  `frontend/public/vector_space.json` with `themes`, `audio_2d` and `audio_3d`. **Read-only probing
  invalidated that premise twice in one session.** First, the working-tree JSON turned out to have a
  different shape (675 rows, `metadata` instead of `themes`, no audio coordinates) **and 9 song_ids appearing
  2–3 times with different coordinates**. Then, mid-session, the curator's analysis project **created
  `song_coordinates`** (664 rows, exactly one per song, eight `float8[]` columns — `semantic`/`thematic`/
  `audio`/`holistic` × 2D/3D — all 100% populated), which supersedes the file outright. Decisions (curator):
  **(1) Space discovery is data-driven** — the code reads whichever coordinate sets exist rather than
  hardcoding them, so a future space appears without a code change (the same "read whatever the pipeline
  holds" rule as the acoustic dimensions). Today that means four spaces. **(2) Read through the API, not the
  static file** — a read-only endpoint over `song_coordinates` joined to `songs` with
  `status='included' AND published=true`, and `vector_space.json` **deleted**. The file was a genuine
  publication-staging leak: of its 664 songs, **22 are `included`-but-unpublished and 2 are `pending`**, and
  being a static asset it bypassed the filter every API route enforces. Serving it through the API also makes
  an unpublish take effect immediately instead of waiting for a pipeline re-run. **(3) 2D now, 3D as its own
  follow-up session** — a hand-rolled canvas scatter over 640 points needs **no new frontend dependency**
  (the project carries only chart.js), where 3D would add ~150KB of WebGL plus raycast hit-testing and
  roughly double the surface to test. YAGNI. **(4) Colour-by is a curated low-cardinality menu** — the five
  acoustic dimensions (3–4 codes each), `focus_amount`, and parent genre, with the four absence codes drawn
  as neutral grey **"Not coded"** rather than given a palette colour (consistent with 2026-07-22's decision
  to hide them everywhere). Rejected: all seven scalar components with top-8 + "Other" bucketing — `tone`
  has 16 codes, so "Other" would swallow half the distribution and the legend would stop being a key.
  **This also retires a latent trap in the old spec:** "colour by sub-dimension" is unbuildable as written,
  because a song carries many theme codes across several sub-dimensions, so one colour per point would
  require the implementer to pick a "dominant" theme — a curatorial act. **(5) Spotlight = clickable legend
  + a song search box** — the legend you need anyway becomes the filter (multi-select, non-matching points
  dim), and the search box answers "where does THIS song sit?". Rejected: re-mounting the whole browse
  sidebar on the Explore page. **(6) "You might also like" becomes two tabs, message and sound** — cosine
  over the full 768-dim `lyric_embedding`, and distance over the 6D `audio_embedding`. The curator chose
  both over a single metric; kNN in the `holistic_3d` projection was rejected in favour of full-dimensional
  cosine (a UMAP projection is locally faithful but globally distorted). **(7) Songs with no embeddings get
  an honest genre fallback** — one panel labelled **"More in this genre"**, reusing the existing genre query
  minus its dead audio-feature clause and `RANDOM()`. This is not an edge case: **693 of 1,333 live songs
  (52%) have no embeddings**, and the map itself can only ever cover **640 of 1,333 (48%)**, so the page
  must state its coverage rather than implying it shows the catalogue. **Two build hazards recorded now
  because they are the most likely defects:** `song_embeddings.audio_embedding` holds **two incompatible
  shapes in one column** (664 rows at the new 6D, `updated_at` 2026-07-26; **1,041 rows still at the old
  1024D**, 2026-07-16), so every similarity query must constrain `array_length(audio_embedding,1)=6`; and
  the 6D dimensions are on **very different scales** (`danceability` sd 0.67 vs `acousticness` sd 0.02, a
  30× spread, and `danceability` reaches 4.93 — these are Librosa proxies, not Spotify's 0–1 features), so
  raw distance would be almost entirely danceability and the sound tab needs per-dimension standardisation.
  Noted for the pipeline, not blocking: `lyric_embedding` measures **768** dims, not the 384 the curator
  described, and there is **no `pgvector`** (only `plpgsql`), so similarity is either a multi-array `unnest`
  cosine in SQL or an in-memory Node computation — **not yet decided**. **The brainstorm was paused by the
  curator to save tokens** with five questions open (page layout, nav/copy, point interaction incl. canvas
  keyboard accessibility, result counts, and whether `docs/examples/`' two unopened screenshots are new
  triage items); it resumes as the **first task** next session from
  `.superpowers/sdd/b4-brainstorm-handoff.md`. No code, no spec, no smoke test — read-only discovery only.

- **2026-07-26 — Acoustic dimensions: the song page shows what the pipeline emits, but you can only filter
  by what the codebook knows.** The analysis pipeline added six audio-derived dimensions to
  `song_lyric_analysis` (`sonic_energy`, `emotional_mood`, `rhythmic_style`, `acoustic_type`,
  `vocal_delivery`, `tempo_bpm`) with a new curator artifact `backend/data/acoustic_codebook.json`
  (Librosa-derived; each component carries `component_name`, `description`, and codes with
  `label`/`definition`/`threshold`). Decisions (curator): **(1) Placement** — inside the existing
  "Style & tone" section, which splits into two labelled groups, **"In the lyrics"** and **"In the sound"**,
  separated by a hairline that only renders *between* two groups. Rejected: labelling only the sound half
  (asymmetric), and chips for the sound values (drops the dimension names, invents a second visual language
  inside one section). **(2) Short row labels** — Energy · Mood · Rhythm · Instruments · Vocals · Tempo —
  matching the terse lyrical headings rather than the codebook's long `component_name`s, which wrap to three
  lines in a grid cell; the full name is recovered in the hover tooltip as `"<Component name> — <definition>"`.
  **(3) Display is UNGATED, filter selections are GATED** — deliberately the **reverse** of the lyrical rule.
  The lyrical path drops any code absent from its codebook; here the page shows whatever the pipeline emitted
  (title-cased if unknown) because the curator asked to see it as-is, while `cleanSelection` still gates
  selections so a hand-typed URL cannot select an invented code. **Accepted consequence:** an off-codebook
  value would appear on the page but could not be filtered by. **(4) Filters mirror the scalar metadata
  filters** — one collapsible **"Sound"** group nesting five checkbox components, OR within a component and
  AND across, with exclude-self counts. Rejected: folding them into "Lyric metadata" (wrong name), and five
  new top-level groups (sidebar bloat). **(5) Tempo filters as a From/To BPM pair**, styled like Year range
  and nested as a sixth group. Rejected: invented tempo bands — the codebook gives example values, not
  thresholds, so boundaries would have been a curatorial act taken by the implementer. **(6) Renames**
  (public song page + sidebar only): "Key lyrics" → **"Lyric highlights"** (sentence case to match every other
  heading; plural because each stored passage renders as its own block), "Lyrical analysis" →
  **"Song analysis"**, "Has lyrics analysis" → **"Has song analysis"**. The admin Lyrics panel,
  `SongSubmissionForm` and `SubmissionsManager` keep their own wording. **(7) No new SQL join** — the acoustic
  columns live on the same latest-analysis row the scalar filters already join as `sca`, so the whole filter
  path reuses `joins.scalarAnalysis`. **(8) No `note` copy on the Sound sidebar group** — the curator has twice
  cut explanatory sidebar prose; the group titles carry the meaning.
  **THE DATA CHANGED MID-SESSION.** A pre-design read-only probe found the six columns **degenerate**: all 717
  rows carried one identical value per dimension (`MODERATE_BALANCED`, `BALANCED_NEUTRAL`,
  `DRIVING_STEADY_PULSE`, `ELECTRIC_AMPLIFIED`, `STANDARD_MELODIC_SINGING`, tempo 120) — schema defaults, with
  no source to derive from (Spotify audio features are 0/1,333 populated; `manual_audio_features` is empty).
  The curator chose to **build and ship it as-is, with no degenerate-data guard**, and that decision is why
  the ungated-display rule was taken. **They then ran the real derivation while the branch was being built**:
  a re-query found a full distribution over the same 692 analysed songs — sonic_energy 478/139/71/4,
  emotional_mood 270/253/106/63, rhythmic_style 264/226/202, acoustic_type 607/84/1, vocal_delivery
  463/124/105, tempo **45–235** (mean 123) — **every live value on-codebook**, so the title-case fallback
  never fires today. **No code changed as a result**; the spec carries dated corrections to §2, §6 and §7.
  **One reviewer-caught defect, not in the plan, fixed on branch (`192e4d9`):** a non-numeric `tempo_from` or
  `tempo_to` in a shared URL bound `NaN` to the `integer` column `tempo_bpm`, **500ing both `/search` and
  `/browse-facets`** (the sidebar then silently lost all its counts). This was a **new** crash class, not
  inherited — the analogous `year_from`/`year_to` path survives the same input only because
  `EXTRACT(YEAR …)` yields `numeric`, which accepts `NaN`. Now guarded with `Number.isFinite` plus a test.
  **One Important review finding was escalated to the curator rather than absorbed:** `acousticFacets`
  duplicated ~80% of `scalarFacets` — code my own plan had prescribed — and the curator chose to **extract the
  shared middle** (two private helpers, `countByCode` and `unpackConstraint`), rejecting both "accept it" and a
  merged configurable function. **A spec claim proved wrong post-build and was corrected rather than enforced:**
  §6 said there would be no admin display, but the workbench's `AnalysisPanel` reuses the same
  `LyricalAnalysis` component, so the sound group appears there too — kept, since the curator seeing the
  derivation while curating is a benefit. Verified: backend **151/151**; lint 0 errors; build clean; isolated
  live smoke (backend :5001 + Vite :5199, curator's :5000/:5173 untouched) **11/11**; final opus whole-branch
  review **0 Critical / 0 remaining Important / 6 Minor** → triage backlog. Read-only — no migrations, no
  pipeline changes, no writes to `song_lyric_analysis`. **The 6 Minors:** (1) `cleanSelection` doesn't
  de-duplicate repeated values (harmless in `= ANY`; matches `metadataCodebook`); (2) an unknown *component
  key* in `codeLabel` is indistinguishable from an unknown *code* — both title-case — so a caller typo would
  surface as title-cased output rather than an error; (3) the `[...cParams]` spread is now redundant at both
  `countByCode` call sites, and the two private helpers have only indirect test coverage; (4) the Tempo cell's
  tooltip omits the `"Tempo (BPM) — "` prefix the other five carry — left deliberately, since that prefix
  exists to recover what the short label drops and "Tempo" drops nothing; (5) the Style & tone description
  mentions sound even on the one live song that has none; (6) **pre-existing, worth a backlog entry:**
  `GET /api/analysis/song/:id` does not filter `status='included' AND published=true`, so an unpublished
  song's analysis is readable by id — it predates this work but now also serves acoustic data. Spec:
  `specs/2026-07-26-acoustic-dimensions-design.md`; plan: `plans/2026-07-26-acoustic-dimensions.md`.
  **CURATOR SMOKE (same day) — passed, two UI fixes (`d478521`), then merged.** (1) The tempo range's
  `From 45` / `To 235` placeholders clipped. The cause was **not** nesting — nested `FilterSection`s add no
  horizontal padding, and `From 45` is *shorter* than Year range's `From 1970`; both controls were always
  marginal at the 228px sidebar body with two inputs, a "to" separator and number-input spinner
  reservation, and Year merely clips to a still-plausible `From 19`. Fixed by rendering the **bare bounds**
  (`45` / `235`) plus `aria-label`s, since a bare number is not a usable accessible name. (2) The tempo
  chip looked "cut off": its ellipsis fallback rendered a single-ended range as `150–… BPM`, and U+2026
  reads as truncation. Fixed by spelling the three cases out — `150–235 BPM` / `From 150 BPM` /
  `Up to 235 BPM`. **The identical two patterns in the pre-existing Year range control were deliberately
  left alone** (out of scope; a two-line follow-up whenever wanted). **The curator's smoke also surfaced
  that the acoustic DERIVATION is unreliable** — 235 BPM coded `FREEFORM_ATMOSPHERIC` (internally
  contradictory), NOFX coded `SOFT_CALM_ACOUSTIC`, a folk song coded `EXPLOSIVE_HIGH_INTENSITY`, and
  `/song/5266` carrying a single theme apparently inferred from its title. Their working hypothesis is
  that the pipeline judges only the first ~30 seconds of each track. **This is a pipeline matter, not a
  display one:** the site reads whatever the latest pass holds, so a corrected re-run needs **no code
  change**, and the site is not deployed (Phase 5), so nothing wrong is publicly visible meanwhile.

- **2026-07-25 — Lyrical-analysis rework BUILT + merged (`47229bb`); the "In short" summary source was
  corrected to `lyric_summary`.** Executed the 2026-07-25 plan subagent-driven (8 commits from `11cdbf7`,
  branch `session-lyrical-analysis-layout`): the whole analysis surface reads each song's latest pass
  (`MAX(analyzed_at)` via `LATEST_ANALYSIS`; the three model constants deleted — no hard-coded model
  string remains), the song page codebook-gates thematic codes to match the browse filters, Option C
  layout, and the Audience→"Speaking to" / Targets→"Subjects" renames (the latter in `taxonomy.json`, so
  it reflects through browse + the future About page). Per-task reviewed clean; final opus whole-branch
  review **READY TO MERGE = YES** (0 Critical / 0 Important / **5 Minor**, all carried to the triage
  backlog — see below). **Curator correction during smoke:** the top summary is stored in
  `song_lyric_analysis.**lyric_summary**` (TEXT), NOT `explanation`. A read-only DB check confirmed
  `lyric_summary` is populated for **668/672 live songs** (all on the `gemini-3.5-flash-lite` latest
  pass) while `explanation` is empty for all — so the strip shipped blank. The spec/plan had specified
  `explanation`; fixed on-branch (`e25d300`): `getSongAnalysis` selects `lyric_summary` and exposes it as
  the API field **`summary`** (the misleading `explanation` key dropped; the frontend var was already
  `summary`), `hasContent` gates on the summary, tests moved to the `lyric_summary` column. Verified
  end-to-end against live data; curator re-smoked: **"In short" appears, layout respected and works.**
  Backend **131/131**; lint 0; build clean. Read-only — no migrations, no pipeline changes. **The 5
  Minors (backlog, none blocked merge):** (1) `hasCodesExists` / analytics `songs_with_themes` /
  `browse-facets` `coded_count` are latest-gated but NOT codebook-gated — a song whose latest codes are
  all off-codebook counts in a caption yet renders no chips (edge case; self-heals as the curator cleans
  codes). (2) `hasAnalysisExists` is any-row while the page needs the latest row to have content — under
  the one-complete-row-per-pass contract a content-less newer row would make the "Has analysis" toggle
  include a song the page 404s (documented assumption; a monitoring query is the proportionate follow-up,
  not code). (3) `LATEST_ANALYSIS` is a WHERE-less full-table `DISTINCT ON` re-materialised per join site
  (negligible at ~650 songs; revisit only if the table grows). (4) the two EXISTS helpers have no direct
  unit test; `metadataCodebook.js:19` `multi:` whitespace over-pad is cosmetic. (5) `LyricalAnalysis.jsx`'s
  empty-return is now partly dead (the route 404s first) — harmless defensive code. Spec:
  `specs/2026-07-25-lyrical-analysis-layout-design.md` (with a post-build correction note); plan:
  `plans/2026-07-25-lyrical-analysis-layout.md`.

- **2026-07-25 — Lyrical-analysis rework: the site follows each song's LATEST coding pass, and the song
  page renders Option C.** Brainstorm (spec `66a1b52`, plan `3b87553`) of the song-page analysis section.
  A read-only DB check reshaped it: the curator's newest pass **`gemini-3.5-flash-lite`** (rows dated
  through 2026-07-25) now carries **both** the 5 thematic code dimensions **and** per-code evidence
  (avg 44 chars, max 156) **and** all 7 scalar metadata components, over **672 live songs** — the highest
  coverage — and is the newest pass for **every** live song (no song regresses to an older scalar-only
  pass). It has **no `explanation`** prose (0 rows; the curator is generating summaries with the same
  model), and emits **~30 off-codebook thematic codes** (real concepts like `speciesism`/`total_liberation`,
  typos like `captisvity`, blank strings). Decisions (curator): **(1) dynamic "latest pass per song"
  across the WHOLE analysis surface** — song page, browse facets, `/search` filters, theme counts, and the
  admin `needs-analysis` queue all select the single newest `song_lyric_analysis` row (`DISTINCT ON
  (song_id) … ORDER BY analyzed_at DESC`, via a shared `LATEST_ANALYSIS` fragment). The two-tier
  `CODE_MODEL`/`SCALAR_MODEL`/`ANY_TIER_SQL` constants are **deleted** — after this, no hard-coded model
  string remains; selection is purely `MAX(analyzed_at)`. **Contract:** each pass must be written as one
  *complete* row per song, or a partial newer row would override a richer one (holds today). **(2) The song
  page codebook-gates thematic codes** the same way the filters do (drops unknown/typo/blank), so page and
  filters never disagree; the curator is fixing stray codes in the pipeline and will add real new concepts
  to `taxonomy.json` (they then surface on both surfaces automatically). **(3) The top summary comes from
  `explanation`, shown only when present** (hidden for all songs until the summary pass lands) — not
  auto-composed, not reused from the older gemma4 prose. **(4) Layout Option C** — conditional summary
  strip; two labelled sections side by side, **"Style & tone"** (metadata) / **"What it's about"**
  (thematic); a per-section **"Show quotes"** toggle (default hidden) placing each code's quote under its
  dimension (replaces the old page-bottom evidence block). **(5) Naming** — metadata **Audience → "Speaking
  to"** (in `metadataCodebook.js`); thematic **Targets → "Subjects"** (in `taxonomy.json`
  `hierarchy.targets.label`, was "Targets & Species", so it reflects through browse + About). Section title
  stays "What it's about." **Rejected:** a static-constant flip to gemini (curator wanted "latest =
  correct"); showing all model output (typos/blanks + page-vs-filter mismatch); a defensive latest-per-field
  read (can pair a summary with mismatched codes). Display-only: no migrations, no pipeline changes. Spec:
  `specs/2026-07-25-lyrical-analysis-layout-design.md`; plan: `plans/2026-07-25-lyrical-analysis-layout.md`.

- **2026-07-25 — Triage 5 curator smoke: key-lyrics highlights preserve line breaks (tight-verse
  model), and the two "Add" buttons name their source.** The curator's smoke of Triage 5 surfaced two
  workbench issues, both fixed on-branch. **(1) Button confusion:** there were two identical
  "+ Add selection" buttons — one in the Translation heading (reads the translation box), one in the
  Key-lyrics heading (reads the lyrics box). Selecting translation text and clicking the Key-lyrics
  button (the natural destination) reported "Select a passage in the lyrics box first." The feature
  worked; the labels were ambiguous. Fix: both buttons now sit together in the Key-lyrics heading,
  labelled **"+ Add from lyrics"** and **"+ Add from translation"**; the Translation field reverts to
  a plain labelled `AutoText` (so the `ariaLabel` prop added earlier is removed as dead). **(2) Line
  breaks:** `lyrics_highlights` was one TEXT column split on `\n` everywhere, so every newline meant
  "separate highlight" and the add button collapsed a multi-line selection to one line — destroying
  the verse shape on the song page. The curator chose the **tight-verse model** over a per-line one:
  a selected passage is ONE highlight that keeps its internal line breaks, and distinct highlights
  keep the gap between them. Implemented as a **two-level format** — passages separated in storage by a
  blank line (`\n\n`), a single `\n` a line break within a passage — with `white-space: pre-line`
  rendering on the song page and the workbench list. **One-time data reshape (curatorial column):**
  25 pre-existing songs whose separate single-line highlights were `\n`-delimited were converted
  `\n`→`\n\n` on the live DB so they still read as separate spaced highlights (rendering unchanged);
  the row already hand-formatted with blank lines (id 30, _Cows with Guns_) was guarded out and left
  intact. **Not** committed as a migration file — re-running it after tight-verse highlights exist
  would corrupt them, and the live dev DB is the truth source production dumps from, so the one-time
  apply is complete. **Data-handling note:** the curator had been smoke-testing between turns and had
  legitimately changed song 4691's highlights; an earlier repro-restore script targeted a stale
  session-start value, but the curator's later edits superseded it and their current content is intact
  (verified byte-restored). Verified: pure round-trip logic 6/6; headless render of a hand-formatted
  multi-line song (4 passages, breaks preserved) and a reshaped one (separate spaced highlights); a
  full-stack workbench add/remove of a 2-line selection stored with its break and byte-restored. Lint
  0 errors, build clean; backend highlight handling is format-agnostic (unchanged).

- **2026-07-23 — Triage 5: `songs.language` becomes a real `text[]`, and a translated highlight is just
  another flat entry.** Two curator requests were built together because they only matter on the
  non-English songs — of which the DB had exactly **3 live** (of 38 with any language), so converting now
  was cheap and gets steadily more expensive. Decisions: **(1) `text[]` via migration 009**, not a
  semicolon `TEXT` split at query time — the array keeps parsing in one place (`unnest`/`&&`) instead of
  in every consumer, and a separator typo can't silently mint a phantom language. The migration is
  idempotent (guarded `ALTER`, self-limiting typo fix) and folds in the **`Mouri`→`Māori`** correction;
  it was applied to the live dev DB during the build. **(2) Highlights stay a flat newline-joined list**
  — a translation selection is appended to the same `songs.lyrics_highlights` blob with no pairing and
  no per-line tag (rejected: paired original+translation, and tagged two-groups — both needed a storage
  change for a feature the curator described as "add the translated line too"). **No schema change** for
  that half. **(3) The workbench language control is chips + catalogue suggestions** (rejected: free text
  alone, which converges on nothing; a fixed dropdown, which needs a code edit per new language). A new
  read-only `GET /api/admin/languages` feeds the suggestions over **all** statuses, because the curator
  edits unpublished songs the public `/filter-options` can't see. **(4) The song page shows the
  language(s)** as a hero "Sung in" cell (only when set) and varies the Key-lyrics note for non-English
  songs. **Known imprecision the curator accepted:** the public payload can't tell an original-language
  highlight from a translated one, so the note asserts a translation is present whenever the song is
  non-English. **Two reviewer-caught defects, neither in the plan, fixed on branch:** the plan's
  `label=""` translation field would have shipped an input with no accessible name (fixed with an
  optional `ariaLabel` prop on `AutoText`, inert for its other 10 call sites); and the chip editor had a
  **data-loss save race** — `savePanel` replaces the whole workbench, so two edits computed from the same
  render lost one while "Saved" still showed. Fixed in two rounds: a promise-chain queue serialising the
  saves, then a **pending-counter guard** so an unrelated workbench replacement (another panel's save, or
  a top-bar action's `reload()`) can't clobber the optimistic list mid-flight. One narrow window (a
  `reload()` GET whose snapshot predates an already-completed save) is consciously left as the
  whole-object-replace limitation every workbench field shares. Verified: backend **130/130**; lint 0
  errors; build clean; puppeteer smoke of all four curator flows all-pass with songs 4691/4692/4693
  byte-restored; final opus whole-branch review **READY TO MERGE** (0 Critical / 0 Important / 5 deferred
  Minor), reviewer re-querying the live DB to confirm the migration lost nothing. Spec/plan:
  `specs/2026-07-23-triage-5-translation-highlights-and-multi-language-design.md`,
  `plans/2026-07-23-triage-5-translation-highlights-and-multi-language.md`.

- **2026-07-22 — Filter/analysis presentation: two shared primitives rather than more one-off markup,
  and the description text lives in the curator's own files.** The curator's 1a+1b smoke produced two UI
  complaints — only some sidebar sections expanded, and tooltips took about a second to appear. Both had
  the same root cause: no shared primitive. Every sidebar group built its own header (`GenreFilterTree`
  and `ThemeFacetTree` each had an `<h3>`, four groups were inline `<div>`s, only `ScalarFacetGroups`
  collapsed), and hover help was the native `title` attribute, whose ~1s delay is browser-controlled and
  unstylable. Decisions: (1) one **`FilterSection`** — collapsible header, selected-count badge,
  description revealed on expand — used by **all eight** top-level groups and, nested, by the five theme
  dimensions and seven metadata components, so those two families finally read as the same unit;
  (2) one **`InfoTip`** (~120ms hover, immediate on keyboard focus, Escape to dismiss) replacing every
  native `title`; (3) **descriptions
  are served by the API**, not hardcoded: component text from the codebook, and five new dimension
  descriptions **written into `taxonomy.json`** as `hierarchy.<dim>.description` after curator approval,
  keeping all vocabulary in the curator's artifacts; (4) **only Genre & style opens by default** — the
  sidebar starts compact; (5) the theme tree's inner `scrollable` box was **dropped** — with every
  dimension collapsible it nested a 200px scroll area inside the sidebar's own scroll (which triage 4
  had just restored); (6) the tooltip bubble renders **below its trigger with no flip logic** — flipping
  needs runtime measurement and a below-positioned bubble cannot collide with the viewport top.
  **Refined twice by the curator's smoke of this batch, ending with less UI than it started with.**
  Round 1: always-on descriptions under every expanded group read as clutter, so `FilterSection`
  split **`description`** (what the filter *is*) onto a heading "i" tooltip from **`note`** (how to
  *use* it — caveats, what the options mean) which stayed visible. Round 2: **the icons were clutter
  too** — so every "i" trigger was removed from both the sidebar and the song page, along with the
  song page's per-dimension colour **legends**. **Final state:** visible help is usage-only; the
  chips keep their sub-dimension colour on border and dot, so the colour coding survives without a
  key above each dimension; hover tooltips remain on attribute values and chips (they replaced the
  native `title`, and are not icons). **The definitional copy is still served by the API and is
  deliberately unused by these two surfaces — it is destined for the About pages** (triage 6), which
  is why Task 1's backend work was kept rather than reverted. Dead code was removed rather than left
  as unused branches: `InfoTip`'s icon mode and `label` prop, `.infotip-icon`/`.filter-section-head`/
  `.la-legend`/`.la-swatch`, and `legendFor`/`titleCase`.
  **Caught in the live check:** the bubble is nested inside its trigger, so inside the uppercase,
  letter-spaced `.la-attr-label` it rendered a whole sentence as shouting; it now resets
  `text-transform`/`letter-spacing`/weight/style. Song page also: emotions span the full attributes grid
  joined with `; ` (they were wrapping inside a 160px cell), and the five dimension blocks sit two-up
  above 700px. Verified: backend **121/121**; lint 0 errors; headless checks of the sidebar structure,
  every tooltip surface, the two-up layout at both widths, and a full filter regression
  (genre 1332→357, +perspective→47, sort direction coexisting, reload restoring, Clear all returning to
  1332). Spec/plan: `specs/2026-07-22-filter-and-analysis-presentation-design.md`,
  `plans/2026-07-22-filter-and-analysis-presentation.md`.

- **2026-07-22 — Triage 1a+1b: the analysis read becomes a genuine two-tier split (a different split than
  the handoff assumed), and the scalar browse filters are un-deferred because the data got clean.** The
  curator's reanalysis landed two new passes; a read-only DB check settled which to use.
  `gemini-3.5-flash-lite` (679 rows / 661 live) carries all seven scalar components as **100% valid
  codebook enums — zero unknown values** — but **empty code dimensions**; `gemini-flash-deductive` is a
  dead run (378 null + 160 `ERROR` perspectives, also no code dims) and is **ignored, not deleted** (the
  table is the curator's). Decisions: (1) **two constants, `CODE_MODEL` = `gemma4:key_focus_pipeline` and
  `SCALAR_MODEL` = `gemini-3.5-flash-lite`; `DEFAULT_MODEL` removed rather than aliased**, so each of the
  eight consumer sites must state its tier — a silent wrong-tier read becomes impossible. (2) **"Has
  analysis" = either tier** (live 640 → **665**): 613 songs have both, 4 are code-only (chips, no
  attributes card), 48 are scalar-only (card, no chips) — a song shows whatever it has. (3) **All seven
  components become browse filters**, collapsed by default, **OR within a component, AND across** — six of
  them are single-valued per song, so ANDing within would always return zero; `emotions` (the one `text[]`)
  follows the same rule for consistency. (4) **The four absence codes are hidden everywhere, display and
  filters** (`THEMATIC_ABSENCE`, `ABSENCE_OF_FOCUS`, `INSUFFICIENT_DATA`, `UNSPECIFIED`) — curator's call;
  they read as bugs on a public page. (5) The codebook is vendored as the **backend-only** label source (a
  new pure `services/metadataCodebook.js`); labels reach the frontend through the API, and the codebook's
  emoji `short_tag`s are never used (brand voice). `taxonomy.json`'s now-dead scalar lists stay in the file
  but `scalarLabel` was deleted. **(6) Display drops off-codebook values instead of Title-Casing them** —
  added same-day after the pipeline proved it can emit them. The scalar tier was re-run twice on 2026-07-22:
  the 11:25 pass fixed the empty-`emotions` problem (321/679 empty → **4**) but briefly shipped **10 rows
  with values absent from the codebook** — typos of real codes (`VISVERAL_HORROR_AND_ABJECTION`,
  `DETACHED_CYCINISM_AND_RESIGNATION`), a wrong stem (`VIOLENT_RETRIBUTION` for `…RETALIATION`), and prompt-
  template artifacts (`EXACT_ENUM_CODE_KEY`, `EXCLUDED`) across perspective/intensity/target_audience. The
  curator corrected all ten immediately (re-verified: **0 unknown across all seven components**), but the
  episode exposed a real asymmetry: filters and counts are built from the codebook and silently ignored
  those values, while the song page would have rendered them as prose ("Intensity — Detached Cycinism And
  Resignation"). `getSongAnalysis` now gates display through the same `cleanSelection` the filters use, so
  **the page can only show a value you could also filter by**. _Trade-off accepted: a code added to the DB
  before the codebook JSON is updated will be invisible until the JSON catches up._ **Caught by the final
  review:** the
  theme facet tree's caption was fed the either-tier count (665) while the tree itself counts only
  code-tier songs, overstating its own set by ~61 and contradicting the number rendered directly below it;
  `/browse-facets` now returns a separate `coded_count` (617) for that caption. Verified: backend
  **114/114**;
  reviewers independently re-ran the suite, mutation-tested the facet-count parameter arithmetic (removing
  a `+1` makes both tests fail), and re-hit the live endpoints; puppeteer smoke on the sidebar (129→203 OR,
  →87 AND) and all three song-page coverage cases. Spec/plan:
  `specs/2026-07-22-triage-1a-1b-analysis-tiers-and-scalar-filters-design.md`,
  `plans/2026-07-22-triage-1a-1b-analysis-tiers-and-scalar-filters.md`. **Supersedes** the parked
  2026-07-20 triage-1a spec and its branch `session-triage-1a-key-focus`, now abandoned.

- **2026-07-21 — Triage 4: bidirectional sort via a whitelisted `dir` + a pure `buildOrderBy`; sidebar
  scrolls independently (merged).** The Sort-by control was single-direction and the sticky
  filter sidebar (no bounded height) hid its own overflow. Decisions: (1) sort direction is a whitelisted
  `dir` (`asc`/`desc`, else the field default) threaded through the URL → `/search`; the ORDER BY moved
  out of an inline `switch` into a **pure, unit-tested `services/browseFilters.buildOrderBy(sortBy, dir)`**
  (which also **dropped the dead `energy`/`danceability`/`valence` sort cases** — audio features are NULL
  and the UI never offered them; unknown fields fall back to the popularity default). (2) A **direction
  toggle** beside the select shows the *effective* direction with **contextual labels** (A–Z/Z–A for
  text fields, Oldest/Newest for date fields) and flips `filters.dir`; **changing the sort field resets
  `dir`** to that field's natural default (least-surprising). (3) `dir` rides item 2's URL-state model
  (added to `EMPTY_FILTERS`/`STRING_KEYS`) so direction is shareable/restored. (4) The sidebar gets
  `max-height: calc(100vh - space-4*2)` + `overflow-y:auto` so it scrolls internally while staying pinned
  (the app-header isn't sticky, so viewport-bounding is safe); the mobile drawer rule is untouched.
  Verified: backend 92/92 (3 new pure tests); full-stack smoke all-pass (temp :5001 `dir` reverses order;
  headless :5173 toggle→URL + field-reset + sidebar overflow 10/10). Scope: homepage browse only (the
  Artists page keeps its own separate sort — deferred, as in B3). Spec/plan:
  `specs/2026-07-21-triage-4-browse-search-polish-design.md`, `plans/2026-07-21-triage-4-browse-search-polish.md`.

- **2026-07-21 — Triage 3b: a Featured management view (admin scope + quick unfeature), unfeature-only
  (built, pending merge).** The curator's triage-3 smoke surfaced that the per-song workbench toggle gave
  no catalogue-wide view of the featured set, making rotation tedious. Decision: reuse the derived-queue
  system — a **`featured` scope** (`queueWhere` `s.featured=true`, added to `QUEUE_NAMES`/`queueCounts`;
  `listCurationQueue` returns a per-row `featured`) surfaced as a rail item + a `/admin` Dashboard tile,
  with a **per-row quick Unfeature** button (reusing `POST /songs/:id/unfeature`) and a **Featured badge**
  on rows in any scope. Curator chose **unfeature-only** (no inline Feature toggle in other scopes —
  turning songs *on* stays in the workbench) — YAGNI. The list row was refactored into a flex wrapper so
  the action isn't a nested `<button>`. Verified: backend 90/90 (1 new test) + API smoke all-pass
  (counts/scope/row/unfeature/badge; original featured set restored). Spec/plan:
  `specs/2026-07-21-triage-3b-featured-management-design.md`, `plans/2026-07-21-triage-3b-featured-management.md`.

- **2026-07-21 — Triage 3: featured = curated pins with a deterministic recency fill, cycling a large
  pin set; restored a workbench Featured toggle; dropped the card date.** The homepage Featured filled
  empty slots with `ORDER BY RANDOM()` over the whole catalogue ("the rest look random"), and the
  Phase-4 admin rebuild had deleted the featured toggle with no replacement. Decisions (curator):
  (1) **fill by recency** — `ORDER BY COALESCE(playlist_added_at, date_added) DESC NULLS LAST` — so
  under-pinned slots are the most-recently-added, deterministic; (2) **cycle when over-pinned** — the
  pinned query becomes `ORDER BY RANDOM() LIMIT 4`, so >4 pins rotate a random 4 per load (random
  *within the curated set* is wanted; random from the catalogue was the problem); (3) **restore the
  toggle** in the workbench top bar via `curation.setFeatured` + `POST /songs/:id/feature|unfeature`
  (mirrors publish/unpublish; `getWorkbench` now returns `featured`) — kept the messy legacy
  `PUT /update-song/:id` featured path untouched (out of scope); (4) **drop the added-date from
  `SongCard`** (shown only for playlist songs — inconsistent) uniformly across all card surfaces; (5)
  **keep the mood chip as-is** (shows only when `custom_mood` exists — real metadata, not a bug). Verified
  with backend 89/89 (+`setFeatured` test) and an API smoke on a temp :5001 backend (cycle/recency-fill/
  routes/404), original featured set restored. Spec/plan:
  `specs/2026-07-21-triage-3-featured-redesign-design.md`, `plans/2026-07-21-triage-3-featured-redesign.md`.

- **2026-07-20 — Triage 2: browse state persisted in the URL (built, pending merge).** The homepage
  browse reset filters/sort on navigation because all state lived in `SearchAndFilter`'s `useState`
  (+ `currentPage` in `HomePage`), which unmount on route change. **Decision:** the URL query string is
  the single source of truth (curator's prior "prefer URL params" call — shareable + bookmarkable),
  implemented as **hydrate-on-mount + mirror-on-change** (react-router v7 `useSearchParams`, `replace`
  writes) rather than a context/`sessionStorage` store. A new pure `frontend/src/utils/browseUrlState.js`
  (`readFilterState`/`applyFilterState`, defaults omitted) is the isolated serialization unit; page is
  persisted by a **second, disjoint URL writer** in `SearchSection` (only the `page` key) so the two
  writers never clobber. Removed `SearchSection`'s redundant initial mount-fetch. **Verified by headless
  puppeteer smoke (10/10)** — which caught a real bug: the "reset page to 1 on filter change" effect
  fired on mount and wiped a URL-hydrated `?page=N`; a boolean skip-mount ref then failed under
  **StrictMode's double mount-invoke**, so the fix compares the query/filters **signature** against a ref
  (both mount-invokes see no change → no reset). `parent_genres` persisted explicitly (not reconstructed
  from the async genre tree). **Follow-up (curator smoke):** a param-less nav to `/` (the **Home** link /
  site title) still reset filters (Back worked; Home didn't, because a clean `/` has no params). Fixed by
  layering **sessionStorage under the URL** — the URL wins when it carries any browse param (deep
  link/share/Back), else a clean `/` restores the last state saved this visit and repopulates the URL;
  "Clear all" stores empty state so Home stays fresh (the deliberate path to a clean home). Live-smoke-only
  (no frontend test runner — consistent with Phase 3/B2/B3); headless smoke **15/15**.
  Scope: HomePage browse only (Artists browse + `/search` + admin untouched). Spec/plan:
  `specs/2026-07-20-triage-2-persist-browse-state-design.md`, `plans/2026-07-20-triage-2-persist-browse-state.md`.

- **2026-07-20 — Triage 1a: the `key_focus_pipeline` adoption is a ONE-CONSTANT flip, not a split read;
  scalar browse filters (1b) are blocked by free-text data and kicked to the pipeline.** A pre-design DB
  check (read-only) overturned the handoff's two premises. (1) **The six scalars are NOT deep-only** —
  they are populated in every tier and are **byte-identical** between `key_focus` and `deep` for the same
  song (8/8 sampled), so `getSongAnalysis` needs no two-tier merge; `key_focus_pipeline` already carries
  both the refined code dims and the scalars. (2) **The scalars are free-text, not the `taxonomy.json`
  enums** (`intensity`/`focus_amount` **0/637** exact match; perspective 15/637; hundreds of distinct
  values; one `emotions` mojibake row), so enum facets as specced would match ~nothing → **item 1b
  deferred and kicked to the analysis pipeline** (emit clean enum scalars or ship a mapping first). (3) The
  **code dimensions are the real win**: `key_focus` is near-perfectly clean (0–1 stray codes/dim, ~1–3
  codes/dim) vs `gemma4:latest` which leaks prompt-garbage codes (`clarity_levels`, `N/A`,
  `…summary_note_to_user`) and averages ~5 themes/song. So the change is a single flip of
  `analysis.DEFAULT_MODEL` → `gemma4:key_focus_pipeline` (all consumers follow). **Accepted:** live coverage
  `latest` 640 → `key_focus` 617, i.e. ~23 live songs lose their analysis section, **no fallback** (one
  tier everywhere, fully consistent). Scalar **display** kept as-is (free-text). **EXECUTION PARKED** until
  the curator confirms DB cleaning (may reactivate 1b). Spec/plan:
  `specs/2026-07-20-triage-1a-key-focus-adoption-design.md`, `plans/2026-07-20-triage-1a-key-focus-adoption.md`.

- **2026-07-20 — Curator-triage review: the `key_focus_pipeline` adoption is a SPLIT read, and
  the six scalar metadata components come from the DEEP tier.** A curator issue batch was reviewed
  against the code and captured in [`CURATOR_TRIAGE_BACKLOG.md`](./CURATOR_TRIAGE_BACKLOG.md).
  Key findings/decisions: (1) The new 2-stage analysis (`song_lyric_analysis.model_used`) means the
  site should read the **five code dimensions** (targets/actions/tactics/moral_frames/themes) from the
  refined **`gemma4:key_focus_pipeline`** (1–3 codes/dimension, analogy/satire noise filtered), but the
  **six scalar metadata components** (`perspective`/`lyrical_tone`/`intensity`/`clarity`/`focus_amount`/
  `emotions`) live **only in `gemma4:deep_pipeline`** — so `getSongAnalysis` must become a two-tier
  read, NOT a one-constant flip of `analysis.js` `DEFAULT_MODEL` (`gemma4:latest`). **No deep-dive/
  exhaustive-quote view** (curator: not needed — the deep tier is only the scalar source). The
  ~685→672 coverage change is attributed to recent playlist edits, not a bug. (2) "Filter by lyrical
  analysis" is **not** done: the theme facet tree (B3) covers the five code dimensions, but the **six
  scalar attributes are display-only** on the song page and need their own browse facets/filters
  (read from the deep tier) — the allowed enum values are recorded in the backlog. (3) New captured
  requests: **persist browse sort/filter state across navigation** (lift out of component `useState`,
  prefer URL params); **add lyric highlights from the English translation**; **multi-value/bilingual
  `songs.language`**; **featured-songs redesign** (backend still fills to 4 with random after 2
  `featured=true` pins — and the "set featured" admin UI was removed in the Phase-4 rebuild, no
  replacement); **card chip = MoodBadge** (only when a mood exists) and **date-added** (only when
  `playlist_added_at` exists) inconsistencies; **About analysis-explainer + AI disclosure** page;
  **vector "You might also like"** (current `/similar` is genre + dead NULL audio-features). All
  sequenced after B4. Fixes Round 1 + the sort-overlap fix resolved 5 of the batch.

- **2026-07-20 — Fixes Round 1: a curator-triage bug round found a second data-loss bug and settled the
  duplicate-reject model.** A batch of curator-reported issues was triaged into a sequenced backlog
  (bug-fix round first; then thematic `key_focus_pipeline`, browse/search polish, featured redesign,
  About/AI page, B4); the first round shipped four fixes + UX polish. Key decisions/findings: (1) the
  reported lyrics-URL loss (#1) was `saveLyrics`'s `ON CONFLICT` null-clobbering `source_url`/`translation`
  on a lyrics-only save; the fix writes only provided fields, and **clearing lyrics now keeps the row**
  (curator choice — preserves URL/translation) using `lyrics=''` because the column is `NOT NULL`, so
  every "has lyrics" check became non-empty (`btrim<>''`). (2) **Planning surfaced a second, unreported
  data-loss bug of the same class:** `setProcessing` overwrote park/snooze/note from `EXCLUDED` on every
  call, so toggling a lyrics-avenue silently wiped a park reason — the spec's "display-only #2" was
  expanded to fix it. (3) **Duplicate detection gates on title AND artist** (not a weighted score that
  title could dominate) — behaviour-preserving extraction to pure `services/duplicates.js`; duration/album
  signals dropped (confidence was already group-size only). (4) Because no heuristic is perfect, added a
  **persistent whole-group "Not a duplicate" reject** (migration 008 `duplicate_dismissals`, canonical
  `a<b`; the pure detector takes a dismissed-pair set; `getDismissedPairKeys` routed through the same
  `pairKey` so the key format has one source of truth) — curator chose whole-group + reject-only (no
  heuristic tightening; only 22 groups total). (5) The stateless "reach any song" gap (song 1 had a
  Rickroll video) was closed by exposing the **already-existing** backend `queue='all'` scope in the Songs
  UI + a `queueCounts.all` total. (6) UX: Sort-by beside the search box; filter chips relocated to the top
  of the results column; the redundant HomePage "Filters applied:" summary deleted (chips are the single
  source of truth). Spec/plan: `specs/2026-07-20-fixes-round-1-design.md`,
  `plans/2026-07-20-fixes-round-1.md`.

- **2026-07-20 — B3 grew into a four-round browse/search rebuild via live curator smoke; several
  cross-filter/semantics decisions locked in.** The planned "faceted browse" became a full overhaul because
  each smoke round reshaped it. Key decisions: (1) **Genre is an "effective genre"** =
  `COALESCE(songs.genre, primary artist's first genre)`, computed **at query time** (no stored migration —
  protects the dataset invariant), because only 492/1,332 live songs had a song-level genre but ~1,003 have
  one via their artist; facet counts and the `/search` filter share the exact same expression so a count
  always equals what clicking returns (hardened later with `TRIM` + a short-length lower bound for parity).
  (2) **Filters live in a left sidebar** (curator rejected the two-column drop-panel as "breaks up the
  page"), collapsing to a mobile drawer. (3) **Dynamic counts are exclude-self** (each group's counts apply
  all *other* filters but not its own, so a group stays widenable) — a new `/api/spotify/browse-facets`
  endpoint + a shared `services/browseFilters.buildWhere` that both `/search` and the counts use, so
  filtering and counts can never drift. (4) **Theme facet logic stays AND for individual codes** (curator
  kept narrowing), but a **group or sub-dimension is a single OR-term** over its codes (any code inside),
  all terms AND across — the "act like genres" ask realised without flipping the whole dimension to OR;
  ancestor-select covers+clears descendants. (5) **Date-added sort** uses
  `COALESCE(playlist_added_at, date_added)` (Spotify curation date first, else import date) so the ~534
  Apr-2026 batch that was never on the Spotify playlist still surfaces as recent. (6) **Popularity sort
  removed** (already display-suppressed since Phase 3). (7) The theme tree was **restyled colour-forward**
  (nested rails, level-distinct type) after two alignment-bug rounds — the real cause was `<button>`
  dimension headers defaulting to `text-align:center` (flex positioned the label but not its inner text);
  the earlier "still broken" smoke was a **stale-HMR artifact** (a full component + CSS-deletion rewrite
  doesn't hot-reload cleanly — restart the dev server fresh after such changes). Deferred (non-blocking):
  `ArtistSearchAndFilter.jsx` still has its own hardcoded genre hierarchy (different endpoint, a later
  backend-driven pass); the now-unused public `getFilterOptions`/`getFacets` service methods (kept, later
  removal); a cosmetic parent-genre-checkbox-stays-checked-on-single-subgenre-untick. Specs/plans:
  `specs/2026-07-19-B3-browse-search-design.md` (+ rework, facet-selection, restyle specs) and their plans.

- **2026-07-18 — B1 executed; taxonomy went hierarchical mid-flight; migration had to drop a dead
  view; several self-referential plan bugs caught by review.** (1) **The curator restructured
  `taxonomy.json` into a 4-level hierarchy** (Dimension → Sub-dimension → Group → Code) partway through
  B1 — the code ids are unchanged so `song_lyric_analysis` needed no re-coding, but the presentation
  refactored: browse = a collapsible hierarchical facet tree with **distinct-song rollup counts**
  (`facetTree`), song-page chips **colour-coded by sub-dimension** with an inline mini-legend (curator's
  "Option A"), map default colour = sub-dimension; one shared FE sub-dimension palette (built with the
  `dataviz` skill in B2/B4). `getSongAnalysis` enriches each code with `sub_dimension`/
  `sub_dimension_label`/`group`. (2) **Migration 007 was blocked** by a dead legacy view
  `songs_with_manual_categories` (from `manual_additions_schema.sql`) that COALESCEs the mock columns
  with a 0-row `manual_categorizations` table — verified dead (0 rows, 0 dependents, no app-code refs)
  and dropped by the migration before the columns (controller decision). (3) **Three of my own plan
  snippets were self-referential bugs the implementers/review caught and fixed:** a router comment and a
  SQL alias (`songs_with_vegan_focus`) that literally contained the guarded strings/mock-column names
  (would false-trip the lyrics-privacy grep / the mock-removal grep), and a mislabel of the `/search`
  endpoint's `/filter-options` as `/categorization-options` (blanking it would've broken the live genre/
  year browse filters — kept the non-mock keys instead). (4) **A real `/search` alias collision**
  (`song_artists` was aliased `sa`, colliding with the facet join's `song_lyric_analysis sa`) was caught
  and fixed by renaming to `sart`. **Deferred minors** (logged for later): add a 2-codes-same-group
  `facetTree` test in B3; `PUBLIC_DIMS`/`DIM_TO_TAXONOMY` are byte-identical (desync trap); retire the
  now-vestigial admin bulk-upload endpoint in B2; DDL drift in `schema.sql`/`manual_additions_schema.sql`/
  `playlist_sync_schema.sql` (still declare the dropped columns/view — harmless, future cleanup).

- **2026-07-17 — Sub-project B (Analysis Integration) design decided (brainstorm + visual companion).**
  Replace the mocked, always-empty 5-array categorisation (`vegan_focus`/`animal_category`/`advocacy_style`/
  `advocacy_issues`/`lyrical_explicitness` — verified 0 non-empty rows across all 1,821 songs) with the
  real `song_lyric_analysis` coding (**`gemma4:latest` only**; 685 songs) + `vector_space.json`, across
  five **display-only** surfaces. Key choices: **song page** = "Option C" (compact attributes card + all
  chips per non-empty dimension; explanation + one evidence quote per code behind a "Show evidence"
  toggle; emoji-free; short evidence fragments shown publicly — distinct from the local-only full
  `song_lyrics`); **faceted browse** = full (all 5 dimensions + tone/intensity), **always-AND** everywhere
  (within and across groups), only-coded with a visible note; **vector map** = its own top-nav "Explore"
  page, 2D + 3D, space toggle (semantic/thematic/acoustic), colour-by dominant-theme default, theme/animal
  **spotlight filter**; **mock removal** = UI + drop the 5 DB columns (migration 007); **`analytics/vegan-themes`
  repointed** at the real theme aggregation (feeds the public DataDashboard). `taxonomy.json` codebook
  **vendored into the repo** as the label/definition/facet-option source. One spec → four plans: **B1**
  (backend/data), **B2** (song page + workbench panel + mock-UI deletion), **B3** (faceted browse), **B4**
  (Explore map). YAGNI out of scope: the `gemini-3.5-flash` model + any switcher, the monthly regeneration
  pipeline, and the `songs.rating` field. Spec:
  [`specs/2026-07-17-B-analysis-integration-design.md`](./superpowers/specs/2026-07-17-B-analysis-integration-design.md).

- **2026-07-17 — A4 dashboard = "blend of both" (action tiles + compact health), recent activity
  from `updated_at`, deletions done surgically (curator-approved at brainstorm + one plan erratum
  caught mid-build).** The `/admin` landing answers both "what should I work on" (clickable queue
  tiles → the Songs area) and "how healthy is the catalogue" (a one-line totals strip) — deliberately
  lean, **no** completion-percentage bars or "priority action" nagging, so it doesn't regrow into the
  old wall. "Recent activity" is the last 10 songs by `songs.updated_at` (every workbench save +
  lifecycle change bumps it — reliable) linking to the workbench; the heavier "what changed" audit
  feed was rejected (YAGNI — no event log exists). Two new endpoints are **read-only** aggregation
  (`catalogueStats` pure SELECT; `recentlyEdited` parameterised `LIMIT`), so the dataset-safety
  invariant holds. **Two implementer deviations from the plan were accepted as correct fixes:**
  (1) `recentlyEdited`'s limit clamp uses an `isNaN` check, not the plan's literal `parseInt||10` —
  `0||10`→10 would have failed the plan's own `limit=0` test (JS falsy-zero); the clamp now correctly
  maps 0→1, non-numeric→10, range `[1,50]`. (2) **Plan erratum:** the plan's Task-5 CSS DELETE list
  wrongly listed `.stat-value` as exclusive to the deleted admin dashboard — it is actually **shared**
  via `.stat-badge .stat-value` by the public HomePage/About/DataDashboard and is the sole source of
  their badge margin; both implementer and reviewer caught it and it was **kept** (deleting it would
  have visually regressed three live public pages). The Inbox tile ships disabled (sub-project C lights
  it up). **Sub-project A (Curation Workbench & lifecycle) is complete with A4.**

- **2026-07-16 — Phase 3 + admin manual smoke-test findings resolved as one polish pass
  (curator-approved).** After the curator manually verified the Phase 3 public site and the A2/A3
  admin, seven small issues were fixed now rather than deferred: (1) the admin **login page** was
  broken by a **dead legacy `.admin-login` rule in `App.css`** (from the removed AdminInterface)
  that forced `display:flex`+`min-height:100vh` onto the new login card, making it full-height with
  row-flex "squished" text — the whole dead login CSS block was deleted so only `admin.css` applies
  (a first width-only fix didn't work because it never overrode `display`/`min-height`). (2) The
  browse **genre filter chips** duplicated the dropdown checkboxes → chips row + its two feeder
  functions removed; the checkboxes are the sole control (a panel-closed "active filters" summary
  can return later if wanted). (3) **Playlist cards** now show a cover derived from the first member
  song's album art via a read-only subquery on the public `GET /api/playlists` (the `playlists`
  table has no cover column; one representative image, a mosaic is future work). (4) Workbench
  **Remind-me date** input widened (150→175px). (5) **Attach Spotify by search** moved directly
  under the Spotify URL input. (6) One-click **"Set English"** language quick-pick (free-text still
  covers other languages). Plus two curator feature requests: **quick-search links** (Search YouTube
  in the Video panel, Search Bandcamp in Links — the same link-launch MVP as the lyrics quick-search,
  i.e. the realistic form of sub-projects D/E) and **"Open ↗"** buttons beside saved Spotify /
  Bandcamp / SoundCloud URLs. Frontend-only except the one read-only playlists subquery; no
  curatorial data touched; committed straight to `main` (small, curator-verified).
- **2026-07-16 — A3 Curation Workbench design choices + four mid-build hardening decisions
  (all curator-approved during subagent-driven execution).** The workbench is one two-column
  screen (main = Lyrics; side = Details/Video/Links/Analysis/Notes) with a sticky top bar;
  fields autosave on blur via a shared `AutoText`/`SaveTag` primitive (`SavedField.jsx`); the
  Key-lyrics highlights picker is interactive (select-in-textarea → "+ Add selection");
  within-page Prev/Next pages through the queue via `location.state` (absent on a direct-URL
  open). **Four defects surfaced by the per-task reviews were fixed rather than shipped, each a
  curator call at the time:** (1) a shared-primitive **race** — the container swaps `wb` before
  `AutoText`'s save resolves and React 18 batches both, so the `[initial]` re-seed effect stomped
  the "Saved" tag before paint; fixed with a `savedByUs` ref that gates *only* the status reset
  (re-seed still unconditional). (2) A **false "Saved"** — A1's backend silently no-ops a
  translation/source-URL save when no lyrics row exists yet but returns success; fixed by
  **disabling** those two fields (additive `disabled` prop on `AutoText`) with an "add lyrics
  first" hint until lyrics exist. (3) **Highlights** stored newline-joined fragmented on a
  multi-line selection and were keyed by string content (a repeated chorus line couldn't be added
  twice; Remove deleted all copies); fixed by collapsing internal newlines to a space and keying
  by index. (4) **Save-failure feedback made a class standard** — several plan-pseudocode saves
  were fire-and-forget (silent on failure); now the highlights picker, avenues checkboxes, the
  whole Video panel (add/set-primary/delete), Links' attach-spotify, and the top-bar Park/Remind
  controls all await and surface failure via `SaveTag`, and every `adminFetch` mutation is wrapped
  in try/catch (it *rejects* on network-level failure before reaching `r.ok`). A final
  whole-branch review also caught that `savePanel`/`saveProcessing` bypassed Task 8's
  stale-response token guard (save-then-Next could render the previous song's data under the new
  URL); fixed by extending the same token guard to both helpers. Playlist-membership indicator on
  the workbench is deferred to sub-project F (Spotify push). No backend file changed in A3 — the
  copyright guardrail (`lyrics`/`translation` are admin-path-only) is intact by construction.
- **2026-07-12 — Admin layer to be rebuilt as a dedicated phase, decomposed A–F
  (brainstorm session).** The curator flagged the 10-tab admin as clunky/disjointed and a
  stagnation risk ("if I can't easily add/update songs, the playlist goes stale"). Rather than
  more incremental audit-cleanups, we designed a **workflow-oriented admin**: a single
  full-page **Curation Workbench** (everything about one song on one screen) fed by
  **derived queues**, reorganising 10 tool-tabs → 5 job-areas. Scoped as **6 sub-projects**
  (A workbench+lifecycle · B analysis display / delete the mock categorisation · C submissions
  moderation · D YouTube search · E lyrics fetch · F Spotify push), each with its own
  spec→plan→build cycle. **Admin Rebuild becomes Phase 4; Deployment Hardening moves to
  Phase 5.** Design: [`specs/2026-07-12-admin-workbench-design.md`](./superpowers/specs/2026-07-12-admin-workbench-design.md).
  Key sub-decisions: workbench is one screen for _both_ processing and editing; autosave-on-blur;
  reject-with-confirm; the mocked 5-array categorisation is **deleted in B** and replaced by
  the external `song_lyric_analysis` table (read-only in admin — the main app only displays it);
  new `song_processing` table holds only the non-derivable workflow state (snooze / park reason /
  lyrics avenues tried); `songs.language` (sung-in) is public metadata, `song_lyrics.translation`
  stays local-only (copyright); publish-incomplete is supported with to-do queues tracking gaps;
  the "Submit a song" page stays public (community submissions, moderated into the Inbox);
  Spotify becomes a push target (website is truth), needing a one-time write-auth OAuth in F.
- **2026-07-11 — Public playlists made read-only (Session 3.3, curator decision at
  design time).** Anyone-can-create/anyone-can-remove was never a real feature — it had
  no auth story and no spam protection (see the Backlog entry). Rather than leave dead
  or misleading controls in the restyled UI: the Create-playlist button/modal was
  **deleted, not hidden** (`CreatePlaylistModal` and its trigger removed from
  `PlaylistsPage.jsx`), `AddToPlaylistModal.jsx` was deleted outright (26 → 25
  components), the remove-song control was removed from the playlist-detail row, and
  the dead "coming soon" play-button alert was removed from `SongCard`. Backend
  playlist routes (`playlists.js`) were **not touched** — the admin Manage Playlists
  tab still consumes the same API. Playlist creation returns to the public site once
  there's real auth (Phase 4+); browsing curated playlists is unaffected.
- **2026-07-11 — The 3.2-era "site-wide 390px overflow" no longer reproduces (Session
  3.3 planning).** Verified headlessly on all 11 routes with real data at planning time
  (2026-07-11): no route overflowed at 390px. It's evidently fixed by 3.2's own
  same-day follow-up (nav-wrap fix + `width: 100%` container fixes) — no dedicated
  shell-fix task was needed, and the task planned for it in the 3.3 brief was dropped.
  Re-confirmed in the Task 10 full-route smoke test (all 11 routes × 2 viewports, no
  overflow).
- **2026-07-11 — About-page copy: curator edits merged onto the kit structure
  (Session 3.3, curator-approved "merge" option).** The curator had uncommitted
  working-tree edits to `AboutPage.jsx` (care/appreciation framing, "critique animal
  exploitation" wording, a revised animal-focus line, themes described without an
  environment mention) that conflicted with the kit's About copy queued for this
  session. Curator chose to merge: kit structure + curator's content, with typos fixed.
  The curator's same-session Submit-page copy tweaks were committed as-is (`11a2760`,
  curator-authored, care/connection framing).
- **2026-07-11 — Admin light-touch scope confirmed by inspection, not rebuild (Session
  3.3, Task 8).** A headless walk of all 10 admin tabs after the public restyle found
  **no breakage**: `ManagePlaylistsTab` uses the namespaced `admin-playlist-card` class,
  so it doesn't collide with the public `.playlist-card` restyle. Zero admin fixes were
  needed — the task produced no diff and no code review.
- **2026-07-11 — Public-page restyle choices (Session 3.2).** (1) **Restyle preserved
  behaviour; only the two detail pages changed structure** — Song Detail and Artist
  Detail were rebuilt to the kit's scrim-hero layouts (`ui_kits/website/song.html` /
  `artist.html`); Home/Browse/Artists kept their component structure and got token CSS
  (the kit's browse-filters sidebar mockup was *not* adopted — the existing toggle
  filter panel keeps the hierarchical genre tree, which the flat mockup can't express).
  (2) **Advocacy section renamed and gated (curator request):** "Vegan Advocacy
  Analysis" → **"Animal advocacy analysis"** (kit sentence case), rendered only when at
  least one of the five categorisation arrays is non-empty — today that's no songs, by
  design. (3) **Dead code removed with the restyle:** song-page audio-features panel +
  technical details (fields NULL for all songs; Phase 0 drop), preview-play buttons
  (`preview_url` dead), energy/danceability/valence sort options, the artists-grid
  "View Artist" hover overlay, all `via.placeholder.com` fallbacks (striped placeholder
  instead), and dead CSS (`.song-tags`, `.view-all-results`, `.coming-soon`,
  audio-feature badge variants). (4) **Generic vocabulary lives once in
  components.css** — `.songs-grid`, `.section-header`, messages/empty states,
  `.page-container`/`.page-header`, search+filter suite — so Playlists/Submit/About and
  admin inherit the brand look before their 3.3 restyle. (5) **Flexbox gotcha fixed and
  documented:** page containers are flex items of the column-flex `.app-container`, and
  `margin: 0 auto` disables flex stretch (container collapses to content width) — every
  centered page container now sets `width: 100%` explicitly. (6) Two "Filters applied"
  guards fixed (empty `year_range` object / default `min_songs: 1` made the empty label
  render).
- **2026-07-11 — Popularity metrics off the public site; artist website link added
  (Session 3.2 follow-up, curator-requested).** Popularity "sets up a comparison we're
  not interested in": removed from song cards, the song-page hero, artist cards, artist
  song rows, and the artist-page stat boxes (the letter of the request covered songs +
  artist-card followers; popularity was removed from artist surfaces too under the same
  rationale — easy to restore if wanted). Followers stay only on the artist page,
  relabelled **"Spotify followers"**. Sorting by popularity still works (display-only
  change). Artist-page songs are grouped by album (newest release first, "Other songs"
  last; per-album numbering under a cover + year · count header). New curator-owned
  `artists.website_url` (migration `005_artist_website.sql`) renders as a
  "Bandcamp"/"Website" hero button (label by URL host); editable in the admin Artists
  tab; never touched by sync/enrichment.
- **2026-07-10 — Design-system layering: bridge + override, not a rewrite (Session 3.1).**
  (1) Brand tokens live in new `frontend/src/styles/tokens/` (kit's colors/typography/
  spacing verbatim; fonts via a Google Fonts `<link>` in `index.html` instead of the
  kit's CSS `@import`); global element styles in `styles/base.css`; the core-component
  classes in `styles/components.css`, imported **after** `App.css` so the design system
  wins the cascade over the 7,900-line legacy monolith (whose bare-class duplicate
  blocks otherwise "last-rule-wins" everything). (2) The monolith's legacy `:root`
  variables were **re-pointed at the brand tokens** (a documented BRIDGE block) — every
  page, admin included, picks up the palette at once without touching page CSS; the 56
  hardcoded Spotify-green values and 4 gradients were swept to tokens/flat fills
  (brand: flat, no gradients). 3.2/3.3 delete legacy blocks + bridge entries page by
  page. (3) Also mapped five legacy variables that were used but **never defined**
  (`--color-border`, `--color-surface`, `--color-primary`, `--color-vegan-primary/
  secondary`) — borders silently fell back to `currentColor` before. (4) Brand-voice
  rules applied to core components: no emoji (🔥 popularity, mood emojis removed),
  mood badge became a neutral scrim pill (two intentional accent hues only), missing
  covers render the kit's striped placeholder — the dead `via.placeholder.com` fallback
  is gone.
- **2026-07-10 — "Cover API broken" was a CSS bug, now fixed (Session 3.1).** The brand
  kit (and the curator) believed the album-cover API was broken. Root cause found while
  smoke-testing 3.1: an old cleanup in `App.css` deleted a `@media (max-width: 768px)`
  opener but left its body, leaking mobile artist-page rules — including
  `.song-artwork { display: none }` — into **global** scope. Song cards therefore never
  showed covers on any viewport even though the DB has had them since Session 1.2. Fix:
  restored the media-query wrapper and scoped the hide rule to `.song-item .song-artwork`
  (artist-page rows only). Covers now render on desktop and mobile cards; the kit's
  striped-placeholder guidance stays for the 39 manual-only songs.
- **2026-07-10 — Script keep-list revised at execution time (Session 2.3).** The Phase 0
  inventory's keep-list was written before Phase 1 existed; by 2.3 two of its five keeps
  were superseded and one was misnamed. **Kept 4:** `consolidateSpreadsheets.js` +
  `enrichFromSpotify.js` (the Phase 1 truth-source/enrichment pipeline, both dry-run by
  default), `auditDatabase.js` + `exportAllSongsData.js` (read-only utilities). **Dropped
  from the keep-list:** `importSpotifyDataEnhanced.js` and `syncSpotifyPlaylist.js`
  (enrichFromSpotify.js is explicitly the "single replacement for the three legacy import
  paths"; the inventory kept sync only "until the Phase 1 pipeline replaces it") and
  `runMigration.js` (despite the name it was hardcoded one-off ALTER TABLEs — half of them
  the dropped audio-features columns — not a migration runner; schema changes are SQL
  files in `database/migrations/` applied via psql). Deleted rather than archived (user
  choice; git history preserves all 37 — `git log --diff-filter=D -- backend/scripts`).
  Verified before deleting: no script is referenced by package.json, server code, the
  launcher .bat files, or another script.
- **2026-07-09 — Admin UI consolidation choices (Session 2.2b).** (1) **Approve = approve +
  queue**: the Submissions "Approve" button became "Approve & add to pending" — one action
  that sets the status and calls the authed 2.2 bridge (per the audit decision that approval
  must stop being a status-only dead end); a separate "Add to pending queue" button covers
  submissions approved before the bridge existed (the bridge is idempotent, so double-clicks
  are safe). (2) **The shared categorisation form uses toggle buttons** (the Bulk workflow's
  interaction), replacing the Manage Songs modal's ctrl-click multi-selects — same five
  fields, same endpoints, one component (`CategorizationFields.jsx`); the workflow also
  stops rendering genre lists as category buttons (it used to render *every* key of
  `categorization-options`, including the 149 subgenres). (3) **`adminFetch` sends the
  password header everywhere, including unauthenticated `/api/submissions/admin*`** —
  harmless today, and it means Phase 4 can turn auth on server-side without touching the
  frontend. (4) **Audio-features form fields kept** in the two song-edit forms (only the
  analytics endpoint + dashboard chart were in the Phase 0 drop; removing form fields is a
  curator call for later). (5) **Fixed rather than preserved:** the genre/parent-genre
  selects in both song forms were broken no-ops (a multi-select whose onChange never fired) —
  rebuilt as real single selects, and the modal now actually submits `genre`/`parent_genre`. (1) **`admin.js` stays one
  file with six banner-named domain sections** rather than splitting into per-domain modules
  — the audit allowed either; a single file with banners is the smallest change that makes
  the file read as its domains (YAGNI; revisit if a domain grows). (2) **The
  submissions→pending bridge matches Spotify conservatively first** (same normalised
  title-AND-artist rule as 1.2's attach) and imports via the staging candidate intake for
  full enrichment; with no confident match it creates a minimal `manual` pending song —
  preserving the submitted YouTube link as the song's play link — and never guesses. Either
  way the submission row's `existing_song_id` is pointed at the catalogue song, making the
  bridge idempotent. (3) **Catch-up migrations document applied state, not the routes'
  literal DDL** — `004` records `artists.data_source` as the live `VARCHAR(20)` (the
  deleted route's `VARCHAR(50)` ADD COLUMN was always a no-op against the existing column).
- **2026-07-08 — Frontend folder convention (Session 2.1).** Route-level screens live in
  `src/pages/` (one file per route); anything used by more than one page or section lives in
  `src/components/`. Single-consumer helpers stay local to their page file (YAGNI — e.g.
  `CreatePlaylistModal` inside `PlaylistsPage.jsx`, `AudioFeatureBar`/`CategoryBadges` inside
  `SongDetailPage.jsx`). Extraction was verbatim (same behaviour); the only code removed was
  dead: `ArtistsPage` (never routed, Phase 0 drop) and the unused `DescriptionSection`.
- **2026-07-08 — Admin consolidation decisions (audit → [`ADMIN_AUDIT.md`](./ADMIN_AUDIT.md),
  curator-confirmed).** (1) **Sync moves into the Staging tab** — the Duplicate Manager Sync
  button and Staging's Add candidates do the same import-as-pending job on the same backend
  (`utils/playlistSync.js`); one intake surface, and Duplicate Manager becomes pure
  data-quality. (2) **One shared categorisation form, both entry points kept** — the Manage
  Songs modal and the Bulk Categorization workflow duplicate the same form against the same
  endpoints; extract one component, lose no workflow. (3) **Submissions→pending bridge built
  in 2.2** (curator chose build over defer): approving a community submission will add the
  song to the pending queue via the existing staging candidate-intake service, instead of
  being a status-only dead end. Audit also fixed the scope of 2.2: of `admin.js`'s 47 route
  definitions only 28 are live; 17 are dead (6 test, 5 playlist endpoints unused because the
  tab uses the public API — two of them duplicate definitions in the same file, 3 sync-era
  reports on a column nothing writes since 1.2, 3 misc) and 2 are DDL-over-HTTP to convert
  to migrations.
- **2026-07-08 — Staging UI ships without lyrics paste / categorisation (Session 1.4).** The
  `PROJECT_PLAN.md` line for 1.4 mentioned lyrics paste + categorisation in the To-process
  view, but `PUBLICATION_STAGING_DESIGN.md` §4 rules categorisation explicitly *non-essential*
  for going live (requiring it would empty the site; vegan-themes coding is its own future
  workstream). Curator confirmed **ship as-is** (YAGNI): the To-process view exposes Attach
  Spotify / Add play link / Include / Include&Publish / Reject — enough to take a pending song
  live end-to-end. Local-only lyrics paste and categorisation editing are deferred to a later
  session when the thematic-coding workstream starts.
- **2026-07-07 — Duplicate merge keeps the 2025 canonical (Session 1.3).** For all 18 true
  dup pairs the 2025-import row was kept: it carries the curatorial enrichment (genre / mood),
  the YouTube video, and the playlist-added date; the 2026 row was bare except a fresher
  `popularity`. Merge backfills **only NULL enrichment scalars** (never curator-owned fields;
  `popularity` takes the max) and re-points child refs before deleting the loser — so nothing
  is lost (the one case where the loser also had a YouTube video re-pointed it, demoted to
  non-primary). To The Grave's two both-2026 pairs had no richer side; curator chose the
  "Still" release. Orphan albums/artists are pure Spotify enrichment with no songs pointing at
  them → safe to delete. Sheet-vs-DB status conflicts and attach typos stay curator calls
  (`SESSION_1.3_CURATOR_DECISIONS.md`), consistent with the 1.1 "import never overrides
  curator state" rule.
- **2026-07-07 — Publication staging added (Session 1.2b, approved).** Being in the
  catalogue (`status`, curator's inclusion decision — unchanged from 0.4) and being
  presentable are separate facts: a new `published` boolean marks included songs as live.
  Essentials for publishing: a play link (Spotify/Bandcamp/SoundCloud/YouTube) + album
  artwork + curator verification — verification IS the Publish click (never automatic;
  categorisation deliberately not required, or the site would empty). Migration
  grandfathered the 1,359 complete included songs as published; 39 incomplete wait in
  "To finalise". Workflow queues: To process = pending, To finalise = included+unpublished,
  Live = included+published. Spec: `PUBLICATION_STAGING_DESIGN.md`.
- **2026-07-07 — Enrichment is provably curatorial-safe (Session 1.2).** The pipeline writes
  only enrichment-class fields (audit §7); verified with an md5 checksum over all
  curator-owned columns + `song_lyrics` before/after the run — byte-identical for every
  pre-existing row. Attach matching is conservative (normalised title AND artist must both
  match) — 34 unmatched go to review rather than guessing. Sync endpoints are now
  import-only: playlist tracks missing from the catalogue become `pending`; nothing is ever
  flagged removed or auto-changed (`removed_from_playlist` is no longer written by anything).
- **2026-07-07 — Import conflicts never change curator state (Session 1.1).** Where a
  spreadsheet row said reject/pending but the matched DB song is `included` (18 rows), the
  import reports it and leaves the song untouched — sheet vs DB disagreements are for the
  curator, not the script. Rejected rows are imported minimally and stay minimal on re-runs
  (no lyrics/URLs). Unclassifiable `Processed` values become `pending` with the raw value in
  `status_notes` rather than being guessed at.
- **2026-07-07 — Public catalogue queries use `LEFT JOIN albums` (Session 1.1).** Non-Spotify
  songs have no album row; the old inner joins made them invisible while still counted.
  First-class non-Spotify songs are a core truth-source requirement, so album data is
  optional everywhere public.
- **2026-07-07 — Truth-source model decided (Session 0.4, approved).** A song is in the
  catalogue because the curator says so: `songs.status` (`pending`/`included`/`rejected`) is
  curator-owned; Spotify is optional enrichment, **import-only** (no push, no auto-removal);
  non-Spotify songs are first-class (Bandcamp/YouTube/SoundCloud); full lyrics live in a
  **local-only** `song_lyrics` table (never git/API/production — copyright); undecided
  spreadsheet rows become an in-website pending queue; rejected candidates are kept as
  `rejected` rows. Full spec: `TRUTH_SOURCE_DESIGN.md`. Spreadsheets at `docs/playlist/`
  gitignored same day.
- **2026-07-07 — Curator data decisions (from the 0.2 audit questions).** (1) The Apr-2026
  534-song batch is a vetted batch of new songs. (2) Curatorial coding lives in a couple of
  spreadsheets → they are the Phase 1 import source. (3) Mood/genre tags are **regenerable
  enrichment**, not curation — a more robust generation approach is future work. (4) **Drop
  audio features** (UI panels + analytics endpoint) — data is NULL and Spotify no longer
  provides it.
- **2026-07-07 — Sync endpoints re-pointed at the correct playlist.** The hardcoded default
  in `sync-spotify-playlist` / `spotify-playlist-mismatch` was an unrelated 500-track Lofi
  Girl playlist; one click of the admin Sync button would have flooded the DB and flagged the
  whole catalogue as removed. Default now `5hVygGomw9zax38quC6mhi` ("Animal Lib & Vegan
  Songs", verified live). Dataset-protection fix shipped mid-audit rather than waiting for
  the Phase 1 sync rebuild.
- **2026-07-07 — Curator confirmed the flagged inventory decisions.** Public playlist
  creation/mutation is **deferred** until a real auth story (Phase 4+); the two pre-auth
  admin test routes were **removed immediately** (`admin.js` — one wrote `songs.featured`
  with no password). Verified post-fix: both return 401; public API unaffected.
- **2026-07-07 — Feature Inventory decisions recorded** in
  [`FEATURE_INVENTORY.md`](./FEATURE_INVENTORY.md): all public screens and curation tooling
  **keep**; Spotify sync **rebuild** in Phase 1 (truth-source boundary); ~20 debug/superseded
  endpoints, `admin_simple.js`, dead `ArtistsPage`, and 3 DDL-over-HTTP endpoints **drop**
  (Phase 2); public playlist creation **defer** pending auth (⚑ user to confirm the flagged
  items). Rationale: preserve every behaviour the curator relies on; remove only what nothing
  calls.
- **2026-07-06 — Security cleanup before Phase 0.** Rotated the Postgres password (old one was
  committed to public GitHub history via `.claude/settings.local.json`); untracked and
  gitignored that file; moved the admin password out of frontend source into env vars
  (`ADMIN_PASSWORD` / `VITE_ADMIN_PASSWORD`) and rotated it; removed password logging from the
  admin auth middleware. Proper admin authentication deferred to Phase 4 (YAGNI — env-var
  shared password suffices while local-only).
- **2026-07-06 — One living state doc.** Current-state and decision log live together in this
  file (not split) — simplest thing that works (YAGNI). Revisit if it grows unwieldy.
- **2026-07-06 — Modernise, don't rewrite.** Preserve backend + PostgreSQL + 650-song dataset;
  rebuild frontend and ops layer. A greenfield rewrite risks losing subtle, hard-won logic and
  curation. Feature Inventory (Phase 0) is the safety net.
- **2026-07-06 — Truth source becomes the curated dataset; Spotify becomes enrichment.** A song
  exists because the curator says so, not because it's on a Spotify playlist. Spotify fills
  details where a match exists and never overwrites curatorial data. Enables multi-platform
  songs (Bandcamp, YouTube, etc.).
- **2026-07-06 — Retain the tech stack** (React/Vite, Node/Express, PostgreSQL). The pain is
  architecture/brand/deployment, not the stack itself.
- **2026-07-06 — Phased approach adopted** (Phases 0–4). Code-changing sessions end with a
  smoke test.

---

## Changelog

- **2027-01-01 (Reject on approved songs)** - curator: two published songs should not have been approved; after Unpublish they sat in To finalise with no way to reject them. The song workbench now has **Reject** on approved songs too (published or not), using the existing reject route; rejecting also takes a song off Featured. Re-include undoes it.

Newest first. What actually happened each session.

- **2027-01-01 (publishing instructions in the project; World atlas decision)** - curator: make the short "update the website" doc findable in the project, not only on claude.ai, and record that the pipeline's World atlas is correct. New `UPDATE_THE_WEBSITE.md` at the top of the project (linked from the README, `PUBLISH_SNAPSHOT.md` and CLAUDE.md), without the old atlas check step; the atlas check instructions were removed from CLAUDE.md, `PUBLISH_SNAPSHOT.md`, `CURATOR_DATA_WORK.md`, the atlas request doc and the script's own message.

- **2027-01-01 (song map colours six genres)** - curator: the Genre colouring used only 5 of the colours (3 genres, Other, Not coded); use the whole palette. The six biggest genres now have their own colour (Metal, Punk, Hardcore, Hip-hop, Rock, Folk today) and "Other genres" takes the seventh; Not coded stays grey. One setting in `services/explore.js` (`GENRE_TOP_N` = palette slots less one). This supersedes the 2026-08 "top 3 + Other" split, which was set when the palette had room for four. Colours follow size order, so two genres of near-equal size (Rock and Folk now) would swap colours if their order changed.

- **2027-01-01 (map controls moved off the map)** - curator, after the year bar fix: the buttons along the top of the map still hid songs (36 in Sound and 21 in Holistic on desktop, 123 and 64 at 390px). The 2D | 3D, camera, zoom and Lines controls now have a row above the map (`.explore-controls`), so only the hover card floats on it; no control overlaps the map at 390px, 700px or desktop, in 2D or 3D. Cost: with both rows the map is 439px tall on desktop (520 before) and 418px at 390px (384 in 3D); the page is about the same height.

- **2027-01-01 (map year bar no longer hides songs)** - curator: fix the dots hidden behind the year bar. The bar floated over the bottom of the box the map fits its dots into; it now has its own row under the map. Measured before and after on the running site: 2D dots under the bar fell from 37-59 on desktop and 78-133 at 390px to **0**. Layout only (`ExploreMap.jsx`, `components.css`). The controls along the **top** of the map still cover some dots (most in the Sound space, more on phones); not changed, offered to the curator. Pushed to the live site the same day.

- **2026-12-30 (map region labels removed)** - curator decision, from the analysis project's handoff (`docs/MAIN_PROJECT_EXPLORE_MAP_REMOVE_LABELS_HANDOFF.md`). The floating labels and the **Labels** button are gone from the Song map (2D and 3D); **Lines**, colour, spotlight, hover cards and the walk are unchanged, and an old `?labels=0` link still opens. `exploreRegions.js`, `mapLabels.js`, their tests and `projectPoint` are deleted; the payload no longer has `labels2d` / `labels3d`. The Explore page's Song map picture was retaken. The label part of the Phase 2 audio handoff is marked dropped. On this PC the labels had taken about 156 of the 232 ms spent building the map data. Same day, curator: the map now **opens on the Holistic space** (`DEFAULT_SPACE`); a link naming a space still opens it, and an older link naming none now opens on Holistic. The picture was taken on that view. No database or wording change. Backend 1490/1490, frontend 949/949, build ok; checked in the browser (three spaces, 3D, neighbour lines on and off, an old link; no console errors). Pushed to the live site the same day.

- **2026-12-28 (smaller song cards)** - curator: between phone and desktop widths the featured cards filled the screen, and browse cards were large. Chose "Medium" from a live mock-up (today / medium / small / rows): browse cards are at least 190px (4 across on a wide screen, about twice as many visible), featured stay on one row (4 across, 3 from 601 to 699px); phones unchanged. Also fixed the similar-song cards' "+", which followed the text instead of sitting at the right edge. CSS only; frontend 957/957, build ok, widths 1920 to 390 checked in a simulated screen.

- **2026-12-28 (text search engines receive)** - curator sent Search Console's indexing report: 129 pages "Crawled - currently not indexed" (the redirects and the one `noindex` page, `/my-playlist`, are intentional). The sampled pages load and are not blocked, but their first-sent text was short and `/artists` linked no artist. Changed only that first-sent text (`services/pageData|pageHtml|pageResolver`): `/artists` links all 641 artists, an artist's songs carry their "In short" line, a song adds its sound summary and theme names. Curator then checked "View crawled page": Google sees the full rendered app, which replaces this text, so the text additions will probably make little difference (the artist links are read from the first response). Backend 1503/1503 pass; checked on a local copy. Pushed to the live site the same day.

- **2026-12-27 (Explore choice buttons)** - curator: choice buttons on the Explore pages were unclear (the World map did not show which options belonged together, and "selected" looked different from page to page). Every set is now one shared pill modelled on the song map's 2D | 3D switch, a little smaller, with the chosen option moss green (`.seg`): song map Space and camera (Drift got its own pill), World map bar, side panel and country drawer, the Data views strip and lens switches, and the story pickers (their outer box removed). Table and Play turn green while on; zoom buttons 28 to 26 px. Frontend 957 tests, lint 0 errors, build ok; checked in the browser at desktop width and 390 px (no sideways scroll, no overlapping map controls). Open wording point: the World map shows "Globe / map" beside "Globe". Also wrote the curator a step-by-step Claude Doc for publishing a snapshot. Then pushed the curator's edit to the "From shouts to growls" story and the new World atlas (generated 2026-12-26).

- **2026-12-26 (filter counts speed)** - the Browse sidebar's counts are now worked out in the web server (`services/facetIndex.js`): the filter rules stay in SQL, the database is asked only which songs a newly ticked filter matches, and held answers are dropped as soon as the data changes. The same counts as before for all 157 filter combinations recorded beforehand; typical request 74 ms to 9 ms locally, a freshly started server answers its first click in 17 ms; live went from 2.3-5.5 s to 0.12-0.25 s after publishing (`3661aa2`), with sidebar counts matching search totals. Backend 1498 tests; the restricted role runs it.
- **2026-12-26 (similar songs speed)** - "You might also like" is now ranked in the web server from vectors held in memory (`services/similarVectors.js`) instead of multiplied out in SQL: the same songs in the same order for 60 real songs (106 lists), median 2,261 ms to 11 ms locally; live was 15-20 s with some 500s. The publish and lyric gates are still read from the database on every request. The filter-count lag (3-5 s live) is not changed. Noticed, not changed: the local copy of the restricted web role lacks SELECT on `site_text`, so `npm run smoke:public` fails on `/api/content/text` (live answers it).
- **2026-12-26 (visitor feedback: pinned header, filter heading)** - the public header now stays on screen (on narrow screens only the menu row), with anchor jumps, the filter column and the Reference jump bar offset below it, and menu clicks starting at the top; a filter heading's hover text closes on click and returns on a new hover; the selected-count badge is smaller and spaced. Speed, measured, **not changed**: on the live site `browse-facets` takes 3-5 s (27 queries, about 0.25 s locally), and `songs/:id/similar` takes 15-20 s or fails with a 500 at the web role's 15 s statement timeout (2.3 s locally). Options put to the curator: compute similarity in the web server from vectors held in memory, and cache the filter counts.
- **2026-12-26 (clear button on search boxes)** - all ten search and filter boxes (admin and public) got a ✕ through one wrapper, `ClearableField`; `searchClear.test.js` fails for a new search box without it. Frontend 952 tests, lint 0 errors, build ok; checked in the browser, admin boxes on made-up data. Then fixed, at the curator's request: the song map's "Find a song" box took its text straight from the page address, which lost letters typed very fast and sent the cursor to the end after a letter typed mid-word; it now uses `useSearchText` (moved to `components/`). Checked in the browser (no component test runner).
- **2026-12-26 (YouTube Music links)** - branch `session-youtube-music`. Migration 037 (platform and source values, `songs.youtube_music_searched_at`, the trigger); `youtubeSearch.lookupVideos` / `searchMusicVideos`; the YouTube part of the platform-links run; Listen on, admin card and panel, and the broken-link report choice; two test files that shared fixtures or counted the whole table were fixed. After the final review: a 429 from YouTube also ends the run as "allowance used up"; `searchExport.test.js` no longer fails at random under the test runner (its log lines are silenced). Backend 1460 and frontend 943 tests passed. Then, at the curator's request: review items 19-25 fixed (migration 037's trigger updated and re-applied locally, row counts unchanged) and the **Broken video** list now compares the video tried with the one the analysis would hear. Backend 1470 and frontend 944 tests pass.
- **2026-12-26 (search findability)** - branch `session-seo`. New `services/pageData.js`, `pageResolver.js`, `pageHtml.js`, `utils/pageWords.js` and `data/page_words.json` (the one copy of the title wording, read by server and app); `serveFrontend` fills each address, serves the sitemap and robots, and answers 404 for unknown ones; the app gained a "Page not found" page and matching titles; a collaboration's artists now show in credited order. Curator follow-ups: the song text's "About" line names only subject-page terms (no attitudes or groups of people); the Search Console steps are the curator's task at the top of Next Tasks.
- **2026-12-26 (playlist songs and Check songs)** - branch `session-artist-links`. New `services/bandCheck/songCheck.js` and `check-songs` route; the Bandcamp reader takes `first` and `done`; `artists.get` carries `playlist_songs`. Backend 1404/1404, frontend 938/938, lint 0 errors, build and `check:bundle` ok. Screen checked against made-up data at desktop and 390px; the check itself was run read-only against real pages (Sect, Gojira, Homeboy Sandman, Mindset). A large catalogue can take about 25 seconds. A fresh reviewer found three ways the answer could mislead (an unreadable release reported as not found, a single counted as same release, reading stopping before the album); all three are fixed. After the curator's smoke the reader was fixed for albums linked from a band's front page (the Catalogue tab reads them too) and for false label pages; backend 1410/1410.
- **2026-12-25 (artist page links table)** - branch `session-artist-links`. New `services/artistLinks.js` and `accept-link` route; the enrichment review now reads the staged website, Wikipedia page and Bandcamp location; `LinksTable`, `LinkFinder` and `TopLinks` replace the identify panel and the website field. Backend 1386/1386 (one earlier run had a Node test-runner reporting fault on the search export file; the file passed 5/5 alone and the rerun was clean), frontend 931/931 (after the review fixes), lint 0 errors, build and `check:bundle` ok. Screen checked against made-up data at desktop and 390px, not against the real admin. Review fixes: a Search Bandcamp / Search the web link in the finder, section 1 no longer says "done" while a suggestion waits, a rejected MusicBrainz match is no longer offered, and the Bandcamp location names its page when a different one is saved.
- **2026-12-25 (featured songs swipe row)** - branch `session-featured-carousel`. Phones get the 8 featured songs as a swipeable row (`HomePage.jsx`, `utils/carousel.js`, `components.css`); route cap raised from 4 to 8; song-card covers load lazily so cards hidden on wide screens fetch nothing. Backend 1373/1373, frontend 917/917, lint 0 errors, build and `check:bundle` ok; `smoke:public` fails only the known local `site_text` grant.
- **2026-12-25 (catalogue publish; lyric summaries V3.1.1)** - The analysis project rewrote the 1,022 lyric "In short" summaries in the database ([handoff](MAIN_PROJECT_LYRIC_SUMMARY_V3_HANDOFF.md)); no code change. Its numbers hold except that five published songs with lyrics, not four, had no current analysis, and two summaries (45 and 79), not one, open with "This". Summary tests 97 backend and 8 frontend pass. The curator published a new snapshot, the first later publish to the live site: live and local then matched (1,345 songs, 26 fewer than the site listed before; summaries, filter lists and totals the same) and 25 public requests succeeded. The `verifySnapshot.js` result on the live database has not been reported yet. **World atlas: still 41 countries out of step, because the export counts proposed countries** (United States 215 artists / 470 songs against 105 / 275 confirmed), which visitors see as faint blank hexagons. The export made 2026-12-24T23:57 UTC has the same fault and is left uncommitted; the curator has a note for the analysis project.
- **2026-12-24 (review save over 300)** - Curator could not save 483 languages: the screen sent every ticked row in one request and the server takes 300, so it refused the lot (nothing was saved). Review languages and Review countries now send blocks of 300 and say how many may be unsaved if a block fails. Frontend tests 913/913, lint 0 errors, build ok, both screens clicked against a stand-in server; reviewed by me only. Curator approved; merged and pushed.
- **2026-12-24 (one-term groups)** - The six filter groups that hold a single term are now one tick box named after the term (Fish and Marine Life, Satire & Parody, Moral Consistency, Care Ethics, Atrocity Comparison, Retributive Justice). Filter only: About, song pages and the Song map still use the group names. Frontend tests 909/909, backend 1372/1372, lint 0 errors, build ok, ticked and unticked on screen including an old group link; reviewed by me only. Curator approved; merged and pushed.
- **2026-12-24 (three-level filter)** - "Targets & Species" is now two categories, **Species** and **Industries & Ideologies**, and every analysis category is three levels deep (category, group, term): the middle level is gone from the home filter, song page, About > Reference and the Song map (which now colours by the same group headings, smallest folded into "Other"). Stored analysis and old links are unchanged. Theme Arcs still colours by the four old theme headings. Frontend tests 907/907, backend 1371/1371, lint 0 errors, build ok, checked on screen; reviewed by me only. Curator approved; merged and pushed.
- **2026-12-24 (phone figures)** - The Data views and story figures are now pictures on phones instead of falling back to tables (turned Punchcard and Theme Arcs, stacked Animals bubbles, bars and dot rows in the stories, a **View** drop-down in place of the seven buttons); computer screens are unchanged. Holding the Mic's size key stacks each circle over its label. New picture on the Explore > Data card. Frontend tests 903/903, lint 0 errors, build ok, phone widths 390 and 320 checked in a simulated screen (not a real phone); reviewed by me only. Curator looked on the PC and asked for the two follow-ups; merged and pushed.
- **2026-12-24 (quieter line, fresh form)** - The "Tell us" line on song and artist pages is smaller and muted; the Suggest menu link opens a fresh form; the waiting message says to tick the spam check's box if it shows one.
- **2026-12-24 (form centred, footer link)** - The suggestion form is centred in the page, and **Feedback on this page** on a song or artist page opens the form about that song or artist.
- **2026-12-24 (suggestion form improved)** - One **Tell us** button on song and artist pages; clearer reasons (including "doesn't fit the playlist" and "something interesting"); a broken link now needs a short description; the About line names the song and artist (the artist name was missing before). No database change.
- **2026-12-24 (suggestions opened)** - The curator set the Turnstile keys and signing secret in Render; `/suggest` is live. Their first test found Send staying off with no reason given (a link without `https://`, or an empty starred box, did this). The page now says why.
- **2026-12-24 (visitor counting on the live site)** - The rate limits were keyed on a Render relay address (the count from one connection jumped), so visitors shared their limits. `TRUST_PROXY` is now 2 in `render.yaml`: steady count, made-up forwarded addresses ignored, on both web addresses. A check from a second network (phone) is still to do.
- **2026-12-24 (link preview, closed filters, re-publish)** - WhatsApp showed no preview picture: added `og:url` (Meta lists it as required), with `serveFrontend` putting the requested path into it. The Genre filter now starts closed on the home and Artists pages. Re-publishing the catalogue rehearsed on a throwaway database: found that the role SQL fails after a restore script (empty `search_path`), fixed, and added `webRoleSql.js --grants-only`; steps in `docs/PUBLISH_SNAPSHOT.md`. World atlas is out of step for 41 countries: ask the analysis project for an export.
- **2026-12-24 (domain and share pictures, on `session-domain`)** - `veganplaylist.org` connected (Cloudflare DNS only, verified in Render) and checked live: certificate valid, `www`/`http` forward, pages and data answer, admin routes 404, no console errors on home, a song, the map and Words. Added the phone home-screen icon, the shared-link picture and the description / Open Graph tags in `index.html`; build allow-list updated.
- **2026-12-24 (logo, on `session-logo`)** - adopted the analysis project's F2 mark (`docs/MAIN_PROJECT_BRAND_LOGO_HANDOFF.md`, files in `docs/brand_logo_assets/`, mock-ups in `docs/design/2026-12-24-logo-review/`): mark beside the title (`components/BrandMark.jsx`, 36 px, 30 px on phones), `public/favicon.svg`, `vite.svg` removed, build allow-list updated (the handoff's copy step would have failed the build). Not done: PNG home-screen and link-preview images. Told the curator that a V with a leaf is close in idea to the European V-Label certification mark (F1, without the leaf, is in the package). **Domain:** the curator bought one and is adding it in Cloudflare; connecting it to Render (plan Task 8b) waits until Cloudflare shows it active.
- **2026-12-24 (artist pages, on `session-artist-pages`)** - fixed the phone header that cut artist names off (pushed, live), wrote the artist pages review, then built the curator's choices: new artist page, compact Artists list with Genre / Active years / Country filters and state in the address, shared filter drawer (`FilterDrawer`), `GET /artist-filter-options` reshaped, `ArtistSearchAndFilter.jsx` and the old artist styles removed. Then, at the curator's ask, a genre family's tick box shows a dash when only genres inside it are ticked (Artists and song filters). Also fixed: a link naming a whole genre (`/?parent_genres=punk`, used by the Data pages' Browse links) ticked the box but filtered nothing; the song and artist searches now read such a family as everything inside it (`genreLinks.test.js`). Merged and pushed, then pushed once more: the first version worked out each song's genre family in SQL, which took 22 s for the filter sidebar on the live server, so the family is now turned into a plain list of its genres. Noticed, not fixed: the live filter sidebar takes about 7 s to load even with no filters. Then, on `session-filtered-buttons` at the curator's ask: the buttons and the "N songs found" heading now follow every filter, because `/search` says whether anything narrowed the list (`filtered`, from `liveSearchParts`) instead of the page guessing from a partial list. Noticed, not fixed: filtering by anything other than search text, genre or year (a country, a theme) shows "Showing N songs" and no Add all / Open all, because the server's `filters_applied` lists only those.
- **2026-12-24 (home page review and changes, on `session-home-page`)** - wrote the review with mock-ups, then built the curator's choices: hero and nav spacing, edge-to-edge card art, sideways phone cards, right-aligned filter +/−, and a Country filter (`browseFilters.js`, `services/countryFacets.js`, `CountryFilter.jsx`). Deleted 24 test songs locally, fixed the two tests that left rows behind, and (curator's yes) deleted the older leftovers: 174 blank-named albums, 2 `ZZZWB` albums, 5 `ZZZWB` artists (backup `backups/removed-test-leftovers-2026-12-24.json`). Merged to `main` and pushed. Backend 1345/1345, frontend 850/850, lint no errors, build passes; checked in Chrome at 1280, 390, 360 and 320px (header and cards) and the filter on desktop and in the 390px drawer.
- **2026-12-23 (Render hosting code, on `session-render-hosting`)** - Tasks 1-5 and 7 plus 4a-4d. `poolConfig.js` `DB_SSL=private`; `middleware/csp.js`, `serveFrontend.js`, `bandwidthBudget.js`, `cdnCache.js`; the `heavy` limiter in `limits.js`; `createApp({staticDir, budget, cdnCache})` and `server.js` wiring (a start-up line per guard that is on); `render.yaml`. Full backend suite 1328/1328 before Task 5; Task 5 added `renderYaml.test.js` (6 tests). `docs/PUBLISH_SNAPSHOT.md` now has the Render routine, the cost-guard table and the custom-domain steps; `CLAUDE.md` has one Render bullet. Merged to `main` and pushed 2026-12-23; not deployed.
- **2026-12-23 (Render cost protection, planning only)** - no code written, no branch. Discussed Render's pricing and absence of a spending cap with the curator; measured the built frontend and the public API payloads against the running backend (read-only); added cost-protection section 7 to the Render spec and Tasks 4a, 4b, 4c, 4d and 8b to the Render plan (heavy-payload limit, daily bandwidth budget, CDN cache headers, a local look at each guard, then the domain and Cloudflare steps); amended the spec's "no CDN" and "domain later" lines. Next: the curator chooses the execution method (recommended native), then branch `session-render-hosting` and Task 1.
- **2026-12-21 (Last items + Site text)** - branch `session-last-items`. Explore order/name, footer feedback link, text audit pack (`docs/TEXT_AUDIT.md`), Review languages (`languageTiers.js`, `curation.languageReview*`, `LanguagesReview.jsx`; Language suggested rail retired), exact Apple confirm (`platformLinks.confirmExact`, `strictTitle`), `artistEnrichment.fillSafe` + `FillSafePanel`, `dataProgress.js`, `CURATOR_DATA_WORK.md`, `DEFERRED_MINORS.md` sweep and fixes, Site text (migration 036 `site_text`, `siteFields.js`, `siteText.js`, `contentPages.js` incl. stories, `GET /api/content/text`, `SiteTextArea` / `SiteFieldsEditor` / `PagesEditor`), shared playlist view simplified. A first Site text design (per-block Review tracker) was built, rejected at smoke and replaced the same day. Backend 1,291 / frontend 834 tests; lint 0 errors; build and bundle check clean; axe 0 on the touched routes.
- **2026-12-20 (Explore > World)** - branch `session-explore-world`, 10 tasks natively. Atlas tracked and loaded (`worldAtlas.js`), `world.js` + `/api/analytics/world` (+ privacy-scan entries, `checkWorldAtlas.js`, the pipeline request, publish-routine step), frontend pure modules (`worldGeo`, `worldModel`, `worldUrlState`, `worldCamera`) with tests, canvas renderer and hook, the page (HUD, legend, year range), the country drawer, Finder, Table view and keyboard path, landing card live with an image. Fixed on the way: Venezuela does have atlas hexes; the year sliders were 16 px tall (WCAG 2.5.8), now 24 px. Not pushed; awaiting the curator's smoke.
- **2026-12-20 (My playlist)** - branch `session-my-playlist`, 9 tasks natively. Pure `myPlaylist.js` and `playlistExport.js` (YouTube cap measured: 60 ids gave a list of 50), backend `browseQuery.js` + `GET /api/spotify/songs/by-ids` + `/search/export` (tests `songsByIds`, `searchExport`; `smoke:public` extended), `myPlaylistStore` + `PlaylistStatus` + `AddToPlaylistButton`, Add buttons on every song surface, `/my-playlist` page, nav item and routes (old public Playlists pages deleted), Browse `BrowseBulkActions`, Admin nav link dev-only and the "Last reviewed" guidance corrected, accessibility sweep of the new surfaces.
- **2026-12-20 (Accessibility review)** - branch `session-accessibility`, 10 tasks natively. Task 1: `eslint-plugin-jsx-a11y` + `axe-core` (devDependencies), 30 lint findings fixed, `docs/ACCESSIBILITY_CHECK.md`. Task 2: skip link, `main#main-content`, `focusPolicy`, `useDocumentTitle` / `pageTitles`, contrast token and focus ring, underlined prose links. Task 3: card links, pagination nav, results status, filter drawer dialog. Task 4: 2D map keyboard (`keyMove`, `panBy`), selected-song status, target sizes, phone toolbar. Task 5: Data lenses (toggle wrap). Task 6: Story 2 mark names, focusable table regions. Task 7: Reference link and jump focus. Task 8: 320 px reflow (body min-width), text spacing, 24 px targets, reduced-motion rule. Task 9: `/accessibility` statement. Task 10: final sweep (52 runs, all clean), docs, verification (backend 1196/1196, `smoke:public` passed, frontend 747 tests, lint 0 errors, build and `check:bundle` ok).
- **2026-12-19 (Data Story 2)** - branch `session-data-story-2` (from `session-data-stories`). Spec, plan, `storyCohort.js` extended (targets, worlds, focus group, `n_overlap` / `n_codes` / `pct_world` / `n_pair` / `n_focus` / `pct_focus` tokens, `COHORT_ONLY` targets and moral_frames), `storyExamples.js` (computed example exclusion), `storyTargetCharts.js` (four payloads: `focus-shift`, `genre-signature`, `bipartite-flow`, `world-treemap`), the story file `who-gets-named.md`, `targetChartModels.js` and the four panels (`FocusShiftPanel`, `GenreSignaturePanel`, `BipartiteFlowPanel`, `WorldTreemapPanel`), `--story2-*` colours. Every chart has a Table view; below 560 px the slopegraph, ribbon web and treemap become tables, the genre bars stack. Tests `storyTargets|storiesTargetLoad|storyExamples|storyTargetCharts.test.js` (sentinels `ZZZSD1`-`ZZZSD4`, album years 1853-1854), `targetChartModels.test.js`. Browser-checked in Chrome at desktop width and with the panel capped at 340 px (no real phone). Not merged, not pushed.
- **2026-12-19 (Data Story 1)** - branch `session-data-stories`. Spec, plan, `storyCohort.js` (live cohort + share/median + 10-song rule), five cohort tokens, `storyCharts.js` (three chart payloads), the story file, `storyChartModels.js` and the three panels (`UnitFieldPanel`, `ProfileShiftPanel`, `ContrastMirrorPanel`) with `--story1-*` styles; StoryPage switches on the chart variant. Verified: backend `npm test` 1152/1152 serial (a parallel `node --test` showed 7 DB-contention failures that pass serially), frontend `node --test` 711/711, lint 0 errors, build clean; the three panels checked in Chrome on live data (a real phone-width window could not be set; narrow containers were checked instead).

- **2026-12-19 (Pre-freeze loose ends)** - branch `session-loose-ends`: clickable Songs and Artists tiles; Previous / Next through the list a song was opened from; song workbench side column reordered (Links, Video first) and the summary editors moved into the Lyrics and Audio panels. Pushed `main` (`6432f9a`) at the start of the session; added the background-play idea to the pre-freeze list as item (vi). Frontend 698/698.
- **2026-12-16 (Public suggestions)** - branch `session-public-suggestions`, built natively from a 12-task plan; awaiting the curator's smoke and "Merge". Migrations 034 / 035; `utils/suggestionInput.js`, `services/suggestionGuards.js` / `suggestions.js` / `suggestionPull.js` / `publishGate.js` / `suggestionReports.js`, `routes/suggestions.js`, `scripts/pullSuggestions.js` / `publishGate.js` / `pullRoleSql.js`, changes to `webRoleSql.js`, `snapshotCommand.js`, `verifySnapshot.js`, `publicSmoke.js`, `dataBoundary.js`; admin Reports queue; public `/suggest` page, correction links and Suggest nav item; old Submit form and `/api/submissions` removed. Docs: `CLAUDE.md`, `PUBLISH_SNAPSHOT.md` (hosting-day steps), `backend/scripts/README.md`. Backend 1127/1127.
- **2026-12-14 (Country review: smoke follow-ups)** - the curator's smoke passed steps 2, 3 and 6; two fixes on the same branch: Basics can Accept a locked country by hand (per row, match not approved; never for a rejected or wrong-identity match) and Back from an artist opened out of Review countries returns to it. Then added (curator: yes): **International** as a saveable country choice (first in the select; not a country name, so the map must skip it), for a band that has worked in several countries such as Futuro Vegan Pop (saved as Spain for now; change it in Basics). Backend 1071/1071, frontend 677/677.
- **2026-12-14 (Bulk country-review queue)** - branch `session-country-review`, built natively from a 7-task plan, curator-smoked and merged to `main`. `tierOf` + `countryQueue` / `countryCounts` / `saveCountries` in `services/artistEnrichment.js`, `utils/countryNames.js`, three admin routes, `CountriesReview` + `countryReviewModel` and a Countries group in `ArtistsArea`. Backend 1068/1068, frontend 675/675, lint 0 errors, build clean, `smoke:public` passed.
- **2026-12-13 (Explore > Data Phase 6b: Theme Arcs lens)** - branch `session-explore-data-phase6b`, built natively from a 7-task plan; curator-smoked and merged to `main` (`4e376db`). `themesModel` / `themesText` / `themesGeometry` (pure, node-tested), `ThemesChart` / `ThemesLens` / `ThemesPreview`, `deriveThemes` / `formatThemes`, `themesPreview`, the route `themes`, the strip pill and the live landing card. Frontend only.
- **2026-12-13 (Explore > Data Phase 6a: Holding the Mic lens)** - branch `session-explore-data-phase6a`, built natively from a 7-task plan; curator-smoked and merged to `main` (`cb4272f`). `emo` dimension and `rowMax` / `colMax` caps in the Punchcard model, `micModel` / `micText` (pure, node-tested), `MicGrid` / `MicLens` / `MicPreview`, `deriveMic` / `formatMic`, `micPreview`, the route `voices`, the strip pill and the live landing card. Frontend only.
- **2026-12-13 (Explore > Data Phase 5: Animals & Industries lens)** - branch `session-explore-data-phase5`, built natively from an 8-task plan, curator-smoked and merged to `main` (`7702763`). `animalsModel` / `animalsGeometry` / `animalsText` (pure, node-tested), `AnimalsChart` / `AnimalsLens` / `AnimalsPreview`, `deriveAnimals` / `formatAnimals`, `animalsPreview`, the route, the strip pill and the live landing card; `dotDiff` keeps a leaving dot's extra fields. Frontend only.
- **2026-12-13 (Explore > Data Phase 4: Punchcard lens, Arguments retired)** - branch `session-explore-data-phase4`, curator-smoked and merged to `main` (`b6a0909`). Brainstormed, designed (curator chose to remove Arguments now), planned and built natively: `punchcardModel` / `punchcardText` / `punchcardGeometry` (pure, node-tested), `derivePunchcard` / `formatPunchcard`, `PunchcardLens` + `PunchcardChart` + `PunchcardPreview`, the route, the live landing card, then removal of the Arguments tab and its code and CSS. One Vite stale-transform episode (the served `dataLenses.js` still said `built: false` until the file was touched). Curator smoke (2026-12-13) passed steps 2-9; two follow-ups done on the branch: dot sizes now glide when the dot size (or comparison) changes, and the controls sit on three lines (Comparison; Rows + Columns; Dot size). See Current State for the smoke test.
- **2026-12-12 (Curator-edited summaries, launch sequence step 1)** - branch `session-curator-summaries`. Agreed the launch order and a website feature freeze on 23 December (sequence at the top of Next Tasks); brainstormed, designed and planned the summary editing, then built it natively in seven tasks: migration 033 + data-boundary entry; `summaryOverlay.js`; the overlay in the song-page lyrics and sound reads and the Words blurb; the writer, workbench view and route; the Polish summaries queue; the Summaries panel and rail item; docs. Backend 1035/1035, frontend 534/534 (after the final-review fix pass). `smoke:public` needed the curator's grant on `song_summaries` (run; now passes). A final-review fix pass followed the build (save on leaving the box, confirm on revert, invisible-text guard). Curator-smoked and merged to `main` the same day (fast-forward `a93da2f`).
- **2026-12-12 (Data fix: Song 1's placeholder video removed)** - no code change. On 2026-12-05 22:04 a test `youtube_videos` row (id 6293, `dQw4w9WgXcQ`, Rick Astley) was added to Song 1 with `is_primary = true`, demoting the real video (id 1259, `RbvTfvUaBxM`) to non-primary; the analysis project's audio cache then invalidated Song 1's audio analysis and left it `UNAVAILABLE`. At the analysis project's request, row 6293 was deleted and row 1259 set back to `is_primary = true` (one transaction, guarded by song id and youtube id; no `songs.audio_video_id` pointed at either row). Song 1 now has a single video, the primary. **Not done here:** `song_audio_analysis` is analysis-owned and read-only to the web app, so Song 1's audio row stays `UNAVAILABLE` until the analysis project re-runs it against the restored primary. A full pre-fix backup is `backups/vegan_playlist_20261211_222801.dump` (gitignored; includes lyrics, keep it local). Likely cause: a smoke test that added a video through the admin Videos panel and was never cleaned up (not confirmed).

- **2026-12-10 (Explore > Data sketchbook, Phase 3: Sound Shape lens)** - branch `session-explore-data-phase3`. Committed and pushed the analysis project's Data Story 1 handoff and template to `main` and queued the stories behind Explore > Data (`caf686a`). Wrote the Phase 3 plan and ran it as subagent-driven development: Task 1 `beeswarmModel.js` (lanes, axis, deterministic placement); Task 2 `soundText.js` and the `met` / `grp` / `drw` URL state (review caught a caption that claimed every genre over the floor had a lane, fixed); Task 3 `dotFlight.js` / `useDotFlight.js`; Task 4 `BeeswarmChart.jsx` / `SoundLens.jsx`, route, CSS and the built flag (the implementer found and fixed two glide bugs in the browser: a scrollbar-driven relayout wiping the entering and leaving dots, and React node moves cancelling CSS transitions); Task 5 the landing card's miniature. Final whole-branch review: Ready to merge, no Critical or Important findings. One copy fix (card hint "speed or loudness"). Verified: frontend 524/524, lint 0 errors, build and `check:bundle` clean, backend 1005/1005 serial, `smoke:public` PASS; Sound lens seen in Chrome on live data. Curator-smoked and merged to `main` the same day (fast-forward).
- **2026-12-10 (Explore > Data sketchbook, Phase 2: shell, shared kit, Over Time lens)** - branch `session-explore-data-phase2`. Built the six-card landing at `/explore/data`, the strip, the Over Time lens (Track and Stream style toggles, stream, era scrubber, bump chart, legend spotlight, Table view, song drawer, URL state) and the shared kit above, then retired the old Over time tab and its dead code (7 tests removed). Seven tasks with a review after each (one fix round on the tween hook, one polish round after the first browser pass: tween order, focus scroll, touch-action, debounced hover URL write, dataset hook). Frontend 457/457, lint 0 errors, build and `check:bundle` clean, backend 1005/1005 serial, `smoke:public` PASS; browser pass 1 done by the controller (what was and was not seen is in Current State). Not merged: final review and the curator's smoke test and go pending.
- **2026-12-10 (Explore > Data sketchbook: review, design, plan, Phase 1 backend)** - branch `session-explore-data-phase1`. Reviewed the new handoff and template against the code and the live database, wrote the design and a six-task plan, and built Phase 1 (payload fields, full code arrays, `meta`, taxonomy-derived lens groups, cache dedupe and stale-if-error, gzip, temporary legacy adapter). Backend 1005/1005, frontend 377/377, lint/build/bundle clean, `smoke:public` PASS, old tabs checked in the browser. Not merged: final review and the curator's go pending.

- **2026-12-09 (Planning session: Stories tab, Explore landing, Phase 5.2 design)** - Tidied the Next Tasks section (old text in `NEXT_TASKS_ARCHIVE.md`); wrote `docs/DATA_STORIES_GUIDE.md` for the analysis agent; made Stories its own Explore tab; built and merged the Explore landing page (see the entry below); chose Render for hosting and wrote the approved design and the eight-task plan (commits `98d7536`, `7eab698`). **No hosting code written; no smoke test needed for the planning commits.** Next: choose the execution method, create `session-render-hosting`, start with Task 1.
- **2026-12-09 (Explore landing page)** - branch `session-explore-landing`, curator-smoked, merged to `main` (`867da38`). `/explore` became a landing page of option cards with previews; map moved to `/explore/map`; slim "← Explore" header on every option page; old map links redirect; World map is a non-clickable coming-soon card; nav highlight fixed for sub-pages. Frontend only; lint, build and 374 frontend tests green; checked in Chrome. Docs: `CLAUDE.md`, `PRD.md`.

- **2026-12-09 (Stories as its own Explore tab)** - branch `session-stories-top-tab`, curator-smoked, merged to `main` (`527a73b`). Stories moved from Explore > Data to a top-level Explore tab (`/explore/stories`, `/explore/stories/:slug`); old Data URLs redirect; `/explore/data` now opens Over time; tab order Map, Stories, Data, Words. Frontend only; lint, build and 362 frontend tests green; checked in Chrome. Docs: `CLAUDE.md`, `PRD.md`. Earlier the same day: Next Tasks rewritten (archive `docs/NEXT_TASKS_ARCHIVE.md`) and `docs/DATA_STORIES_GUIDE.md` added.

- **2026-12-09 (Simpler filters and dashboard)** - branch `session-simpler-filters-dashboard`, curator-smoked, merged to `main` (`ffb8b16`). Browse sidebar flattened with hover descriptions on every heading and option (`InfoTip` row wrapper), seven lyric/sound headings renamed at the source, `key` on song-analysis attributes; new `GET /api/admin/curation/overview` + `services/overview.js`, `leads.leadCounts`, `utils/dashboardModel.js`; the Dashboard, Spotify check bar and platform-links line rewritten. Backend 983/983, frontend 362/362, bundle check ok. Final review fix: hover text now reaches screen readers (`aria-describedby`) and a filter heading's hint opens on keyboard focus. `PRD.md` sidebar lines and `CLAUDE.md` updated; `PROJECT_PLAN.md` unchanged. **After the curator's smoke test (same day):** every filter heading now has a hover hint (Genre, The lyrics, Sound, Tempo, Show only and Language had none); the Spotify check bar is a structured table (status word, one row per count with a quiet View list link, Pull/Push buttons in a fixed column) instead of orange links; the reviewer's minors were fixed: Arguments charts say "Attitude" (presets "Genre, attitude, action" and "Voice, attitude, emotion", Over time chart title), the overview no longer carries the unread `platformLinks` and the unused `GET /curation/catalogue-stats` route is deleted, a payload with no quality counts shows a dot instead of "OK", Leads card rows open `/admin/leads?status=checked|dismissed` (`LeadsArea` reads the param), and tooltips ignore touch taps and mouse clicks (hover and keyboard focus only, via `:focus-visible`). Backend 983/983, frontend 362/362.

- **2026-12-06 (Security hardening, review-fix pass)** - branch `session-security-review-fixes`, merged to `main` (`cc55b0d`). A fresh reviewer's findings on Parts A-C, fixed test-first: public search no longer reads `your_review` and treats `%`/`_` literally; role-SQL tests can fail; wrong admin header guesses are rate-limited; 5 MB parser only with the admin; `TRUST_PROXY` hop count only; submissions are off unless `SUBMISSIONS_ENABLED=true` (status route, hidden Submit link and "not open yet" page, role has no submissions access); `verifySnapshot` checks role privileges and prints status counts; `PUBLISH_SNAPSHOT.md` re-runs the role SQL after every restore. Backend 974/974, frontend 352/352, build and bundle check clean. Curator must re-run the role SQL and `npm run smoke:public`. `PROJECT_PLAN.md` unchanged in structure (Phase 5.2 hosting still open).

- **2026-12-06 (Security hardening, Part A: public holes)** - branch `session-security-a-public` (not merged; awaits the curator's smoke and "Merge"). Nine tasks A1-A9, TDD throughout: validators, `app.js` factory (helmet, CORS allow-list, rate limits, body limits, central error handler), deleted public write routes and `/bulk-upload`, live-song gate on the analysis routes, paging/id validation, submission caps, http(s)-only links and relative `/api` URLs in the frontend, dependency patching (0 audit findings), `frontend/public/` prebuild guard, expanded privacy tests and the long-evidence report (0 over-400-character quotes in the served pass). Backend 915/915, frontend 345/345, lint 0 errors, build clean. See Current State for the two findings (analysis pipeline re-creates `vector_space.json`; 20 long quotes only in older passes).

- **2026-12-05 (Explore > Words)** - branch `session-explore-words`, merged to `main` (`2e15689`) after the curator's smoke. New: `backend/services/words.js` + `GET /api/analytics/words` (13 tests, added to the lyrics privacy scan); frontend `ExploreWords`, `useWordsData`, `useWordsCanvas`, `WordsDock`, `WordsDrawer`, `WordsSelectionChips`, `WordsA11yMirror` and pure `wordsModel`, `wordsUrlState`, `wordsScroll`, `wordsLayout`, `backNav` (all node-tested); `SongDetailPage` Back label; `.visually-hidden` in `base.css`. Decisions: URL is the single state; snapshot read plus stale-if-error plus defensive assembly for analysis-agent updates; font-scale retry before dropping words; below 820 px a binary-searched per-island cap with selected words always kept; words must clear every island's heading box, not only their own (found at the 390 px smoke, RED then GREEN test; costs words at 390 px: 48 became 32); the idle pointer hint is hidden below 820 px. Backend 879/879, frontend 343/343. Merged. **After the curator's smoke (steps 1-11 and 13 working, 12 not checked):** two fixes. (1) The stage now fills the window below the page header (`ExploreWords` measures where it starts), so the hint and the Songs tab are on screen when the page opens (minimum 480 px). (2) Clicks felt slow because every click re-ran the layout (200-530 ms) before anything showed: `placeWords` now abandons a font scale at its first unplaced word (`failFast`) and finds neighbours through a grid (layout 35-170 ms), and the cloud's layout waits one frame after the click so the URL, chip and highlight show in about 40 ms (dev StrictMode doubles the layout, so production is about half the dev stall). Frontend 344/344.

- **2026-12-03 (Duplicate songs screen: reject instead of delete)** - branch `session-duplicate-reject`, **MERGED to `main` (`60366ac`) and pushed on the curator's instruction; the real-app smoke had not been run at merge time, so it is still outstanding** (see the steps in that session's hand-off: reject the older song of a group, reject a Live song and cancel, Re-include from Songs > All songs, Not a duplicate, the Spotify issues tab, title links and the back button on both tabs). `services/duplicates.js` gained `loadSongs(db)` (skips rejected songs; returns status, published, `has_lyrics` via `curation.HAS_LYRICS_SQL`, `has_analysis` via `hasAnalysisExists`, `video_count`, `has_spotify_id`; no lyric text) and `recommendedAction` was dropped; `GET /api/admin/duplicate-songs` uses it. `DuplicateManager.jsx` rewritten on the `.adm-*` admin table classes (new `dm-*` block in `admin.css`, no inline CSS or emoji) with a Reject button on every song, pure `utils/duplicateModel.js` helpers, and the Spotify Issues tab restyled (still a permanent delete with a confirm). After the final review: a Live song gets a confirm before Reject (Reject unpublishes and Re-include does not republish) and the Spotify id column was added. Later in the session: every song title on both tabs links to the workbench, and the workbench's back button returns to the screen it came from (`songsBackLink` takes `backTo` + `backLabel` in the navigation state; the Data quality tab is the `?tab=spotify-validation` URL param). Deferred minors from the final review: shared loading/error state across the two tabs, a "healthy" flash on first open of the Spotify tab, a late Rescan can re-show a just-rejected song, "Not a duplicate" double-click, Spotify Remove is a text button not the small x, no narrow-width layout, group numbers renumber after a reject. Tests `test/duplicatesLoad.test.js` (sentinel `ZZZDUP`), `test/duplicates.test.js`, `src/utils/duplicateModel.test.js`; full backend suite 866/866. Also checked this session (no change): Submit a Song works, a submission is saved as `pending` in `song_submissions` and appears in the admin **Inbox**; it only reaches To be processed after **Accept** there.

- **2026-11-29 (late; Enrichment fix pass merged, then security review and plan)** - Enrichment fix pass merged to `main` (`6e1b6e1`, pushed): conflicting facts never bulk-accepted, Accept all leaves Story suggestions pending, empty member roles filled, ungrounded bios flagged, confidence labels. Then the curator supplied an outside security review (`docs/MAIN_PROJECT_SECURITY_REVIEW.md`, left untracked); every finding was verified against the code, the live server and the database, extra issues were found (stack traces on bad JSON, `npm audit`, all-interface binding), the curator chose approach A (admin stays local, hosted site = lyric-free snapshot), and the design and plan were written and committed. **No product code changed.** Next session starts with Part A of the plan (see Next Tasks).

- **2026-11-27 (Artist workbench slice 2: Basics and members)** - branch `session-artist-workbench-basics`, NOT merged. Migration 030 (`artist_members.role`), MusicBrainz role prefill, `vegan_hints` in the reader, `basicsModel.js`, `useArtistFacts`, `BasicsSection`, `MembersTable`, `MusicBrainzFill`; `EnrichmentPanel` and `ArtistFactsPanel` removed. Mock-harness review found one layout fix (members table headers overlapped at narrow width, now a container query). Deferred: a member row's server error line stays until that row is edited again.
- **2026-11-27 (Artist workbench slice 1: shell)** - branch `session-artist-workbench`, curator-smoked and merged to `main`. Banner, tabs, section 1, done footer and the merge dialog; hook `useEnrichmentReview`; `MatchStep`, `IdentitySection`, `MergeDialog`; pure `utils/workbenchView.js` (7 tests); backend `getReview` no-proposal and `wrong_identity`, `finish` without a proposal. Old `ArtistLinksPanel` / `ArtistMergePanel` removed. Mock-harness browser review found and fixed: misaligned identity row actions, indent on narrow screens, a doubled notes heading.

- **2026-11-27 (Band website and link actions)** - branch `session-band-website`, curator-smoked and merged to `main` (`b93eb6d`); song 54's jah-lyrics.com link cleared after. Curator feedback on the Links panel: split Bandcamp from the band's own website, review existing links, show Add to playlist / Search Bandcamp only when useful. Built natively in three tasks (`isOnPlaylist` + route with tests; the Links panel rows and conditions; the guarded data move and docs). Reviewed the data (229 Bandcamp, 4 other), moved 3 band sites to their artists, left jah-lyrics.com for the curator. Verified: new tests, full backend serial suite, frontend tests, lint, build, mock-page check.

- **2026-11-27 (Links panel on the admin standard)** - branch `session-links-panel`, curator-smoked and merged to `main` (`b93eb6d`). Applied `docs/ADMIN_UI.md` to the Links panel and Other platforms (tables, inline autosave inputs, one actions line), with a mock-page layout fix pass (aligned the input column, moved the found text under the row). Also noted in Next Tasks that the artist analysis was updated (see the handoff) and the artist admin page needs a major rethink.

- **2026-11-27 (Admin video panel and UI standard)** - on `session-audio-video`, curator-smoked and merged to `main` (`e87e298`). The curator found the video rows crowded and the link hidden, and wanted a better, standard admin approach. Brainstormed with the visual companion (row layout and Listen placement chosen from mockups), spec and 2-task plan, built natively: `videoSource` helper (tested), the Listen link in the top bar, the Video panel as a table with `.adm-list` styles, and `docs/ADMIN_UI.md`. Verified: frontend tests, lint, build, and a mock-page check.

- **2026-11-27 (Audio analysis video)** - branch `session-audio-video`, curator-smoked and merged to `main` (`e87e298`). The curator wants a live video as primary while the audio analysis uses the album recording. Brainstormed (pointer vs per-video flag; pointer chosen), short spec and 2-task plan, built natively: migration 029, `videos.setAudioVideo`, the route, `is_audio_source` on the workbench read, the Broken video rule, the Video panel buttons, and the analysis-project handoff. Verified: backend 722/725 (3 known unrelated failures), lint, build.

- **2026-11-26 (Platform links on the song page)** - branch `session-platform-links`, curator-smoked and merged to `main` (`2413129`) 2026-11-27. Prompted by a prospective listener who does not use Spotify. Brainstormed, spec and plan written, built natively in six tasks: (1) migration 028 and the adapters (Spotify ISRC, Deezer by ISRC, Apple search); (2) the paced in-memory run, `reviewLink`, public and admin reads; (3) the `check-links` queue, admin routes and the public `platform_links` read; (4) the **Listen on** row replacing "Open in Spotify"; (5) the Dashboard card, the Check links rail and Confirm / Reject in the Links panel; (6) docs. Dry run first (60 songs): ISRC 60/60, Deezer 57/60, Apple 39/60. Odesli turned out to be closed. Verified: backend 715/718 (3 known unrelated failures), frontend 230/230, lint, build; UI checked in mock harnesses. Tidal waits for the curator's developer registration.

- **2026-11-26 (Check transcripts confidence sort and filter)** - branch `session-check-transcripts`, curator-smoked and merged to `main` (`6673b2f`). Requested by the curator from the analysis project's new transcript scoring. Brainstormed, spec and plan written, built natively in five tasks: queue list with `sort`/`tier` and UNINTELLIGIBLE drafts included, workbench draft fields, the pure `transcriptConfidence.js` display helper, the rail controls, row tags and draft panel, and these docs. Backend serial 691/694 (3 known `artistFacts` environment failures), privacy test 5/5, frontend 221/221, lint and build clean. See Current State and the Decision Log.
- **2026-11-26 (enrichment smoke fixes + artist merge, piece 3)** - branch `session-enrichment-review`, awaiting curator smoke (not merged, not pushed). Accept all stays on the artist and lists what it accepted (explicit Next artist); the Links panel takes a pasted MusicBrainz link or id, offers the enrichment-proposed id and confirms Clear; artist merge built end to end: migration 026 (`artist_merges`), `services/artistMerge.js` (`preview`, `merge` in one transaction with a snapshot and a stale-preview hash), two admin routes, `ArtistMergePanel` in the workbench, `Merge...` links from the shared-id notice. Backend 759/759, frontend 232/232, lint 0 errors, build clean; browser-checked through a mock harness (not against the real backend). Docs: this file, `PROJECT_PLAN.md`, `PRD.md`, `CLAUDE.md`. Next: the curator smoke, then "Merge", then the artist admin layout redesign.

- **2026-11-24 (artist enrichment piece 2, match and facts review)** - branch `session-enrichment-review`, awaiting curator smoke (not merged, not pushed). New Enrichment group on the Artists rail and a Proposed enrichment panel in the artist workbench: approve or reject the proposed MusicBrainz match beside the artist's own catalogue, then accept or skip each proposed fact and member, with Accept all, Done and Reopen. New `services/artistEnrichment.js`, migration 025 (`artist_enrichment_review` plus a unique index on `artists.musicbrainz_id`), 7 admin routes, `EnrichmentPanel.jsx`. Decisions: a shared-id `EXACT_ID` match needs approval and is listed under Possible duplicates; Accept all never approves a shared-id match and skips warned rows; Accept all is hidden after a Skip; Undo decision only for a rejected match; the proposals table is read-only to the web app (test-enforced). Final-review fix wave: the match state follows the MusicBrainz id stored now (clearing it under Links re-locks the rows; a different stored id or an `EXISTING` match is never pre-trusted) and Accept all is fill-only (empty values and new members only; the Bandcamp link only with an approved match). Verified: backend 733/733, frontend 222/222, lint 0 errors, build clean; live read-only check on the real DB (counts 726 / 151 / 8 / 0, no rows changed). Not seen in a real browser (mock harness only). Apply migration 025 on other environments; restart :5000. `PROJECT_PLAN.md` has no enrichment sessions, so it was not changed.

- **2026-11-24 (state sync, enrichment piece 2 kickoff)** - Recorded artist enrichment piece 1 as merged to `main` (`461000c`; the Current State entry still said "not merged"). Settled the review-order question from the spec (HIGH matches, duplicates, then song count). Started piece 2: plan and subagent-driven build on `session-enrichment-review`.

- **2026-11-23 (artist enrichment piece 1, provenance and published-work range)** - branch `session-enrichment-provenance`, awaiting smoke (not merged). The curator dropped the Active/Inactive idea in favour of a range of published work, so the plan changed before building: sources expanded to six names; new `first_release_year` fact (migration 024) with MusicBrainz proposing it; Active status, override UI and public `active_label` removed; public summary line shows `Released 1996–2024`; admin Facts panel links MusicBrainz/Bandcamp sources. Backend 681/681, frontend 215/215, lint 0 errors, build clean. Same day: sample source edit merged (`f5cbce0`). Next: curator smoke and Merge, then the piece 2 plan (match and facts review).

- **2026-11-23 (artist enrichment design + sample source edit)** - Finished the artist-enrichment brainstorm with the curator's decisions (last release over disbanded for Active; expand provenance sources; Layer 4 pilot rows parked; match approval for risky title-matched ids; duplicate artists resolved by a safe merge; build order provenance, review, merge) and wrote and got approval for `docs/superpowers/specs/2026-11-23-artist-enrichment-design.md` (not built). Also designed, planned and built the **sample source edit** on `session-sample-source` (migration 023, `audioAnalysis` overlay, `curation.setSampleSource`, Audio panel editor); backend 681/681, lint 0 errors, build clean; awaiting curator smoke (steps in Current State). Next: the enrichment plan for piece 1 (provenance and Active status).

- **2026-11-22 (Explore > Data Arguments, phase 2)** - branch `session-data-arguments`, awaiting smoke (not merged). Brainstormed and specced the Arguments page (flow + theme pairs), wrote a 5-task plan, then built it subagent-driven with a review per task: (1) the dataset payload gained `aud, frm, act, emo, avoc, thm` and their labels (first valid code after gating, no evidence text; 315 KB, ~46 ms); (2) pure `flowModel.js` (presets, `buildFlow` with a folded Other, strongest sentence, pathways, tables, theme pairs); (3) `flowLayout`, `browseSelectionFor`, and the `flow` URL param plus `browseHref` extras in `dataUrlState.js`; (4) the Arguments tab (`ArgumentsTab`, `FlowChart`, `PathwayList`, `FlowDetail`, `ThemePairs`, `flowPin.js`; route, tab and `data-arg-*` CSS), checked in Chrome on the live data; (4b) a polish batch (ribbons ordered by counterpart position, pin cleared on preset change, always-mounted live region, accessible units on pair counts, trailing-slash tolerant tab links); (4c) final-review fixes (genre colour order shared with Over time, `MIN_FLOW_N` floor, genre-only Browse note, "Other genre" label, pathway-list rows toggle, type token for node labels); (5) docs. Final checks: backend 672/672, frontend 209/209, lint 0 errors (4 pre-existing warnings), build OK. Phone width verified by emulation only. Pending: curator smoke (steps in Current State), then merge.
- **2026-11-22 (Explore > Data stories, phase 1)** - branch `session-data-stories`, awaiting smoke. Brainstormed the curator's feedback on phase 1 (charts did not flow with the text) into scrollytelling stories (ABC Story Lab style: narrative emerging between full-width visual panels; visuals = charts plus album art; curator rewrites the drafts), wrote the design spec and the 8-task plan, then built Tasks 1-5 inline: `services/stories.js` (pure parser, tokens, decade-share and song-card providers, loader), `routes/stories.js`, story 1 draft, privacy-test coverage, the Stories tab, story page and panels (`Reveal`/`useSeen` scroll reveal with reduced-motion and no-IntersectionObserver fallbacks, `storyModel.js` pure helpers), `SliceLayout` split out of `DataPage`, `pathLength` on line-chart polylines for the draw-in, `story-*` CSS. Backend 664/664 serial, frontend 171/171, lint 0 errors, build clean. Final whole-branch review: self-review only (no subagent was spawned; the user had not asked for one), see the end-of-session message. 
- **2026-11-22 (Explore > Data redesign, phase 1)** - branch `session-explore-data-phase1`, merged. The analysis project's handoff and prototype were reviewed and reshaped with the curator: sub-tabs inside Data (Over time, Arguments, Sound, Compare, Artists as real routes, each shown only once built), a single combined genre with no public provenance (audio-inferred genres are curator-checked; provenance is an admin detail), no song drawer (Browse covers it), no world-map or active/legacy panels until artist data exists, no AI-detected languages. Phase 1 ships the dataset endpoint, the Data shell and the Over time tab; the Chart.js dashboard, its five routes and its two dependencies are removed. Review findings fixed on the way: the old charts ignored their own filters and covered only the songs with a song-level genre; the latest lyric-analysis pass uses the codebook's tone codes (older passes used other codes), so tone is read through `cleanSelection`.
- **2026-11-22 (Sample quotes: no AI descriptions, clearer authorship)** - branch `session-sample-quotes`, merged. The analysis' own `description` of a sample is served **only for a sample with no quote** (sound effects, soundscapes: it is then the card's only text); a quoted sample never carries it, public or admin (`audioAnalysis.buildSamples`; tests assert both). "Unidentified source" now shows only under a quote. Sample cards now have a hierarchy in both places (`AudioTimeline` clip card, admin `AudioPanel` list): type and time as a small muted label, the quote as the body, and the speaker as a bold byline under it ("- Gary Yourofsky"; "Unidentified source" small, muted and italic). A speaker is still named only at HIGH identification confidence. Supersedes the earlier note that the server still serves `description` unused.
- **2026-11-22 (Language and lyrics capture)** - branch `session-language-lyrics-capture`, merged. Detected-language suggestions (`chooseLanguage`, rail Language suggested), AI draft transcripts saved through `saveLyrics` (rail Check transcripts), transcript table privacy guard, 'Similar message' on the 1188-dim lyric-hybrid vector, `placeholder` junk kind (migration 022). See Current State. Files: `backend/services/curation.js`, `routes/admin.js`, `services/explore.js`, `services/lyricsQuality.js`, `database/migrations/022_junk_placeholder.sql`, tests `languageCapture`, `lyrics_privacy`, `explore`, `junkLyrics`, `lyricsQuality`; frontend `DraftTranscript.jsx`, `DetailsPanel.jsx`, `LyricsPanel.jsx`, rails (`QueueRail`, `Dashboard`, `SongQueueList`, `SongsArea`).
- **2026-11-22 (Audio timeline: Through the song)** - branch `session-audio-timeline` (from `main` at `1c7fb99`), not yet merged. Implements the analysis project's handover (`docs/MAIN_PROJECT_AUDIO_TIMELINE_HANDOFF.md`, prototype `docs/audio_timeline_v2_refined.html`, both left untracked). Backend: `audioAnalysis` serves `timeline`, `sections`, sample `startSec`/`endSec`/`confidence`, and names a sample's source only at HIGH confidence (the sample gate `show_audio_samples` is unchanged; verified over all 1,267 rows: every timeline valid, 5,034 sections and 591 sample spans all parse). Frontend: full-width **Through the song** card at the top of Song analysis (curator's placement choice): mirrored loudness ribbon, Grit (solid) and Beat Pulse (dashed) toggles that double as the legend, section dividers and text, approved-sample hatched bands with a clip card (speaker or 'Unidentified source', description, transcript in the passage style); hover / drag / click / arrow keys; the admin Audio panel shows it ungated so the curator can judge samples before approving. Colours `#e8601f / #2a9fdc / #d94f9d` pass `validate_palette.js --mode dark --pairs all` on the card surface. Decisions: dark-only validation (the site has no light theme); ribbon is a low-chroma steel tint, not blue, so the Pulse line stays distinct; no hint text, no section pills, no YouTube seek (spec: later). Known: the section text and The Sound's summary can still name samples before approval (the earlier deferred minor); The Sound's 'Samples heard' fold now partly duplicates the clip card. Backend 617/617, frontend 146/146, lint/build clean. **Smoke round 1 (curator):** clicking the chart did not pin (hover took the cursor back at once) -> real pin mode (a click pins, hover ignored while pinned, same spot unpins; touch always pins); simplified at the curator's request: removed the section strip (time range + description) and the now-unlabelled section dividers, and the clip descriptions (the clip's quote stays). `sections` and `description` are still served but unused by the page. **Samples moved out of The Sound** (curator, same day): the 'Samples heard' fold and its `sampleHeading` helper and CSS are deleted; sample clips now appear only in Through the song (and the admin Audio panel's own list), and `hasSoundContent` no longer counts samples, so a song with only samples gets no empty Sound card. A first fix attempt crashed the page (event `currentTarget` read inside a state updater) and was caught in the browser before commit.
- **2026-11-22 (Step D: Broken video rail)** - branch `session-broken-video` (from `main` at `d0748ef`), not yet merged. Curator: songs whose audio analysis could not reach the video get a Songs rail; the fix is the existing workflow (delete the dead link, use Find videos). `curation` queue `broken-video` = included + `audioAnalysis.BROKEN_VIDEO_SQL` (UNAVAILABLE row, no OK row from any model, a video still present, none created after the failed analysis, so a replacement link clears it; no video left -> Needs video). 31 songs today. Rail, Dashboard tile and queue title added. Decisions: no link-checker over all 1,429 videos (deferred: it only matters once links rot); no 'mark checked' button. Test `test/brokenVideo.test.js` (sentinel `ZZZBRV`). Backend 606/606, frontend 134/134, lint/build clean. **Queued next (curator, 2026-11-22):** (1) the analysis will carry a **language** value to use instead of the manual one (only ~133 of ~1,333 songs have a language today); (2) a **lyrics-capture pilot** may arrive via the analysis and need a check-lyrics rail. Both wait on the analysis export shape.
- **2026-11-22 (Step B smoke fixes, round 2)** - same branch. Curator re-smoke: removed the 3D Iso/Top/Front/Side buttons (redundant; old `cam=<preset>` links still open, and the preset maths stays for the URL), removed the "Subject matter" / "In the lyrics" sub-headings, and stacked the halves inside the admin Analysis panel (it is only half the page wide) with long code labels now wrapping instead of overshooting their card.
- **2026-11-22 (Step B smoke fixes)** - same branch. Curator smoke: (1) 2D map could not zoom out far enough to clear its overlays -> `MIN_K` 1 -> 0.5, `clampView` generalised for k < 1 (unchanged for k >= 1), `formatView` compares against fit; (2) 3D panning existed (right/Shift-drag) but was invisible -> a Rotate | Pan switch in the camera pill sets what a plain drag does (`camera3d.dragModeFor`; Shift/right does the other; not in the URL); (3) song page: Song analysis now has a ruled header and two side-by-side halves, **The Lyrics** (In short, What it's about, Style & tone) and **The Sound** (its own In short, one rows card, samples fold), stacking on phones; type a step smaller, rows are label-beside-value. `soundLayout.hasSoundContent` decides one column vs two. Frontend 134/134, lint 0 errors, build OK; checked live at 920px and 420px.
- **2026-11-22 (Step B: switch the site and admin to the new audio analysis)** - branch `session-audio-switch` (from `main` at `ddfc3b8`), not yet merged. Curator: use `song_audio_analysis` everywhere and remove all old audio connections; layout B ("The Sound" replaces "In the sound", samples folded); samples hidden until approved; rail **Needs sample approval**; draft About copy approved. Built inline from the plan, test-first, in 10 tasks: (1) `acousticCodebook` rewritten over the 8-dimension codebook; (2) `audioAnalysis` service + migration 021 + shared `facetSql`; (3) browse filters/facets (`sau` join, `audio:<key>` exclude groups, tempo); (8, done before 4 so the server loads) Explore colour-by from `COLOUR_KEYS` and Similar sound over `audio_hybrid_embedding` (z-scored Euclidean deleted); (4) `getSongAnalysis` carries `audio`, public routes drop the Spotify-era fields and carry `mood`; (5) admin: `setAudioSamples`, `needs-sample-approval` queue, legacy writers removed; (6) admin Audio panel, rail, tile; (7) The Sound section, new Sound filters, mood badge, `audioFeatures.js` deleted; (9) Reference/explainer/tokens and the approved copy; (10) the legacy-name guard and docs. **Verified:** backend 601/601 serial, frontend 130/130, lint 0 errors, build clean, headless renders, spare-port live checks (see Current State). **Rulings** are in the ledger (`.superpowers/sdd/2026-11-22-audio-switch/progress.md`, git-ignored) and the final message. The :5000 dev backend was down on this branch between Tasks 1 and 8 (the server could not load) and needs a restart and migration 021 before the smoke.
- **2026-11-22 (Step A: choose a song's genre from the audio, Spotify or what it has)** - branch `session-genre-choice` (from `main` at `7a8241b`), not yet merged. Curator: surface Gemini's audio-inferred genre in the song admin page next to the current and Spotify (artist) genre, let the admin choose, and let the choice drive the live cards. **Built:** (1) **Migration 020** (`song_audio_analysis` table, plus `audio_embedding_model`, `audio_hybrid_embedding`, `audio_hybrid_model` on `song_embeddings`; idempotent, a no-op on the local DB where the analysis project already created them; **apply on any other environment**). (2) **Workbench Details panel, "Genre options":** rows for what the site shows now (with **Keep this genre** while the genre is undecided), **Spotify (artist)** and one **Audio (Gemini)** row per model (subgenre, parent, secondary, confidence), each with **Use** / **In use**, and a "Why" fold with the model's rationale and sound summary. Backend `PUT /api/admin/workbench/:id/genre-choice` (`curation.chooseGenre`) takes only a source name (`artist` / `audio` + model / `keep`); **the server reads the genre itself, the client never supplies it**. It writes `songs.genre`, `parent_genre` (via `normGenre`) and `genre_source`: new value **`spotify_artist`** for a copied artist genre, `audio_gemini` / `audio_local_mir` from the model name (`audioSourceFor`), `manual` for Keep on the song's own genre. An unrecognised model or a row with no usable subgenre is refused (`BAD_INPUT`). (3) **Two queues** (rail, Dashboard tiles): **Genre from audio** (included songs with no genre on the song or the artist that have an audio subgenre; live **269**) and **Genre conflicts** (audio parent differs from the parent of the genre the site shows, own or inherited, where the song's `genre_source` is NULL; live **403**), with a **kind of disagreement** filter (`genre-conflict-pairs`, e.g. hardcore to metal 119, hardcore to punk 68, punk to metal 39) so neighbouring-genre noise can be taken one pair at a time. Queue rows show `audio_subgenre (confidence)` or `genre to audio_subgenre`. `services/genres.parentSql` builds the parent lookup as SQL from the one hierarchy JSON so the queue compares parents inside the database with no second copy. **Verified:** backend **579/579** serial (new `test/genreChoice.test.js`, 11 tests, sentinel `ZZZGCH`); frontend node tests 117/117; lint 0 errors (same 5 warnings); build clean; spare-port routes answer 401 without the password; the options panel renders correctly (legacy, inherited, audio chosen, no options) through a headless render of the real component. **Not browser-checked:** the panel and queues by eye in the admin (behind the login). Handoff counts differed from ours (conflicts 323 vs 314 then; both have since grown as the analysis project added OK rows, now 1,266). **Restart the :5000 backend.** **Next (agreed, not started):** Step B (switch the website and admin to the new audio data and remove every old audio connection) and Step C (Explore map on audio-only points); Step B needs the analysis repo's `acoustic_codebook.json` (the curator must `/add-dir` that repo).

- **2026-11-21 (Genre on the song page, and one genre rule for cards)** - branch `session-song-genre` (from `session-genre-copies`, which was curator-smoked 2026-11-20 steps 1-3 but not yet merged), not yet merged. Curator found the song page showed no genre; it never had (the song API carried only each artist's genres), and the card tag used the artist's genres only, so it could disagree with the browse filter (of 1,045 live songs with a genre: 41 had no card tag, 185 showed a different category). **Now one rule everywhere:** the song's effective genre (own, else its primary artist's first). `services/genres.EFFECTIVE_GENRE_SUBQUERY` (join-free, so any query can add it) is served as `genre` by `GET /songs/:id`, `/search`, `/songs/featured` (both queries) and the playlist read. Song page hero stats row gains a **Genre** cell (hidden when none); `SongCard` shows the parent + genre from `song.genre` (the genre span hides when it equals the parent), no longer from `artist_genres`. **Side fix:** `EFFECTIVE_GENRE_EXPR` and the subquery now `BTRIM` the song genre first, so a whitespace-only own genre falls back to the artist like the curation queue already did. **Verified:** backend **568/568** serial (new subquery test in `genreQueues.test.js`); frontend node tests **117/117**; lint 0 errors (same 5 warnings); build clean; live on a spare-port instance: search / song page / featured / playlist return `genre`, a no-genre song returns null, and `genres=horror punk` results all carry `horror punk`. **Not browser-checked:** the Genre cell and card tags visually. **Restart the :5000 backend.**

- **2026-11-20 (Genre taxonomy follow-up: the three old copies removed)** - branch `session-genre-copies` (from `main` after the taxonomy merge `19fecba`), not yet merged. Curator smoked the taxonomy: new genres visible; **no Country entry is expected** (the public tree lists only genres a live song carries, and none has `country` / `alt-country`); **`folk punk` stays under `folk`** (curator decision). **Removed:** the artist filter's SQL `CASE` copy in `routes/spotify.js`, the hard-coded hierarchy in `ArtistSearchAndFilter.jsx` and the one in `SongCard.jsx`. Backend: `services/genres.artistParentCounts` (artist count per parent via `getParentGenre`, an artist once per parent) and `genresForParents` (every stored genre string that files under a chosen parent). **Behaviour fixes that came with it:** the artist parent filter used the hierarchy's listed subgenres, so ticking `other` returned fewer artists than its count (unlisted Spotify strings counted but never matched) - both now use the same function, so a count equals a click; a parent no artist's genres file under now returns no artists (it used to return everyone). Frontend: both components import `backend/data/genre_hierarchy.json` (the About pages already import from `backend/data`), pure helpers `utils/genreHierarchy.js` (`parentGenreOf`, `cardParentGenre`) with `genreHierarchy.test.js`. **Verified:** backend **567/567** serial; frontend node tests **118/118**; lint 0 errors (same 5 warnings); build clean; live on a spare-port instance: artist counts (punk 207, metal 164, hardcore 136, ..., other 10, spoken-word 6, world 6, classical 3) and `parent_genres=other` returns 10, `metal` 164, `country` 0. **Not browser-checked:** the artist page filter sidebar and the song-card genre tag. **Restart the :5000 backend** for the changed routes.

- **2026-11-20 (Genre taxonomy upgrade, handoff from the analysis project)** - branch `session-genre-taxonomy`, not yet merged. **Bug fixed:** `getParentGenre('rock')` / `('metal')` returned `other` (3 and 1 live songs), because a parent was not in its own array; it now resolves a parent key to itself (own-property check). **Hierarchy:** moved to `backend/data/genre_hierarchy.json` (loaded by `utils/genreMapping.js`); the four duplicate subgenres (`folk punk`, `folk rock`, `blues rock`, `pop soul`) each appear once, with the parent the stored rows already used; 17 parents (added country, classical, world, spoken-word) and ~60 new subgenres (horror punk, spoken word, comedy, latin hip hop, mincecore, crust punk, d-beat, powerviolence, synthwave, r&b, trap...). **Provenance:** migration **019** adds `songs.genre_source` (**must be applied on any other environment**; applied to the local DB); `curation.saveDetails` and the two legacy `admin.js` genre writers stamp `manual` (clearing a genre clears it); queue rows and `getWorkbench` serve the stored source, `song` for a legacy row, `artist` when inherited. `curation.normGenre` lost its parent-key workaround. **Data:** one-time `parent_genre` refresh changed 9 of 544 rows (folk pop, pop rock, acoustic rock, comedy, mincecore -> proper parents; minimalism electronic -> classical); old values saved outside the repo. **Not done on purpose:** the `genre_source` backfill (see Decision Log), `genre_confidence` / `secondary_genre`, the suffix-regex fallback, the genre-from-audio queue and the Phase 2 audio work (all in the Backlog). **Verified:** backend **565/565** serial (new `test/genreMapping.test.js`, 3 added cases in `genreQueues.test.js`); live public genre tree: `other` fell from ~100 to 15 songs (metal 361, hardcore 239, punk 232, folk 32, blues 29, hip-hop 28, rock 27, ..., spoken-word 13, world 4, classical 2); Explore's top-3 genre colours are unchanged. **Not browser-checked:** the public filter sidebar and the Explore legend with the new parents (no frontend change; they are driven by the API). **Watch:** the artist filter, `SongCard` and `routes/spotify.js` keep their own old copies of the hierarchy (Backlog). **Restart the :5000 backend** (`cd backend; npm run dev`) for the new mapping.

- **2026-11-09 (Song page analysis restyle)** - `LyricalAnalysis.jsx`: "What it's about" is now one card of label / pill rows (Lvl of Animal Focus, Themes, Subjects, Actions, Moral frames) matching the Style & tone cards; the sub-dimension caption moved into each pill's tooltip, quotes expand inside the row, the two section description lines and the inline styles were removed, and the column headers align. Parked in the Backlog: Next / Back on the song page. Follow-up the same day: the pills were dropped (terms are plain `; `-separated values like the Style & tone cards, with the sub-dimension still in the tooltip), and **Lyric highlights** now render each blank-line-separated passage as its own `<blockquote>` card with real curly quotation marks. **Italics fix:** `base.css` sets `font-synthesis: none` and only upright Public Sans was loaded, so every `italic` rule on the site rendered upright; `index.html` now also loads Public Sans italic 400 (this also italicises the hero album line and the analysis evidence quotes). Not committed yet. Live-checked songs 5 and 29 and the analysis card with quotes; tooltips and phone width not seen by eye.

- **2026-11-09 (Codebook V2.1 fallout, review pass)** - the analysis tool's Codebook V2.1 edit (curator, via another agent) dropped `intensity` (COMPONENTS now 6) and re-based `perspective` on 8 narrative-voice codes (heading "Point of view"); an interim edit removed `scalarSelectionClauses`, which made `/api/spotify/search` 500. Reviewed and tidied: export restored, unused `formatAttribute` and the unrequested `definition` on `optionsFor` removed, stale `intensity` references dropped (`analysis.js`, `browseUrlState`), 9 stale backend tests updated, `frontend/public/vector_space.json` (regenerated by the analysis tool; leaks unpublished songs) deleted and gitignored. Live data checked: latest pass has valid new perspective codes for 705 of 716 live songs (11 null), `intensity` null; older passes keep old values but are never read. **Watch:** the analysis tool must not write `vector_space.json` into `frontend/public/`. `LyricalAnalysis.jsx` gained a client-side "Lvl of Animal Focus" (Focus x Clarity) - intended by the curator.
- **2026-11-07 (Explorer round 2, smoke feedback pass)** - on `session-explorer-round2`. Curator smoke: items 3-10 fine; zooming revealed no extra labels. Changes: (1) **finer label level** - `buildTieredLabels` adds a 24-region level 2 (zoom >= 1.6 only) under the 8 coarse labels; (2) **2D pan slack** - `clampView` lets the map go 30% past the plot edge (`PAN_SLACK`), so dots can be moved clear of the year strip, and `formatView` writes a panned 1x view; (3) camera pill smaller; (4) Labels/Lines moved under Zoom/Reset; (5) **year range** - a second handle (`yf`) with Play running start to end. Backend explore tests 34/34, frontend node tests 116/116, lint 0 errors, build clean, live Chrome checks. Not seen by eye: 3D fine labels at high zoom, touch drag of the thumbs.

- **2026-11-07 (Explorer round 2: labels, year scrubber, neighbour lines, guided walk, built, awaiting smoke)** - branch `session-explorer-round2`. Native execution of the Round 2 plan (9 tasks). Curator input: 12 regions felt like too many (now 8) and label naming is subjective, so the thresholds are first guesses. Backend 552/552 serial, frontend node tests 106/106, lint 0 errors, build clean, live Chrome checks. Next: curator smoke, then the artist location map.

- **2026-11-06 (Explorer round 1, curator feedback after first look)** - same branch. Default 3D view zoomed in: `FOCAL` 1.2 -> 1.56 in `camera3d.js`, measured on the live clouds (were ~45% of plot height; presets now ~50-80%, a full Drift turn peaks ~97% on the Sound space). The camera tests now guard the axis ends of the normalised cloud instead of the unreachable cube corners. The Iso/Top/Front/Side presets and Drift moved into a second pill stacked under the 2D | 3D pill (which no longer changes width). Frontend node tests 78/78, lint 0 errors, build clean, live Chrome look.

- **2026-11-06 (Explorer round 1: 3D map + Themes colouring, built, awaiting smoke)** - branch `session-explorer-3d`. Brainstormed with the curator (visual companion: control layout A, floating toolbar), spec + plan written, built inline: normalised 3D coordinates and theme sub-dimension colour-by in `services/explore.js`; `camera3d.js`, `useOrbitCamera.js`, `MapToolbar.jsx`, 3D drawing in `ExploreMap.jsx`; URL params `dim` and `cam`. Backend 541/541, frontend node tests 74/74, lint 0 errors, build clean, live Chrome check. Round 2 and the artist location map follow.

- **2026-10-31 (Bandcamp label pages, smoked and merged)** - branch `session-leads-queue`. Catalogue read keeps only releases credited to the band on a label page (reads the grid and the embedded client list), with a visible note; nothing read when the label has none of the band. 533/533 backend tests.
- **2026-10-31 (Leads queue, smoked and merged)** - branch `session-leads-queue`. Leads tab with quick capture, duplicate handling that also blocks Checked/Dismissed re-adds, transactional Promote into an artist workbench, menu count and Dashboard tile. Migration 017. 522/522 backend tests.
- **2026-10-31 (Artist facts, BUILT, not yet smoked)** - branch `session-artist-facts`. Facts panel with Fill from MusicBrainz and field-by-field accept, members with a curator-only vegan mark, automatic Active with override, public summary + Members lines (hidden when empty). Migration 016. 502/502 backend tests.
- **2026-10-30 (Catalogue lyrics review, BUILT, not yet smoked)** - branch `session-bandcamp-lyrics`. Fetch lyrics + chips inside the Catalogue panel, lyrics saved on Apply / held-row Save, bottom panel removed. 473/473 backend tests; live read-only check changed no lyrics rows.
- **2026-10-30 (Bandcamp lyrics fetch, BUILT, not yet smoked)** - branch `session-bandcamp-lyrics`. See Current State for the full entry: whole-artist fetch with progress + review list, per-song Fetch from Bandcamp, More sites toggle, 451/451 backend tests.
- **2026-10-29 (item 4, What it's about without colour, BUILT, smoked, merged)** - branch `session-whats-about-plain`. Option C chosen from mockups, then switched to A after the smoke: dot-separated text grouped by sub-dimension caption; `subDimensionPalette.js` deleted. Lint/build clean, desktop screenshot checked; curator smoke passed.
- **2026-10-29 (Needs genre queue BUILT, smoked, merged)** - branch `session-needs-genre`. New queues `needs-genre` (352) and `genre-from-artist` (525), a Genre field with source line in the workbench Details panel, `saveDetails` genre + derived `parent_genre`, `getWorkbench` genre/artist_genre, dashboard tile and rail entries. Backend 400/400, lint 0 errors, build clean; admin UI not browser-checked. See Current State for the smoke list.
- **2026-10-27/29 (public-site design fixes, MERGED)** - branch `session-home-design` (feat commit `01c5463`), curator-smoked 2026-10-29 (all four checks passed) and merged to `main` as `c0e95ea` (no-ff, pushed). Home stat boxes now exact live songs / artists / hours (`GET /api/spotify/db-stats` returns `hours`; `utils/stats.js` deleted); sub-heading no longer repeats the song count; filter sidebar flattened (design B: no nested boxes, hairline dividers, three group labels, Song length as toggle pills, Genre shows 6 parents + "Show N more"); Links panel "Attach Spotify by search" says "No confident match found on Spotify" on a no-match. Files: `SearchAndFilter.jsx`, `GenreFilterTree.jsx`, `ThemeFacetTree.jsx`, `components.css`, `HomePage.jsx`, `LinksPanel.jsx`, `routes/spotify.js`. Lint and build clean; backend suite not re-run. **Next:** item 4 (song page "What it's about" without coloured chips).
- **2026-10-26 (I2 reject in the catalogue check BUILT, unmerged)** - branch `session-I2-reject-in-catalogue`; subagent-driven (2 code tasks + verification, per-task reviews, real-Chrome mock-harness check, opus whole-branch review, one fix + re-review). `bandCheck.addSelected` takes `rejectKeys` (rejected rows flipped only among rows the same apply created); Catalogue panel has per-song Process/Reject choices, one Apply, and "mark catalogue reviewed" prompts gated on a full, error-free read. No migration. Backend 372/372; lint 0 errors; build clean. Curator smoke passed and merged 2026-10-26. Logged (not built): edit album/released for non-Spotify songs + album/released/language as Songs dashboard "needed" items.
- **2026-10-25 (I1 Artists area BUILT, unmerged)** - branch `session-artists-area`; brainstorm, spec, plan, subagent-driven execution (8 tasks, per-task reviews, browser verification via mock harness, opus whole-branch review, fix wave + re-review). Migration 015; `services/artists.js`; four admin routes replace three; Artists area + workbench; public artist page shows Bandcamp and Website separately; ArtistsManager and Songs > Band check retired. Backend 368/368; lint 0 errors; build clean. Curator smoke pending.
- **2026-10-24 (Band check smoke)** - see entry below.

- **2026-10-24 (Band check smoke)** - curator smoked the Identify card, URL-kept search/page with Back restore, and a Bandcamp-only add: all working. Partial-cap note and single-release band untested (no suitable band found). Docs only.

- **2026-10-14 (H multi-source Band check BUILT, MERGED to `main` as `12cc1c8`)** - branch `session-band-check`; spec, plan, Tasks 1-9 with per-task review. Migration 014; `services/bandCheck/`;
  five admin routes; Songs > Band check view. Backend 341/341 serial; lint 0 errors; build clean; live read-only Bloodmouth check (73 merged songs, 37 Bandcamp-only). Curator smoke pending.

- **2026-10-13 (G junk-lyrics BUILT, unmerged)** - branch `session-junk-lyrics`; brainstorm, spec, plan, native inline execution (4 task commits).
  Migration 012; detector; service; shared-fragment hiding; Junk lyrics queue + banner. Backend 294/294 serial; lint 0; build clean; live
  reversible check on song 2592. One plan test defect ruled (fixture artist name prefix).
- **2026-10-13 (dormant Spotify link BUILT, unmerged)** - branch `session-spotify-dormant`. Bounded brainstorm in chat. Migration 011,
  `saveLinks` takes `spotify_dormant` (boolean only), workbench + public song reads expose it, `spotifyPush` skips dormant songs, LinksPanel
  checkbox, song-page link order. Backend 277/277 serial; lint 0; build clean; live-checked on song 237 then restored.
- **2026-10-13 ("No video available" BUILT, unmerged)** - branch `session-no-video`. Bounded brainstorm in chat (no spec file). Migration
  010, `curation.setNoVideo` + `PUT /workbench/:id/no-video`, queue `no-video` and the `needs-video` exclusion, VideoPanel control, song-page
  slot. Backend 275/275 serial; lint 0; build clean; public page checked live in the browser; admin panel not browser-checked (login gate).
- **2026-10-13 (sub-project F BUILT, curator-smoked and MERGED, merge `3edac04`)** - branch `session-F-spotify-push` (deleted after merge).
  Brainstorm (the curator asked whether the pull was automatic: it was not, and had no UI either), spec `80e5c9a`, plan `8ec9bdb`, five
  subagent-driven tasks (`spotifyAuth` + token store, `/api/spotify-auth` router, `spotifyPush`, admin compare/push routes, the
  Dashboard card + per-song button), a final opus review (Critical: Pull 500'd; 2 Important; all fixed in `a2dfd5d`), then the
  curator's smoke produced the follow-ups: duplicate check, faster compare + cache, Songs > Spotify sync view, origin tags
  (`bfa2d00`), and a second opus review's fixes (`731818d`). The curator accidentally pulled the 29 playlist-only tracks (all pending,
  now tagged). A stale Vite transform blanked the workbench mid-session (fixed by touching the file). Backend **272/272**; lint 0
  errors; build clean. Real-data compare: 1,220 playlist tracks, 0 to pull, 136 to push, 2 possible duplicates, 7 with no
  Spotify link, 34 on the playlist but not live. Docs updated: CLAUDE.md (9 routers, new services, components), PROJECT_PLAN (F ☑),
  PRD §11.3, TRUTH_SOURCE_DESIGN (push no longer deferred).

- **2026-10-12 (sub-project E BUILT, held for the curator's smoke)** - branch `session-E-lyrics-assist`. Curator moved the
  workbench "See song/artist page" links to their own row under the title and rejected Brave, so E's Part 1 became
  link-building only (spec revised, plan `plans/2026-10-12-E-lyrics-assist.md`). Built subagent-driven in six tasks:
  `To transcribe` + `Lyrics on hold` queues, `saveLyrics` leaving the shelf, rail/label rename, the pure
  `lyricsSearchUrls` module, and the Lyrics-panel search block + "Can't find them?" actions. Also moved the Analysis
  panel under Lyrics. Backend **230/230**; frontend utils **20/20**; lint 0 errors; build clean. Live browser smoke
  (a)-(h) all PASS on throwaway songs (cleaned up). Fresh opus whole-branch review: 0 Critical / 0 Important; its four
  Minors fixed in one wave. No migration, no new dependency, no public-page change.
- **2026-10-02 (session end)** - merged D (`f995358`); built and merged the workbench "See song page / See artist page"
  links (`2a7d324`, browser-checked on a live and a pending song); logged three curator requests (E, no-video option,
  band catalogue checker); brainstormed E and wrote its spec on `session-E-lyrics-assist` (`513462a`). No E code yet.
- **2026-10-02 (sub-project D MERGED)** - curator smoke: all working. Merged `session-D-youtube-assist` no-ff to
  `main` (`f995358`); backend 222/222, build clean (735.25 kB). Logged a new task: workbench "See song page" /
  "See artist page" quick links. Next: E.
- **2026-10-01 (sub-project D — YouTube assist, BUILT, held for the curator's smoke)** - branch
  `session-D-youtube-assist`, executed inline from the plan. `services/youtubeSearch.js` + test (17), `videos.addVideos`
  + 5 tests, two authed routes, the Find-videos picker, the mock route deleted, `.env.example` gains
  `YOUTUBE_API_KEY`. Backend **222/222**, lint 0 errors, build clean, smoke **19/19** (+ stub-only **13/13**
  after the review fixes). **The live smoke found a real defect the unit tests could not:** a two-artist
  song's joined query returned zero results, so the query became first-artist + title. The review then found
  the likely first-run failure (a bad key read as "try later") and that the zero-hit message never said what
  was searched; both fixed. Honest accounting: my first smoke draft contained a stray "Find videos" click
  that would have spent a real search before the stubs were installed — caught before running and removed;
  I also made one direct route call to diagnose the empty result, so ~3 real searches were spent in total.
  The final 19/19 predates the message-path review fixes, which were re-verified only with stubs (no third
  real search for unchanged code).
- **2026-10-01 (sub-project C — Submissions Inbox, MERGED `4cc0284` after the curator's smoke passed 4/4)** - branch
  `session-C-submissions-inbox`, executed inline from the plan. Earlier the same day: the **Year range**
  control fixed to match Tempo (bare-year placeholders, `From X`/`Up to Y` chips) and `.search-page` given
  `width: 100%`, closing the `margin: 0 auto` sweep (every other live page root already had it) — on
  `main` as `e0611ac`. Inbox: new `services/inbox.js` + `test/inbox.test.js` (12) + `test/submissions.test.js`
  (9); three authed routes; `queueCounts.inbox` counts `status='pending'`; `InboxList.jsx`; Inbox rail slot and
  Dashboard tile enabled; `relTime` extracted; legacy `SubmissionsManager` + its CSS deleted. Backend
  **200/200**, lint 0 errors, build clean, smoke **21/21**. The final review's four Important findings were all
  real and all fixed (claim-first accept; revert + `NO_SONG` guard; Accept on fuzzy matches; honest banner)
  plus a regression I had caused (the deleted CSS block had been merging `text-transform: uppercase` into
  `.stat-label`, which the Artists manager relies on). Two of my own smoke steps were wrong, not the app: I
  tried to push a bad email through the form to see the server's 400 (the browser's `type=email` check blocks
  it first), and read the rail count before it had loaded. A RED-phase test run also left a blank-title row in
  the dev DB, now cleaned and the test's cleanup widened. One commit accidentally staged the untracked
  `backend/docs/` file via `git add backend`; caught and amended out before any push.
- **2026-10-01 (merge)** - `session-triage-6-about-analysis` merged to `main` (`0990d05`, no-ff):
  triage 6 plus the analysis-pipeline sync, the Tactics -> "Actions & Advocacy" merge, the validated
  7-colour Explore palette, and the `analysis.md` sound-provenance rewording. Backend 179/179,
  frontend 36/36, build clean.
- **2026-10-01 (Analysis-pipeline sync - codebooks, tests; taxonomy hierarchy BLOCKED on the analysis
  project)** - The analysis project re-coded 715 songs with `gemini-3.5-flash-lite` (4 specialists + a
  summary editor), re-derived audio features over full tracks, and rebuilt the UMAP spaces. The
  database was already updated; this session brought the app in line. **Committed:** the new
  `acoustic_codebook.json` (single-word enums `EXPLOSIVE`, `DRIVING`, `MELODIC` ...),
  `master_metadata_codebook.json` (every scalar code renamed) and `taxonomy.json` (`7c2e4c3`).
  **Code:** `metadataCodebook.SUPPRESSED` is now `ABSENT` (clarity) + `UNSPECIFIED` (the focus-amount
  absence codes no longer exist). **Tests:** 179 tests, 45 failing at start; fixtures and expectations
  moved to the new codes -> 165 pass, 14 marked `todo` (all hierarchy-dependent, see below). Removed
  the untracked `frontend/public/vector_space.json` re-export (it is the unpublished-songs leak
  recorded under B4 - do not commit it). **Open, waiting on the analysis project** (written up in
  [`ANALYSIS_PROJECT_REQUESTS.md`](./ANALYSIS_PROJECT_REQUESTS.md)): `taxonomy.json` has no
  `sub_dimension`/`group` for `themes` (15) and `moral_frames` (19), the `rescue` group is undefined,
  `tactics` is a mirror of `actions`, and all five `hierarchy.*.description` strings are gone - so the
  browse theme tree and the About > Reference thematic section are currently empty/descriptionless.
  One live song (5266) and eight pending ones still carried old-pipeline values.
  **Resolved the same day:** the analysis project completed `taxonomy.json` (every term placed, group
  ids fixed, descriptions restored) and purged the nine stale rows (those songs have no lyrics, so
  song 5266 now has no analysis at all). Verified here, then: removed the 14 `todo` markers, moved the
  fixtures to the new theme ids (`slaughter` ...), and **collapsed Tactics into Actions** - the
  `tactics` column/list is a mirror, so the facet tree, Reference catalogue, browse filters, URL state
  and song page now carry four thematic dimensions, not five (107 terms, was 141). Backend 179/179,
  frontend 36/36, build clean.
- **2026-08-04 (Triage 6 — About analysis explainer BUILT, held for smoke, branch not yet
  pushed)** — Ten
  tasks, subagent-driven, on `session-triage-6-about-analysis` (from `main` at `84e0841`) per plan
  [`2026-08-04-triage-6-about-analysis-explainer.md`](./superpowers/plans/2026-08-04-triage-6-about-analysis-explainer.md),
  spec [`2026-08-04-triage-6-about-analysis-explainer-design.md`](./superpowers/specs/2026-08-04-triage-6-about-analysis-explainer-design.md).
  `/about` becomes a three-tab section — **About** (unchanged content, now editable Markdown),
  **"How the analysis works"** (a new narrative explainer with an AI disclosure), and
  **Reference** (a glossary of all 141 thematic terms including zero-count ones, all 7
  lyric-metadata components, and all 6 acoustic dimensions with their Librosa derivation sources and
  per-code thresholds) — over a shell mirroring `ExplorePage`. Backend gains two read-only routes:
  `GET /api/content/:slug` serving curator-editable Markdown from `backend/data/{about,analysis}.md`
  through a `Map`-based slug whitelist (never a plain object — see Decision Log), and
  `GET /api/analysis/codebook` via a new `services/referenceCodebook.js` that composes the existing
  codebook services rather than re-reading their JSON. Frontend gains a shared `<MarkdownPage>`
  (fetches live, falls back to a build-time `?raw` bundled snapshot on failure, no visible error UI),
  `contentTokens.js` for `{{token}}` substitution (`{{songs}}`, `{{artists}}`, `{{analysed}}`,
  `{{analysedPct}}`, `{{mapped}}`, `{{codingModels}}`, `{{codingDate}}` — an unknown token renders as
  itself so a typo is visible), a `termHref` helper on `browseUrlState.js`, `useCodebook.js`, and
  three page components under `src/pages/about/`. One new dependency pair, `react-markdown` +
  `remark-gfm`, added as a deliberate exception to the project's avoid-a-dependency habit (Decision
  Log). Task 8's review surfaced 2 Important findings, **both defects in the plan's own sample
  code**, fixed in one round: a count badge that carried two unrelated meanings across the page
  (removed — per-term counts already sit on every row) and a `Term` helper that was defined but not
  reused (now shared with the acoustic-code rendering path via an optional `threshold` prop). Task
  10 split into 10a (Puppeteer smoke) and 10b (this docs close-out). **10a: 10/10 passing** — the
  first browser verification of all nine prior build tasks, covering real DOM/navigation, a
  filter-click round-trip to the browse grid landing on non-empty results, the bundled fallback
  actually rendering with the API blocked, and no horizontal overflow at 390px. Two initial script
  failures were both diagnosed as flaws in the check (a raw-`textContent` whitespace comparison, and
  a same-run Chromium tab-count resource-contention timeout in this sandbox), not the app — proven
  with disposable repro scripts before either was changed, same pattern as the Batch B smoke.
  **Verified: backend 179/179; frontend module tests 36 (9 utils + 27 explore); lint 0 errors (6
  pre-existing warnings); build clean, JS bundle 726.27 kB.** Owner's `:5000` (nodemon) and `:5173`
  servers confirmed alive by PID before and after; no app file touched by the smoke task.
  **The provenance question went through two wrong answers before landing, and the curator's
  correction was the one that held.** `analysis.md`'s "Where the rest of the information comes from"
  section originally credited Spotify for genre — a reading taken from the schema and flagged as
  unconfirmed. The final whole-branch review then measured 491 live songs carrying `songs.genre`
  (which `EFFECTIVE_GENRE_EXPR` prefers over the artist genre), inferred from "only admin routes
  write that column" that they were hand-set, and rewrote the public page to say a third of the
  catalogue overrides Spotify. **The curator said no genre is curator-set, and the data agrees with
  the curator:** all 491 rows are `data_source='spotify'`, added 2025-07-21..29 by the import,
  holding Spotify's own vocabulary (`death metal`, `hardcore punk`, `groove metal`). The column is a
  denormalised copy from the 2025 import; the admin UI can write it and nothing has. The original
  sentence was correct and was restored. **The lesson worth carrying: "which code path writes this
  column today" is not evidence of where the data in it came from.** The mood half of that same
  finding was real and stands — "Moods are entered by hand" is true of the song-card badge but
  collided with the Reference tab's Librosa-measured **"Mood"** dimension, so the page now names the
  badge specifically. New checklist
  [`TRIAGE_6_CURATOR_SMOKE.md`](./TRIAGE_6_CURATOR_SMOKE.md) written for editing instructions plus
  the judgement calls only a person can make (honest vs. defensive tone, whether the AI disclosure is
  specific enough, whether 141 reference terms read as navigable or overwhelming). **Held for the
  curator's own smoke before merge — branch NOT merged.**

- **2026-08-04 (Batch B — CURATOR-SMOKED and MERGED, merge `2acbe77`)** — The curator worked
  [`BATCH_B_CURATOR_SMOKE.md`](./BATCH_B_CURATOR_SMOKE.md) live. **All four judgement sections
  passed**: the space tween does show which songs travel together, the narrow layout and its capped
  bottom sheet work, zoom and the URL round-trip work, and the deliberately-gated dimmed-dot hover
  reads as correct. **One change requested** — the sideways page scroll at narrow width should be a
  reflow, with the map panning to cover its own space. Fixed in `8339ff7`: `.explore-canvas` moved
  out of flow (an in-flow canvas sized from its own container floors that container — it had pinned
  the plot to exactly 800px at every viewport from 390 to 1440), which exposed `.explore-page` never
  filling its 1200px max-width because a flex item with `margin: 0 auto` does not stretch; fixed
  with `width: 100%`. The desktop map went 800px → **920px**. The reviewer's original explanation of
  the width floor — a non-wrapping toolbar row — was **wrong and is withdrawn**; `.explore-toolbar`
  has always had `flex-wrap: wrap`. Merged no-ff to `main`, branch deleted local + remote; merged
  `main` re-verified backend **165/165**, 27 frontend module tests, lint 0, build clean, plus a
  **10/10** layout regression pass. Carried forward: the same `margin: 0 auto` no-stretch pattern
  may affect the other page components (Watch-outs), and the Year-range control still has the two
  bugs the tempo range fixed. **Next: triage 6 — the About analysis-explainer + AI-disclosure page.**

- **2026-08-04 (Batch B — Explore map interaction layer BUILT, branch pushed, held for smoke)** —
  Six tasks, subagent-driven, on `session-B4-batch-b` from plan
  [`2026-08-03-B4-batch-b-map-interaction.md`](./superpowers/plans/2026-08-03-B4-batch-b-map-interaction.md).
  Tasks 1–2 extracted `exploreUrlState.js` and `mapGeometry.js` — pure, node-tested, no React/DOM —
  ahead of Task 3 adding the `view=k,tx,ty` URL param, per the final B4 review's request that the
  URL logic stop living unextracted inside `ExploreMap.jsx`. Task 3 added zoom/pan: wheel-toward-
  cursor, drag-pan with a 4px click threshold, `+`/`−`/Reset buttons, 1×–12×, dot radius held
  constant under zoom, the viewport debounce-committed to the URL. Task 4 added hover growth and a
  ~450ms tween between spaces (interruptible mid-flight, snapping instead under
  `prefers-reduced-motion`). Task 5 added the ≤860px narrow layout — legend above the plot, selected
  song as a bottom sheet capped at 30vh. Task 6 (this one) ran the first live-browser look any of
  Tasks 3–5 had ever had. **Three of the five code tasks had review findings that were defects in
  the plan's own sample code**, not in what the implementer wrote: a wheel listener that never
  attached on a normal page load (the effect depended on an unstable callback identity), a hover
  halo that ignored the dim/lit split (so a dimmed dot still grew a halo), and a CSS media block
  that lost the cascade (the bottom sheet's cover art rendered as a full-width banner) — all three
  fixed on branch by their respective per-task reviews before Task 6 ever opened a browser.
  **The Puppeteer smoke (17/17) found two more issues, both in the smoke script itself, not the
  app** — see the Decision Log entry below for the full diagnosis. The narrow legend was
  screenshotted at 800px width per the Task 5 review's request: swatches wrap into a labelled strip
  with every colour's text and count intact, not one per line. Backend **165/165** (unchanged, no
  backend file touched), 26 frontend module tests, lint 0 errors, build clean. New
  [`BATCH_B_CURATOR_SMOKE.md`](./BATCH_B_CURATOR_SMOKE.md) checklist written; **held for the
  curator's live smoke before merge**, as every session since triage 1.

- **2026-07-27 (B4 — brainstorm finished, map half built; branch pushed, held for smoke)** — Resumed the
  paused brainstorm, finished it (spec `491733c`), wrote the 12-task plan (`3f479c7`), and executed Tasks
  1–7 subagent-driven on `session-B4-explore-map`, each gated by its own review. The site gains an
  **Explore** section after Playlists with `Map` and `Data` tabs — the standalone Dashboard retiring into
  the second one, `/dashboard` redirecting — where the Map tab is a hand-rolled canvas scatter of 640 songs
  over four projected spaces, served by a single new read-only endpoint. Interaction: hover preview,
  click-to-pin a rail card that carries the link (**a dot click never navigates**), legend-as-spotlight,
  song search doubling as the keyboard route into the canvas, and the whole view in the URL. Two things
  worth remembering: a subagent **caught a wrong premise in my own spec** by checking the live data instead
  of trusting it — parent genre has 13 values against a 5-slot palette, which would have shipped a legend
  that coloured metal and blues identically — and the curator chose to fold it to top 3 + "Other genres";
  and the palette that emerged is one of only 2 of 70 four-hue sets passing contrast validation in both
  themes. Backend 159/159, lint 0 errors, build clean. Tasks 8–12 (the song page's two similarity tabs, the
  genre fallback, deleting `vector_space.json`, docs) deliberately **not** started until the curator has
  smoked the map — checklist logged at [`B4_CURATOR_SMOKE.md`](./B4_CURATOR_SMOKE.md) since they were away
  from the machine.
- **2026-07-27 (B4 brainstorm — started, paused mid-way; no code)** — Opened the B4 brainstorm and spent the
  session on read-only discovery, which is the whole value of it: the 2026-07-17 spec's data premises no
  longer hold. The working-tree `vector_space.json` had a different shape than specced (no `themes`, no audio
  coordinates) and repeated 9 song_ids at conflicting positions; then the curator's analysis project
  **created `song_coordinates` mid-session** (664 rows, one per song, eight fully-populated `float8[]`
  columns covering semantic/thematic/audio/holistic in 2D and 3D), superseding the file. Probing also
  established that the static file **leaked 24 songs the public site may not show**, that the map can cover
  only **640 of 1,333 live songs**, that `audio_embedding` now holds **two incompatible vector shapes in one
  column** (6D and 1024D), and that its 6D dimensions are on scales differing 30× — so any distance taken
  without standardisation would be almost entirely `danceability`. Six design decisions were taken with the
  curator (data-driven space discovery · API over static file · 2D now / 3D later · curated colour-by menu ·
  legend+search spotlight · two-tab "You might also like" with a genre fallback for the 52% of live songs
  with no embeddings), and one unbuildable idea in the old spec was retired ("colour by sub-dimension" would
  need the implementer to pick a dominant theme per song). **The curator paused the brainstorm to save
  tokens** with five questions still open, so it resumes as the first task next session from
  `.superpowers/sdd/b4-brainstorm-handoff.md`. Fixed in passing: `CLAUDE.md` and `README.md` both documented
  a `DATABASE_URL` that `database/db.js` never reads (it uses `DB_HOST`/`DB_PORT`/`DB_NAME`/`DB_USER`/
  `DB_PASSWORD`) — a probe failed on it. No application code changed, so no smoke test was owed.

- **2026-07-26 (Acoustic dimensions — built, reviewed, curator-smoked, merged)** — On
  `session-acoustic-dimensions`, eight plan tasks plus a fix wave, subagent-driven with a review gate per
  task. Six audio-derived dimensions reach the public site: a pure `services/acousticCodebook.js` over the
  curator's new `backend/data/acoustic_codebook.json`; `getSongAnalysis` returning an `acoustic` cell array
  in the same shape as `attributes`; the song page's "Style & tone" split into **"In the lyrics"** and
  **"In the sound"**; and a **"Sound"** browse group with five checkbox filters and a nested BPM range —
  all riding the existing `sca` latest-analysis join, so **no new SQL join was added anywhere**. Three
  renames: "Key lyrics" → **"Lyric highlights"**, "Lyrical analysis" → **"Song analysis"**, and the sidebar's
  "Has lyrics analysis" → **"Has song analysis"**. The session opened by finding the six columns filled with
  schema defaults — one identical value per dimension — which the curator chose to ship as-is; **they then
  ran the real derivation mid-build**, so the live 692 analysed songs now carry a genuine distribution
  (tempo 45–235, mean 123) with every value on-codebook. Two decisions were escalated rather than absorbed:
  duplication between `acousticFacets` and `scalarFacets` that **my own plan had prescribed** (curator chose
  to extract two private helpers), and the sidebar copy question. The final opus review caught a **real new
  500 vector** — a non-numeric `tempo_from` in a shared URL bound `NaN` to an `integer` column and crashed
  both public browse endpoints — fixed with a `Number.isFinite` guard and a test. Backend **151/151**; lint
  0 errors; build clean; isolated live smoke **11/11** on a separate backend and Vite instance, with the
  curator's own servers verified untouched. Read-only: no migrations, no pipeline changes. The curator's
  own smoke passed and produced two tempo-control fixes (clipped placeholders, an ellipsis chip that read
  as truncation). **Merged no-ff to `main`;** merged `main` re-verified 151/151, lint 0, build clean.

- **2026-07-22 (Filter/analysis presentation — built + verified, pending curator smoke)** — On
  `session-presentation-polish`, six tasks from the curator's 1a+1b smoke follow-ups. New shared
  `FilterSection` (every sidebar group collapses identically, with a description on expand) and
  `InfoTip` (~120ms tooltip replacing the native `title`). The sidebar is now eight uniform top-level
  sections — Genre & style, Themes & advocacy, Lyric metadata, Year range, Song length, Available on,
  Analysis, Language — with the five theme dimensions and seven metadata components nested as the same
  visual unit. Song page: emotions on one full-width line separated by `;`, and a two-column dimension
  layout. Description text is API-served (component text from the codebook, five new dimension
  descriptions added to `taxonomy.json`) — but **two rounds of curator smoke took it back out of these
  screens**: first the always-on prose under each expanded group, then the "i" tooltips that had
  replaced it, plus the song page's per-dimension colour legends. The copy is kept on the API for the
  About pages; the chips' own colours carry the sub-dimension coding without a legend. Backend
  **121/121** (4 new); lint 0 errors; headless verification of structure, tooltips, layout at two
  widths, and a full filter regression. Merged to `main`.

- **2026-07-22 (Triage 1a+1b — two-tier analysis read + scalar browse filters, MERGED `a6eb05a` after
  curator smoke)** — On `session-triage-1a1b-analysis-tiers`, seven tasks, subagent-driven with a review gate each.
  A start-of-session DB check found the curator's reanalysis had landed (`gemini-3.5-flash-lite`, 100%
  clean codebook enums), closing the gate that parked triage 1a and un-deferring 1b. Shipped:
  `services/metadataCodebook.js` (pure — labels, definitions, the suppressed-code set, scalar WHERE
  clauses); `CODE_MODEL`/`SCALAR_MODEL` replacing `DEFAULT_MODEL` across eight consumer sites;
  `getSongAnalysis` reading both tiers in one query; scalar filters in `/search` (alias `sca` beside the
  code tier's `sa`); `analysis.scalarFacets` + `scalar_facets` exclude-self counts on `/browse-facets`;
  seven collapsed sidebar groups on the existing URL/sessionStorage state; the song-page attributes card
  with an Audience row, codebook labels and definition tooltips. Also fixed a stale admin string
  (`AnalysisPanel.jsx` still said "Coded with gemma4:latest"), found by a reviewer outside the plan's
  scope. Backend **114/114** (+24 over the branch); frontend lint 0 errors + clean build; `has_analysis`
  640 → **665**. **Merged no-ff to `main` (`a6eb05a`) after the curator's smoke**; merged main
  re-verified 114/114 + clean build. The smoke also produced a scalar-data episode worth recording: the
  curator re-ran the tier mid-session, which fixed empty `emotions` (321/679 → 4) but briefly shipped 10
  off-codebook values (typos, prompt-template artifacts). They were corrected immediately, and the
  episode drove a durable guard — `getSongAnalysis` now gates display through the same `cleanSelection`
  the filters use, so the public page can only render a value you could also filter by. The smoke's two
  UI follow-ups (uniform collapsible sidebar sections with descriptions; faster tooltips) became their
  own spec + plan rather than scope creep, gated on triage 4 merging first.

- **2026-07-21 (Triage 4 — browse/search polish, MERGED)** — On
  `session-triage-4-browse-polish`: bidirectional sort via a whitelisted `dir` param + a pure
  `browseFilters.buildOrderBy` (replaced the inline `/search` switch, dropped the dead audio-feature
  sorts); a frontend direction toggle with contextual labels that resets on sort-field change; `dir`
  persisted in the URL (item-2 model); and an independently-scrolling filter sidebar (`max-height` +
  `overflow-y:auto`). Backend 92/92 (3 new `buildOrderBy` tests); full-stack smoke all-pass (temp :5001
  `dir` reverses order; headless :5173 sort/sidebar 10/10). Merged to `main` with triage 1a+1b already in place; the three-file conflict (browseUrlState keys, browseFilters tests, this file) was additive and resolved by keeping both sides.

- **2026-07-21 (Triage 3b — Featured management view, built + verified, pending merge)** — On
  `session-triage-3b-featured-manage` (follow-up to triage 3 from the curator's smoke): an admin **Featured
  scope** (rail + count + Dashboard tile) lists every featured song with a **quick Unfeature** button
  (reuses `/unfeature`), plus a **Featured badge** on rows in any scope. Backend `featured` queue +
  `queueCounts.featured` + per-row `featured` field. Curator-chosen unfeature-only. Backend 90/90 (1 new
  test); API smoke all-pass (counts/scope/row/unfeature/badge; featured set restored). Not yet merged.

- **2026-07-21 (Triage 3 — featured-songs redesign, merged `6718cec`; ⚠ pending curator smoke)** — On
  `session-triage-3-featured` (merged no-ff to `main`): featured fill switched from random-from-catalogue to deterministic
  most-recently-added, with the pinned query cycling a random 4 when >4 are pinned; restored a "Featured"
  toggle in the workbench top bar (`curation.setFeatured` + `POST /songs/:id/feature|unfeature`;
  `getWorkbench` returns `featured`); dropped the inconsistent added-date from `SongCard` (mood chip kept).
  Backend 89/89 (new `setFeatured` test); featured endpoint + routes smoke all-pass on a temp :5001
  backend (original `songs.featured` set restored); card-date puppeteer 0/24. Merged `6718cec` at the
  curator's request (option 1) while they were away; **in-browser smoke still owed** (see the pending-smoke note near the top).

- **2026-07-20 (Curator-triage build session — triage 2 built, triage 1a parked)** — Two items advanced
  while the curator cleans the DB. **Triage 2 (persist browse state) — BUILT** on
  `session-triage-2-browse-state` (pending curator review/merge): homepage browse filters/sort/search/page
  now persist in the URL (react-router `useSearchParams`, hydrate-on-mount + mirror-on-change with
  `replace`; new pure `frontend/src/utils/browseUrlState.js`; page via a disjoint second writer; removed
  `SearchSection`'s redundant initial fetch). Headless puppeteer smoke **10/10**; caught + fixed a
  StrictMode page-reset bug (value-signature ref). Frontend build + eslint clean (0 errors). **Triage 1a
  (`key_focus_pipeline` adoption) — spec + plan written, EXECUTION PARKED** on `session-triage-1a-key-focus`
  pending the DB-cleaning signal: a read-only DB check showed the six scalars are identical across tiers
  and free-text (not the taxonomy enums, intensity/focus 0/637), so the "split read" is unnecessary and
  the scalar filters (1b) are deferred to the pipeline; scope narrowed to a one-constant flip of
  `analysis.DEFAULT_MODEL` → `gemma4:key_focus_pipeline`. Also committed a refreshed
  `frontend/public/vector_space.json` (key-focus coding, B4 input, `2a22e37`). Neither triage branch is
  merged yet.

- **2026-07-20 (Curator-triage review + capture — docs only, no code changed)** — Reviewed a batch of
  curator-reported issues against the current code and captured them in a new
  [`CURATOR_TRIAGE_BACKLOG.md`](./CURATOR_TRIAGE_BACKLOG.md) (with per-item root causes), plus a pointer
  from this file. Confirmed **5 already resolved** (Fixes Round 1's lyrics-URL strip, Park-reason
  persistence, title+artist duplicate gate, All-songs admin search; and the sort-overlap layout).
  Remaining items scoped + sequenced after B4: the **`key_focus_pipeline` split-read** switch (code
  dims from key-focus, six scalar components from the deep tier) **+** scalar-attribute browse filters;
  persist browse state across navigation; featured-songs redesign; browse/search polish (sidebar
  scroll, bidirectional sort); lyric highlights from the translation + multi-language `songs.language`;
  About analysis-explainer + AI-disclosure page; vector "You might also like". No smoke test (no code).
  **Curator then reprioritised: triage items 1–5 run before B4. Next: triage item 1 —
  `key_focus_pipeline` split-read + scalar-attribute browse filters.**

- **2026-07-20 (Fixes Round 1 — curator data-integrity & UX fixes; merged to `main`)** — Branch
  `session-fixes-round-1` (base `5ec1566`), executed via subagent-driven development (fresh implementer +
  spec/quality review per task; two opus whole-branch reviews — both "ready to merge = yes", 0 Critical/0
  Important). **Backend:** `saveLyrics` writes only provided fields (stops wiping `source_url`/`translation`;
  clearing lyrics keeps the row via `lyrics=''`; all has-lyrics checks → non-empty); `setProcessing` writes
  only provided fields (stops clobbering park/snooze/note); duplicate detector extracted to pure
  `services/duplicates.js` gated on title AND artist; migration **008** `duplicate_dismissals` +
  `services/duplicateDismissals.js` + `POST /api/admin/duplicate-dismiss` (whole-group reject) with the
  detector skipping dismissed pairs; `queueCounts` gained an `all` total. **Frontend:** workbench Park
  control controlled (reflects/persists reason); DuplicateManager **"Not a duplicate"** button; Songs area
  **"All songs"** scope; homepage Sort-by beside the search box; filter chips moved to the top of the results
  column; redundant "Filters applied:" summary removed. **Data:** curator fixed song 1's video
  (`dQw4w9WgXcQ` Rickroll → `RbvTfvUaBxM`) via the new All-songs path. **Verification:** backend
  `npm test` **88/88**; frontend build + eslint clean; live read-only smoke (queueCounts.all 1778, song 1
  reachable, 22 dup groups / 0 cross-artist across 1,778 songs); **curator smoke-confirmed** #1/#2/#3/#5 +
  the reject button + all three UX tweaks. Merged no-ff to `main`; pushed. **Next: B4 — Explore vector map**
  (then the rest of the triaged queue: thematic `key_focus_pipeline`, browse/search polish, featured
  redesign, About/AI page).

- **2026-07-20 (B3 — Browse & Search overhaul; four rounds; merged to `main`)** — Branch
  `session-B3-browse-search` (base `bd33ab2`), 33 commits, +2,999/−610 across 19 files, executed via
  subagent-driven development (fresh implementer + spec/quality review per task; opus whole-branch review
  per round — all clean; round-4 polish inline). **Round 1 — overhaul** (10 tasks): `services/genres.js`
  effective-genre + length helpers; `/filter-options` + `/search` rebuilt onto effective genre (492→~1,003
  coverage); thematic facet tree; length/availability/analysis/language filters; removable chips; year-range
  sizing; deferred 2-codes-same-group `facetTree` test; + a parity fix (`LOWER(TRIM(...))` on the genre
  expr, short-length `>=1` bound) so counts always equal filter results. **Round 2 — sidebar + dynamic
  counts** (8 tasks): shared `services/browseFilters.buildWhere` (tagged clauses); `/search` refactored onto
  it (dead audio-feature/`parent_genres` branches dropped); `facetTree` optional constraint;
  `GET /api/spotify/browse-facets` exclude-self counts; `getBrowseFacets`; left-sidebar layout +
  mobile drawer (SearchAndFilter takes results as `children`); dynamic-count wiring (debounced +
  stale-guard) + zero-count greying; Popularity sort dropped (default → Year); fix wave (scrim token,
  last-good facet guard, greying parity). **Round 3 — selectable facet groups** (5 tasks):
  `analysis.facetSelectionClauses` (code=exact term, group/sub-dimension=OR-term over its codes, AND
  across) + taxonomy reverse maps; `buildWhere` consumes `facet_groups`/`facet_subdims`; `/search`
  `date_added` sort; `ThemeFacetTree` three-level checkbox rows (ancestor-covers-descendants);
  SearchAndFilter wiring (ancestor-select clears descendants, group/subdim chips). **Round 4 — restyle +
  date fallback**: colour-forward theme-tree hierarchy (nested rails, level-distinct type, bigger text) +
  dimension-header left-align fix (button `text-align:center` was the root cause); date sort →
  `COALESCE(playlist_added_at, date_added)`. **Verification:** backend `node --test` **75/75**; frontend
  `npm run build` + `npx eslint src/` clean; live exclude-self smoke consistent (genre sum 1,003, killing
  358 ≤ violence group 473 ≤ cruelty sub-dim 540, browse-facets self-exclusion holds); **curator
  smoke-confirmed every round** (final: theme hierarchy + dimension alignment). Two whole-branch opus
  reviews returned "ready to merge = yes". Merged no-ff to `main`; pushed. **B4 (Explore map) + C–F
  remain.**

- **2026-07-19 (B2 — Song page + workbench panel + mock-UI deletion; merged to `main`)** — Resumed after
  an improper machine shutdown (battery reset). **First verified nothing was lost:** `git fsck` clean
  (only normal dangling merge objects), working tree clean, all 9 B2 commits intact; DB alive and healthy
  (**1,778 songs / 1,366 included / 1,332 live / 167 pending / 245 rejected**; `song_lyric_analysis` 1,853;
  local `song_lyrics` 909 — counts drifted from B1's snapshot via the curator's own analysis/curation work,
  not the crash). B2's code was fully committed on `session-B2-song-page-analysis` (base `4d4f602`); the
  crash had interrupted only the End-Session wrap-up. **B2 delivered (7 tasks):** (1) enriched
  `getSongAnalysis` / `GET /api/analysis/song/:id` with per-code `definition` + resolved scalar **attribute
  labels** (`attributes[{label,value}]`) + `analysis.test.js`; (2) shared **dataviz-validated
  sub-dimension palette** (`styles/subDimensionPalette.js`); (3) the **`LyricalAnalysis`** Option-C
  component (attributes card + sub-dimension-coloured chips + inline mini-legend + "Show evidence" toggle,
  emoji-free); (4) rendered on the **public song page** (`SongDetailPage`, dropping the mock advocacy
  section); (5) **read-only in the admin workbench Analysis panel**; (6) **DataDashboard** theme chart
  labelled from real `analytics/vegan-themes`, dead theme filter removed; (7) **deleted the mock
  categorisation UI** — `CategorizationFields`, `BulkCategorizationWorkflow`, `BulkEditModal` + all
  remaining mock-array reads in HomePage/DataDashboard/ArtistDetailPage/SearchAndFilter. **Verification:**
  backend `node --test` **56/56**; `npm run build` clean, eslint 0 errors (8 pre-existing warnings);
  **live smoke** on fresh backend :5000 + frontend :5173 — `/api/analysis/song/1` returns the full
  enriched payload, `/api/admin/workbench/1` returns `analysis`, `vegan-themes` real (suffering 446 /
  killing 358 / brutality 306), the 3 mock components gone with **zero** references; **curator visually
  confirmed all three surfaces**. Net across the branch: **17 files, +1,005 / −967** (mostly mock-UI
  deletion). Merged no-ff to `main`, pushed. **B3 (faceted browse) + B4 (Explore map) remain.**

- **2026-07-18 (B1 — Analysis Backend & Data Foundation; merged to `main`)** — Executed the 14-task B1
  plan via **subagent-driven development** (fresh implementer + per-task spec/quality review each, then an
  **opus whole-branch review** — all clean) on branch `session-B1-analysis-backend` (base `25f41d5`).
  **Delivered:** `backend/services/analysis.js` (vendored 4-level `taxonomy.json` + loader; `getSongAnalysis`
  with per-code `sub_dimension`/`sub_dimension_label`/`group` enrichment; `facetTree` — the hierarchical
  `Dimension→Sub-dimension→Group→Code` facet tree with **distinct-song** rollup counts; `facetFilterConditions`
  AND-logic `@>` builder; `themeCounts`); a shared `DEFAULT_MODEL='gemma4:latest'` constant (curation.js
  re-pointed at it); public **`routes/analysis.js`** (`GET /api/analysis/song/:id` + `/facets`) mounted +
  added to the lyrics-privacy guard; **`/search`** analysis-facet AND filtering (with a `song_artists`
  `sa`→`sart` alias-collision fix); `curation.getWorkbench` now returns the full `analysis` object;
  `analytics/vegan-themes` + `summary` + `filter-options` repointed off the mock arrays onto
  `song_lyric_analysis`. **Migration 007** (self-guarded) dropped the five empty mock columns + the dead
  `songs_with_manual_categories` view; every reference stripped from `spotify.js`/`analytics.js`/`admin.js`
  (incl. a 33→28-column INSERT renumber) and the `exportAllSongsData.js`/`auditDatabase.js` scripts.
  **Mid-session the curator restructured `taxonomy.json` into the 4-level hierarchy** → spec + B1 plan
  updated (Task 4 `facetCounts`→`facetTree`; song-page/browse/map presentation redesigned around
  sub-dimensions — see Decision Log). **Verification:** backend `node --test` **54/54**; whole-backend grep
  for the 5 mock columns clean (routes+services+scripts); live headless smoke (fresh backend on :5001, the
  curator's :5000 untouched): facet tree with rollup counts, sub-dimension-enriched `/song/:id`, 404 on
  missing, `/search` AND-narrowing 361→58→21, real `vegan-themes` (suffering 447/killing 361/brutality 308),
  workbench `analysis` present. **18 commits merged no-ff to `main` (`4d5d6ee`, 54/54 re-verified on merged
  main), pushed.** Net across the branch: +1,860/−482 (backend). **B2–B4 remain.**

- **2026-07-17 (B — brainstorm + spec + B1 plan; planning only, no smoke test)** — Started sub-project B
  (Analysis Integration). Verified the shared DB holds the real analysis data: `song_lyric_analysis` 685
  songs on `gemma4:latest` (508 gemini, unused) with GIN indexes on all five JSONB dimensions;
  `song_embeddings` 1,748; `frontend/public/vector_space.json` 658 songs. Located + read the
  `taxonomy.json` codebook (five evidence dimensions themes/targets/actions/tactics/moral-frames as
  `{id,label,definition}` + scalar categories) at
  `C:\Users\Owner\.gemini\antigravity\scratch\vegan-playlist-analysis\data\taxonomy.json`. Brainstormed
  the design with the curator using the **visual companion** (three song-page layouts → "Option C"
  expanded/emoji-free; browse facet scope → full/all-AND with a coded-only note; vector-map concept → own
  "Explore" page, 2D+3D, colour-by theme, spotlight filter). Confirmed the five mock categorisation columns
  are empty across all 1,821 songs (safe to drop). Wrote & committed the design spec (`139a1cc`) and the
  **B1** implementation plan (`ae2f826`, 14 TDD tasks). No production code changed. **Next:** execute B1
  via subagent-driven development.
- **2026-07-17 (A4 — Admin Dashboard landing + cleanup; closes sub-project A)** — Brainstormed →
  spec ([`specs/2026-07-16-admin-dashboard-A4-design.md`](./superpowers/specs/2026-07-16-admin-dashboard-A4-design.md))
  → plan ([`plans/2026-07-16-admin-dashboard-A4.md`](./superpowers/plans/2026-07-16-admin-dashboard-A4.md))
  → executed 6 tasks via **subagent-driven development** (fresh implementer + per-task spec/quality
  review each, then an **opus whole-branch review** — all clean) on branch `session-A4-dashboard`
  (base `28e44e0`). **Delivered:** the `/admin` `DashboardStub` replaced by a real **`Dashboard.jsx`** —
  **"Needs your attention"** action tiles (To be processed / Needs lyrics / Needs cover / Needs video /
  To finalise, each a link to `/admin/songs?queue=<key>`; **Inbox** tile disabled for sub-project C),
  a compact **"Catalogue health"** line, a **"Recent activity"** feed (last 10 edited songs → their
  Curation Workbench), and **Add-a-song** (reuses `AddSongPanel`). **Two read-only backend endpoints
  (TDD):** `curation.catalogueStats` → `GET /api/admin/curation/catalogue-stats`; `curation.recentlyEdited`
  → `GET /api/admin/curation/recent`. New dashboard styles in `admin.css` (tokens only) + a
  `.queue-status.rejected` rule. **Cleanup:** deleted the old **admin** `DataCompletionDashboard.jsx`
  (523 lines, unmounted since A2), its orphaned `GET /completion-stats` route (229 lines), its exclusive
  `App.css` block, and `DashboardStub.jsx` — **preserving** the shared `.stat-card`/`.action-buttons`
  and (plan-erratum catch) `.stat-value`. **The public `DataDashboard.jsx` was NOT touched.** Net
  **+228 / −1127** (mostly dead-code removal). **Two implementer deviations accepted as correct fixes**
  (isNaN limit clamp; keeping shared `.stat-value` — see Decision Log). **Verification:** backend
  `node --test` **45/45** (pristine, incl. 3 new tests); `npm run build` clean, eslint 0 errors; **live
  headless smoke** (endpoints correct, `completion-stats` → 404, all tiles navigate, Inbox inert,
  Add-a-song round-trip, DB baseline restored) **plus the curator's manual walk (13/13)**. Merged to
  `main` no-ff (`77ea3b5`, 45/45 re-verified on merged main), feature branch deleted, **pushed to
  `origin/main`** (this push also carried the earlier unpushed A4 spec+plan doc commits). **Sub-project
  A (Curation Workbench & lifecycle) is complete — B is next.**

- **2026-07-16 (Phase 3 + admin manual smoke test + polish)** — Between-phases verification session
  (the curator's call, to avoid accumulating un-clicked work before A4). The curator manually walked
  the **Phase 3 public site** (Home, Browse/Search, Song Detail, Artists, Playlists, Submit,
  Dashboard, About, responsive) and the **Phase 4 admin so far** (A2 nav shell + A3 Curation
  Workbench). **Result: all core flows work** on both surfaces. Seven polish items surfaced and were
  fixed in one pass (see Decision Log): admin **login layout** (root cause = a dead legacy
  `.admin-login` block in `App.css` deleted — a first width-only attempt didn't fix it), redundant
  **genre filter chips** removed, **playlist-card covers** derived from member album art (read-only
  `GET /api/playlists` subquery), Remind-me **date field** widened, **Attach-Spotify** button
  repositioned under the Spotify URL, and a **"Set English"** language quick-pick. Two curator
  feature requests also landed: **Search YouTube** (Video panel) + **Search Bandcamp** (Links)
  quick-search links, and **"Open ↗"** buttons on saved Spotify/Bandcamp/SoundCloud URLs. Net
  **10 files, +92/−196** (mostly dead-CSS removal). **Verification:** eslint 0 errors, `npm run
  build` clean, playlists route returns real derived `cover_images`; **curator manually re-confirmed
  every fix**. No curatorial data touched (backend change is a single read-only public subquery).
  Committed + pushed straight to `main`. **A4 remains next.**
- **2026-07-16 (A3 — the Curation Workbench)** — Executed plan
  [`plans/2026-07-14-admin-workbench-A3-page.md`](./superpowers/plans/2026-07-14-admin-workbench-A3-page.md)
  (spec [`specs/2026-07-14-admin-workbench-A3-page-design.md`](./superpowers/specs/2026-07-14-admin-workbench-A3-page-design.md))
  via **subagent-driven development** on branch `session-A3-workbench` (base `72b45a8`) — a fresh
  implementer per task + per-task spec/quality review, then a whole-branch review. **Delivered:**
  the full-page workbench at `/admin/song/:id` replacing the A2 stub — a sticky **top bar**
  (`WorkbenchTopBar`: status badges, five-item completeness row, lifecycle buttons
  Include/Include&publish/Reject-with-confirm/Publish/Unpublish/Re-include + Park/Remind, and
  within-page **‹ Prev / Next ›** paging the queue via `location.state`), a **container**
  (`Workbench.jsx`) that fetches the single assemble-read `GET /workbench/:id` and swaps whole-`wb`
  on panel PUTs / merges partials / `reload()`s after video+lifecycle routes, a shared
  autosave-on-blur primitive (`SavedField.jsx`: `AutoText` + `SaveTag`), and six panels — **Details**
  (title/language autosave, read-only meta, cover paste), **Lyrics** (paste, status, source, avenues,
  quick-search links, translation, + an **interactive highlights picker**), **Video** (add-by-URL/id,
  set-primary, delete), **Links** (Spotify/Bandcamp/SoundCloud + attach-Spotify), **Analysis**
  (read-only), **Notes**. Deleted 5 superseded components (`WorkbenchStub`, `StagingQueue`,
  `LyricsLookupManager`, `YouTubeVideoManager`, `ManageSongsTab`) after a clean parity check +
  importer grep. **Frontend-only — no backend file changed.** Four review-surfaced defects were
  fixed rather than shipped (curator-approved each): the `SavedField` save-tag race, a false
  "Saved" on translation-before-lyrics (fields now disabled until lyrics exist), highlights
  fragmentation + content-identity (newline-collapse + index keys), and a save-failure feedback
  **class standard** (all mutations await + surface via `SaveTag`, `adminFetch` calls wrapped in
  try/catch). The whole-branch review additionally caught that `savePanel`/`saveProcessing`
  bypassed Task 8's stale-nav token guard (save-then-Next could render the previous song) — fixed
  by extending the guard to both helpers (provably race-free: token capture + increment are both
  synchronous). **Verification:** backend `node --test` **42/42** pristine; `npm run build` clean,
  eslint 0 errors; **headless workbench smoke 10/10** (lyrics→Saved+completeness, highlight add,
  video add→primary, Spotify URL→play-link, Include&publish→live, Prev/Next + direct-URL hides them,
  Reject-confirm cancel, reload persistence); throwaway probe songs used throughout and cleaned up,
  DB queue counts identical before/after (4 leftover test songs from earlier A3 sessions also swept).
  **Merged to `main`** via no-ff merge `8579b4e` (42/42 re-verified on merged main), feature branch
  deleted, and **pushed to `origin/main`** — the same push carried the earlier unpushed A2/3.x
  backlog (main had been 16 commits ahead of origin).
- **2026-07-14 (A2 — admin nav shell + Songs area)** — Brainstormed → spec
  ([`specs/2026-07-13-admin-workbench-A2-shell-songs-design.md`](./superpowers/specs/2026-07-13-admin-workbench-A2-shell-songs-design.md))
  → plan ([`plans/2026-07-13-admin-workbench-A2-shell-songs.md`](./superpowers/plans/2026-07-13-admin-workbench-A2-shell-songs.md))
  → executed 7 tasks via **subagent-driven development** (fresh implementer + per-task spec/quality
  review each, then a final whole-branch review — all clean) on branch `session-A2-shell-songs`
  (base `0e8ce62`). **Delivered:** the old 10-tab `AdminInterface` replaced by a **5-area
  nested-route shell** (`AdminLayout` = client-side login gate + horizontal top-bar nav + `<Outlet>`;
  routes `/admin` Dashboard-stub · `/admin/songs` · `/admin/artists` · `/admin/playlists` ·
  `/admin/data-quality` · `/admin/song/:id` Workbench-**stub**); the **Songs area** (`QueueRail`
  off `/curation/counts` grouped Capture/Needs-work/Parked/Publish with Inbox + Needs-analysis
  disabled as C/B stubs; `SongQueueList` off `/curation/queue` with missing-item chips, debounced
  search, Prev/Next paging that never misuses `total`, `?queue=` URL sync + sanitize→`to-process`
  for disabled/unknown keys, row-click → Workbench stub); a working **Add a song** modal (quick
  capture + Spotify paste); Artists/Playlists/Data-quality **re-parented untouched**. **Two small
  backend additions (TDD):** a `live` key in `curation.queueCounts`; `curation.quickCapture` +
  `POST /api/admin/curation/quick-capture` creating a **pending** manual song (the legacy
  `manual-songs` endpoint defaults `status='included'`, wrong for fresh captures). New
  `frontend/src/styles/admin.css` (design tokens only). `AdminInterface.jsx` deleted; 7 superseded
  tool components **unmounted** (files retained for A3/A4). **Verification:** backend `node --test`
  **42/42**; `npm run build` clean, `eslint` 0 errors; **headless smoke 17/17** (login gate,
  5-area top-bar nav, rail with live count 1342, disabled slots, 50-row list + friendly header +
  chips, add-a-song bumping to-process 193→194, search, row→stub `/admin/song/6573`, all areas
  render; test rows cleaned, to-process back to 192). Two console errors observed are
  **pre-existing, in re-parented untouched components** (ArtistsManager's stray
  `via.placeholder.com` → `ERR_CONNECTION_CLOSED`; a `<style jsx>` non-boolean-attr warning),
  flagged since 3.3 — not A2 regressions. Final review deferred a handful of Minors to A3
  (non-transactional quickCapture upsert; debounce delays paging + no AbortController; a11y
  backdrop-close). **Merged to `main` 2026-07-14** (merge head `b5ec26f`); a same-day
  curator-requested follow-up moved the 5-area nav from a left sidebar to a **horizontal top
  bar** (queue rail stays the left column in Songs).
- **2026-07-13 (A1 — data & backend foundation; incl. power-outage recovery)** — Executed plan
  [`A1`](./superpowers/plans/2026-07-12-admin-workbench-A1-backend.md) — all 7 TDD tasks:
  **migration 006** (`song_processing` table, `songs.language`, local-only
  `song_lyrics.translation` — applied via psql); **`backend/services/curation.js`** (processing
  state upsert with `park_reason`/snooze; derived queues `to-process` / `awaiting-community` /
  `remind-later` / `needs-lyrics` / `needs-cover` / `needs-video` / `needs-analysis` /
  `to-finalise` + `queueCounts` incl. submissions `inbox`; `getWorkbench` assemble-read; per-panel
  saves details/lyrics/highlights/links/cover); **`backend/services/videos.js`** (the
  "exactly one primary per song" invariant — add/update/setPrimary/delete with promotion);
  **lyrics-privacy guardrail** (`lyrics_privacy.test.js` asserts no public route references
  `song_lyrics`/`translation`). Routes added to `admin.js` under a "Curation workbench" banner,
  all behind `authenticateAdmin`. Reuses `staging.js` lifecycle unchanged. **The session was cut
  off by a power outage** after the work was committed + merged to `main` (`145efbb`, plus a
  parallel-race test fix `35a632a`) but before End-Session ran. **Recovered 2026-07-13:** re-ran
  the full suite (**40/40 green**), live-route smoke against a fresh backend ✅
  (`curation/counts` → 200 real data [192 to-process, 603 needs-lyrics, 715 needs-video, 43
  to-finalise, 2 inbox]; `curation/queue` → rows with computed `missing[]`; `workbench/541` →
  full assembled object, completeness all true, full lyrics returned on the admin path;
  `workbench/-999` → 404; no-header → 401), updated these docs, and pushed the 9 backlogged
  commits. **No frontend yet** — A2–A4 consume these endpoints (A2 plan still to be written).
- **2026-07-12 (Admin brainstorm + A1 planning)** — Design/planning session, **no production
  code changed** (no smoke test). Brainstormed the admin-layer rebuild with the curator via
  user stories; wrote and committed the design spec
  [`superpowers/specs/2026-07-12-admin-workbench-design.md`](./superpowers/specs/2026-07-12-admin-workbench-design.md)
  (`45a5566`) — admin reorganised 10 tabs → 5 job-areas around a single full-page Curation
  Workbench + derived queues, decomposed into sub-projects A–F (see Decision Log). Then wrote
  and committed the first implementation plan
  [`superpowers/plans/2026-07-12-admin-workbench-A1-backend.md`](./superpowers/plans/2026-07-12-admin-workbench-A1-backend.md)
  (`c1ac727`) — A1 = data + backend foundation, 7 TDD tasks (migration 006:
  `song_processing` / `songs.language` / `song_lyrics.translation`; `curation.js` service:
  processing state · derived queues + counts · workbench assemble-read · per-panel saves;
  `videos.js`: one-primary invariant; a lyrics-privacy guardrail test), reusing the existing
  `staging.js` lifecycle. Also created `docs/LYRICS_ANALYSIS_INTEGRATION.md` (curator-supplied)
  documenting the shared `song_lyric_analysis` table + `taxonomy.json` codebook that B will
  consume. `PROJECT_STATE.md` + `PROJECT_PLAN.md` updated: admin rebuild = **Phase 4**,
  deployment → **Phase 5**. Frontend plans A2–A4 to be written against A1's real endpoints.
- **2026-07-11 (Session 3.3)** — Remaining pages & polish (closes Phase 3). On branch
  `session-3.3-remaining-pages` (base `4627464`, plan committed at `c272c1d`), 9 code
  tasks + full smoke test, all review-approved: **(1) Playlists made read-only**
  (curator decision — see Decision Log): kit playlist cards, Create-playlist button/
  modal and `AddToPlaylistModal.jsx` deleted (26 → 25 components), remove-song control
  gone from playlist detail, dead "coming soon" play button removed from `SongCard`;
  backend playlist routes untouched (still serve the admin Manage Playlists tab).
  **(2) Playlist Detail** restyled to artist-page row conventions, fixing the 3.2-era
  40px-thumbnail clash. **(3) Submit** — kit form + guidelines sidebar. **(4) Dashboard**
  — kit layout, Chart.js recolored to brand tokens (ember line, moss bars — rainbow
  palette gone). **(5) About** — kit structure with the curator's merged copy (care/
  appreciation framing, "critique animal exploitation" wording — see Decision Log),
  live stat badges via new shared `frontend/src/utils/stats.js`. **(6) Accessibility
  pass**: keyboard access (Enter + Space + `aria-label`) on every clickable card,
  `aria-label`s on icon-only controls, an alt-text audit, exactly one `<h1>` per route
  (the app-shell heading became `.site-title` — a home link — freeing each page to own
  its `<h1>`), focus-visible rings on cards. **(7) Admin light touch**: headless walk of
  all 10 tabs found zero breakage from the public restyle (no diff, no task review —
  see Decision Log). **(8) App.css bridge cleanup**: legacy monolith **6,287 → 5,187
  lines** this session (dead public blocks + unused bridge `:root` vars removed); both
  pre-existing esbuild CSS warnings eliminated. **Incident:** a PowerShell 5.1
  whole-file rewrite corrupted BOM-less UTF-8 into mojibake in
  `ArtistSearchAndFilter.jsx` (Task 7) — repaired byte-identical in a follow-up commit
  (`58393cb`); root cause + fix now a standing watch-out (per-hunk `Edit`, never a
  whole-file PowerShell rewrite, for any file with non-ASCII glyphs like → or box-
  drawing characters). **Smoke test ✅ (Task 10):** full headless walk of all 11 routes
  at 1280 **and** 390 (22 checks) — real data renders, zero horizontal overflow, zero
  console/page errors, zero emoji in visible public text (the only unicode hits are
  intentional `←`/`→`/`↗` navigation glyphs); `grep via.placeholder frontend/src` = 1
  match, but it's in admin-only `ArtistsManager.jsx`, untouched since before this
  session (pre-existing, out of scope — flagged for a future admin pass). Admin login +
  all 10 tabs walked at 1280: clean except two **pre-existing, admin-only, untouched-
  this-session** issues surfaced for the record — a `net::ERR_CONNECTION_CLOSED` on the
  Manage Artists tab's stray `via.placeholder.com` fallback image, and a `<style jsx>`
  non-boolean-attribute React warning in `DataCompletionDashboard.jsx` (last touched in
  3.2, not 3.3). `npm run build` clean (2.3s); `npx eslint src/` → **0 errors**
  repo-wide (13 pre-existing `react-hooks/exhaustive-deps` warnings remain, none new).
  Branch pushed; **not merged to `main`** — awaiting curator click-through. **Phase 3
  exit criteria met pending that click-through.**
- **2026-07-11 (Session 3.2)** — Public pages restyle. On branch
  `session-3.2-public-pages` (3.1 merged to `main` first, curator-confirmed), from the
  brand-kit mockups (`ui_kits/website/index|browse-filters|song|artists|artist.html`
  via DesignSync): **(1) Home** — kit hero (display headline + "1,300+ songs, tagged by
  theme, genre, artist, and date" + `.stat-badge` cards fed by live stats rounded down
  to the hundred), "Featured songs" / "Browse the collection" sentence-case headers,
  emoji stripped. **(2) Browse/Search** — token restyle of the whole SearchAndFilter
  suite (pill search input, secondary Filters button with count chip, ember filter
  chips, kit select, surface filters panel, moss parent-genre labels); dead audio
  sort options + debug logs removed. Shared with the artists page's twin component.
  **(3) Song Detail** — rebuilt to the kit layout: 760px column, ghost Back / secondary
  Share, 16:9 cover hero with scrim (title, ember artist, italic album, Year/Duration/
  Popularity stat cells, Open in Spotify + View lyrics buttons), "Music video",
  "Key lyrics" ember-border quote card, **"Animal advocacy analysis"** (renamed per
  curator request; whole section hidden unless one of the five categorisation arrays
  has data — currently no songs), "You might also like" compact cards. Audio-features
  panel + preview-play deleted (dead data). **(4) Artists** — kit cards (72px circular
  photo, meta row, genre pills, moss advocacy label) and Artist Detail rebuilt to the
  kit photo-hero (overlay Back/Spotify/Share buttons, genre tags + 4 translucent stat
  boxes in the scrim) over numbered song rows with moss popularity bars. **(5) CSS** —
  all styles token-based in `styles/components.css` (+~1,100 lines incl. shared
  page-shell/messages/search vocabulary); legacy App.css blocks deleted (~2,700 lines:
  hero/stats, featured/search sections, song-card leftovers, whole search+filter
  region, both song-detail layouts, video-section width hacks + 🎥, artist pages ×2
  regions, dead `.song-tags`/`.view-all-results`/`.coming-soon`). Bug fixes en route:
  page containers collapsing to content width inside the column-flex app shell
  (`width: 100%` + documented in Decision Log), two always-on "Filters applied" labels,
  admin `.artist-info` row rule leaking into public artist cards, nav now wraps on
  narrow viewports. Net ≈ **+1,600/−2,900 lines**. Smoke test ✅ (headless-Chrome walk,
  desktop 1280 + mobile 390): home (hero copy + stat badges + covers), song/541
  (scrim hero, video embed, no advocacy section — correct, no data), artists grid,
  artist/83 (hero + popularity bars), playlists unchanged; `npm run build` clean
  (2.1s); eslint **0 errors** on all six touched files (5 pre-existing errors in them
  also fixed; 6 deliberate hook warnings remain). Known-remaining: site-wide 390px
  horizontal overflow (pre-existing, verified on untouched About page) → 3.3
  responsive pass. Branch pushed, awaiting curator click-through + merge.
  **Same-day follow-up (curator-requested, same branch):** (1) popularity displays
  removed site-wide (song cards, song hero, artist cards/rows/stat box — see Decision
  Log) and artist-card followers removed; artist-page followers relabelled "Spotify
  followers". (2) Artist-page songs grouped by album, newest first (56px cover +
  "year · N songs" header, per-album row numbering, rows slimmed to title + duration).
  (3) `artists.website_url` added (migration `005_artist_website.sql`, applied):
  selected by the public artist route + admin all-artists, writable via
  `PUT /api/admin/artists/:id`, new "Website / Bandcamp URL" field in the admin
  Artists edit modal, rendered as a "Bandcamp"/"Website" hero button. Backend
  restarted; verified end-to-end (set URL via admin API → button renders → reverted
  to empty). Build clean; eslint 0 errors on touched files.
- **2026-07-10 (Session 3.1)** — Design system foundation (opens Phase 3). On branch
  `session-3.1-design-system`, from the brand kit (Claude Design project "Website brand
  kit development", read via DesignSync): **(1)** new `frontend/src/styles/` —
  `tokens/colors.css` (warm-dark oklch neutrals + Ember/Moss accents), `tokens/
  typography.css` (Manrope display / Public Sans body scale), `tokens/spacing.css`
  (4px scale, radii, shadows, motion), `base.css` (element defaults: canvas bg, display
  headings, ember links, focus ring), `components.css` (app shell, song card, striped
  artwork placeholder, pagination, mood badge, plus kit Button/Input/Select/Tag/Badge
  classes as `.btn/.input/.select/.tag/.stat-badge` for 3.2/3.3); `index.css` now just
  imports these; Google Fonts link + real `<title>` in `index.html`. **(2)** `App.css`:
  legacy `:root` re-pointed at tokens (bridge), 13 hex + 43 rgba() Spotify greens and 4
  gradients swept, 5 never-defined variables now defined. **(3)** JSX: `App.jsx` imports
  components.css after App.css; `SongCard` lost the 🔥 emoji and the dead
  `via.placeholder.com` fallback (striped placeholder instead); `MoodBadge` rewritten as
  a token pill (no emoji, no per-mood ad hoc colors). **(4)** Two cascade bugs fixed in
  legacy CSS: restored the deleted `@media` opener that had leaked
  `.song-artwork{display:none}` globally (this — not a broken API — is why cards never
  showed album covers; see Decision Log), and added `min-width:0` to cards so long
  nowrap titles can't blow out grid columns. Net ≈ +900/−120 lines, all frontend.
  Smoke test ✅: headless-Chrome walk of home (desktop 1280 + mobile 390), song/541,
  artists, playlists — all render on-brand (warm dark canvas, ember nav/stats/actions,
  moss genre labels, covers visible on cards for the first time); `npm run build` clean
  (2.2s); eslint 0 errors on changed files. Known-remaining: mobile hero-stats overflow
  (pre-existing, → 3.3 responsive pass); hero copy still old voice (→ 3.2). Branch
  pushed, awaiting curator click-through + merge.
- **2026-07-10 (Session 2.3)** — Script cleanup (closes Phase 2). On branch
  `session-2.3-script-cleanup`: **deleted 37 of the 41 files in `backend/scripts/`**
  (all `test*`/`check*`/`debug*`/`diagnose*` one-offs, the `add*`/`create*`/`setup*`
  one-off DDL, genre-migration scripts, the three legacy import/sync paths
  superseded by 1.2, the dead `removed_from_playlist` pair, `restartServer.js`,
  `youtubeApiServer.js`, and `runMigration.js` — see Decision Log for the keep-list
  deviations). **Kept 4** documented in a new `backend/scripts/README.md`:
  `consolidateSpreadsheets.js`, `enrichFromSpotify.js`, `auditDatabase.js`,
  `exportAllSongsData.js`. Verified first that nothing references any script (no
  package.json entries, no requires from server code, no .bat callers, no
  cross-requires). Rewrote the stale sync documentation: `README.md`'s "Spotify playlist
  is the source of truth" section replaced with the truth-source model (import-only sync
  via Staging tab or `enrichFromSpotify.js`), scripts-reference table cut to the 4 keeps,
  admin-workflow table updated (Staging row added, dead removed-from-playlist row gone);
  `CLAUDE.md` import/scripts lines corrected (had pointed at a nonexistent
  `importSpotifyData.js`). Net **≈ −4,900 lines**. Smoke test ✅: retained
  `auditDatabase.js` ran clean (read-only), backend started and public routes serve real
  data (featured song OK, search `vegan` = 198, unchanged from 2.1/2.2). **Observed:**
  DB now holds 1,821 songs = 1,800 + the 21 mismatch tracks — the curator appears to
  have used the new Sync button (2.2b's first working sync UI) between sessions;
  flagged in Next Tasks for the curator to confirm.
- **2026-07-09 (Session 2.2b)** — Admin UI consolidation (executes `ADMIN_AUDIT.md` §3;
  frontend only, backend untouched). First merged 2.2 to `main` (curator go-ahead), then on
  branch `session-2.2b-admin-ui-consolidation`: **(1)** new `src/api/adminApi.js` —
  `adminFetch` helper (relative `/api` URLs through the Vite proxy + `X-Admin-Password` on
  every call); all 11 admin components converted; zero hardcoded `localhost:5000` left in
  admin code (public pages still hardcode it — Phase 4). **(2)** `AdminInterface.jsx`
  2,327 → 176 lines: login + tab nav shell; Manage Songs (list, manual-song form,
  edit modal) → `ManageSongsTab.jsx`; Manage Playlists → `ManagePlaylistsTab.jsx`.
  **(3)** One shared `CategorizationFields.jsx` (five category arrays + rating, toggle
  buttons) behind the manual-song form, the edit modal, and the Bulk Categorization
  workflow; fixed the broken genre/parent-genre selects while extracting (see Decision
  Log). **(4)** Sync moved into **Staging → Add candidates**: "Sync from playlist"
  (import-only POST) + "Check playlist mismatch" (read-only report) — note both old sync
  functions in AdminInterface/DuplicateManager were dead code no button ever called, so
  this is the sync's first working UI since the 1.2 rebuild. **(5)** Duplicate Manager is
  pure data-quality: dead "Removed from Playlist" sub-tab deleted (read
  `removed_from_playlist`, unwritten since 1.2; its help text pointed at scripts deleted in
  Phase 0/2.2). **(6)** Submissions: "Approve & add to pending" calls the authed 2.2 bridge;
  catch-up "Add to pending queue" button for approved-unbridged; result messages surfaced.
  Also deleted dead code found en route (unused `searchResults` state, unreachable batch-
  categorise stub whose `b` shortcut called an undefined function). Net **≈ −975 lines**.
  Lint: 0 errors in every touched file (5 pre-existing errors remain in untouched public
  `SearchAndFilter`/`ArtistSearchResults`). Smoke test ✅ **28/28** (headless Chrome walk:
  login, all 10 tabs render, staging sub-views + sync panel, live mismatch report
  149/21, Cleanup tab shows no removed-songs view) **plus a live end-to-end bridge test**:
  public submission → "Approve & add to pending" click → verified in DB (manual pending
  song, submitted YouTube link kept as primary play link, `existing_song_id` set) → all
  test rows cleaned up, `db-stats` unchanged at 1,342; backend node:test 17/17. Found for
  the curator: the mismatch report now shows **21 playlist tracks not in the catalogue**
  (playlist grew since 2.2) — the new Sync button imports them when ready. Branch pushed,
  awaiting curator click-through + merge.
- **2026-07-08 (Session 2.2)** — Backend consolidation (executes the admin audit). On branch
  `session-2.2-backend-consolidation`: deleted the 17 dead `admin.js` routes,
  `admin_simple.js` (390 lines, never mounted), and the Phase 0 inventory's other drops —
  9 `spotify.js` debug/dead routes (incl. `GET /artists` + the unused
  `spotifyService.getArtists`), 3 `youtube.js` routes (PUT/DELETE `/videos/:id`,
  `extract-id`), the whole `lyrics.js` router (unmounted from `server.js`), submissions
  `GET /stats`, analytics `GET /audio-features` (+ its Dashboard doughnut chart and
  audio-feature filter). Converted the 2 DDL-over-HTTP routes to catch-up migrations
  `003_lyrics_links.sql` + `004_discography_tracking.sql` (schema objects verified live
  first) and removed their UI callers (Lyrics Manager setup button; ArtistsManager ran the
  DDL on every mount). Regrouped `admin.js` (2,926 → 2,237 lines) into six banner-named
  domains; `server.js` mounts cleaned. Built the **submissions→pending bridge**:
  `staging.addSubmissionAsPending` + authed `POST /api/admin/submissions/:id/add-to-pending`
  (conservative Spotify match → candidate intake; else minimal manual pending song keeping
  the submitted YouTube link; idempotent via `existing_song_id`); +4 node:test cases
  (17/17 green). Net **−1,779 lines**; zero dead routes; zero DDL-over-HTTP. Found along the
  way: `/api/submissions/admin*` has no auth (recorded as a Phase 4 watch-out). Smoke test ✅
  44/44: public API intact (db-stats 1342, search `vegan` 198, song 541 detail/similar,
  analytics, playlists, youtube primary), every deleted route 404s, all 28+1 admin routes
  exercised (incl. live Spotify mismatch report: 149 included-not-on-playlist, unchanged),
  401 without password, Vite loads, `npm run build` + eslint clean (0 errors; the 3
  pre-existing hook warnings remain). Queue totals observed: 172 pending / 42 to-finalise /
  1,342 live (curator has been working the queues since 1.4). Branch pushed, awaiting merge
  go-ahead.
- **2026-07-08 (Session 2.1)** — Frontend decomposition (opens Phase 2). On branch
  `session-2.1-frontend-decomposition`: `App.jsx` 2,001 → 49 lines (router shell only).
  Extracted verbatim to `src/pages/`: HomePage (with its Hero/Stats/Featured/Search
  sections), SongDetailPage, PlaylistsPage (CreatePlaylistModal kept local), 
  PlaylistDetailPage, AboutPage; to `src/components/`: NavigationMenu, SongCard,
  PaginationControls, AddToPlaylistModal. Deleted dead code only: `ArtistsPage` (~270
  lines, never routed — Phase 0 drop) and unused `DescriptionSection`; also removed two
  dead-variable lint errors carried over (unused `section` param, unused `pagination`
  state). Net −257 lines. Smoke test ✅ (headless Chrome against live backend + Vite dev
  server): all 9 routes rendered with real data — home (stats 1342+/630+, featured cards,
  browse grid), song/541 detail (artwork, meta, YouTube embed), playlists + playlist/1,
  about, artists search, admin login; error path (`/song/999999` → "Song not found") and
  URL search (`/?q=vegan` → 198 songs) behave as before; `npm run build` clean, eslint 0
  errors on changed files (2 pre-existing deliberate hook warnings remain). Noticed live
  totals are 1,342 (docs said 1,341) — one song appears newly published (curator was
  exercising the staging UI 2026-07-08); flagged for the curator to confirm it was
  intentional.
- **2026-07-08 (Admin consolidation audit)** — Audit-only session (no code changed, smoke
  test n/a). Cross-referenced all 47 `admin.js` route definitions against every frontend
  fetch → [`ADMIN_AUDIT.md`](./ADMIN_AUDIT.md): **28 keep / 17 delete / 2 convert to
  migrations**, plus `admin_simple.js` (360 lines, unmounted) to delete. Key finds beyond
  Phase 0's inventory: the admin playlist endpoints are *all* dead (the Manage Playlists tab
  uses the public API); the three `removed-songs`/`discrepancies` reports can never show data
  again (nothing writes `removed_from_playlist` since 1.2); song intake now exists in three
  UIs; categorisation and YouTube-attach UIs each exist twice; submission approval never
  creates a song. Curator confirmed three consolidation decisions (see Decision Log).
  `PROJECT_PLAN.md` Session 2.2 rescoped precisely + new Session 2.2b (admin UI
  consolidation) added.
- **2026-07-08 (Session 1.4)** — Staging-queue admin UI (closes Phase 1). Built on branch
  `session-1.4-staging-queue`: `backend/services/staging.js` (queue listing +
  include/reject/play-link/attach-spotify/candidate-intake, `db`-first for testability),
  6 admin endpoints in `admin.js`, `backend/test/staging.test.js` (13 node:test cases, all
  green), and `frontend/src/components/StagingQueue.jsx` with 4 sub-views (To process / To
  finalise / Live / Add candidates) mounted as a Staging tab in `AdminInterface`. Scope call:
  shipped without lyrics paste / categorisation (deferred — see Decision Log). Smoke test ✅
  (reversible, ran against real DB then restored state byte-for-byte): queue totals **177
  pending / 39 to-finalise** as expected; live queue requires a search term (400 without `q`,
  133 hits for `q=vegan`); include moves pending→included and across queues; play-link saves
  and rejects non-http URLs (400); reject→rejected; publish makes a To-finalise song appear in
  Live search, unpublish removes it; candidate intake dedupes an existing Spotify id (added 0 /
  skipped 1, exercising the live Spotify API) and reports invalid URLs; unknown id → 404;
  frontend `npm run build` clean. `RESTORE MATCHES ORIGINAL: true`. **Curator click-through
  confirmed live 2026-07-08** — Staging tab verified working in the browser at `/admin` (also
  surfaced that the admin password had been rotated in the 2026-07-06 cleanup and the curator
  needed the current one from `frontend/.env.local`; a stale Vite process was restarted with
  its cache cleared). Branch is ready to merge to `main`, awaiting the go-ahead.
- **2026-07-07 (Session 1.3)** — Data-integrity pass. Pre-run backup to `backups/`
  (gitignored). **Merged 18 duplicate pairs** (transaction-wrapped merge script, dry-run
  first: keep 2025 canonical, backfill only NULL enrichment scalars + max `popularity`,
  re-point child refs, delete loser; sanity-checked keeps=18/drops=0/Δ=−18). **Swept orphans**
  (dry-run first): 19 albums + 1 artist (Flaex); confirmed only `songs.album_id` and
  `song_artists.artist_id` reference those tables. **Re-ran `consolidateSpreadsheets.js
  --apply`**: file-1 multi-matches 27 → 5 (the 5 remaining are genuinely non-dup), lyrics
  applied to the unblocked rows. End state: songs **1,819 → 1,801**, included **1,398 →
  1,380**, live **1,359 → 1,341**, song_lyrics **929 → 947**, orphans **0**. Curator judgment
  calls written to `docs/SESSION_1.3_CURATOR_DECISIONS.md` (18 status conflicts, new CLEARxCUT
  dup, 6 attach typos, 3 unmatched, 2 unclassified). No application code changed. Smoke test
  ✅: db-stats=1341, merged songs render with artist/album, search returns one row per former
  dup, deleted dup ids 404. **Follow-up (same day):** curator ruled "one instance of include →
  default to include" — the 18 sheet-vs-DB status conflicts stay included (no change); the new
  CLEARxCUT dup (pending 5804) was merged into included 80 (songs 1,801 → 1,800, pending
  178 → 177). Decisions recorded in `SESSION_1.3_CURATOR_DECISIONS.md`.
- **2026-07-07 (Session 1.2b)** — Publication staging (curator-requested design session +
  implementation): migration `002_published_flag.sql` adds `published`/`published_at` +
  CHECK (only included songs can be live) and grandfathers the 1,359 complete included
  songs; all public routes now filter `status='included' AND published=true`; admin
  `publish`/`unpublish` endpoints added (409 on non-included). Site totals 1,398 → 1,359;
  the 39 incomplete songs wait in To-finalise. Spec: `PUBLICATION_STAGING_DESIGN.md`.
  Smoke test ✅: totals consistent, to-finalise song 404s, publish→200/unpublish→404 cycle,
  state restored (one test hiccup caught: 5587 was legitimately published by the backfill —
  it gained artwork in 1.2 — republished after the test).
- **2026-07-07 (Session 1.2)** — Spotify enrichment pipeline live:
  `backend/scripts/enrichFromSpotify.js` + shared `backend/utils/playlistSync.js` (single
  replacement for the three legacy import paths; batched, honours Retry-After, dry-run
  default). Results: **151/190** manual songs attached to Spotify (34 to review — mostly
  spreadsheet typos; 5 confirmed not-on-Spotify); **817 albums** backfilled (covers,
  release dates, labels — 0 albums left without images/dates); **414 artists** backfilled
  (genres 218→432, images, followers); playlist diff added **3 tracks as pending** (other 3
  of the 6-track gap resolved via attach). Admin endpoints rebuilt truth-source-safe:
  `sync-spotify-playlist` = import-only (adds pending, never flags), `spotify-playlist-
  mismatch` = read-only two-way diff. Curatorial md5 checksum verified byte-identical
  pre/post. Pre-run backup in `backups/`. Smoke test ✅: 1,359/1,398 included songs with
  covers, year range intact, both admin endpoints exercised live, frontend loads.
- **2026-07-07 (Session 1.1)** — Truth source stood up. Migration
  `backend/database/migrations/001_truth_source.sql` (first tracked migration): `songs.status`
  /`status_notes`/`lyrics_status`/`bandcamp_url`/`soundcloud_url` + local-only `song_lyrics`
  table. Full DB backup to `backups/` (gitignored), then
  `backend/scripts/consolidateSpreadsheets.js` (dry-run default, idempotent — verified by
  three converging runs) imported both spreadsheets: end state **1,398 included** (+190 new),
  **175 pending**, **243 rejected**, **929 songs with local lyrics**, 519 lyrics links, 78
  bandcamp links, 278 new artists; 72-item review report in `backend/logs/` (multi-matches =
  the known dup pairs; 18 sheet-vs-DB status conflicts left for the curator). All public
  routes (spotify/analytics/playlists/youtube/lyrics) now filter `status='included'` and
  LEFT JOIN albums so non-Spotify songs render. Smoke test ✅: site totals 1,398 everywhere,
  pending/rejected songs 404, manual song renders with placeholder art, frontend loads, no
  route reads `song_lyrics`. exceljs added as backend devDependency.
- **2026-07-07 (Session 0.4)** — Truth-source design session (brainstorming with curator):
  inspected both spreadsheets (711 + 1,013 rows), measured DB overlap (659 exact matches;
  192 new included songs; 256 rejects; 179 pending), worked through 9 curator decisions, and
  wrote the approved spec → `docs/TRUTH_SOURCE_DESIGN.md`. Gitignored `docs/playlist/`
  (lyrics copyright). Phase 0 closed; Phase 1 sessions resequenced (1.1 import, 1.2
  enrichment, 1.3 integrity, 1.4 pending-queue UI). No production code changed.
- **2026-07-07 (Session 0.3)** — Spotify API audit complete → `docs/SPOTIFY_API_AUDIT.md`.
  Live-tested the API with the app's credentials: album images fully available (the missing
  covers are our sync's bug — 450 songs affected, backfillable); audio features (403),
  recommendations/related-artists (404), and preview URLs confirmed dead for this app; the
  real playlist is "Animal Lib & Vegan Songs", 1,216 tracks (DB 8 behind). Truth vs
  enrichment field classification drafted for Session 0.4. **Fix shipped:** sync endpoints'
  default playlist ID pointed at an unrelated Lofi Girl playlist — corrected to the real one
  (server reload + route smoke test ✅; sync itself intentionally not run). Curator answered
  the four 0.2 questions (recorded in Decision Log).
- **2026-07-07 (Session 0.2)** — Database audit complete → `docs/DATABASE_AUDIT.md`
  (read-only; no code changes, smoke test n/a). Headlines: **no curatorial data in the DB**
  (all categorisation/review fields = 0 rows); 1,208 songs = 674 (Jul–Aug 2025 imports, with
  moods/genres/playlist-dates) + 534 (bare 2026-04-06 import, origin ⚑ unconfirmed); id
  sequence at 5,195 → ~4k rows of historic churn; 18 true duplicate pairs identified; audio
  features + preview URLs NULL for all songs (Spotify API no longer provides them); live
  `songs` table has 51 columns vs 23 in `schema.sql`, much of it in no SQL file;
  `database/migrations/` is empty. Four open questions for the curator recorded in the audit.
- **2026-07-07 (Session 0.1 follow-up)** — Removed the two unauthenticated admin test routes
  from `backend/routes/admin.js` (the pre-auth `test-update/:id` and `test-featured-noauth/:id`,
  the latter writing `songs.featured` without a password). Smoke test: both endpoints now 401
  without credentials, `db-stats` still 200 ✅. Recorded curator confirmations (playlist
  deferral) and new context (lyrics being sourced in messy lists; vegan-themes coding is
  future work) in the inventory and this doc.
- **2026-07-07 (Session 0.1)** — Feature Inventory complete → `docs/FEATURE_INVENTORY.md`.
  Walked all 11 frontend routes, 9 admin tabs, and ~100 backend endpoints (every route group
  verified live). Key finds: `admin_simple.js` never mounted; `ArtistsPage` in `App.jsx` dead;
  duplicate route definitions inside `admin.js`; **two admin test routes mounted before the
  auth middleware — one writes `songs.featured` unauthenticated (verified)**; 3 endpoints run
  schema DDL over HTTP; lyrics route file unused by the frontend; live data = 1,208 songs /
  558 artists / 721 albums, lyrics links on 10 songs, vegan-theme analytics empty. Populated
  the Backlog in `PROJECT_PLAN.md`; updated PRD §11 pointer and `CLAUDE.md` architecture
  section. No code changed (audit only — smoke test n/a). / `stop-vegan-playlist.bat` launcher
  scripts (start opens both servers in titled log windows + browser, with already-running
  guard; stop kills by window title and by port 5000/5173). Smoke test: full
  stop → start → re-start cycle verified ✅. Documented in README Quick Start.

- **2026-07-06** — Security cleanup: rotated DB + admin passwords, moved admin password to env
  vars (8 frontend components), untracked/gitignored `.claude/settings.local.json`, removed
  password logging, expanded `.env.example` files, removed stray `backend/nul`. Smoke test:
  DB connection ✅, admin auth new password 200 / old 401 ✅, frontend 200 ✅. Discovered
  `songs` table has 1,208 rows (vs ~650 expected) — flagged for Session 0.2.
- **2026-07-06** — Modernisation planning established: created `PROJECT_OVERVIEW.md`,
  `PROJECT_PLAN.md`, `PROJECT_STATE.md`; updated `PRD.md` with the as-built feature inventory;
  updated `CLAUDE.md` with the Start/End-Session workflow and YAGNI principle.
