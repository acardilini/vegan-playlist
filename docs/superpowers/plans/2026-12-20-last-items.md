# Last items before Render hosting: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Small public changes (Explore order and Song map name, Suggest links), a one-place text audit, four data-infill tools with a progress report, a deferred-minors sweep, and a data lock, ahead of Render hosting.

**Architecture:** Public changes are small pure modules plus one component. Data tools follow the Review countries pattern: server re-reads everything, the client names only a choice, one transaction per item, fill-only, fixed error replies. The text audit is a generated, hand-marked document; edits are applied in a later task.

**Tech Stack:** Node/Express + `pg` + `node:test` backend; React/Vite frontend with `node --test` for pure modules.

**Spec:** `docs/superpowers/specs/2026-12-20-last-items-design.md`

## Global Constraints

- Branch `session-last-items` from `main`. Commit trailer `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. `git add` explicit paths only (`backend/docs/` and `docs/examples/` stay untracked). No push, no merge until the curator says "Merge".
- Website feature freeze 23 December 2026: no new public features. Public changes are limited to Task 1 and Task 2.
- No new suggestion kind; no change to `visitor_suggestions`, `dataBoundary.js` or any migration.
- Bulk writers: live songs only (`status='included' AND published`), fill-only, re-read server-side, batch cap 300 (languages) / 100 (enrichment), fixed error text, never `details: error.message`.
- Only `backend/services/curation.js` may reference `song_audio_transcripts` (`backend/test/lyrics_privacy.test.js`); no lyric or transcript text is read or returned by any new code.
- Backend tests need a unique sentinel per file: `ZZZLNR` (language review), `ZZZPLX` (exact link confirm), `ZZZEFS` (fill safe). Run backend with `cd backend && npm test`; frontend with `cd frontend && node --test && npx eslint src && npm run build && npm run check:bundle`. A directory of frontend tests needs a glob (`node --test 'src/utils/*.test.js'`). Frontend modules under test import siblings with the `.js` extension.
- Files are CRLF (some LF): edit with a read/normalise/replace/restore helper asserting the target occurs once; never PowerShell whole-file rewrites. After overwriting a Vite-served file, `touch` it. `frontend/public/` must stay empty except `vite.svg`.
- Never type `ADMIN_PASSWORD`; the curator's backend (:5000) and Vite (:5173) are running: do not stop them or use those ports. Stop only processes you started, by PID.
- Admin UI follows `docs/ADMIN_UI.md` (`.adm-list`, `.adm-head`, `.adm-row`, pills, pinned bar). Phone-first for anything public.
- Frontend/backend tests that write to the real database must clean up their own sentinel rows.

## Review Focus

1. A language the curator set after the queue loaded must never be overwritten by a bulk save (skipped `has_language`); a racing second save saves nothing.
2. A non-live song (pending, rejected, unpublished) must never be listed by, or saved through, the language review.
3. `fillSafe` must be idempotent (a second run applies nothing), must never replace a stored value, and must skip a warned or shared-id match; a failure on one artist must not stop the rest.
4. `confirmExact` must not touch `rejected` or already `confirmed` links, must leave a link whose artist differs as `proposed`, and must ignore non-live songs.
5. The Suggest links must be absent while suggestions are closed, and the footer must still render with the Accessibility link when the status request fails.

---

### Task 1: Explore card order and "Song map"

**Files:**
- Modify: `frontend/src/utils/exploreOptions.js`, `frontend/src/utils/pageTitles.js`
- Test: `frontend/src/utils/exploreOptions.test.js`, `frontend/src/utils/pageTitles.test.js`

**Interfaces:**
- Produces: `EXPLORE_OPTIONS` ordered `world, map, data, words, stories`; the option with key `map` has `title: 'Song map'`.

- [ ] **Step 1: Write failing tests.** In `exploreOptions.test.js`: `EXPLORE_OPTIONS.map(o => o.key)` deep-equals `['world','map','data','words','stories']`; the `map` option's `title === 'Song map'` and its `to === '/explore/map'`; the `world` title is still `'World map'`. In `pageTitles.test.js`: `pageName('/explore/map')` equals `'Explore: Song map'`.
- [ ] **Step 2: Run** `cd frontend && node --test src/utils/exploreOptions.test.js src/utils/pageTitles.test.js`. Expected: the new assertions FAIL.
- [ ] **Step 3: Implement.** Reorder the array in `exploreOptions.js` and rename the title; change the `/explore/map` entry in `pageTitles.js`. Leave keys, routes and `exploreImages.js` unchanged. Check for any existing test that asserts the old order or the title `'Map'` and update it.
- [ ] **Step 4: Run** the two tests, then `node --test`. Expected: all pass.
- [ ] **Step 5: Check in Chrome** (`http://localhost:5173/explore`): the cards read World map, Song map, Data, Words, Stories, and the Song map page's breadcrumb reads "Explore › Song map". Commit `feat(explore): card order World, Song map, Data, Words, Stories`.

