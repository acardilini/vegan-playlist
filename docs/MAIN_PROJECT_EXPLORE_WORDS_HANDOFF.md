# Main-Project Handoff Specification: `Explore › Words` (Spatial Islands Literal Word Cloud)

> **Status:** Production data pipeline & verified live prototype ready (`2026-12-05`)  
> **Analysis Repo:** `c:\Users\Owner\.gemini\antigravity\scratch\vegan-playlist-analysis`  
> **Reference Template (in this repo):** [`docs/explore_words_islands_template.html`](./explore_words_islands_template.html) (data-free HTML/CSS/Canvas template using `__PAYLOAD_JSON__` placeholder, mirrored from `vegan-playlist-analysis/scratch/islands_test_template.html`; keep the live data-injected preview `scratch/explore_words_islands_test.html` out of this repo)  
> **Target Route & Tab:** `/explore/words` — third tab alongside `Map` (`/explore`) and `Data` (`/explore/data`) inside [`frontend/src/pages/ExplorePage.jsx`](../frontend/src/pages/ExplorePage.jsx) and [`frontend/src/App.jsx`](../frontend/src/App.jsx)

---

## 1. Overview & Approved Design Direction

`Explore › Words` lets visitors explore the curated lyric vocabulary of **The Vegan Playlist** spatially across **8 literal word-type islands** arranged around a clean central breathing space, combine words (`AND` intersection) to narrow matching tracks in place, open a dockable right-hand **Songs Drawer** (smoothly shifting the entire cloud left so zero words are hidden), click through to any song's `/song/:songId` detail page, and return via the **Back** button directly to their exact filtered word cloud and drawer state.

### Locked Design Decisions (User-Approved)
1. **Literal Lemmatized Words (Not Abstract Motif Buckets):** Displays actual curated words (`cow`, `calf`, `milk`, `slaughterhouse`, `cage`, `care`, `liberation`, `speciesism`, etc.) rather than collapsed 2–3 word theme tags. Simple plurals, regular verb tenses, and explicit twin forms (`laboratory -> lab`, `veggie -> vegetable`, `scared -> fear`, `liberate -> liberation`, `chick -> chicken`) are folded via `fold_map`, ultra-generic filler (`life`, `world`, `human`, `body`, `dead`, `eye`, etc.) is excluded via `trimmed_generic`, and **`care` is explicitly preserved** in `EMOTION`.
2. **All Matching Words (`>= 1` song):** Currently **`369` active words** across **`940` curated-lyric published songs** (`932` matching `>= 1` word, `27` via curated non-English translations).
3. **8 Radial Conical Islands around an Open Center Ellipse:** Words are grouped clockwise from top-center (`-π/2`) into 8 radial wedges with clean uppercase headings **without numeric counts**:
   - `0` Top: `ANIMALS` — **Animals** (`#9db668`)
   - `1` Top-Right: `PLACES` — **Places & Industry** (`#d97757`)
   - `2` Right: `HARM` — **Harm & Body** (`#d47a92`)
   - `3` Bottom-Right: `FOOD` — **Food & Dairy** (`#5da899`)
   - `4` Bottom: `NATURE` — **Nature & Earth** (`#7fa2cf`)
   - `5` Bottom-Left: `ETHICS` — **Ethics & Systems** (`#d4b26a`)
   - `6` Left: `EMOTION` — **Emotion & Voice** (`#a78bc9`)
   - `7` Top-Left: `ACTION` — **Action & Freedom** (`#e88c5a`)
4. **Semantic Clustering + Gossamer Links:** Related words and synonyms sit organically near each other within each island (`0.65 × synonym-group affinity + 0.35 × normalized PMI co-occurrence`). Hovering a word highlights cross-island semantic links as delicate quadratic curves.
5. **In-Place Lift & Narrowing:** Moving into a wedge softly illuminates and lifts that island in place (`1.04×`, `+2px` font size, subtle dark cushion + warm radial aura, soft cursor parting). Clicking words keeps all surviving words **inside their own Type Islands** while smoothly scaling up and re-centering them via springs.
6. **Unified Bottom-Right Dock & Cloud-Shifting Right Drawer:** When closed, an ember-highlighted `‹ Songs N` pill sits directly alongside selected word chips and `Clear` at bottom-right. Opening the drawer docks a full-height panel on the right and **shifts the Canvas cloud, group headings, caption, and bottom hover whisper smoothly left** into `[0 .. cloudW]` (`cloudW = vw - drawerWidth`) so nothing is covered.

