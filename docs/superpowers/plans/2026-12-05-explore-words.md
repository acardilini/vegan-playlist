# Explore > Words Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the `/explore/words` tab (Spatial Islands word cloud + Songs drawer + song click-through and Back restoration) on a new `GET /api/analytics/words`.

**Architecture:** One cached, defensively assembled payload served by `services/words.js`; the client derives everything from it. Pure, node-tested modules (`wordsModel`, `wordsLayout`, `wordsUrlState`, `wordsScroll`) carry all logic; React components and one canvas hook only wire them. The URL is the single source of truth for selection, drawer and sort.

**Tech Stack:** Node/Express + `pg` (backend, `node:test`); React 19, react-router-dom 7, Vite, hand-rolled canvas (frontend, ESM, `node --test` for pure utils, `eslint`).

**Spec:** `docs/superpowers/specs/2026-12-05-explore-words-design.md` (read it first; it is the authority). Source material: `docs/MAIN_PROJECT_EXPLORE_WORDS_HANDOFF.md` and the prototype `docs/explore_words_islands_template.html`.

## Global Constraints

- Backend `services/words.js` and `routes/analytics.js` must not contain the strings `song_lyrics`, `translation`, `song_audio_transcripts`, `audio_samples` (not even in comments). Name variables `isTranslated`.
- Read only `word_cloud_words`, `song_word_cloud` and public metadata; live songs only: `s.status = 'included' AND s.published = true`. Never write to analysis-owned tables, including in tests.
- Payload: `{meta:{totalSongs,totalWords,lexiconVersion}, types:[{key,label,color}], words:[{id,w,type,n,syns,tx,ty}], songs:[{id,t,a,y,g,tr,lang,s,ws}]}`; `ws` = `[[wordId,count],...]`, count desc then word. Types and labels/colours come from `backend/data/word_cloud_lexicon.json`, never the DB.
- Cache: server 60 s, error/in-flux retry 10 s, client 5 min. Stale-if-error.
- URL params: `w` (comma list, lowercase), `drawer=1`, `sort` in `newest|oldest|title` (omit defaults). Written with `replace: true`.
- Drawer width `min(375, max(300, round(stageW*0.26)))` when stageW >= 820, else a full-screen sheet; `cloudW = max(320, stageW - drawerW)`; stage height from `ResizeObserver`, never `window.innerHeight`; `dpr = min(devicePixelRatio || 1, 2)`.
- Drawer shows 35 songs at a time ("Show more" adds 35). Cards show up to 7 words. Caption reads "N words across M songs".
- Styling: new file `frontend/src/styles/explore-words.css`, site tokens where one exists, lexicon colours as data; imported in `App.jsx` after `components.css`. React renders words/chips/cards (no `innerHTML`).
- Git: work on branch `session-explore-words`; `git add` explicit paths only (never a bare `git add backend`/`docs`; `backend/docs/` and `docs/examples/` stay untracked; do not stage `docs/MAIN_PROJECT_ARTIST_ENRICHMENT_HANDOFF.md`); run git from the repo root; commit with `git commit -F - <<'EOF' ... EOF` (no long PowerShell here-strings). End every commit message with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Never `taskkill /IM node.exe`; stop servers by specific PID. Before claiming the backend needs a restart, check how `:5000` was launched (plain `node` vs `nodemon`).

## Review Focus

Most likely to bite first. Each has a test or check in the task named:
1. **Tables empty or mid-rebuild** → a valid empty payload (200), and a "nothing to show yet" state in the UI, not a crash. (Tasks 1, 5)
2. **Malformed per-song data** (`word_counts` null or non-numeric, `words` empty, a word in `ws` that is not in the word table) → ignored, never a thrown error. (Task 1)
3. **Hand-crafted or stale `?w=`** (upper case, duplicates, empty tokens, a word since removed, two words that no longer share a song) → normalised; an empty intersection shows "No songs match all selected words." plus the chips and Clear, never a blank dead end. (Tasks 2, 3, 6)
4. **Tiny or zero stage, 5 or 9 types, an empty island** → finite positions, bounded loops, no NaN. (Task 4)
5. **Unmount / Back / Forward during animation, and the font loading after first layout** → no leaked frame loop, no state update after unmount, layout re-measured once fonts are ready. (Task 7)

---

## File Structure