### Task 2: Suggest links on more pages

**Files:**
- Create: `frontend/src/utils/suggestNudge.js`, `frontend/src/components/SuggestNudge.jsx`
- Modify: `frontend/src/App.jsx` (footer), `frontend/src/pages/ExplorePage.jsx`, `frontend/src/pages/AboutPage.jsx`, `frontend/src/pages/StoriesIndex.jsx`, `frontend/src/styles/components.css`
- Test: `frontend/src/utils/suggestNudge.test.js`

**Interfaces:**
- Consumes: `useSuggestionsStatus()` from `components/useSuggestionsStatus.js` (null while loading, then `{enabled, siteKey}`).
- Produces: `nudgeFor(context: string): { lead: string, link: string, to: string } | null` for `'footer' | 'explore' | 'about' | 'stories'` (own-keys lookup via a `Map`; `'constructor'`, `''`, `undefined` give null); `<SuggestNudge context />` renders nothing unless the status says enabled.

- [ ] **Step 1: Write failing tests** for `nudgeFor`: the four contexts each return non-empty `lead`, `link`, and a `to` starting with `/suggest`; the footer's `to` is `/suggest?kind=new_song`; `nudgeFor('constructor')`, `nudgeFor('')`, `nudgeFor(undefined)` are null. Copy rules: plain sentences, no exclamation marks, no emoji.
- [ ] **Step 2: Run** `node --test src/utils/suggestNudge.test.js`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement `suggestNudge.js`.** Suggested copy (curator edits it in the audit): footer lead "Know a song we are missing?" link "Suggest it"; explore "Spotted something wrong in the data, or a song missing?" link "Tell us"; about "Something here wrong or missing?" link "Suggest a change"; stories "Think we got something wrong, or have a song for a story?" link "Tell us". Implement `SuggestNudge.jsx`: returns null unless `useSuggestionsStatus()?.enabled`; otherwise a `<p className="suggest-nudge">` with the lead and a `<Link>`.
- [ ] **Step 4: Wire it.** Footer in `App.jsx`: keep `© year The Vegan Playlist · Accessibility`, add `<SuggestNudge context="footer" />` in the same footer (a failed or closed status leaves the footer exactly as it is today). Add the contextual line once at the bottom of `ExplorePage` (below the `<Outlet />`), `AboutPage` (below its `<Outlet />`) and `StoriesIndex` (below the cards). Style `.suggest-nudge` quietly with tokens (muted text, underlined link, wraps on a phone).
- [ ] **Step 5: Verify.** `node --test && npx eslint src && npm run build && npm run check:bundle`. In Chrome with suggestions closed (the local default) no nudge shows and nothing else moves; to see them, the curator enables suggestions in `backend/.env` (test Turnstile keys) or the nudge is checked by temporarily mocking `/api/suggestions/status` with the page's fetch (record which). Run axe on `/explore`, `/about`, `/explore/stories` at 1200 and 390 px in the enabled state. Expected: 0 violations, no sideways scroll. Commit `feat: Suggest links in the footer and on Explore, About and Stories`.

### Task 3: Text audit pack (generated, no code)

**Files:**
- Create: `docs/TEXT_AUDIT.md`
- Reference only: `backend/data/{about,analysis,accessibility}.md`, `backend/data/stories/*.md`, `frontend/src/utils/exploreOptions.js`, `frontend/src/utils/dataLenses.js`