---

## 2. Database Tables, Single-Source Codebook & Privacy Invariants

The analysis pipeline ([`build_word_cloud.py`](file:///C:/Users/Owner/.gemini/antigravity/scratch/vegan-playlist-analysis/src/core/build_word_cloud.py), called automatically by `project_and_export.py` and `process_new_lyrics.py`) precomputes all word memberships, counts, synonym links, and deterministic 2D coordinates into **two public-safe PostgreSQL tables** and mirrors the single-source codebook JSON to this repo.

### 2.1 Canonical Mirrored Lexicon JSON
- **Path in this repo:** [`backend/data/word_cloud_lexicon.json`](../backend/data/word_cloud_lexicon.json) (`version: "2.0"`)
- **Rule:** PostgreSQL stores only uppercase `type_key` strings (`ANIMALS`, `PLACES`, etc.). Read `types` (`key`, `label`, `color`) strictly from `backend/data/word_cloud_lexicon.json` so display labels or colors can be tuned without DB rewrites.

### 2.2 PostgreSQL Schema (Maintained by `vegan-playlist-analysis`)

```sql
CREATE TABLE IF NOT EXISTS word_cloud_words (
    word            VARCHAR(64) PRIMARY KEY,
    type_key        VARCHAR(32) NOT NULL,
    song_count      INTEGER NOT NULL DEFAULT 0,
    tx              DOUBLE PRECISION NOT NULL DEFAULT 0,
    ty              DOUBLE PRECISION NOT NULL DEFAULT 0,
    syns            TEXT[] NOT NULL DEFAULT '{}',
    lexicon_version VARCHAR(16) NOT NULL DEFAULT '2.0',
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_word_cloud_words_type ON word_cloud_words (type_key, song_count DESC);

CREATE TABLE IF NOT EXISTS song_word_cloud (
    song_id         INTEGER PRIMARY KEY REFERENCES songs(id) ON DELETE CASCADE,
    words           TEXT[] NOT NULL DEFAULT '{}',
    word_counts     JSONB NOT NULL DEFAULT '{}'::jsonb,
    top_words       TEXT[] NOT NULL DEFAULT '{}',
    source_kind     VARCHAR(16) NOT NULL DEFAULT 'lyrics', -- 'lyrics' | 'translated'
    lexicon_version VARCHAR(16) NOT NULL DEFAULT '2.0',
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_song_word_cloud_gin ON song_word_cloud USING GIN (words);
```

- **Live Verified Counts (`2026-12-05`):**
  - `word_cloud_words`: **`369`** rows (`song_count` range `1..330`, `(tx, ty) ∈ [-1, 1]²`, `syns` up to 8 active neighbors)
  - `song_word_cloud`: **`940`** rows (`932` with `array_length(words, 1) > 0`, `27` with `source_kind = 'translated'`)
- **Web Role Grants (Required for Production DB):**
  Ensure the web runtime role (e.g., `vegan_playlist_web` or your migration script) has read access:
  ```sql
  GRANT SELECT ON word_cloud_words, song_word_cloud TO vegan_playlist_web;
  ```

### 2.3 Copyright & Lyric Privacy Guardrail (`backend/test/lyrics_privacy.test.js`)

**CRITICAL:** Public routes and analytics services **MUST NEVER** query `song_lyrics`, `song_lyrics.translation`, `song_audio_transcripts`, or expose raw lyrics, translated text, or verbatim evidence excerpts.

`backend/test/lyrics_privacy.test.js` statically scans public route/service source files for the exact forbidden substrings:
- `song_lyrics`
- `translation` (even in comments or variable names!)
- `song_audio_transcripts`
- `audio_samples`

**Follow these rules in `backend/services/words.js` and `backend/routes/analytics.js`:**
1. Query **only** `word_cloud_words` and `song_word_cloud` joined with public metadata (`songs`, `albums`, `artists`, `song_artists`, `analysis.LATEST_ANALYSIS`, `audioAnalysis.LATEST_AUDIO`).
2. `song_word_cloud.source_kind` deliberately stores `'lyrics'` or `'translated'` (never `'translation'`). Name JS variables `isTranslated` / `translated` — **do not** use the word `translation` anywhere in `services/words.js`, `routes/analytics.js`, or frontend API comments.
3. Add `'services/words.js'` to the privacy scan test array in `backend/test/lyrics_privacy.test.js` (line 55).

---

## 3. Backend Implementation (`GET /api/analytics/words`)

Follow the exact single-payload + 60-second in-memory cache pattern used by `backend/services/dataset.js` so all clicking, sorting, and narrowing runs at **0ms round-trip latency client-side**.

### 3.1 New Files
- Create `backend/services/wordsCodebook.js` (reads `backend/data/word_cloud_lexicon.json` once cleanly, exposing `{ version, types, typeMap }`).
- Create `backend/services/words.js`:
  - `CACHE_MS = 60 * 1000` with `buildWordsPayload(db)`, `getWordsPayload(db)`, `_clearCache()`.
  - Query 1 (`word_cloud_words`):
    ```sql
    SELECT word, type_key, song_count, tx, ty, syns, lexicon_version
    FROM word_cloud_words
    ORDER BY song_count DESC, word ASC;
    ```
  - Query 2 (`song_word_cloud` joined with public metadata):
    ```sql
    SELECT s.id,
           s.title,
           (SELECT STRING_AGG(a.name, ', ' ORDER BY sa.id ASC)
              FROM song_artists sa
              JOIN artists a ON a.id = sa.artist_id
             WHERE sa.song_id = s.id) AS artist_name,
           CASE
             WHEN al.release_date IS NOT NULL AND al.release_date::text ~ '^[0-9]{4}'
             THEN SUBSTRING(al.release_date::text FROM 1 FOR 4)::int
             ELSE NULL
           END AS release_year,
           s.language,
           ${genres.EFFECTIVE_GENRE_SUBQUERY} AS catalogue_genre,
           sau.inferred_parent_genre AS audio_genre,
           sla.lyric_summary,
           sau.sonic_summary,
           swc.words,
           swc.word_counts,
           swc.top_words,
           swc.source_kind
      FROM song_word_cloud swc
      JOIN songs s ON s.id = swc.song_id
      LEFT JOIN albums al ON al.id = s.album_id
      LEFT JOIN ${analysis.LATEST_ANALYSIS} sla ON sla.song_id = s.id
      LEFT JOIN ${audioAnalysis.LATEST_AUDIO} sau ON sau.song_id = s.id
     WHERE s.status = 'included'
       AND s.published = true
     ORDER BY release_year DESC NULLS LAST, s.id ASC;
    ```
  - Map genre cleanly using `getParentGenre(row.catalogue_genre) || getParentGenre(row.audio_genre) || null` (same rule as `dataset.js`).
  - Pick summary: `(row.lyric_summary || '').trim() || (row.sonic_summary || '').trim()`.
  - Pick non-English badge tag (`lang`): first entry of `row.language` when present and not `'English'`, plus boolean `tr: row.source_kind === 'translated'`.
  - Accumulate `songIds` and aligned `songCounts` arrays per word from `swc.words` + `swc.word_counts` (matching the compact shape of the approved prototype).

### 3.2 Exact API Response Shape (`GET /api/analytics/words`)
```json
{
  "meta": {
    "totalSongs": 940,
    "translatedSongs": 27,
    "totalWords": 369,
    "lexiconVersion": "2.0"
  },
  "totalSongs": 940,
  "types": [
    { "key": "ANIMALS", "label": "Animals", "color": "#9db668" }
  ],
  "words": [
    {
      "id": 0,
      "w": "animal",
      "type": "ANIMALS",
      "songs": 330,
      "songIds": [12, 19, "..."],
      "songCounts": [4, 2, "..."],
      "syns": ["creature", "species", "..."],
      "tx": 0.1421,
      "ty": -0.3088
    }
  ],
  "songs": [
    {
      "id": 12,
      "t": "Song Title",
      "a": "Artist Name",
      "y": 2021,
      "g": "Punk",
      "tr": false,
      "lang": null,
      "s": "Plain-English summary.",
      "ws": ["animal", "cage", "..."]
    }
  ]
}
```
> **Note on `backend/routes/analytics.js`:** Add `router.get('/words', async (req, res) => ...)` calling `words.getWordsPayload(pool)` alongside `GET /dataset`.
> **Privacy note:** Never expose `source_kind` provenance or private genre-source fields unnecessarily, and never touch `song_lyrics`.

---

## 4. Frontend Integration & Visual/Interaction Recreation

### 4.1 Routing & Explore Tabs
1. **`frontend/src/pages/ExplorePage.jsx`**: Add a third `<NavLink>` tab:
   ```jsx
   <NavLink to="/explore/words" className={({ isActive }) => `explore-tab ${isActive ? 'active' : ''}`}>
     Words
   </NavLink>
   ```
2. **`frontend/src/App.jsx`**: Inside `<Route path="/explore" element={<ExplorePage />}>`, add:
   ```jsx
   <Route path="words" element={<ExploreWords />} />
   ```
3. **`frontend/src/api/spotifyService.js` (or `analyticsApi`)**: Add `fetchWordsDataset()` hitting `GET /api/analytics/words`.

### 4.2 Recommended Frontend Module Decomposition
Recreate the exact logic from [`docs/explore_words_islands_template.html`](./explore_words_islands_template.html) in clean React + modular ES helpers:
- `frontend/src/utils/wordsModel.js` — pure functions:
  - `matchingSongSet(selectedWords, wordByKey)`: `AND` intersection across `wordByKey[w].songSet`.
  - `computeActiveCounts(words, selectedWords, matchSet)`
  - `songRelevanceScore(song, selectedWords, wordByKey)`: sum of hit counts across `selectedWords` (or `(song.ws || []).length` when none selected).
  - `sortMatchingSongs(songs, sortMode, selectedWords, wordByKey)`: supports `'relevance' | 'newest' | 'oldest' | 'title'`.
- `frontend/src/utils/wordsLayout.js` — pure Canvas geometry & collision-free placer (exact math from `docs/explore_words_islands_template.html`):
  - `computeIslandSectors(cloudW, stageH, types)`
  - `isValidInSector(x, y, w, h, sector, cloudW, stageH, fenceRatio)`
  - `placeWordsInArchipelago(candidates, sectors, cloudW, stageH, intraPad, crossPad)`
  - `recomputeWordTargets(...)`
- `frontend/src/utils/wordsUrlState.js` — URL query serialization + scroll restoration (see Section 5).
- `frontend/src/components/explore/ExploreWords.jsx` — owns HiDPI `<canvas>`, `requestAnimationFrame` spring loop, pointer hit-testing, top caption, bottom hover whisper pill, bottom-right unified closed dock, and docked sliding right drawer.
- `frontend/src/styles/explore-words.css` — layout & dark-archipelago stage styling.

### 4.3 Critical Integration Detail Inside the Main Site Shell
Unlike the standalone prototype (`100vw × 100vh`), `ExplorePage` sits inside `.app-container` beneath `.app-header` and `.explore-head`! Adapt sizing carefully:
- Give `.explore-words-stage` `position: relative; width: 100%; height: calc(100vh - 150px); min-height: 620px; overflow: hidden;` (measure the stage container's `getBoundingClientRect()` via `ResizeObserver` instead of hardcoding `window.innerWidth × window.innerHeight` for the Canvas bounds!).
- Keep the **dark editorial stage surface** (`background: radial-gradient(ellipse at 50% 50%, #1f1b17 0%, #12100e 76%)`) and crisp DPR-scaled `<canvas>` (`dpr = Math.min(window.devicePixelRatio || 1, 2)`).
- Keep the **Songs Drawer** pinned inside `.explore-words-stage` (`position: absolute; top: 0; right: 0; bottom: 0;`) on desktop (`stageW >= 820`) with width `Math.min(375, Math.max(300, Math.round(stageW * 0.26)))`, or `position: fixed; inset: 0;` full-screen sheet on narrow screens (`stageW < 820`).
- **Cloud-Shift Synchronization:** On desktop when `drawerOpen === true`, set:
  - `cloudW = Math.max(320, stageW - drawerWidth)`
  - CSS variables on `.explore-words-stage`: `--cloud-cx: ${Math.round(cloudW * 0.5)}px` and `--drawer-w: ${drawerWidth}px`
  - Animate top caption (`left: var(--cloud-cx)`) and bottom hover whisper (`left: var(--cloud-cx)`) with `transition: left 0.28s cubic-bezier(0.22, 1, 0.36, 1)` while Canvas words spring smoothly to their newly computed targets inside `[0 .. cloudW]`.

### 4.4 Exact Canvas & Interaction Mechanics to Preserve
Carry these constants directly from `docs/explore_words_islands_template.html` lines 475–1202:
1. **8 Radial Sectors & Open Center Breathing Ellipse:**
   - `safeTop = 44`, `safeBottom = stageH - 68`, `cx = cloudW * 0.5`, `cy = (safeTop + safeBottom) * 0.5`
   - `rMaxX = Math.max(210, cloudW * 0.44)`, `rMaxY = Math.max(180, (safeBottom - safeTop) * 0.455)`
   - `eyeRx = rMaxX * 0.21`, `eyeRy = rMaxY * 0.22` (subtle guide ellipse `rgba(245, 240, 232, 0.035)` plus radial dividers).
   - Clockwise angles starting at `-Math.PI * 0.5`: `ang = idx * (Math.PI * 2 / 8) - Math.PI * 0.5`.
   - **Left/Right Outer Flank Headings** (so horizontal words never overlap):
     - `idx === 6` (`EMOTION`): `headX = 18`, `headY = cy - rMaxY * 0.34`, `headAlign = "left"`, `headBoxCx = 100`
     - `idx === 2` (`HARM`): `headX = cloudW - 18`, `headY = cy - rMaxY * 0.34`, `headAlign = "right"`, `headBoxCx = cloudW - 100`
     - All other sectors: `headX = clamp(cx + cosA * rMaxX * 1.04, 94, cloudW - 94)`, `headY = clamp(cy + sinA * rMaxY * 1.04, safeTop - 2, safeBottom - 2)`, `headAlign = "center"`.
   - Headings render **uppercase `sector.label` only — zero numeric counts**.
2. **Font Scaling & Conical Spread (`recomputeWordStates`):**
   - `vpScale = Math.min(1.0, Math.sqrt((cloudW * stageH) / (1440 * 900)))`
   - `densityScale = (sub.length <= 10 ? 1.25 : sub.length <= 24 ? 1.10 : 1.0) * Math.max(0.72, vpScale)`
   - Power-curve size: `ratio = Math.pow(w.activeCount / subMax, 0.50)`, `targetSize = Math.round((minFont + ratio * maxBoost) * densityScale)`
   - Conical wedge mapping: `uNorm = Math.pow((w.ty + 1) * 0.5, 0.72)`, `u = rMin + uNorm * (rMax - rMin)`, `fan = 0.52 + 0.44 * u`, `theta = sector.ang + w.tx * sector.halfAngle * fan`.
3. **3-Phase Non-Overlapping Placer (`placeWordsInArchipelago`):**
   - Sort words descending by `(activeCount, boxWidth)`.
   - Phase 1: tight Fermat spiral (`step < 1200`, `rad = 3.8 * Math.sqrt(step)`) around synonym-clustered target inside sector fences.
   - Phase 2: polar grid sweep (`r` `0.23..1.24`, step `0.022`, sorted closest to ideal point).
   - Phase 3: relaxed outward belly spiral (`step < 5000` around `sector.bellyX, sector.bellyY`) guaranteeing 100% placement without clipping out of `[16 .. cloudW - 16]`.
4. **60fps Spring Loop & In-Place Hover Lift:**
   - Neutral ambient float: `sin/cos(t * 0.55 / 0.48) * 1.8px`.
   - Focused island detection skips the open center eye (`hypot(ex, ey) > 0.78 && hypot(nx, ny) < 1.15`).
   - Focused island: soft dark backdrop cushion + warm radial tint (`sector.color + "1e"`), expands `1.04×` from `sector.belly`, `+2.0px` font size, draws on top of non-focused islands, and cursor gently pushes words within `95px` up to `8px`. Non-focused unselected words dim to `0.48×`.
   - Springs: `x/y` factor `0.13`, `fontSize` `0.14`, `alpha` `0.15`.
   - Cross-island synonym gossamer arcs (`quadraticCurveTo` with `-16px` Y arc lift) when hovering a word with active `syns`.
   - `Escape` closes the open drawer (`keydown`).
5. **Reduced Motion Respect (`prefers-reduced-motion`):**
   - If `(window.matchMedia('(prefers-reduced-motion: reduce)').matches)`, set `driftX = driftY = 0` and snap spring lerps (`1.0`).

---

## 5. Song Click-Through (`/song/:songId`) & Back-Button State Restoration

**Explicit Requirement:** Users must be able to click any matching song in the drawer to open its Song Detail page (`/song/:songId`), and clicking **Back** (either the in-page `← Back` button in [`SongDetailPage.jsx`](../frontend/src/pages/SongDetailPage.jsx) or the browser Back button) must return them to **their exact filtered word cloud** (same selected words, drawer open/closed state, sort order, and drawer scroll offset).

### 5.1 Verify How `SongDetailPage.jsx` Currently Works
In `frontend/src/App.jsx` (line 51), song detail pages are mounted at:
```jsx
<Route path="/song/:songId" element={<SongDetailPage />} />
```
In `frontend/src/pages/SongDetailPage.jsx` (lines 110 & 133), both the error view and header Back button currently call:
```jsx
<button className="back-button" onClick={() => navigate(-1)}>
  ← Back
</button>
```

### 5.2 Recommended State Preservation Architecture (URL-First + History Safe)
1. **Create `frontend/src/utils/wordsUrlState.js`:**
   - Encode / decode `/explore/words` query parameters cleanly:
     - `w`: comma-separated lowercase word keys in selection order (e.g., `?w=cow,milk,liberation`). Empty when no words selected.
     - `drawer`: `'1'` when `drawerOpen === true`; omitted when closed (`false`).
     - `sort`: `'newest' | 'oldest' | 'title'`; omitted when default `'relevance'`.
   - Helper `serializeWordsSearchParams({ selected, drawerOpen, drawerSort })` -> returns `URLSearchParams` (minimal, omits defaults so `/explore/words` is clean).
   - Helper `parseWordsSearchParams(searchParams, validWordSet)`:
     - Deduplicates `w` tokens preserving order, filtering to valid lexicon words when loaded (or keeping raw tokens cleanly during initial render before dataset arrives, then validating once loaded).
     - Parses `drawer === '1'` -> `true`.
     - Parses `sort` defaulting to `'relevance'`.

2. **Sync URL In-Place Without Polluting Browser History:**
   - Inside `ExploreWords.jsx`, whenever `selected`, `drawerOpen`, or `drawerSort` changes from user interaction, call:
     ```js
     setSearchParams(serializeWordsSearchParams(nextState), { replace: true });
     ```
   - Using **`replace: true`** means clicking 4 words, switching sort, and opening the drawer updates the current history entry to `/explore/words?w=cow,milk&drawer=1&sort=newest` instead of pushing 6 intermediate history entries.
   - When the user clicks a song card `<Link to={`/song/${song.id}`}>`, React Router pushes `/song/:songId` cleanly on top of `/explore/words?w=cow,milk&drawer=1&sort=newest`!

3. **Hydrate From URL on Mount (and Popstate / Back):**
   - Initialize `ExploreWords` state from `searchParams` (`useSearchParams()`), and revalidate `selected` against `WORD_BY_KEY` once `GET /api/analytics/words` resolves so both normal page loads and Back navigations immediately recompute matching songs, keep surviving words inside their Type Islands, and open the Songs Drawer automatically.
   - **Drawer Scroll Preservation:** Save `drawerListRef.current.scrollTop` into `sessionStorage.setItem('explore_words_scroll:' + location.search, String(top))` on scroll (debounced) or before navigating to `/song/:songId`, and restore it after the drawer list renders on Back navigation (resetting scroll to `0` when the user actively changes selected words or sort).

4. **Song Card Link & Nested Word Pill Event Handling:**
   - Make each song card link cleanly to `/song/${song.id}` using React Router `<Link>`:
     ```jsx
     <Link
       to={`/song/${song.id}`}
       state={{ from: `${location.pathname}${location.search}`, fromLabel: 'Back to Words' }}
       className="song-card-link"
     >
       ...
     </Link>
     ```
   - Alternatively, keep the clickable word pills (`<button type="button" className="card-word-btn">`) **outside** the `<Link>` (e.g., render `<article className="song-card">` with `<Link>` wrapping the title/meta/summary header and a separate sibling `<div className="song-card-words">` for the filter buttons), OR call `e.preventDefault(); e.stopPropagation();` cleanly. **Sibling elements inside `<article className="song-card">` avoid invalid nested interactive HTML (`<button>` inside `<a>`)**, improving accessibility and middle-click / Ctrl+click "open in new tab" behavior!

5. **Enhance `frontend/src/pages/SongDetailPage.jsx` Back Button:**
   - Import `useLocation` in `SongDetailPage.jsx` alongside `useNavigate, useParams`.
   - Upgrade `handleBack` so both the header `← Back` button and normal/fallback navigation work seamlessly even if the user opens `/song/:songId` in a new tab or comes directly with state:
     ```jsx
     const location = useLocation();
     const handleBack = () => {
       if (window.history.length > 1) {
         navigate(-1);
       } else if (location.state?.from) {
         navigate(location.state.from);
       } else {
         navigate('/');
       }
     };
     ```
   - Display `← {location.state?.fromLabel || 'Back'}` on the header Back button so users coming from `Explore › Words` see a clear **`← Back to Words`** affordance (and existing callers without `fromLabel` still show **`← Back`**).

---

## 6. Verification Checklist (Run Before Marking Complete)

1. **Backend Privacy & Schema Tests:**
   - Confirm PostgreSQL `word_cloud_words` (`~369` rows) and `song_word_cloud` (`~940` rows) are readable by the web DB role.
   - Run `node --test backend/test/lyrics_privacy.test.js` (confirming `services/words.js` and `routes/analytics.js` pass all lyric/transcript/translation checks).
   - Add and run a backend unit test for `services/words.js` validating the JSON shape, zero private fields, and parent-genre mapping.
2. **Frontend Unit Tests:**
   - `node --test` for `wordsModel.js` (AND intersection, relevance sorting, surviving word counts) and `wordsUrlState.js` (round-trip `?w=cow,milk&drawer=1&sort=newest` encoding/decoding + default omission).
3. **Build & Lint:**
   - `npm run lint` and `npm run build` in `frontend/` exit `0` with zero warnings/errors.
4. **End-to-End Browser Smoke Test:**
   - Visit `/explore/words`: verify all 8 radial wedges render clearly around the open center ellipse with uppercase group headings **without counts**, `care` present in `EMOTION`, hover lifts each wedge in place and draws gossamer synonym threads, clicking `cow` + `milk` narrows surviving words cleanly inside their own islands.
   - Click bottom-right `‹ Songs N` dock: verify right drawer opens and the Canvas cloud + headings + whisper shift smoothly left with zero covered words.
   - Click a matching song card: verify navigation to `/song/:songId` and clean Song Detail rendering; middle-clicking opens `/song/:id` in a new tab cleanly without triggering word pills.
   - Click **`← Back to Words`** (and test browser Back): verify `/explore/words?w=cow,milk&drawer=1...` reloads immediately with `cow` + `milk` still selected, matching cloud narrowed, drawer still open, sort preserved, and drawer scroll restored.