| File | Responsibility |
|---|---|
| `backend/services/words.js` (new) | Lexicon read, `assemblePayload` (pure rules), `buildWordsPayload` (snapshot read), `getWordsPayload` (cache) |
| `backend/routes/analytics.js` (mod) | `GET /words` |
| `backend/test/words.test.js` (new), `backend/test/lyrics_privacy.test.js` (mod) | Tests |
| `frontend/src/utils/wordsModel.js` (+test) | Index, AND intersection, counts, sorts, card words, status text |
| `frontend/src/utils/wordsUrlState.js` (+test) | Parse/serialize `?w=&drawer=&sort=` |
| `frontend/src/utils/wordsScroll.js` (+test) | Save/load `{top, limit}` |
| `frontend/src/utils/wordsLayout.js` (+test) | Sectors, placer, `layoutWords` |
| `frontend/src/utils/backNav.js` (+test) | Back label and direct-visit rule for the song page |
| `frontend/src/components/explore/useWordsData.js` | Cached fetch + index |
| `frontend/src/components/explore/useWordsCanvas.js` | Canvas, spring loop, hit-testing, drawing |
| `frontend/src/components/explore/ExploreWords.jsx` | State from URL, stage, composes the rest |
| `frontend/src/components/explore/WordsDrawer.jsx`, `WordsDock.jsx`, `WordsA11yMirror.jsx` | Drawer + cards, closed dock, hidden buttons + live region |
| `frontend/src/styles/explore-words.css`, `base.css` (`.visually-hidden`) | Styles |
| `ExplorePage.jsx`, `App.jsx`, `SongDetailPage.jsx` (mod) | Tab, route, Back |

---

### Task 1: Words service, route and privacy scan

**Files:**
- Create: `backend/services/words.js`, `backend/test/words.test.js`
- Modify: `backend/routes/analytics.js`, `backend/test/lyrics_privacy.test.js:55`

**Interfaces:**
- Produces (all exported from `services/words.js`):
  - `loadLexicon(): { version: string, types: {key,label,color}[] }`
  - `assemblePayload({ wordRows, songRows, lexicon }, { log = console.warn }): { payload, inFlux: boolean }` (pure)
  - `buildWordsPayload(db, { lexicon = loadLexicon(), log = console.warn }): Promise<{ payload, inFlux }>`
  - `getWordsPayload(db, { now = Date.now, log = console.warn }): Promise<payload>`; `_clearCache(): void`
- Row shapes: word row `{word, type_key, tx, ty, syns, lexicon_version}`; song row `{id, title, artist_name, release_year, language, catalogue_genre, audio_genre, lyric_summary, sonic_summary, words, word_counts, source_kind, lexicon_version}`.

- [ ] **Step 1: Branch and commit the source material.** `git switch -c session-explore-words`; commit with explicit paths: `docs/MAIN_PROJECT_EXPLORE_WORDS_HANDOFF.md`, `docs/explore_words_islands_template.html`, `backend/data/word_cloud_lexicon.json`, `docs/superpowers/specs/2026-12-05-explore-words-design.md`, `docs/superpowers/plans/2026-12-05-explore-words.md`, `docs/PROJECT_PLAN.md`. Message: `docs: Explore > Words handoff, template, lexicon, design and plan`.

- [ ] **Step 2: Write the failing tests** in `backend/test/words.test.js` (`require('../services/words')`; `after(() => pool.end())` only if the file requires `../database/db`). Fixtures: `LEX = {version:'2.0', types:[ANIMALS '#9db668', HARM '#d47a92']}`; `W(word, type_key='ANIMALS', extra)` builds a word row (`tx: 0.12345678, ty: -0.5, syns: [], lexicon_version: '2.0'`); `S(id, counts, extra)` builds a song row (`title:'T'+id, artist_name:'A', release_year:2000, language:['English'], catalogue_genre:'punk', audio_genre:null, lyric_summary:'sum', sonic_summary:null, words:Object.keys(counts), word_counts:counts, source_kind:'lyrics', lexicon_version:'2.0'`); `quiet = {log: () => {}}`. Tests, each with these assertions:
  - `shape and ordering`: rows `[W('cow'),W('cage','HARM')]`, songs `[S(1,{cow:3,cage:1}),S(2,{cow:1})]` → `meta` deep-equals `{totalSongs:2,totalWords:2,lexiconVersion:'2.0'}`; `words[0]` has `{id:0,w:'cow',type:'ANIMALS',n:2,tx:0.1235,ty:-0.5}` and `words[1].w === 'cage'`; `songs[0].ws` deep-equals `[[0,3],[1,1]]`; `types` equals `LEX.types`.
  - `no private fields`: `JSON.stringify(payload)` contains none of `source_kind`, `word_counts`, `top_words`, `sonic_summary`, `lyric_summary`, `catalogue_genre`, `audio_genre`.
  - `genre, summary, language`: genre is `getParentGenre('punk')`; with `catalogue_genre:null, audio_genre:'metal'` it is `getParentGenre('metal')`; neither → `null`. `s` falls back to `sonic_summary` when `lyric_summary` is blank. `lang` is `'German'` for `['English','German']`, `null` for `['English']` and for `null`. `tr` is true only for `source_kind:'translated'`.
  - `unknown type dropped and logged once`: `W('x','MYSTERY')` is absent, a song whose only word is `x` is omitted, and the injected `log` was called once with a message containing `MYSTERY`.
  - `orphan, zero-song and synonym rules`: a song listing word `'ghost'` ignores it; `W('lonely')` with no live song is absent; `W('cow',…,{syns:['lonely','cage']})` ends with `syns` `['cage']`; a song with `{}` counts is omitted and not counted in `totalSongs`.
  - `malformed counts`: `word_counts:null` with `words:['cow']` gives `ws` `[[0,1]]`; `word_counts:{cow:'x'}` also gives `[[0,1]]`.
  - `inFlux`: song rows with `lexicon_version:'2.1'` against word rows `'2.0'` → `inFlux === true`; matching → false; `LEX.version:'2.1'` against rows `'2.0'` → `inFlux === false` and `log` called.
  - `empty tables`: `{wordRows:[],songRows:[]}` → totals 0, `words`/`songs` empty arrays, `inFlux === false`.
  - `snapshot read`: a stub `db = {connect: async () => client}` whose `client.query(sql)` records `sql`, returns word rows for SQL containing `word_cloud_words`, song rows for `song_word_cloud`, `{rows:[]}` otherwise, and has `release()`; after `buildWordsPayload` the first recorded statement starts with `BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY`, the last is `COMMIT`, and `release` was called. When a query throws: `ROLLBACK` is issued, `release` is called, the error is rethrown.
  - `cache`: with an injected `now`, a second `getWordsPayload` within 60 s does not call `connect`; after 61 s with a failing db it returns the previous payload and logs; a call 5 s later does not call `connect`; 11 s after the failure it retries. A cold failure (after `_clearCache()`) rejects. An in-flux rebuild after a good payload keeps returning the good one.
  - `live tables are readable` (read-only, against `../database/db`): skip when `SELECT count(*) FROM word_cloud_words` is 0; otherwise `buildWordsPayload(pool)` gives `words.length > 0`, every `songs[i].ws` entry's `wordId` is a valid index into `words`, and `meta.totalWords === words.length`.