**Interfaces:** Produces `docs/TEXT_AUDIT.md`: sections in reading order, each block `ID | where it appears | source file | text`. IDs are `<PAGE>-<n>` (`HOME-1`). Data-driven numbers are kept as rendered and tagged `[live number]`.

- [ ] **Step 1: Walk the rendered site in Chrome** (`http://localhost:5173`, 1280 px) and capture each page's visible static text with `document.querySelector('main').innerText` (one short call per page, nothing that looks like cookie or query data in the output): Home, Browse, Artists, a sample song page and a sample artist page (fixed labels only), My playlist, Suggest, About, About > How the analysis works, About > Reference (intro and section headings only; the codebook definitions are data), Accessibility, Explore landing, Song map, World map (HUD labels, tooltips, the coverage line, notes), Data landing and each of the six lenses (titles, hints, captions, key lines), Words, Stories index, plus the nav and footer. Read the three Markdown pages and every story from the files, not the page.
- [ ] **Step 2: Write `docs/TEXT_AUDIT.md`.** Top: how to mark it (put `OK`, or the replacement wording, or `CUT`, in a `Your edit` column). Then one section per page. Include the source file path per block so edits are mechanical. Add a short "Things I noticed" list at the end (inconsistent names such as Map/Song map/World map, tone shifts, jargon, stale claims, placeholder or "coming soon" wording) without rewriting anything.
- [ ] **Step 3: Check** the file lists every route above, has no duplicate IDs (`grep -o '^[A-Z]*-[0-9]*' | sort | uniq -d` prints nothing), and contains no lyric text. Commit `docs: text audit pack`.
- [ ] **Step 4: Hand the audit to the curator** with numbered instructions (open `docs/TEXT_AUDIT.md`, fill `Your edit`, tell me when done). Do not wait: continue with Tasks 4 to 9. Task 10 applies the edits.

### Task 4: Language review backend

**Files:**
- Create: `backend/services/languageTiers.js`
- Modify: `backend/services/curation.js` (add and export `languageReviewCounts`, `languageReviewRows`, `saveLanguageChoices`), `backend/routes/admin.js`
- Test: `backend/test/languageTiers.test.js` (pure, no DB), `backend/test/languageReview.test.js` (sentinel `ZZZLNR`), `backend/test/languageReviewRoutes.test.js`

**Interfaces:**
- Produces: `languageTiers.tierOf({ languages: string[], confidence: string|null, source: 'analysis'|'transcript' }): 'english'|'other'|'low'`; `TIERS = ['english','other','low']`; `MAX_LANGUAGE_SAVES = 300`.
- `languageReviewCounts(db): Promise<{english, other, low, none}>` (live songs, empty language; `none` = no suggestion).
- `languageReviewRows(db, { tier }): Promise<Array<{ id, title, artist, languages, source, confidence, tier }>>` ordered by title then id; an unknown tier is treated as `english`; no lyric text.
- `saveLanguageChoices(db, items: Array<{ songId }>): Promise<{ saved: number, skipped: Array<{ songId, reason }> }>`; more than `MAX_LANGUAGE_SAVES` or a non-array is `BAD_INPUT`.
- Routes: `GET /api/admin/language-review/counts`, `GET /api/admin/language-review?tier=`, `POST /api/admin/language-review/save {items}`.

