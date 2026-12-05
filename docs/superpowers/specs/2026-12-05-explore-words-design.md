# Explore > Words: design

Date: 2026-12-05. Status: **draft for curator approval**. Source material: `docs/MAIN_PROJECT_EXPLORE_WORDS_HANDOFF.md`
(the analysis project's handoff) and `docs/explore_words_islands_template.html` (the approved prototype, data-free copy).
This design follows the handoff except where the **Deviations** section says otherwise.

## 1. Intent

A third Explore tab, `/explore/words`, lets a visitor explore the curated lyric vocabulary of the catalogue spatially. 369 literal
words (cow, milk, cage, liberation, ...) sit on 8 type "islands" around an open centre. Clicking words combines them (AND) and
narrows the cloud and a right-hand Songs drawer in place; a song card opens `/song/:id`, and Back returns to the exact same
cloud, drawer, sort and scroll. The aim is a way into the catalogue by what songs actually talk about, which the fixed coding
(themes, tone) cannot give. Only words and counts derived from lyrics reach the site; **no lyric text, ever**.

## 2. Goals, non-goals, anti-goals

**Goals**
- The approved Spatial Islands look and feel, reproduced faithfully (layout maths, spring motion, hover lift, gossamer links,
  cloud-shifting drawer).
- Narrow-by-word with instant response (one payload, all work client-side).
- A link-safe, history-safe round trip to a song and back.
- Usable without a mouse or sight: keyboard, touch and screen reader can select words and read results (section 7).
- **Survives the analysis agent updating the data** (new songs, words added/removed/re-typed, lexicon version bumps, a rebuild in
  flight) without code changes or broken pages (section 6).

**Non-goals (YAGNI, each recorded in the backlog if wanted later)**
- No admin screen for the lexicon, no word search box, no per-word pages, no sharing images.
- No splitting of the payload into pages (a size trigger is documented, not built).
- No changes to the analysis project's tables, and no web writes to them.
- The site-wide accessibility audit is a separate future session (backlog item added 2026-12-05).

**Anti-goals (a failure even if it "works")**
- Any route or service naming `song_lyrics`, `translation`, `song_audio_transcripts` or `audio_samples`.
- A hover-only interaction (must work by touch and keyboard).
- A cloud that silently overlaps words or loses words when the data changes shape.

## 3. Approaches considered

1. **Canvas port (chosen).** Keep the cloud on a `<canvas>` exactly as the prototype; move the maths into pure modules and run
   the animation in a hook; drawer/dock/cards are normal React; a hidden mirror of real buttons gives non-visual access.
   Keeps the approved look and motion; the layout maths carry over unchanged.
2. **Words as SVG/DOM elements.** Accessible for free, but 369+ spring-animated elements per frame, different glow/lift, and a
   rewrite of approved behaviour. Rejected.
3. **Embed the prototype HTML in an iframe.** No shared state, URL or Back integration. Rejected.

Accessibility of the canvas: curator chose a **hidden word-button mirror** (over a visible "All words" list or skipping it).

## 4. Backend

### 4.1 `GET /api/analytics/words`
`backend/routes/analytics.js` gains `router.get('/words', ...)` calling `words.getWordsPayload(pool)`, with the same
try/catch and 500 shape as `/dataset`. `backend/services/words.js` is the only new service; it reads
`backend/data/word_cloud_lexicon.json` itself for `version` and `types` (one fewer file than the handoff's `wordsCodebook.js`;
only those two keys are used, and the pipeline-only keys `fold_map`, `synonym_groups`, `words`, `trimmed_generic` are never
served). Display labels and colours come from the JSON, never the DB (`type_key` is the stable key).

### 4.2 Reads
One read-only `REPEATABLE READ` transaction (via `db.connect()`) runs both queries, so a rebuild between them cannot give a
torn view:
1. `word_cloud_words` (`word, type_key, tx, ty, syns, lexicon_version`; `song_count` is **not trusted**).
2. `song_word_cloud` joined to live songs: `status = 'included' AND published = true`, with title, artists (`STRING_AGG` in
   `song_artists.id` order), release year, `songs.language`, `genres.EFFECTIVE_GENRE_SUBQUERY`, audio `inferred_parent_genre`
   (via `audioAnalysis.LATEST_AUDIO`), `lyric_summary` (via `analysis.LATEST_ANALYSIS`), `sonic_summary`, `words`, `word_counts`,
   `source_kind`, `lexicon_version`. The handoff's SQL is the starting point; `top_words` is not needed.

Genre rule is `dataset.js`'s: `getParentGenre(catalogue) || getParentGenre(audio) || null`, no provenance. Summary =
trimmed `lyric_summary`, else trimmed `sonic_summary`. `lang` = first `songs.language` entry that is not `English`, else null.
`tr` = `source_kind === 'translated'` (variable named `isTranslated`; the word "translation" appears nowhere in the file).

### 4.3 Payload shape (deviation from the handoff; see section 9)
```
{ meta: { totalSongs, totalWords, lexiconVersion },
  types: [{ key, label, color }],                       // lexicon JSON order = island order
  words: [{ id, w, type, n, syns, tx, ty }],            // n = live songs carrying it (recomputed); id = index
  songs: [{ id, t, a, y, g, tr, lang, s, ws }] }        // ws = [[wordId, count], ...] by count desc, then word
```
Songs are ordered `release_year DESC NULLS LAST, id`. A word's song list is derived client-side from `ws`, so the
word/song relationship is stored once. `totalWords`/`totalSongs` are the filtered, live figures.

### 4.4 Defensive build rules (what makes updates safe)
- A word whose `type_key` is not in the lexicon JSON is dropped and logged once ("lexicon mirror stale?").
- A `ws` word absent from the word table is ignored; a word left with zero live songs is dropped; `syns` are filtered to
  surviving words.
- A song with no surviving words is omitted (it has nothing to show in this view).
- Mixed `lexicon_version` values **across the two tables** mean a rebuild is in flight: serve the last good payload if there is
  one, else serve the filtered data with a warning. A JSON-vs-DB version difference only logs (mirror lag).
- **Stale-if-error cache:** 60 s TTL like `dataset.js`; when a rebuild throws and a previous payload exists, log and keep serving
  it (retry after 10 s so a broken DB is not hammered); only a cold failure returns 500.
- Export `buildWordsPayload(db)`, `getWordsPayload(db)`, `_clearCache()`.
- Size note in a code comment: today ~0.3 MB; if the payload passes ~1 MB, move summaries to a per-page fetch.

### 4.5 Privacy guardrail
Add `services/words.js` to the scan list in `backend/test/lyrics_privacy.test.js` (the list already covers `routes/analytics.js`).
Only `word_cloud_words`, `song_word_cloud` and public metadata are read. Lyric junk is excluded upstream by the pipeline
(verified: 0 of the 940 songs have junk lyrics); `status`/`published` are enforced here at read time.

## 5. Frontend

### 5.1 Routing and data
- `ExplorePage.jsx`: a third `NavLink` "Words". `App.jsx`: `<Route path="words" element={<ExploreWords />} />` under `/explore`.
- `api/spotifyService.js` (or the existing analytics call site): `fetchWordsDataset()`. `useWordsData` keeps a **module-level
  cache with a 5-minute TTL** so Back from a song is instant and does not flash a loading state.
- `ExplorePage` content for this tab is full-bleed (the stage replaces the usual padded container).

### 5.2 Modules (pure first, each node-tested)
- `utils/wordsModel.js`: `buildIndex(payload)` (word -> song set and hit map from `ws`), `matchingSongSet`, `activeCounts`,
  `songRelevanceScore`, `sortSongs(mode)` for `relevance | newest | oldest | title`, `orderedCardWords` (selected first, up to
  7).
- `utils/wordsLayout.js`: the prototype's geometry and placer, parameterised by `{cloudW, stageH, types, measure}` where
  `measure(text, size, weight)` is injected (tests pass a fake, the component passes `ctx.measureText`). **Islands are generic
  over `types.length`**: sector step `2π/N`, and the prototype's special left/right outer-flank headings are chosen by angle
  (`cos(ang) < -0.9` left, `> 0.9` right), not by index 6 and 2, so 5, 8 or 9 types all lay out. The constants (safe margins,
  `rMaxX/rMaxY`, eye ellipse 0.21/0.22, font curve, conical spread, three-phase placer) are copied from the template lines 475-788.
  The placer also returns how many words it could not place cleanly, for tests and a dev warning.
- `utils/wordsUrlState.js`: `serializeWordsSearchParams({selected, drawerOpen, drawerSort})` (defaults omitted) and
  `parseWordsSearchParams(params, validWords?)` (dedupes `w`, order kept, drops unknown words once the data is known,
  `sort` falls back to `relevance`).
- `utils/wordsScroll.js`: save/restore of `{top, limit}` (see 5.5).

### 5.3 Components
- `components/explore/ExploreWords.jsx`: owns state (selected, drawer, sort, hovered/focused word), URL sync, the stage
  `ResizeObserver`, and composes the pieces below.
- `components/explore/useWordsCanvas.js`: the hook that owns the DPR-scaled canvas, the `requestAnimationFrame` spring loop,
  pointer hit-testing and the draw routines (headings, words, hover lift and cushion, gossamer arcs). It stops the loop on
  unmount and when the tab is hidden, and honours `prefers-reduced-motion` (no drift, springs snap).
- `WordsDrawer.jsx` (list, sort, "Show 35 more", selection chips), `WordsDock.jsx` (the closed-drawer pill with chips and
  Clear), `WordsA11yMirror.jsx` (section 7). Words, chips and cards are React, never `innerHTML`.
- `styles/explore-words.css`, imported in `App.jsx` after `components.css`; site tokens where a matching one exists, the
  lexicon colours as data. The stage keeps the dark surface; its height comes from the container via `ResizeObserver`
  (`calc(100vh - 150px)`, min 620px as a CSS fallback), never `window.innerHeight`.

### 5.4 Interaction (carried from the prototype, with the agreed fixes)
- Pointer events, not mouse events: hover on mouse; **a tap hit-tests at the tap point and selects the word** (the prototype
  only worked after a mouse move).
- Desktop drawer (stage width >= 820): width `min(375, max(300, round(stageW*0.26)))`, `cloudW = max(320, stageW - drawerW)`,
  CSS variables `--cloud-cx` / `--drawer-w` move the caption and whisper with the same 0.28 s curve while words spring to
  new targets. Narrow screens: the drawer is a full-screen sheet and the cloud keeps full width.
- Closed drawer is `inert` (not tabbable). Opening moves focus to the drawer heading; closing (button or `Escape`) returns it to the
  dock toggle.
- Caption: "369 words across 940 songs" (live figures; with a selection, the surviving word count and matching song count).

### 5.5 URL state, Song click-through, Back
- `?w=cow,milk&drawer=1&sort=newest`, updated with `setSearchParams(..., { replace: true })` so one entry holds the state.
- Hydrate from the URL on mount; once data arrives, drop unknown words and clean the URL (replace).
- Song cards: the header (title, meta, summary) is a `<Link to="/song/:id" state={{ fromLabel: 'Back to Words' }}>`; the word
  pills are **sibling buttons**, not inside the link (valid HTML, middle-click and Ctrl-click work).
- **Scroll restore:** `{top, limit}` is saved to `sessionStorage` (key = pathname + search) on scroll (debounced) and on
  song click, and restored **only on a back navigation** (`useNavigationType() === 'POP'`). `limit` matters: the drawer
  shows 35 cards at a time, so the list must first render as many cards as the saved scroll offset needs. Changing words or sort
  resets scroll to 0 and the limit to 35.
- `SongDetailPage.jsx`: the button label is `← {location.state?.fromLabel || 'Back'}` (string, length-capped); the action is
  `navigate(-1)` when `location.key !== 'default'` (arrived by in-app navigation), else `navigate('/')`. Applies to the
  header button and the not-found button. (Deviation: the handoff's `history.length` fallback and `state.from` are dropped.)

## 6. Handling data updates (the analysis agent)

| Change | Behaviour |
|---|---|
| New songs / counts change | Picked up within 60 s server-side, 5 min client-side; no code change |
| Word added | Appears in its type's island; the placer sizes and places it |
| Word removed or renamed | Dropped from the payload; a saved `?w=` link silently loses it and the URL is cleaned |
| Word re-typed | Moves island; selection (by word string) unaffected |
| Type added / removed / reordered | Islands follow the lexicon JSON order; layout is generic over N; unknown DB types dropped and logged |
| Lexicon mirror lags the DB | Words of unknown type dropped, warning logged (visible to the curator in server logs) |
| Rebuild in flight (mixed versions) | Last good payload served; filtered data only if there is none |
| Song unpublished / rejected | Gone at the next cache refresh; its `/song` link then shows the existing not-found page |
| Island grows crowded | Placer is three-phase with a reported unplaced count; font curve already tightens for >42/>52 words |

## 7. Accessibility (this feature)
- **Hidden mirror:** a visually-hidden `<div>` containing, per island, a heading (the island label) and a list of real
  `<button aria-pressed>` elements, named `"cow, 12 songs"` (with a selection: `"cow, 4 songs match"`). Only words currently
  visible on the canvas are rendered.
- **One tab stop per island** (roving `tabindex`); arrow keys move within the island, `Home`/`End` jump, `Enter`/`Space`
  toggles. Focusing a button sets the same "hovered" state as the mouse (halo, gossamer links, whisper text), since the buttons
  themselves are invisible.
- A polite live region carries the whisper text and the match count after each change.
- Drawer, dock, chips, cards and the sort control are ordinary labelled controls; focus order and `Escape` as in 5.4.
- Reduced motion respected. Colour is never the only carrier of meaning (islands are labelled in text).
- Out of scope here: the site-wide WCAG audit (backlog item).

## 8. Testing and verification

- `backend/test/words.test.js` (**stubbed `db`**, no inserts into analysis-owned tables): payload shape; no private fields
  (`source_kind`, ids of lyric tables, raw genre source); parent-genre mapping; unknown type dropped; orphan `ws` word ignored;
  zero-live-song word dropped; unpublished song excluded; mixed-version serves last good; build error serves last good; cold
  error throws. Plus one **read-only** check against the live tables (skipped when empty) that the columns the query needs exist.
- `backend/test/lyrics_privacy.test.js`: `services/words.js` added; run it.
- Frontend `node --test`: `wordsModel` (AND intersection, counts, relevance, sorts), `wordsLayout` (all words placed in bounds
  and inside the open-centre rule for 8 types at desktop and 390 px stage sizes; also 5 and 9 types and an empty island; no
  overlap within a wedge), `wordsUrlState` (round trip, defaults omitted, unknown word dropped, dedupe), `wordsScroll`.
- `npm run lint` and `npm run build` clean in `frontend/`.
- Smoke (Claude in Chrome, then the curator, with the steps written in chat): the handoff's section 6 steps, plus keyboard-only
  selection, a touch-emulated tap, 390 px width, reduced motion, Back restoring cloud + drawer + sort + scroll (including a
  list scrolled past 35 cards), Ctrl-click on a card opening a new tab, and a payload with a word removed.
- End-session docs: `PROJECT_STATE.md` (changelog, decisions), `PROJECT_PLAN.md`, `PRD.md` feature inventory, `CLAUDE.md`
  architecture bullets. Commit with explicit paths only (`backend/docs/` and `docs/examples/` stay untracked); the handoff,
  the template copy and `backend/data/word_cloud_lexicon.json` are committed with this work.

## 9. Deviations from the handoff (curator-approved 2026-12-05 unless noted)
1. Payload: songs carry `ws` as `[wordId, count]` pairs; words carry no `songIds`/`songCounts`; counts recomputed from live
   rows, not `song_count`; `translatedSongs` dropped from `meta`.
2. Back button: `navigate(-1)` unless the entry is a direct visit (then home); no `history.length` test, no `state.from`.
3. Scroll restore only on POP, and restores the paging `limit` as well as `scrollTop`.
4. Layout generic over type count; flank headings by angle.
5. `services/wordsCodebook.js` folded into `services/words.js` (**my call**).
6. Tap/keyboard/inert/caption/hidden-mirror additions of sections 5.4 and 7.
7. Stale-if-error cache and consistent-snapshot read (section 4).

## 10. Calls I made that need your eye
- Keeping the "Translated" tag on cards (in the approved prototype), which tells visitors the words were matched on a translated
  version. It reveals `source_kind` provenance the handoff said not to expose unnecessarily; say if you want it removed.
- Client cache 5 min, server cache 60 s, retry-after-error 10 s.
- Songs with no matching word (8 of the 940 today) are left out, so the caption says 932 songs, not 940. They would only ever
  be an empty card in the drawer.
- Words with zero active songs vanish from the hidden mirror as they do from the canvas (rather than staying as disabled buttons).

## 11. Risks and left to the builder
- **390 px width:** 369 words may not fit without overlap. Measure first; if the placer reports unplaced words on phones, bring
  a decision back (for example show only the top words per island on narrow screens) rather than shipping overlap.
- Exact CSS tokens for the stage palette; the focus-halo style; roving-tabindex details; the drawer's focus handling.
- Production DB grant (`GRANT SELECT ON word_cloud_words, song_word_cloud` to the web role) is a deploy-time task, noted in
  `PROJECT_STATE.md`.
- Vite can serve a stale transform of an edited file; load the page in the browser before declaring it ready.