- [ ] **Step 3: Run to confirm failure.** `cd backend && node --test --test-concurrency=1 test/words.test.js` → fails (module not found).

- [ ] **Step 4: Implement `services/words.js`** to the Interfaces above and spec section 4. Notes that the tests do not determine: word order is `n` desc then `word` asc and `id` is the index in that final order; `tx`/`ty` rounded to 4 dp; songs keep the SQL order (`release_year DESC NULLS LAST, s.id`); song query is the handoff section 3.1 Query 2 with `release_year` as `EXTRACT(YEAR FROM al.release_date)::int` (as `dataset.js` does), `swc.lexicon_version` added and `top_words` removed; `STRING_AGG` artists in `song_artists.id` order. In `getWordsPayload` an in-flux rebuild with no earlier payload is served and cached for 10 s only. Add the size comment from spec 4.4.

- [ ] **Step 5: Run the tests** (same command). Expected: all PASS.

- [ ] **Step 6: Route and privacy scan.** In `routes/analytics.js` add `router.get('/words', ...)` mirroring `/dataset` (`res.json(await words.getWordsPayload(pool))`, 500 body `{ error: 'Failed to load the words' }`). In `lyrics_privacy.test.js` add `'services/words.js'` to the array at line 55. Run `node --test --test-concurrency=1 test/lyrics_privacy.test.js test/words.test.js` → PASS.

- [ ] **Step 7: Check the live route.** Start (or restart by PID) the backend and `curl -s localhost:5000/api/analytics/words | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const p=JSON.parse(s);console.log(p.meta,p.words.length,p.songs.length)})"`. Expected: `totalWords` 369, 932 songs (8 of the 940 have no matching word).

- [ ] **Step 8: Commit** `backend/services/words.js backend/test/words.test.js backend/routes/analytics.js backend/test/lyrics_privacy.test.js`: `feat(words): GET /api/analytics/words with snapshot read and stale-if-error cache`.

---

### Task 2: `wordsModel.js`

**Files:** Create `frontend/src/utils/wordsModel.js`, `frontend/src/utils/wordsModel.test.js`