- [ ] **Step 1: Failing pure tests** (`languageTiers.test.js`): `['English']`+`HIGH`+`analysis` is `english`; `['Spanish']`+`HIGH` and `['English','Spanish']`+`HIGH` are `other`; any confidence other than `HIGH` (including null and `LOW`) is `low`; `source: 'transcript'` is always `low`; an empty `languages` array is `low`.
- [ ] **Step 2: Failing DB tests** (`languageReview.test.js`, fixtures with the `ZZZLNR` prefix, cleanup in `after`): a live song with a HIGH `['English']` analysis row is listed in `english`; a pending song, a rejected song and an unpublished song with the same suggestion are never listed or saved (`not_live`); a song that already has a language is not listed and is skipped `has_language` if named; a song with no suggestion counts in `none` and is skipped `no_suggestion`; saving writes the analysis languages through the same normalisation as `chooseLanguage` (assert the stored array equals what `chooseLanguage` writes for the same song); a second identical save saves nothing; two parallel saves of one song write once; an unknown `songId` is `not_found`; 301 items or a non-array throws `BAD_INPUT`; rows carry only the allowed keys (assert the exact key list, so no text field can creep in).
- [ ] **Step 3: Failing route tests** (`languageReviewRoutes.test.js`, same style as `countryRoutes.test.js`): the three routes answer 401 without the admin guard; counts shape; `tier=bogus` lists the `english` tier; a save with a bad body is 400 with a fixed message and no `details`.
- [ ] **Step 4: Run** the three files. Expected: FAIL.
- [ ] **Step 5: Implement.** `languageTiers.js` as specified. In `curation.js` reuse `ANALYSIS_LANGS_SQL`, `TRANSCRIPT_LANGS_SQL`, `languageSuggestions` and `normLanguages`; list rows with one query joining the latest analysis row (`song_lyric_analysis`, `language_confidence`) and falling back to the OK transcript, classify in JavaScript with `tierOf`. `saveLanguageChoices` loops items, one transaction each (`SELECT ... FOR UPDATE` on the song), re-reading via `languageSuggestions(db, id, null)` and taking the first option (analysis before transcript, as `chooseLanguage` does). Routes use the same `artistError`-style fixed replies as the countries routes (a small `reviewError` if `artistError` does not fit): fixed text only.
- [ ] **Step 6: Run** the new files, then `cd backend && npm test` (lyrics privacy included). Expected: all pass. Commit `feat(admin): bulk language review (backend)`.

### Task 5: Language review screen

**Files:**
- Create: `frontend/src/utils/languageReviewModel.js`, `frontend/src/components/admin/LanguagesReview.jsx`
- Modify: `frontend/src/components/admin/SongsArea.jsx`, `frontend/src/components/admin/QueueRail.jsx` (a **Language** group with **Review languages**, `?queue=languages&tier=`), `frontend/src/api/adminApi.js` only if a helper is needed
- Test: `frontend/src/utils/languageReviewModel.test.js`

**Interfaces:**
- Consumes: the three routes from Task 4.
- Produces (pure): `initialState(rows)` (English and Other rows ticked, Low rows not); `toggle(state, id)`; `tickAll(state, rows, on)`; `savePayload(state)` -> `{ items: [{songId}] }` for ticked rows only; `skippedMessage(result)` (plain-words summary of `saved` and each skip reason); `tierLabel(tier)` via a `Map`.

