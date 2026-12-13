# Country Review Queue Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An admin screen (Artists area > Countries > Review countries) where the curator confirms many artists' countries at once, in trust tiers, with a web-search link per artist.

**Architecture:** A pure tier classifier and two service functions (`countryQueue`, `saveCountries`) inside `services/artistEnrichment.js` (the only file allowed to read the private proposals table), two admin routes, and a React screen that renders the existing shared `.adm-*` table. Saving goes only through `artistFacts.saveFacts` (the single writer of `artists.country`).

**Tech Stack:** Node/Express + PostgreSQL (`node:test`), React/Vite (pure helpers tested with `node --test`).

**Spec:** `docs/superpowers/specs/2026-12-13-country-review-queue-design.md`

## Global Constraints

- No migration; no change to anything public; `artists.country` / `country_source` are written ONLY by `artistFacts.saveFacts`.
- Only `services/artistEnrichment.js` may reference `artist_enrichment_proposals` or `artist_enrichment_review` (test-enforced in `test/enrichmentRoutes.test.js`); `routes/admin.js` only calls the service.
- Row fields the screen may receive: `id, name, live_songs, proposed, source, confidence, flagged`. Never a column of evidence, stance, bio, website, members or the raw proposal row.
- A client can never name a source: the server derives it (the proposal's source when the saved country equals the proposal, else `Added by curator`).
- Country names come from `utils/countryNames.js` (English `Intl.DisplayNames` region names); nothing else is saved.
- Admin UI standard `docs/ADMIN_UI.md`: shared `.adm-list` / `.adm-head` / `.adm-row` / `.adm-col-*` / `.adm-pill`, 0.85rem body, tokens only, at most about three controls per row, no explanatory chrome. Reuse `.spotify-tabs` for the tier tabs and `.cat-apply` for the pinned save bar.
- `backend/` test files each need their own fixture sentinel (`ZZZCTQ`, `ZZZCTS`, `ZZZCTR`); the DB tests clean up by name/title prefix. Tests never save real countries to real artists.
- Repo files are CRLF in the working copy: edit existing files with a per-hunk tool or a Python read/replace/write that preserves line endings; new files may be LF.
- Commit trailer: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Never overwrite or list the wrong artist:** an artist with a stored country (including a blank-string one counted as none), or with no live song, is never listed and never saved; a second Save of the same rows saves nothing the second time (`has_country`), even when two saves race.
2. **Forged request:** unknown `artistId`, a country not on the list, a client-supplied `source` / `country_source`, `items` that is not an array, more than 300 items, duplicate ids in one request, a bad `tier`: each gives 400 or a per-item skipped reason, never a 500 and never a write.
3. **A proposal that is not a standard name** (such as `GBR`): the row comes back with `proposed: null`, cannot be saved without a picked country, and saving it with a picked country works with source `Added by curator`.
4. **Trust boundaries of the tiers:** a shared-id or wrong-id "exact" proposal is NOT in Exact (it is in Likely, flagged); Gemini is never in Exact; the screen only ticks rows by default in Exact; None-tier rows cannot be saved with no country.
5. **Nothing else changes:** saving leaves `artists.musicbrainz_id`, the review table and the proposals table untouched, and row objects contain only the allow-listed keys.

---

### Task 1: Country names and the tier classifier

**Files:**
- Create: `backend/utils/countryNames.js`, `backend/test/countryNames.test.js`
- Modify: `backend/services/artistEnrichment.js` (add `tierOf`, export it)
- Test: `backend/test/countryNames.test.js`, `backend/test/countryReview.test.js` (created here, extended in Task 2)

**Interfaces:**
- Produces: `COUNTRY_NAMES` (sorted array of English region names, from every two-letter code that `Intl.DisplayNames(['en'], {type:'region'})` names, excluding `ZZ`, codes starting `X`, results equal to the code or starting `Unknown`); `isCountryName(value) -> boolean` (exact, case-sensitive match on a string in the list); `tierOf({ proposed, source, confidence, wrongId, shared }) -> 'exact' | 'likely' | 'guess' | 'conflict' | 'none'` and `TIERS = ['exact','likely','guess','conflict','none']` exported from `artistEnrichment.js`.

- [ ] **Step 1: Write the failing tests.** In `countryNames.test.js`: `COUNTRY_NAMES` includes `United States`, `United Kingdom`, `Czechia`, `New Zealand`; excludes `USA`, `GBR`, `Unknown Region`; is sorted and has no duplicates; `isCountryName('Germany') === true`, `isCountryName('germany') === false`, `isCountryName('')`, `isCountryName(null)`, `isCountryName(5)` all false. In `countryReview.test.js` (sentinel `ZZZCTQ` for any fixtures; this task needs none): `tierOf` table test: MusicBrainz/EXACT_ID -> `exact`; Wikidata/EXACT_ID -> `exact`; the same with `shared: true` -> `likely`; with `wrongId: true` -> `likely`; MusicBrainz/HIGH and /MEDIUM -> `likely`; Wikidata/MEDIUM -> `likely`; Bandcamp/MEDIUM -> `likely`; `Gemini Web Search`/MEDIUM -> `guess`; any source with confidence `CONFLICT` -> `conflict` (even with a valid exact id); `proposed: null` -> `none`; a source not in `SOURCE_NAMES` (for example `Some Blog`) -> `none`; a source in the list with a missing confidence -> `likely`.
- [ ] **Step 2: Run to verify RED.** `cd backend && node --test test/countryNames.test.js test/countryReview.test.js` - Expected: FAIL (modules or exports missing).
- [ ] **Step 3: Implement** `countryNames.js` and `tierOf` / `TIERS` in `artistEnrichment.js` per the Interfaces (pure functions, no DB). `tierOf` checks, in order: no `proposed` or a source outside `SOURCE_NAMES` -> `none`; confidence `CONFLICT` -> `conflict`; source `Gemini Web Search` -> `guess`; source MusicBrainz or Wikidata with confidence `EXACT_ID` and neither `wrongId` nor `shared` -> `exact`; else `likely`.
- [ ] **Step 4: Run to verify GREEN**, same command. Expected: PASS.
- [ ] **Step 5: Commit** `git add backend/utils/countryNames.js backend/test/countryNames.test.js backend/test/countryReview.test.js backend/services/artistEnrichment.js` with message `feat(countries): country names list and tier classifier`.

### Task 2: The queue read (`countryQueue`, `countryCounts`)

**Files:**
- Modify: `backend/services/artistEnrichment.js`, `backend/test/countryReview.test.js`

**Interfaces:**
- Consumes: `tierOf`, `TIERS`, `COUNTRY_NAMES`, `isCountryName` (Task 1); existing `WRONG_ID_SQL` and `SHARED` fragments in the same file.
- Produces: `countryCounts(db) -> { exact, likely, guess, conflict, none, total }` and `countryQueue(db, { tier } = {}) -> { tier, counts, rows, countries }`. `tier` not in `TIERS` falls back to `'exact'`. `rows` are the artists of that tier: `[{ id, name, live_songs, proposed, source, confidence, flagged }]` sorted by `live_songs` desc, `lower(name)`, `id`; `proposed` is the proposal's country only when `isCountryName` accepts it, else `null`; `source` and `confidence` are the proposal's (null when none); `flagged` is true when the tier is `conflict`, or the proposal came from a shared or wrong-id match. `countries` is `COUNTRY_NAMES`. One SQL read selects every artist with at least one live song (`songs.status = 'included' AND songs.published = true` through `song_artists`) and a null or blank `country`, LEFT JOINing the proposals row (an artist with no proposal row is a `none` row), and both functions classify those rows in JavaScript with `tierOf`.

- [ ] **Step 1: Write the failing tests** in `countryReview.test.js` (fixtures: artists named `ZZZCTQ ...`, songs titled `ZZZCTQ ...`, proposals inserted directly; clean up songs, `song_artists`, then artists by prefix; each test builds only what it needs and filters results to its own sentinel rows by name, because the live DB has real rows): (a) an artist with a live song, no country and an `EXACT_ID` MusicBrainz proposal for `Germany` appears in tier `exact` with `proposed: 'Germany'`, `source: 'MusicBrainz'`, `confidence: 'EXACT_ID'`, `live_songs: 1`; (b) the same shape with `shared` (two sentinel artists proposing the same `proposed_musicbrainz_id`) lands both in `likely` with `flagged: true`; (c) a proposal whose `field_conflicts` is `{"l4c2_resolution":{"status":"WRONG_MBID_IDENTITY_CORRECTED"}}` lands in `likely`, flagged; (d) Gemini proposal -> `guess`; confidence `CONFLICT` -> `conflict`, flagged; no proposal row -> `none` with `proposed/source/confidence` null; (e) a proposal country `GBR` -> `proposed: null` (and the row stays in its tier); (f) an artist with a stored country, and one stored as a blank string, never appear except the blank one does (blank counts as none stored); an artist whose only song is `pending` or unpublished does not appear; (g) ordering by live songs then name; (h) `countryCounts` equals the lengths of the five tiers over the sentinel rows (assert on a sentinel-only delta: counts before inserting minus after, or compare each tier's rows list filtered by prefix to the number expected); `total` equals the sum; (i) every row object has exactly the keys `id, name, live_songs, proposed, source, confidence, flagged` (`assert.deepEqual(Object.keys(row).sort(), [...])`); (j) an unknown `tier` returns the `exact` rows.
- [ ] **Step 2: Run to verify RED** - `cd backend && node --test test/countryReview.test.js`. Expected: FAIL (`countryQueue` not a function).
- [ ] **Step 3: Implement** both functions and export them. Select `a.id, a.name, live_songs (count of distinct live songs), p.proposed_country, p.country_source, p.country_confidence, ${WRONG_ID_SQL} AS wrong_id, ${SHARED} AS shared`; reuse the file's existing fragments (they reference aliases `a` and `p`, so keep those aliases). `flagged` = tier `conflict` or `wrong_id` or `shared`.
- [ ] **Step 4: Run to verify GREEN**, then `node --test test/enrichmentRoutes.test.js test/lyrics_privacy.test.js test/dataBoundary.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** `git add backend/services/artistEnrichment.js backend/test/countryReview.test.js` with message `feat(countries): country review queue read (tiers, counts)`.

### Task 3: Saving countries (`saveCountries`)

**Files:**
- Modify: `backend/services/artistEnrichment.js`
- Create: `backend/test/countrySave.test.js` (sentinel `ZZZCTS`)

**Interfaces:**
- Consumes: `isCountryName`, `saveFacts` (already imported), `SOURCE_NAMES`.
- Produces: `saveCountries(db, items) -> { saved: number, skipped: [{ artistId, reason }] }` with `reason` one of `not_found`, `has_country`, `not_live`, `bad_name`, `no_country`. `items` must be an array of at most 300 (`MAX_COUNTRY_SAVES = 300` exported) or the call throws `coded('BAD_INPUT', ...)`; each item is `{ artistId: positive safe integer, country?: string }` (anything else is skipped `not_found`). Each item runs in its own transaction on a client from `db.connect()`: `SELECT ... FOR UPDATE` the artist row, re-check the country is still null or blank and the artist has a live song, read the proposal, choose `country` = the item's trimmed `country` if given, else the proposal's; require `isCountryName`; the saved source is the proposal's `country_source` when it is in `SOURCE_NAMES` and equals the saved country, else the curator source; write with `saveFacts(client, id, { country, country_source })` (omit `country_source` for the curator case, which `saveFacts` defaults); commit. An exception inside one item rolls that item back and skips it with reason `no_country` is NOT used for errors: rethrow database errors after rollback.

- [ ] **Step 1: Write the failing tests** (`countrySave.test.js`, sentinel `ZZZCTS`, fixtures as in Task 2): (a) a live artist with an `EXACT_ID` MusicBrainz proposal for `France`: `saveCountries(pool, [{artistId, country:'France'}])` -> `saved 1`; `artists.country = 'France'`, `country_source = 'MusicBrainz'`; (b) an item with no `country` uses the proposal's; (c) an item whose `country` differs from the proposal (`Spain` over `France`) saves with source `Added by curator`; (d) a Gemini proposal accepted unchanged keeps source `Gemini Web Search`; (e) `country: 'USA'` and `country: 'france'` -> skipped `bad_name`, nothing written; (f) no proposal and no `country` -> skipped `no_country`; an unlisted proposal (`GBR`) with no `country` -> skipped `bad_name`; with `country: 'United Kingdom'` -> saved, source `Added by curator`; (g) an artist that already has a country (`'Italy'`) -> skipped `has_country` and the stored value stays `Italy`; saving the same request twice saves 1 then 0 with `has_country`; two `Promise.all` saves of the same artist save exactly one; (h) an artist with only a pending or unpublished song -> `not_live`; unknown id, `0`, `-3`, `'x'`, `1.5`, `null` -> `not_found`; duplicate ids in one request save once; (i) 301 items throws `BAD_INPUT` before writing; a non-array throws `BAD_INPUT`; an item carrying `source` / `country_source` fields has them ignored (source derived as above); (j) saving leaves `artists.musicbrainz_id`, the proposal row (compare a JSON snapshot of the proposals row before and after) and any `artist_enrichment_review` row unchanged.
- [ ] **Step 2: Run to verify RED** - `cd backend && node --test test/countrySave.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `saveCountries` and export it with `MAX_COUNTRY_SAVES`.
- [ ] **Step 4: Run to verify GREEN**, then `node --test test/countryReview.test.js test/countrySave.test.js test/artistFacts.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** `git add backend/services/artistEnrichment.js backend/test/countrySave.test.js` with message `feat(countries): save countries in bulk through the single writer`.

### Task 4: Routes

**Files:**
- Modify: `backend/routes/admin.js` (after the enrichment routes)
- Create: `backend/test/countryRoutes.test.js` (sentinel `ZZZCTR`)

**Interfaces:**
- Consumes: `artistEnrichment.countryQueue`, `countryCounts`, `saveCountries` (already imported as `artistEnrichment` in the route file); the existing `artistError(res, e, label)`.
- Produces: `GET /api/admin/countries/counts` -> `countryCounts` result; `GET /api/admin/countries?tier=<tier>` -> `countryQueue` result; `POST /api/admin/countries/save` with body `{ items }` -> `saveCountries` result. Static paths, registered where they cannot be swallowed by `/artists/:id`. Errors go through `artistError` (`BAD_INPUT` -> 400, `message` shown).

- [ ] **Step 1: Write the failing tests** (copy the setup of `test/enrichmentRoutes.test.js`: test-only `ADMIN_PASSWORD`, `express` app, `X-Admin-Password` header): all three routes answer 401 without the header and with a wrong one; `GET /countries/counts` returns the five numbers and `total`; `GET /countries?tier=guess` returns `tier: 'guess'` and a `countries` list containing `Germany`; `?tier=bogus` returns `tier: 'exact'`; `POST /countries/save` with `{items: [{artistId, country:'Sweden'}]}` for a sentinel live artist returns `saved: 1` and the artist then has `Sweden`; `{items: 'x'}` -> 400; 301 items -> 400; a body with no `items` -> 400; an item with an unknown id returns 200 with `skipped` reason `not_found`; no response body contains the strings `evidence` or `vegan_stance`.
- [ ] **Step 2: Run to verify RED** - `cd backend && node --test test/countryRoutes.test.js`. Expected: FAIL (404s).
- [ ] **Step 3: Implement** the three routes next to the other enrichment routes, each in `try { ... } catch (e) { artistError(res, e, '...'); }`.
- [ ] **Step 4: Run to verify GREEN**, then the whole backend suite `cd backend && npm test` and `npm run smoke:public`. Expected: all pass (the previous count was 1034; report the new count).
- [ ] **Step 5: Commit** `git add backend/routes/admin.js backend/test/countryRoutes.test.js` with message `feat(countries): admin routes for the country review queue`.

### Task 5: Pure frontend helpers

**Files:**
- Create: `frontend/src/utils/countryReviewModel.js`, `frontend/src/utils/countryReviewModel.test.js`

**Interfaces:**
- Produces (all pure, named exports): `TIERS = [['exact','Exact'],['likely','Likely'],['guess','Guess'],['conflict','Conflict'],['none','None']]`; `tierFrom(value) -> id` (default `'exact'`); `initialState(rows, tier) -> { [id]: { ticked, country } }` (`country` = the row's `proposed` or `''`; `ticked` is true only when `tier === 'exact'` and `proposed` is not null); `chooseCountry(state, id, country) -> state` (a non-empty pick ticks the row; an empty pick unticks it); `toggle(state, id) -> state` (a row with no country cannot be ticked); `tickedCount(state) -> number`; `savePayload(state) -> { items: [{ artistId, country }] }` (ticked rows with a non-empty country, in id order); `countrySearchUrl(name) -> string` (`https://www.google.com/search?q=` + `encodeURIComponent(name + ' band country')`); `sourceLabel(row) -> string` (`MusicBrainz · exact` from `source` + `confidence`: `EXACT_ID` -> `exact`, other values lower-cased; `none` for a row with no source); `skippedMessage(result) -> string` (`Saved 233 countries.` or `Saved 1 country.`; with skipped rows adds ` 2 not saved: already had a country (1), not on the list (1).` using the reason phrases `not found`, `already had a country`, `not live`, `not on the list`, `no country chosen`; a result with nothing saved and nothing skipped says `Nothing to save.`).

- [ ] **Step 1: Write the failing tests** covering every function with the examples above, plus: `tierFrom('bogus') === 'exact'`, `tierFrom(null) === 'exact'`; `initialState` ticks nothing for `guess` / `likely` / `conflict` / `none` and does not tick an exact row whose `proposed` is null; `toggle` on a blank-country row stays unticked; `chooseCountry(state, id, '')` unticks; `savePayload` skips unticked rows and ticked rows whose country was cleared; `countrySearchUrl('Vegan Reich')` equals `https://www.google.com/search?q=Vegan%20Reich%20band%20country` and encodes `&`, `#` and quotes (`AC/DC & "Friends"` has no raw `&`, `#` or `"`).
- [ ] **Step 2: Run to verify RED** - `cd frontend && node --test src/utils/countryReviewModel.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `countryReviewModel.js` per the Interfaces.
- [ ] **Step 4: Run to verify GREEN**, same command. Expected: PASS.
- [ ] **Step 5: Commit** `git add frontend/src/utils/countryReviewModel.js frontend/src/utils/countryReviewModel.test.js` with message `feat(countries): country review model (ticks, payload, search link, messages)`.

### Task 6: The screen and the rail entry

**Files:**
- Create: `frontend/src/components/admin/CountriesReview.jsx`
- Modify: `frontend/src/components/admin/ArtistsArea.jsx`, `frontend/src/styles/admin.css` (only if a rule is missing)

**Interfaces:**
- Consumes: Task 5 helpers; `adminFetch` (`frontend/src/api/adminApi.js`); the routes of Task 4; `.spotify-tabs` tab markup as used in `SpotifyLists.jsx`; `.cat-apply` pinned bar; `.adm-*` classes.
- Produces: default export `CountriesReview({ onChanged })` (`onChanged()` is called after a save so the rail count refreshes); `ArtistsArea` gets a rail group `['Countries', [['countries', 'Review countries']]]`, its count from `GET /api/admin/countries/counts` (`total`, shown like the other counts, `·` while loading or on failure), and renders `<CountriesReview onChanged={loadCounts} />` in place of `ArtistQueueList` when `queue === 'countries'`; the tier is `?tier=` (validated with `tierFrom`, written with `replace`).

- [ ] **Step 1: Implement `CountriesReview.jsx`.** It loads `GET /api/admin/countries?tier=<tier>` on mount and on tier change (state reset with `initialState`); renders tier tabs with counts (`Exact 235`), the table (header row; columns: checkbox 2.6rem, **Artist** flexible with a `Link` to `/admin/artist/:id` and a `.adm-pill` showing the live song count, **Country** a `<select>` (about 12rem, a blank first option, options from `countries`), **Source** a `.adm-pill` with `sourceLabel(row)` and the warning style when `row.flagged`, **Search** a small link to `countrySearchUrl(row.name)` with `target="_blank" rel="noopener noreferrer"`), an empty message per tier (`Nothing left in this group.`), an error line with a Reload button when the load fails, and the pinned bar with `Save N countries` (disabled when 0 or while saving) and the last result line from `skippedMessage`. Saving posts `savePayload(state)` to `/api/admin/countries/save` with `adminFetch(..., { method: 'POST', body })`, then reloads the tier and calls `onChanged`. Every control has an accessible name (`aria-label` on the checkbox and select naming the artist). No `innerHTML`.
- [ ] **Step 2: Wire `ArtistsArea.jsx`** as in the Interfaces (keep the existing two count fetches; add the third merged the same way so one failing leaves the others showing).
- [ ] **Step 3: Static checks** (from `frontend/`): `npm run lint` - Expected: 0 errors (4 old warnings); `npm run build` - Expected: completes.
- [ ] **Step 4: Browser check** (admin is login-gated: do NOT type the password; use the throwaway mock-harness approach from memory `admin-ui-mock-harness-review` on :5199 with a mocked `/api/admin/countries*`, or ask the curator to open `http://localhost:5173/admin/artists?queue=countries` and report). With the harness confirm: the rail group and count; the five tabs with counts; Exact rows start ticked and the others unticked; picking a country in a Gemini row ticks it; a None row cannot be ticked until a country is picked; the Search link opens `google.com/search?q=...` in a new tab; the Save button label follows the tick count; a mocked save result shows the message and the list reloads; keyboard: Tab reaches checkbox, select and link in order. Report what you saw. No real country is saved during this check.
- [ ] **Step 5: Run the whole frontend suite** - `cd frontend && node --test`. Expected: all pass.
- [ ] **Step 6: Commit** `git add frontend/src/components/admin/CountriesReview.jsx frontend/src/components/admin/ArtistsArea.jsx frontend/src/styles/admin.css` (only changed files) with message `feat(countries): Countries review screen in the Artists area`.

### Task 7: Docs and full verification

**Files:**
- Modify: `CLAUDE.md`, `docs/PROJECT_STATE.md`, `docs/PROJECT_PLAN.md`

- [ ] **Step 1: Update `CLAUDE.md`** (after the `services/artistEnrichment.js` bullet): the country review queue (`countryQueue`, `countryCounts`, `saveCountries`, `tierOf` and its five tiers, the rule that a shared-id or wrong-id exact proposal is Likely, `utils/countryNames.js`, saving only through `artistFacts.saveFacts` with a server-derived source, 300-item cap, routes `GET /api/admin/countries[/counts]` and `POST /api/admin/countries/save`, the frontend `CountriesReview` / `countryReviewModel`, tests `countryReview|countrySave|countryRoutes.test.js` with sentinels `ZZZCTQ|ZZZCTS|ZZZCTR`).
- [ ] **Step 2: Update `docs/PROJECT_STATE.md`** (Latest bullet, pre-freeze item (i) built, changelog, the author's calls in the Decision Log: picking a country ticks the row in any tier; the rail count is the sum of all tiers; the stored `USA` loose end) and `docs/PROJECT_PLAN.md` (task 2 of the geography list built, awaiting the curator's smoke).
- [ ] **Step 3: Full verification.** From `backend/`: `npm test` and `npm run smoke:public`. From `frontend/`: `node --test`, `npm run lint`, `npm run build`, `npm run check:bundle` (`ok`). Report the counts.
- [ ] **Step 4: Commit** `git add CLAUDE.md docs/PROJECT_STATE.md docs/PROJECT_PLAN.md` with message `docs: country review queue built`.
- [ ] **Step 5: Hand the curator the smoke test** as numbered steps (program, address, exact click, expected result) from the spec: open `http://localhost:5173/admin/artists?queue=countries` after logging in; check the five tabs and counts; in Exact untick one artist, click Save, confirm the count drops by the saved number and the unticked artist is still listed; open one saved artist's page and see the country in Basics; in Guess use Search on one band, choose its country and save; confirm a None row cannot be saved blank. Wait for the report and an explicit "Merge"; push only when asked.

---

## Self-review

- **Spec coverage:** who is listed and sorted (Task 2), five tiers incl. doubtful exact to Likely (Tasks 1-2), table columns and defaults (Tasks 5-6), Google link (Task 5-6), standard names (Tasks 1, 3), save cap, server-derived source, single writer (Task 3), routes (Task 4), rail entry and `?tier=` (Task 6), tests named in the spec (Tasks 1-5), no identity writes (Task 3 (j)), docs (Task 7). The "Known loose end" (`USA`) is recorded in Task 7.
- **Names:** `tierOf`, `TIERS`, `countryQueue`, `countryCounts`, `saveCountries`, `MAX_COUNTRY_SAVES`, `COUNTRY_NAMES`, `isCountryName`, `tierFrom`, `initialState`, `chooseCountry`, `toggle`, `tickedCount`, `savePayload`, `countrySearchUrl`, `sourceLabel`, `skippedMessage`, `CountriesReview` are used with the same signatures where consumed.
- **Review Focus:** each item has a named test: 1 -> Task 2 (f), Task 3 (g, h); 2 -> Task 3 (e, h, i), Task 4; 3 -> Task 2 (e), Task 3 (f); 4 -> Task 1, Task 2 (b, c, d), Task 5 `initialState`; 5 -> Task 2 (i), Task 3 (j).
- **One call beyond the spec:** picking a country ticks the row in every tier (the spec said it for None); a row's country select is the only way to change a country, so the tick follows the curator's explicit action.
- **Proportion:** signatures, values and assertions only; SQL beyond the stated filters, markup and CSS details are the builder's inside the stated rules.