**Interfaces:**
- Produces:
  - `buildIndex(payload): { types, words, songs, wordByKey: Map<string, Word>, songById: Map<number, Song> }`; `Word = payload word + { songIds: number[], songSet: Set<number>, hitMap: Map<number, number> }` (derived from every song's `ws`).
  - `matchingSongSet(selected: string[], index): Set<number> | null`: `null` when no selected word is known; unknown words ignored; AND across the rest.
  - `activeCounts(index, selected, matchSet): Map<string, number>`: with no `matchSet` each word's `n`; a selected word gets `matchSet.size`; others the count of their songs inside `matchSet`.
  - `songRelevanceScore(song, selected, index): number` (sum of hit counts of selected words; with none selected `song.ws.length`).
  - `sortSongs(songs, mode: 'relevance'|'newest'|'oldest'|'title', selected, index): Song[]` (new array; semantics of the template lines 866-871, null year last in `oldest`).
  - `matchingSongs(index, selected, mode): Song[]`
  - `orderedCardWords(song, selected, index, max = 7): string[]` (selected words first in selection order, then the song's other words in `ws` order).
  - `statusParts({ highlight: Word|null, selected, matchCount, activeCount: number }): { lead: string, mono: string, tail: string }` (template lines 946-966: hovered word with synonyms; "+ N shared" when it is not selected and a selection exists; otherwise "N songs matching · click another word to narrow further"; idle text "Move across the archipelago to lift each group · click words to combine"; singular/plural of "song").

- [ ] **Step 1: Write failing tests** (`import test from 'node:test'; import assert from 'node:assert/strict'`). Fixture payload: words `cow`(0, n3, syns `['calf']`), `milk`(1, n2), `calf`(2, n1), all type `ANIMALS`, `tx/ty` 0; songs `{id:10,t:'B Song',y:2001,ws:[[0,4],[1,1]]}`, `{id:11,t:'A Song',y:1999,ws:[[0,1],[1,5],[2,1]]}`, `{id:12,t:'C Song',y:null,ws:[[0,2]]}` (other fields `a:'X',g:null,tr:false,lang:null,s:''`). Assert:
  - `buildIndex`: `cow.songSet` equals `{10,11,12}`, `cow.hitMap.get(10) === 4`, `songById.get(11).t === 'A Song'`.
  - `matchingSongSet([], idx) === null`; `['cow','milk']` → `{10,11}`; `['cow','calf']` → `{11}`; `['milk','ghost']` → `{10,11}`; `['ghost']` → `null`; `['milk','calf']`... → `{11}`; a pair with no shared song gives an empty `Set` (build one with a fourth word if needed).
  - `activeCounts`: no selection → cow 3, milk 2, calf 1; `['cow']` → cow 3, milk 2, calf 1; `['milk']` → cow 2, milk 2, calf 1.
  - `songRelevanceScore`: selected `['milk']` → song 11 is 5, song 10 is 1; none selected → 3 for song 11.
  - `sortSongs` ids: `newest` `[10,11,12]`; `oldest` `[11,10,12]`; `title` `[11,10,12]`; `relevance` with no selection `[11,10,12]`; `relevance` with `['milk']` `[11,10,12]`... (also assert it does not mutate its input).
  - `orderedCardWords(song11, ['milk'], idx)` → `['milk','cow','calf']`; `max = 2` → length 2.
  - `statusParts` for idle, a hovered unselected word with a selection (`mono` contains `+ 2 shared`), a hovered word with synonyms (`tail` contains `linked: calf`), and `matchCount === 1` (singular "song").

- [ ] **Step 2: Run** `cd frontend && node --test src/utils/wordsModel.test.js` → FAIL.
- [ ] **Step 3: Implement** `wordsModel.js` to the signatures (the template lines 673-681, 854-871, 946-966 are the reference for semantics). Pure, no DOM.
- [ ] **Step 4: Run** → PASS; `npm run lint` clean.
- [ ] **Step 5: Commit** `frontend/src/utils/wordsModel.js frontend/src/utils/wordsModel.test.js`: `feat(words): pure word/song model`.

---

### Task 3: `wordsUrlState.js` and `wordsScroll.js`

**Files:** Create `frontend/src/utils/wordsUrlState.js`, `wordsUrlState.test.js`, `wordsScroll.js`, `wordsScroll.test.js`

**Interfaces:**
- Produces:
  - `SORTS = ['relevance','newest','oldest','title']`, `PAGE = 35`
  - `parseWordsSearchParams(params: URLSearchParams, validWords: Set<string> | null): { selected: string[], drawerOpen: boolean, drawerSort: string }`: tokens trimmed, lower-cased, empties dropped, de-duplicated in order; filtered by `validWords` when it is a Set; bad `sort` → `'relevance'`.
  - `serializeWordsQuery({ selected, drawerOpen, drawerSort }): string`: no leading `?`, defaults omitted, tokens `encodeURIComponent`-ed and joined by a **literal comma** (so the URL reads `w=cow,milk`); this deliberately replaces the spec's `serializeWordsSearchParams`, because `URLSearchParams` would write `%2C`.
  - `scrollKey(pathname, search): string`; `saveScroll(storage, key, {top, limit}): void`; `loadScroll(storage, key): {top, limit} | null`.

- [ ] **Step 1: Write failing tests.**
  - URL: empty params → `{selected:[],drawerOpen:false,drawerSort:'relevance'}`; `w=cow,milk&drawer=1&sort=newest` parses fully; `w=Cow,,cow,%20milk` → `['cow','milk']`; `sort=bogus` → `'relevance'`; with `validWords = new Set(['cow'])`, `w=cow,ghost` → `['cow']`; `serializeWordsQuery` of defaults is `''`; of `{selected:['cow','milk'],drawerOpen:true,drawerSort:'newest'}` is `'w=cow,milk&drawer=1&sort=newest'`; `{selected:['ice cream']}` gives `'w=ice%20cream'`; parse(serialize(x)) round-trips for three states; `sort` omitted when `relevance`, `drawer` omitted when closed.
  - Scroll with a fake storage `{m:new Map(), getItem, setItem}`: round trip `{top:1200,limit:70}`; `loadScroll` returns `null` for missing key, invalid JSON, `top < 0`, non-finite values, `limit < 35` or `> 5000`; `saveScroll`/`loadScroll` with a storage whose methods throw do not throw (load returns null); `scrollKey('/explore/words','?w=cow')` is `'explore_words_scroll:/explore/words?w=cow'`.
- [ ] **Step 2: Run** `node --test src/utils/wordsUrlState.test.js src/utils/wordsScroll.test.js` → FAIL.
- [ ] **Step 3: Implement** both files to the signatures.
- [ ] **Step 4: Run** → PASS; lint clean.
- [ ] **Step 5: Commit** the four files: `feat(words): URL state and scroll persistence helpers`.

---

### Task 4: `wordsLayout.js` (the Spatial Islands geometry)

**Files:** Create `frontend/src/utils/wordsLayout.js`, `wordsLayout.test.js`

**Interfaces:**
- Produces:
  - `drawerWidthFor(stageW: number): number` (0 when `< 820`, else the Global Constraints formula); `cloudWidthFor(stageW, drawerOpen): number` (`max(320, stageW - drawerWidthFor(stageW))` when open, else `max(320, stageW)`).
  - `computeSectors({ cloudW, stageH, types }): Sector[]`, `Sector = {idx,key,label,color,ang,sectorHalf,halfAngle,cx,cy,rMaxX,rMaxY,eyeRx,eyeRy,bellyX,bellyY,headX,headY,headAlign,headBoxCx,activeWordsCount}`.
  - `layoutWords({ words, types, stageW, stageH, drawerOpen, selected: Set<string>, measure }): { cloudW, sectors, targets: Map<string,{x,y,size,alpha,w,h,tIdx}>, unplaced: number }`; `words` is `{w,type,tx,ty,activeCount}[]`; only words with `activeCount > 0` get a target; `measure(text, size, weight): {w,h}` is injected (the component passes a canvas-backed measurer returning `{w: width + 7, h: size*1.12 + 4}`).
- Port from `docs/explore_words_islands_template.html`: sectors lines 475-537 (and the flank rule from the spec: `cos(ang) < -0.9` left flank at `headX = 18`, `> 0.9` right at `cloudW - 18`, both `headY = cy - rMaxY*0.34`, `headBoxCx = 100` / `cloudW - 100`; sector step `2π/types.length`); `isValidInSector` 539-567; placer 569-671; target sizing and conical spread 683-768 (font `minFont`/`maxBoost` by island size, `densityScale`, `vpScale`, power 0.5, `uNorm` power 0.72, `rMin`/`rMax`, `fan`, weights 700/600, pads 7/4 with a selection and 5/3 without). `placeWords` must count words that fall through all three phases (`found === false`) as `unplaced`. Clamp inputs (`stageH >= 300`, finite numbers) so a zero or NaN stage gives finite output; all loops stay bounded as in the template.

- [ ] **Step 1: Write failing tests** with a fake `measure = (t, size) => ({ w: t.length * size * 0.55 + 7, h: size * 1.12 + 4 })` and a deterministic generator (`seed = 7; rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647`) that makes 369 words across 8 types (type sizes 63, 43, 38, 47, 57, 45, 47, 29 as in the live data; names like `animals12`; `tx, ty` in `[-1,1]`; `activeCount` 1-330). Assert:
  - `drawerWidthFor(800) === 0`, `drawerWidthFor(1440) === 374`, `drawerWidthFor(1600) === 375`, `drawerWidthFor(900) === 300`; `cloudWidthFor(1440, true) === 1066`, `cloudWidthFor(1440, false) === 1440`.
  - At 1440×900, drawer closed: `unplaced === 0`; every target satisfies `x - w/2 >= 16`, `x + w/2 <= cloudW - 16`, `y - h/2 >= 46`, `y + h/2 <= 900 - 70`; no target is inside the open-centre ellipse (`hypot((x-cx)/eyeRx,(y-cy)/eyeRy) >= 1`); no two same-type targets overlap (`|dx| < (w1+w2)/2 && |dy| < (h1+h2)/2` false).
  - Same at 1440×900 with the drawer open: `cloudW === 1066` and targets lie inside it.
  - A word with `activeCount: 0` has no target; selected words get `alpha === 1`.
  - Types variants: with 5 and with 9 types, all words placed (`unplaced === 0` at 1440×900), at most one sector with `headAlign === 'left'` and one `'right'`; with words for only 3 of 8 types the other sectors have `activeWordsCount === 0` and nothing throws.
  - `layoutWords` with `stageW: 0, stageH: 0` and with `NaN` returns finite `x`/`y` for every target and terminates.
  - Informational (no assertion on the count, `console.log` it): `unplaced` at 1024×640 and at 390×640. **After running, record both numbers in the commit message; if the 390 figure is above 0, stop and raise the narrow-screen decision with the curator (spec section 11) before Task 7.**
- [ ] **Step 2: Run** `node --test src/utils/wordsLayout.test.js` → FAIL.
- [ ] **Step 3: Implement** `wordsLayout.js` (pure, no DOM, no `window`).
- [ ] **Step 4: Run** → PASS; lint clean; note the logged numbers.
- [ ] **Step 5: Commit** both files: `feat(words): spatial-islands layout, generic over type count` with the 1024 and 390 unplaced counts in the body.

---

### Task 5: Route, tab, data hook and the URL-driven shell

**Files:**
- Create: `frontend/src/components/explore/useWordsData.js`, `ExploreWords.jsx`, `frontend/src/styles/explore-words.css`
- Modify: `frontend/src/pages/ExplorePage.jsx`, `frontend/src/App.jsx`, `frontend/src/styles/base.css` (add a generic `.visually-hidden` class)

**Interfaces:**
- Consumes: `buildIndex`, `matchingSongSet`, `activeCounts` (Task 2); `parseWordsSearchParams`, `serializeWordsQuery` (Task 3); `drawerWidthFor`, `cloudWidthFor` (Task 4).
- Produces: `useWordsData(): { status: 'loading'|'ready'|'error', data, index }` (module-level cache, 5-minute TTL, shared in-flight promise; the cached `index` is reused so Back is instant); `ExploreWords` default export; inside it `useWordsUrlState(index)` returning `{ selected, drawerOpen, drawerSort, update(patch) }` where `update` calls `navigate({ pathname, search: '?' + serializeWordsQuery(next) or '' }, { replace: true })`. The URL is the only copy of this state.

- [ ] **Step 1:** Add the third `NavLink` ("Words", `/explore/words`) to `ExplorePage.jsx` beside the others, and `<Route path="words" element={<ExploreWords />} />` in `App.jsx` under `/explore`; import `./styles/explore-words.css` after `components.css`.
- [ ] **Step 2:** Implement `useWordsData` (fetch `/api/analytics/words` like `useDataset`; on error return `status:'error'` and clear the cache so the next mount retries).
- [ ] **Step 3:** Implement the `ExploreWords` shell: `.explore-words-stage` (relative, `width:100%`, `height: calc(100vh - 150px)`, `min-height: 620px`, `overflow: hidden`, the dark radial surface from the spec), a `ResizeObserver` giving `{w,h}`, the caption "N words across M songs" (live figures; with a selection the surviving word count and matching song count), a loading line, an error line, and an empty state "No words to show yet" when `data.words.length === 0` (Review Focus 1). Once the index is ready, an effect replaces the URL when parsing with `validWords` drops anything (unknown words cleaned, spec 5.5). Set `--cloud-cx` and `--drawer-w` on the stage from `cloudWidthFor` / `drawerWidthFor` (full width in px when stage `< 820`).
- [ ] **Step 4: Verify.** `cd frontend && npm run lint && npm run build` pass. With backend and `npm run dev` running, open `/explore/words?w=Cow,ghost,cow`: the tab is highlighted, the caption shows live figures, and the URL becomes `?w=cow` (ghost dropped, deduplicated) without a new history entry. Touch the edited files and reload before judging the page (stale Vite transform hazard).
- [ ] **Step 5: Commit** the files above: `feat(words): Words tab, data hook and URL-driven shell`.

---

### Task 6: Drawer, dock, chips, song cards, Back

**Files:**
- Create: `frontend/src/components/explore/WordsDrawer.jsx`, `WordsDock.jsx`, `frontend/src/utils/backNav.js`, `backNav.test.js`
- Modify: `ExploreWords.jsx`, `explore-words.css`, `frontend/src/pages/SongDetailPage.jsx`

**Interfaces:**
- Consumes: `matchingSongs`, `orderedCardWords` (Task 2); `PAGE`, `scrollKey`, `saveScroll`, `loadScroll` (Task 3); `useWordsUrlState` (Task 5).
- Produces:
  - `backLabel(locationState: unknown): string | null` (a string `fromLabel` of 1-40 characters, else `null`); `canGoBack(locationKey: string): boolean` (`key !== 'default'`).
  - `<WordsDrawer open songs selected sort limit stageNarrow onSort onMore onToggleWord onClear onClose listRef />` and `<WordsDock selected count open onToggleWord onClear onOpen />`.

- [ ] **Step 1: Write failing tests** for `backNav`: `backLabel({fromLabel:'Back to Words'}) === 'Back to Words'`; `null`/`undefined`/`{}`/a number/`''` and a 41-character string give `null`; `canGoBack('default') === false`, `canGoBack('k9x') === true`.
- [ ] **Step 2: Run** `node --test src/utils/backNav.test.js` → FAIL; implement; run → PASS.
- [ ] **Step 3: Drawer and dock** per spec 5.3-5.5 and the template lines 120-363 / 842-944: full-height right drawer inside the stage (a full-screen sheet when narrow), head with count title, selection row of chips (`×` per chip, Clear), sort `<select>` (`Most relevant / Newest first / Oldest first / Title A–Z`), a list of `limit` cards and "Show more (N remaining)" (adds `PAGE`). Each card: a `<Link to={'/song/' + id} state={{ fromLabel: 'Back to Words' }}>` wrapping title, year, artists, genre and "Translated · lang" tags and summary; the word pills are a **sibling** `<div>` of `<button type="button">` with `aria-pressed`, not inside the link. Empty result: "No songs match all selected words." with the chips and Clear still available (Review Focus 3). Dock: bottom-right pill with chips, Clear and "‹ Songs N" (ember accent); hidden while the drawer is open. The closed drawer has the `inert` attribute and `aria-hidden`; opening moves focus to the drawer title (`tabIndex={-1}`), closing by button or `Escape` returns focus to the dock toggle. Changing words or sort resets the limit to 35 and scroll to 0.
- [ ] **Step 4: Scroll restore.** Save `{top, limit}` (debounced scroll handler, and synchronously on a card link click) under `scrollKey(location.pathname, location.search)`. On mount with `useNavigationType() === 'POP'` and the drawer open, raise `limit` to the saved value first, then set `scrollTop` after the list renders; on any other navigation type do not restore.
- [ ] **Step 5: `SongDetailPage.jsx`.** Import `useLocation`; header button text `← {backLabel(location.state) || 'Back'}`; both Back buttons (header and not-found, which keeps "← Go back") use `canGoBack(location.key) ? navigate(-1) : navigate('/')`.
- [ ] **Step 6: Verify.** Lint and build pass. In the browser (canvas not built yet, so select words by editing the URL): `/explore/words?w=cow,milk&drawer=1&sort=newest` shows the open drawer with matching cards; "Show more" then scrolling down, clicking a card opens the song, **← Back to Words** returns to the same URL with the drawer, sort and scroll restored (including past 35 cards); Ctrl-click on a card opens a new tab and a pill does not navigate; opening `/song/<id>` directly and pressing Back goes to `/`; `?w=a-pair-with-no-shared-song` shows the empty message.
- [ ] **Step 7: Commit** the created and modified files: `feat(words): songs drawer, dock, card click-through and Back restoration`.

---

### Task 7: Canvas, interaction and motion

**Files:**
- Create: `frontend/src/components/explore/useWordsCanvas.js`
- Modify: `ExploreWords.jsx`, `explore-words.css`

**Interfaces:**
- Consumes: `layoutWords`, `Sector` (Task 4); `activeCounts`, `matchingSongSet`, `statusParts` (Task 2).
- Produces: `useWordsCanvas({ canvasRef, size: {w,h}, layout, index, selected, highlightWord: string|null, focusRing: boolean, onToggleWord(word), onHoverWord(word|null) }): void`.
- `ExploreWords` builds `layout` with `useMemo` (inputs: the words with `activeCount` from `activeCounts`, `selected`, `size`, `drawerOpen`, the injected `measure` over an offscreen 2D context, and a `fontsTick` that increments once `document.fonts.ready` resolves so text is re-measured after Manrope loads; Review Focus 5). It renders the whisper pill (from `statusParts`, bottom centre under the cloud, `left: var(--cloud-cx)` with the 0.28 s curve) and the caption.

- [ ] **Step 1: Implement the hook** by porting the template `frame()` (lines 977-1202) and listeners (1243-1273), with these exact behaviours: per-word spring state in a ref (`x,y` factor 0.13, `fontSize` 0.14, `alpha` 0.15; words with no target aim at alpha 0); ambient drift `sin/cos(t*0.55 / t*0.48) * 1.8`; focused-island detection (`hypot(ex,ey) > 0.78 && hypot(nx,ny) < 1.15`), 1.04× lift from the belly, `+2px` size, 0.48× dim of other unselected words, cursor repel within 95 px up to 8 px, dark cushion and `color + '1e'` aura, the focused island drawn last; synonym arcs `quadraticCurveTo` with a −16 px lift for the highlighted word; headings uppercase label only, no counts; guide lines and the centre ellipse in `rgba(245,240,232,0.035)`. Differences from the template: **`pointermove` sets hover only for `pointerType !== 'touch'`; `click` hit-tests at the click's own coordinates** so a tap selects a word without a prior move; `highlightWord` (from hover or from the keyboard mirror) drives the hovered styling, and when `focusRing` is true also draws a 1.5 px accent ring around the word; `prefers-reduced-motion: reduce` zeroes the drift and snaps every spring factor to 1; pause the loop while `document.hidden`; canvas backing store resized from `size` and `dpr` whenever either changes; on unmount cancel the frame, remove every listener and never call `onHoverWord` afterwards (Review Focus 5). Do not put the `__AUDIT_LAYOUT__` test hooks in production code.
- [ ] **Step 2: Wire into `ExploreWords`**: canvas fills the stage with `touch-action: manipulation`; `onToggleWord` toggles the word in the URL selection (and resets the drawer limit and scroll); `onHoverWord` feeds the whisper; opening the drawer changes `cloudW` so the layout recomputes and words spring left.
- [ ] **Step 3: Verify in the browser** (the Chrome tools; load them with one ToolSearch call): 8 wedges around the open centre with uppercase headings and no counts, `care` under EMOTION; hover lifts a wedge and draws synonym arcs; clicking `cow` then `milk` narrows the cloud and the URL updates in place; the dock pill and drawer open and the cloud, caption and whisper shift left with no word hidden; Escape closes the drawer; with device emulation (touch) a tap selects a word; with `prefers-reduced-motion` emulated nothing drifts; leaving the tab and returning leaves no console errors and no duplicate frame loops (check the performance of an idle page); resizing the window re-lays out. `npm run lint && npm run build` pass.
- [ ] **Step 4: Commit** `useWordsCanvas.js ExploreWords.jsx explore-words.css`: `feat(words): spatial-islands canvas with pointer, touch and reduced-motion support`.

---

### Task 8: Hidden-button mirror and live region

**Files:**
- Create: `frontend/src/components/explore/WordsA11yMirror.jsx`
- Modify: `ExploreWords.jsx`, `explore-words.css`

**Interfaces:**
- Consumes: `layout.targets`, `layout.sectors`, `activeCounts` (Tasks 2, 4), `highlightWord` / `focusRing` props of `useWordsCanvas` (Task 7).
- Produces: `<WordsA11yMirror types words selected activeCounts onToggleWord onFocusWord(word|null) />` and a polite live region.

- [ ] **Step 1: Implement the mirror** per spec section 7: a `.visually-hidden` container, one `<section>` per type with a heading (the island label) and a list of real `<button type="button" aria-pressed>` for the words currently visible (`activeCount > 0`), ordered by active count desc then alphabetically, named `"cow, 12 songs"` or, with a selection, `"cow, 4 songs match"` (singular "song" for 1). Roving `tabindex`: one tab stop per island; ArrowLeft/Up and ArrowRight/Down move inside the island, Home/End jump, Enter/Space toggle. Focus calls `onFocusWord(word)` (the canvas then shows the hover styling and the ring), blur calls `onFocusWord(null)`. If a focused word disappears after a toggle, move focus to the island's first remaining button (or the next island's) rather than losing it.
- [ ] **Step 2: Live region** `role="status" aria-live="polite"` (visually hidden) in `ExploreWords` announcing `"N songs match cow + milk"` after each selection change and `"No songs match"` for an empty intersection.
- [ ] **Step 3: Verify.** Keyboard only: Tab from the Words tab reaches the first island; arrows move through words with the canvas highlight following; Enter selects, the cloud narrows, the drawer count updates, focus is not lost; Shift-Tab and Tab move between islands; with a screen reader or the accessibility tree (`read_page`) the islands appear as labelled headings with pressed/unpressed buttons and the live region text changes. Lint and build pass.
- [ ] **Step 4: Commit**: `feat(words): hidden word-button mirror and live region for keyboard and screen-reader access`.

---

### Task 9: Whole-feature verification, docs, push

**Files:** Modify `docs/PROJECT_STATE.md`, `docs/PROJECT_PLAN.md`, `docs/PRD.md` (feature inventory, section 11), `CLAUDE.md` (architecture bullets for `services/words.js` and the Words tab).

- [ ] **Step 1: Full suites.** `cd backend && node --test --test-concurrency=1 test/words.test.js test/lyrics_privacy.test.js test/dataset.test.js`; `cd ../frontend && node --test src/utils/*.test.js src/components/explore/*.test.js src/components/explore/data/*.test.js`; `npm run lint && npm run build`. Expected: all pass, lint and build clean with zero warnings.
- [ ] **Step 2: Update-handling checks** (spec section 6) against the real endpoint: with the browser open on `/explore/words?w=<word>,<word>` where one word has been removed from the payload (use a stub or a temporary local edit of the lexicon JSON, then restore it), the URL cleans itself and the page does not break; confirm the server log shows the single "dropped" warning for an unknown type when one is simulated, then revert.
- [ ] **Step 3: Browser smoke (Claude in Chrome)**: the Task 6-8 checks together at desktop width and at 390 px; record the 390 px result honestly (overlap, unplaced, or fine) and the console log.
- [ ] **Step 4: Docs.** `PROJECT_STATE.md`: changelog entry, the decisions that matter (URL as single state, snapshot read and stale-if-error, tap/keyboard additions, `serializeWordsQuery` naming, translated tag kept, 932 vs 940), the production grant note (`GRANT SELECT ON word_cloud_words, song_word_cloud` to the web role), and "Next Tasks". `PROJECT_PLAN.md`: mark the session. `PRD.md` §11: add Explore > Words. `CLAUDE.md`: a `services/words.js` bullet and a Words tab bullet in the frontend structure.
- [ ] **Step 5: Write the curator smoke steps in the chat** (full list, per the standing preference): the handoff section 6 steps plus keyboard-only selection, a touch tap, 390 px, reduced motion, Back restoration past 35 cards and Ctrl-click.
- [ ] **Step 6: Commit and push.** Explicit paths for the four docs; message `docs: PROJECT_STATE, plan, PRD and CLAUDE.md for Explore > Words`; `git push -u origin session-explore-words`. Merge to `main` only after the curator's smoke.