- [ ] **Step 1: Failing model tests.** `initialState` ticks `english` and `other` rows and leaves `low` unticked; `toggle` flips one id and leaves others; `savePayload` lists only ticked ids and has no language field; `skippedMessage({saved:3, skipped:[{songId:1, reason:'has_language'}]})` mentions 3 saved and that one already had a language; `tierLabel('constructor')` is not a function value (own-keys only).
- [ ] **Step 2: Run** `node --test src/utils/languageReviewModel.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement the model, then the screen** following `CountriesReview.jsx` and `docs/ADMIN_UI.md`: tier tabs with counts and a "No suggestion: n (use Needs language)" note; the shared `.adm-*` table (tick, title linking to the workbench with `state.backTo`/`backLabel` "Back to Review languages", artist, suggested languages as text, confidence pill); a Select all / none control; a pinned `Save N songs` bar; after saving, reload counts and rows and show `skippedMessage`. Add the rail group and the `SongsArea` branch for `queue === 'languages'`.
- [ ] **Step 4: Verify.** `node --test && npx eslint src && npm run build && npm run check:bundle`. In Chrome (the curator's admin cookie is already in the browser; read-only inspection only, **do not save anything**): the screen loads, counts match `GET /api/admin/language-review/counts`, Low rows start unticked, the Save bar shows the right number. Commit `feat(admin): Review languages screen`. Note for the hand-over: saving is the curator's action.

### Task 6: Confirm exact Apple Music matches

**Files:**
- Modify: `backend/services/platformLinks.js` (add `confirmExact`, extend `counts`), `backend/routes/admin.js`, `frontend/src/components/admin/PlatformLinksCard.jsx`
- Test: `backend/test/platformLinksConfirmExact.test.js` (sentinel `ZZZPLX`)

**Interfaces:**
- Produces: `confirmExact(db): Promise<{ confirmed: number, left: number }>`; `counts(db)` gains `exactProposed: number` (the number `confirmExact` would confirm). Route `POST /api/admin/platform-links/confirm-exact` returns `{confirmed, left}`.

- [ ] **Step 1: Failing tests** (fixtures prefixed `ZZZPLX`): a proposed `apple_music` link on a live song whose `match_title` equals the title and `match_artist` equals the first artist (compared with `normTitle` and `staging.normalizeName`) is confirmed; one whose artist differs stays `proposed` and is counted in `left`; a `rejected` and an already `confirmed` link are untouched; a proposed link on a pending song is untouched; `counts().exactProposed` equals what `confirmExact` then confirms; running it twice confirms nothing the second time; the route answers 401 without the guard and a fixed body on success.
- [ ] **Step 2: Run** the file. Expected: FAIL.
- [ ] **Step 3: Implement.** Load proposed links on live songs with the song title and first artist (lowest `song_artists.id`), filter in JavaScript, update in one transaction by `(song_id, platform)` with `status = 'proposed'` in the `WHERE` so a concurrent review cannot be overridden. Add the route. In `PlatformLinksCard.jsx` add a line "N proposed links match the song's title and artist exactly" with a **Confirm these N** button (disabled when 0, confirms through `window.confirm`-free inline step: first click shows "Confirm N links? They will appear on song pages." with Confirm and Cancel), then reload counts.
- [ ] **Step 4: Run** the file, then `cd backend && npm test`; frontend `npx eslint src && npm run build`. In Chrome inspect the card read-only (count shown, do not press Confirm). Commit `feat(admin): confirm exact Apple Music matches in one step`.

### Task 7: Fill safe artist facts

**Files:**
- Modify: `backend/services/artistEnrichment.js` (add and export `fillSafe`), `backend/routes/admin.js`, `frontend/src/components/admin/ArtistsArea.jsx` (or the Enrichment queue list header), `frontend/src/utils/enrichmentText.js` (a `fillSafeSummary` helper)
- Test: `backend/test/enrichmentFillSafe.test.js` (sentinel `ZZZEFS`), `frontend/src/utils/enrichmentText.test.js` (extend)

**Interfaces:**
- Consumes: `acceptAll(db, artistId)`, `getReview(db, artistId)`, the `enr-review` predicate.
- Produces: `fillSafe(db, { dryRun = true, limit = 100 } = {}): Promise<{ dryRun, artists, applied: { [field]: number }, members: number, skipped: { [reason]: number }, failed: number, remaining: number }>`. `limit` is clamped to 1..100. `dryRun` defaults to true: nothing is written unless `dryRun === false` is passed explicitly. Route `POST /api/admin/enrichment/fill-safe {dryRun, limit}`. Pure `fillSafeSummary(result): string`.

- [ ] **Step 1: Failing DB tests** (fixtures `ZZZEFS`, rows removed in `after`; proposals created as in `enrichmentWrite.test.js`): a dry run reports an artist with a pre-trusted match and an empty `first_release_year` and writes nothing (re-read the artist to prove it); `dryRun:false` fills the empty year with its source and adds a new member; a stored value is never replaced (an artist with a different stored year keeps it); a shared-id or `WRONG_MBID_IDENTITY_CORRECTED` match is not approved and its rows are skipped; the Story fields (bio, advocacy notes, stance) are never written; a second `dryRun:false` run applies nothing; one artist whose `acceptAll` throws (stub through an injectable `_deps.acceptAll`) is counted in `failed` and the others still run; `limit` of 0 or 1000 is clamped; `remaining` counts artists that still have something fillable beyond the limit.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Select `enr-review` artist ids in id order (not through `list`, which caps at 200); for each, read `getReview`; decide fillable from the same rules `acceptAll` uses (an unlocked, unwarned row with an empty stored value; a new member; a bandcamp row only when approved or pre-trusted); in dry-run mode only tally; otherwise call `acceptAll`, tallying `applied` / `skipped` reasons, catching per-artist errors into `failed`. Stop after `limit` artists that had something fillable. The route passes only the two named parameters, with fixed error text.
- [ ] **Step 4: UI.** In the Enrichment queue view add **Fill safe facts for all artists**: it calls with `dryRun:true`, shows `fillSafeSummary` (for example "Would fill 120 facts and add 340 members across 95 artists, 100 at a time. Never replaces a value, never touches bios, notes or stance."), then **Apply to the next 100** and **Cancel**; after applying it shows what was applied and offers "Run again" while `remaining > 0`. Add `fillSafeSummary` tests (zero artists reads "Nothing to fill").
- [ ] **Step 5: Run** the backend file, `cd backend && npm test`, then the frontend checks. In Chrome inspect read-only (press only the preview, never Apply). Commit `feat(admin): fill safe artist facts in bulk (preview first)`.

### Task 8: Data progress report and the curator's data work list

**Files:**
- Create: `backend/scripts/dataProgress.js`, `backend/test/dataProgress.test.js` (pure formatter only), `docs/CURATOR_DATA_WORK.md`

**Interfaces:** Produces `dataProgress.js` exporting `formatProgress(stats): string` (pure; the script's `main` queries and prints it and exits 0, and when run from the repo root or `backend/` loads `backend/.env` by absolute path) and `collectStats(db)` (read-only queries: live songs; artists with a live song; artists with and without a country; songs placed by country; live songs with and without a language; with real lyrics (`song_lyric_flags`); drafts waiting; proposed and confirmed Apple links; artists with a bio; songs with no displayed genre).

- [ ] **Step 1: Failing test** for `formatProgress`: given a stats object it returns one line per measure in the form `Countries: 265 of 643 artists, 759 of 1,347 songs placed` with thousands separators and a percentage, and a missing key prints `n/a`, never `undefined`.
- [ ] **Step 2: Run** `node --test test/dataProgress.test.js` from `backend`. Expected: FAIL.
- [ ] **Step 3: Implement** `formatProgress`, `collectStats` and `main`. The script is read-only; it never prints lyric text. Run it once and ledger the output.
- [ ] **Step 4: Write `docs/CURATOR_DATA_WORK.md`:** numbered steps in this order, each with the screen, the number to expect today (from the design doc), the stop rule and how to see progress (`cd backend && node scripts/dataProgress.js`): (1) Review countries, "likely" tier first then the top of "guess" by live songs, stop when the World coverage line reaches the level the curator chooses; (2) Review languages (English tier, then Other, then Low by hand); (3) Dashboard > Platform links > Confirm exact matches, then the 15 differing in Check links; (4) Artists > Enrichment > Fill safe facts (preview, apply, repeat), then bios one artist at a time as time allows; (5) Genre from audio rail (99 songs); (6) Check transcripts, best-confidence first, as background; (7) Needs sample approval (362) as time allows. Add the data-lock section: choose a date, then no data changes except through `docs/PUBLISH_SNAPSHOT.md`.
- [ ] **Step 5: Commit** `feat: data progress report and the curator's data work list`.

### Task 9: Deferred minors sweep

**Files:**
- Create: `docs/DEFERRED_MINORS.md`
- Modify: whatever each "fix" verdict needs; `docs/PROJECT_STATE.md` (remove dropped items from Next Tasks and Watch-outs)

**Interfaces:** Produces a table `| # | Item | Where it was recorded | Verdict (fix / drop / ask) | Outcome |`.

- [ ] **Step 1: Collect.** `grep -n -i "deferred\|not fixed\|follow-up\|minor" docs/PROJECT_STATE.md CLAUDE.md docs/PROJECT_PLAN.md docs/CURATOR_TRIAGE_BACKLOG.md` and read the matches from 2026-11 onward; add the known recent items: dead CSS for the retired public Playlists pages; the My playlist shared view's "Add these to my playlist" button (ask); `useModalFocus` repeating `SongDrawer`'s focus logic (drop, an invisible refactor with accessibility risk); the Flat map sitting narrower than its stage on wide screens (ask); the Reddit-thread branch `session-reddit-thread` and the merged local branches `session-data-stories` and `session-data-story-2` (delete the merged two; ask about the third). One row per item.
- [ ] **Step 2: Decide and fix.** Verdict `fix` when visitor-visible, an accessibility or data-risk issue, or about fifteen minutes or less; test first where behaviour changes (`superpowers:test-driven-development`); `drop` otherwise (delete it from the docs' to-do lists, keep the row here with the reason); `ask` goes to the curator in the hand-over. Timebox about two hours; a fix that grows is re-labelled `drop` with "post-launch backlog".
- [ ] **Step 3: Verify** frontend and backend suites; commit `chore: deferred minors sweep`.
- [ ] **Step 4: Hand-over to the curator** (stop here and say so): numbered smoke steps for Tasks 1 to 9 (program, address, exact actions, expected results; the destructive screens are inspected, not saved, until the curator chooses), the `ask` items, the audit instructions, and the data-work list. Wait for the curator's marked audit and their data passes. Then run Tasks 10 and 11.

### Task 10: Apply the audit edits (runs after the curator returns `docs/TEXT_AUDIT.md`)

**Files:** the source file named per block (Markdown under `backend/data/`, JSX, `exploreOptions.js`, `dataLenses.js`, story files); `docs/TEXT_AUDIT.md` (an `Applied` column).

- [ ] **Step 1: Read the marked document.** For every block with an edit, find the source by file and text; if a block's text no longer matches (the file moved on), mark it `STALE` and ask.
- [ ] **Step 2: Apply each edit** with the per-hunk edit helper. Rules: a stories file edit must keep every figure a `{{token}}` (the parser rejects a typed digit or percent; run `cd backend && node --test test/storiesLoad.test.js`); a data-driven number is never typed; the bundled `?raw` fallbacks update with the files; an edit that changes a heading changes its `pageTitles.js` entry and any test that pins it; keep the wording the curator wrote exactly.
- [ ] **Step 3: Verify.** Full backend and frontend suites; load each edited page in Chrome and compare it with the curator's wording; run axe at 1200 and 390 px on each edited page. Mark `Applied` in the audit. Commit `copy: apply the curator's text audit`.

### Task 11: Data lock, docs and finish

**Files:** `CLAUDE.md`, `docs/PROJECT_STATE.md`, `docs/PROJECT_PLAN.md`, `docs/ACCESSIBILITY_CHECK.md`, `docs/FEATURE_INVENTORY.md` if it lists Explore options, `docs/CURATOR_DATA_WORK.md`

- [ ] **Step 1: Record the lock.** With the curator's chosen date, add to `PROJECT_STATE.md` (Latest, Decision Log, Changelog, Next Tasks) the date and the numbers `node backend/scripts/dataProgress.js` prints at lock; run `node backend/scripts/checkWorldAtlas.js` and record its drift summary.
- [ ] **Step 2: Docs.** `CLAUDE.md`: the Review languages, confirm-exact and fill-safe tools and routes (one bullet each, with the invariants: live only, fill-only, caps, fixed errors, `languageTiers`, only `curation.js` touches transcripts), the Suggest nudge, the Explore order and the Song map name. `PROJECT_PLAN.md`: this item. `ACCESSIBILITY_CHECK.md`: a short sweep table for the pages touched (Explore, About, Stories index with the nudge on; Song map breadcrumb; edited pages), "Last reviewed" date unchanged.
- [ ] **Step 3: Full verification.** `cd backend && npm test`; `cd frontend && node --test && npx eslint src && npm run build && npm run check:bundle`; `ls frontend/public` shows only `vite.svg`. Read every number.
- [ ] **Step 4: Final whole-branch review** (a fresh reviewer if a subagent tool is available and the curator has asked for one; otherwise a self-review, stated plainly), collect the Rulings and Deferred minors, delete the workspace, then `superpowers:finishing-a-development-branch`. Hand the curator the closing smoke steps and wait for an explicit "Merge".
