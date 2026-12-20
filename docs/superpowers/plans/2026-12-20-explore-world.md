# Explore › World Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Switch on `/explore/world`: a globe that unfurls to a flat Equal Earth map, plus the World Hex atlas, built from confirmed artist countries, with an honest coverage line, a Table view, and a refresh requirement for the hex atlas.

**Architecture:** A read-only backend payload (`GET /api/analytics/world`) built on the existing cached dataset plus one credits query and the mirrored atlas file. The frontend ports the analysis project's prototype (`docs/explore_world_template.html`) into pure tested modules (`worldGeo`, `worldModel`, `worldUrlState`), one imperative canvas renderer, and React parts for every text or control.

**Tech Stack:** Node/Express/PostgreSQL, node:test, React 19/Vite, hand-rolled canvas (no new dependency).

**Spec:** `docs/superpowers/specs/2026-12-20-explore-world-design.md` (the prototype and `docs/MAIN_PROJECT_EXPLORE_WORLD_HANDOFF.md` are the reference for visuals and behaviour; where they differ from the spec, the spec wins).

## Global Constraints

- Branch `session-explore-world`; add files with explicit paths only (`backend/docs/` and `docs/examples/` stay untracked).
- Countries come only from `artists.country` of artists credited on live songs (`songs.status='included' AND published=true`). Never read `artist_enrichment_proposals` / `artist_enrichment_review` (only `services/artistEnrichment.js` may). `International` and unknown names resolve to null (not placed).
- `services/world.js` and `services/worldAtlas.js` must not contain the substrings `song_lyrics`, `translation`, `song_audio_transcripts`, `audio_samples` anywhere (comments included), and are added to `lyrics_privacy.test.js`. The payload never carries notes, proposals, lyric text, or (while the gate is off) stance.
- Stance gate: `getWorldPayload(db, {stance:false})` default; only `stance:true` selects `a.vegan_stance` and emits `artists[].st` and `labels.stances`. The route passes nothing, so it is off.
- Public-route rules: fixed error reply `{error:'Failed to load the world map'}`, no `error.message` in responses, cache 60 s, in-flight dedupe, last good copy on a failed rebuild (retry after 10 s), like `services/dataset.js`.
- Backend tests: unique sentinel `ZZZWLD` for fixtures; run with `cd backend && npm test`. Frontend: `cd frontend && node --test && npm run lint && npm run build && npm run check:bundle`. Frontend pure modules import siblings WITH `.js` extension. Baselines before this item: backend 1212 pass, frontend 775 pass, lint 0 errors / 4 old warnings.
- Colours via design tokens (`--bg-*`, `--text-*`, `--accent-*`); category colours from the prototype's dark palette. No new dependency. `frontend/public/` stays empty except `vite.svg`.
- Phone-first: no sideways page scroll; Table view reachable in one tap; `prefers-reduced-motion` = no unfurl animation and no idle motion; every control keyboard-operable; canvas has a text alternative.
- Repo files are CRLF (some LF): preserve each file's line endings when editing. After overwriting a Vite-served file, `touch` it.
- Never stop the curator's backend (:5000) or Vite (:5173); use them for the Chrome smoke.

## Review Focus

1. A country the atlas has no hexes for (Venezuela) or whose live count differs from its hexes: no crash, no wrong draw, named under the map and in the Table view (Task 3 `atlasDrift`, Task 6 `notDrawn`, Task 8).
2. An artist with `International`, a blank, or an unknown country, and a song crediting artists from two countries: not placed / counted once per country, coverage line honest (Task 2, Task 5).
3. Zero songs after the year window or solo filter: empty-state text, not NaN or a blank canvas (Task 5, Task 8).
4. A forged or stale URL (`c=999`, `y0>y1`, unknown `layer`, `layer=stance` without stance data): falls back to defaults and is cleaned from the URL (Task 6).
5. Resize and rotation during the unfurl, and `prefers-reduced-motion`: no frozen half-morph, no timers left running after leaving the page (Task 7).

---

### Task 1: Atlas file and loader

**Files:**
- Add (track): `backend/data/world_hex_atlas.json`
- Create: `backend/services/worldAtlas.js`
- Test: `backend/test/worldAtlas.test.js`

**Interfaces:**
- Produces: `loadAtlas(file?) → atlas` (parsed once, cached); `resolveCountry(name, atlas?) → string|null` (numeric ISO id such as `'840'`); `countries(atlas?) → [{id, iso3, name, region, lon, lat, polys}]`; `packs(atlas?) → {songs, artists}` (the atlas's `hex_atlas.songs` / `.artists`: `{scale, active:{[id]:{hexes:[[q,r]],itemCount,center,anchor}}, ghosts, nzIslands}`).

- [ ] **Step 1: Write failing tests** in `worldAtlas.test.js` (no DB, no sentinel needed): `resolveCountry('United States')==='840'`, `'USA'`→`'840'`, `'UK'`→`'826'`, `'  germany '`→`'276'` (case/space folded), `'Venezuela'`→`'862'` (from the atlas's own country names, not the alias map), `'Türkiye'`/diacritics fold equal to the atlas spelling when present, `'International'`→null, `''`/null/`'Atlantis'`→null. `countries().length===175` and each has `polys`. `packs().songs.active['840'].hexes.length>0`.
- [ ] **Step 2:** `cd backend && node --test test/worldAtlas.test.js` → FAIL (module missing).
- [ ] **Step 3: Implement** `worldAtlas.js`: read the JSON beside `data/` with `fs`; build one index Map of folded name → id from every `geo.countries[].name` then every `countryNameToId` key (aliases win on conflict); fold = NFD, strip combining marks, lowercase, collapse spaces, trim.
- [ ] **Step 4:** run the test → PASS. Commit: `git add backend/data/world_hex_atlas.json backend/services/worldAtlas.js backend/test/worldAtlas.test.js`.

### Task 2: World payload service and route

**Files:**
- Create: `backend/services/world.js`
- Modify: `backend/routes/analytics.js` (add `GET /world`), `backend/test/lyrics_privacy.test.js` (add `services/world.js`, `services/worldAtlas.js` to the scanned list at line ~55 and `/api/analytics/world` to the public route list at line ~129)
- Test: `backend/test/world.test.js` (sentinel `ZZZWLD`)

**Interfaces:**
- Consumes: `dataset.getDataset(db)` → `{songs:[{id,t,a,y,g,ha,hl,bpm,lufs,avoc,tone,…}], labels:{genres,tone,avoc,…}}`; `worldAtlas.*`.
- Produces: `buildWorld({songs, labels, credits, atlas, stance}) → payload` (pure); `loadCredits(db, {stance}) → [{song_id, artist_id, name, country, stance?}]` ordered by `song_id, song_artists.id`, live songs only; `getWorldPayload(db, opts={stance:false, log}) → payload`; `_clearCache()`.
  Payload: `{ meta, geo:{countries}, cartograms:{songs, artists}, artists:[{id,n,c}], songs:[{id,t,a,y,g,ha,hl,bpm,lufs,avoc,tone,aids,cs}], labels:{genres,vocals,tones[,stances]} }`. `meta`: `totalSongs, mappedSongs, unmappedSongs, totalArtists, mappedArtists, unmappedArtists, countryCount, yearRange:[min,max], placedByCountry:{[id]:{songs,artists}}, atlasGenerated`. `aids` = unique credited artist ids in credit order; `cs` = unique resolved country ids of those artists in order; a song is "mapped" when `cs` is non-empty; an artist is mapped when `c` is non-null.

- [ ] **Step 1: Failing tests** for `buildWorld` with hand-made rows: two-country collaboration → `cs` has both and the song counts once in `mappedSongs` and once per country in `placedByCountry`; artist `International` → `c:null`, song with only that artist unmapped; `USA` artist → `c:'840'`; `stance:false` → no `st` key on artists and no `labels.stances`; `stance:true` with `st` rows → `artists[].st` and `labels.stances` present; payload JSON contains none of `proposed`, `evidence`, `lyric`. DB test: `getWorldPayload(pool)` returns, for one inserted `ZZZWLD` live song + artist with country `'Canada'`, `cs:['124']`; clean up fixtures; `ZZZWLD` fixture rows removed in `after`. Route test via `createApp` style used in `test/words*.test.js` pattern (or direct service test if none): fixed error reply when the service throws.
- [ ] **Step 2:** run `node --test test/world.test.js` → FAIL.
- [ ] **Step 3: Implement.** `loadCredits` is one parameterised SELECT over `song_artists sa JOIN songs s JOIN artists a` filtered to live songs; the column list is explicit (`a.id, a.name, a.country`, plus `a.vegan_stance` only when `stance`). Cache and retry exactly as `dataset.js` lines 140-168. `world.js` text must pass the privacy substrings (do not write the words from the Global Constraints list even in comments).
- [ ] **Step 4:** add the route `router.get('/world', …)` (fixed error reply, `console.error('Error building the world payload:', err.message)` allowed in logs only); extend `lyrics_privacy.test.js`.
- [ ] **Step 5:** `cd backend && npm test` → all pass (baseline 1212 + new). Commit with explicit paths.

### Task 3: Atlas drift check and the refresh requirement

**Files:**
- Modify: `backend/services/world.js` (add `atlasDrift`; meta gets `atlasDrift` count), `docs/PUBLISH_SNAPSHOT.md`, `docs/PROJECT_STATE.md` (End-Session routine line; do the full state update in Task 10)
- Create: `backend/scripts/checkWorldAtlas.js`, `docs/ANALYSIS_PIPELINE_WORLD_ATLAS_REQUEST.md`
- Test: `backend/test/world.test.js` (extend, same sentinel)

**Interfaces:**
- Produces: `atlasDrift(payload) → [{id, name, mode:'songs'|'artists', live:number, hexes:number}]` — one row per country and mode where `live !== hexes` (a country with live items and no `cartograms[mode].active[id]` has `hexes:0`; an atlas-active country with no live items has `live:0`); sorted by `Math.abs(live-hexes)` desc. `meta.atlasDrift` = number of distinct countries in the result. CLI prints one line per row and a summary, exit code 0 always (it informs, it does not block).

- [ ] **Step 1: Failing tests:** equal counts → `[]`; Venezuela live 8 songs, no hexes → row `{id:'862', mode:'songs', live:8, hexes:0}`; US live 272 vs hexes 478 → row; sorting; `meta.atlasDrift` equals distinct-country count.
- [ ] **Step 2:** run → FAIL. **Step 3:** implement. **Step 4:** run → PASS.
- [ ] **Step 5: Write `scripts/checkWorldAtlas.js`** (loads `.env` the way `scripts/pullSuggestions.js` does, builds the payload via `getWorldPayload`, prints, ends the pool). Run it once and read the output (expect many rows today).
- [ ] **Step 6: Write the request document** `docs/ANALYSIS_PIPELINE_WORLD_ATLAS_REQUEST.md` for the analysis project: the requirement (re-export `world_hex_atlas.json` from live confirmed data whenever songs are added, rejected, published or an artist's country changes; format version 1.0 unchanged; counts = live songs per country by `artists.country`, `International`/blank excluded; one hex per item per mode), how to check (`node backend/scripts/checkWorldAtlas.js`), and the hand-off (copy the file to `backend/data/`). Add one line each to `docs/PUBLISH_SNAPSHOT.md` ("run `checkWorldAtlas`; if it lists drift, request a re-export before publishing") and to the End-Session routine in `docs/PROJECT_STATE.md`.
- [ ] **Step 7:** `npm test` green; commit.

### Task 4: `worldGeo.js` (pure geometry)

**Files:**
- Create: `frontend/src/components/explore/world/worldGeo.js`
- Test: `frontend/src/components/explore/world/worldGeo.test.js`

**Interfaces:**
- Produces: `HEX_DIRS`; `EE_MAX_X`, `EE_MAX_Y`; `smootherstep(t)`; `eeNorm(lon,lat) → [nx,ny]` (Equal Earth normalised to [-1,1]-ish, as the prototype's `eeNorm`); `projectEqualEarth(lon,lat,cx,cy,scale) → [x,y]`; `projectGlobe(lon,lat,rLon,rLat) → {x,y,z}` (unit-sphere orthographic, `z>0` faces the viewer); `splitRingDateline(ring) → ring[]` (rings of ≥3 points); `pointInRing(px,py,ring) → boolean`; `hexCenter(q,r) → [x,y]` with `x = √3(q + r/2)`, `y = 1.5 r`; `pixelToAxial(x,y) → [q,r]` (cube-rounded); `borderMasks(pack) → {[countryId]: number[]}` (6-bit mask per hex of sides not shared with the same owner, ghosts count as owners).
- Port from the prototype: lines 882-900 (`eeNorm`), 1233-1250 (projections), 721-737 (`splitRingDateline`), 1468-1478 (`pointInRing`), 2110-2126 (`pixelToAxial`), 745-785 (border masks). Pure functions only: no `document`, no `window`.

- [ ] **Step 1: Failing tests** with exact values: `eeNorm(0,0)` is `[0,0]`; `projectEqualEarth(0,0,100,50,10)` is `[100,50]`; Equal Earth is odd-symmetric (`x(-lon)=2cx-x(lon)`); `projectGlobe(0,0,0,0).z===1`, `projectGlobe(180,0,0,0).z<0`; `splitRingDateline` of a ring crossing ±180 returns two rings none of which spans more than 180° of longitude; `pointInRing(0.5,0.5,unitSquare)` true and `(2,2)` false; `pixelToAxial(...hexCenter(q,r))` round-trips for `q,r` in -3..3; `borderMasks` of a two-hex pack: the shared side is unset on both and 5 sides set on each; `smootherstep(0)=0, (1)=1, (0.5)=0.5`.
- [ ] **Step 2:** `cd frontend && node --test src/components/explore/world/worldGeo.test.js` → FAIL. **Step 3:** implement. **Step 4:** PASS. Commit.

### Task 5: `worldModel.js` (pure model)

**Files:**
- Create: `frontend/src/components/explore/world/worldModel.js`
- Test: `frontend/src/components/explore/world/worldModel.test.js`

**Interfaces:**
- Consumes: the Task 2 payload shape (`data`).
- Produces (all pure):
  - `buildIndex(data) → {songById, artistById, countryById, placed:Set<id>}` (`placed` = countries with ≥1 mapped song or artist).
  - `LAYERS` = `[{key:'genre',label:'Genre'},{key:'vocal',label:'Vocals'},{key:'tone',label:'Tone'}]` and `availableLayers(data)` (adds `{key:'stance',label:'Stance'}` only when `data.labels.stances` is non-empty).
  - `songCats(song, layer, idx) → string[]` (genre: `[g||'other']`; vocal: `avoc` or `['other']`; tone: `[tone||'other']`; stance: the first credited placed artist's `st` or `'UNKNOWN'`).
  - `catLabel(code, data)`, `catColor(code)` (the prototype's dark `PALETTES.dark.cats` values, `other` grey).
  - `songInWindow(song, y0, y1, yearRange)` (the full range keeps songs with no year; a narrower window needs a year inside it).
  - `aggregate(data, idx, {layer, y0, y1, solo}) → Map<countryId, {id, songIds:Set, artistIds:Set, songs, artists, ratio, cats:Map<code,count>, bpm:number|null, lufs:number|null, bpmN, matchedSongs}>` (a song counts in every country of `cs`; `solo` marks `matchedSongs` and never removes songs; BPM/LUFS are medians of audio-analysed songs, `null` below 10 such songs).
  - `heatValue(rec, heat)` for `'bpm'|'lufs'|'count'`, `heatRange(agg, heat) → [min,max]|null`.
  - `countryInsights(rec, data, idx, layer) → [{kind:'ratio'|'lift'|'concentration', text}]`: nothing under 10 songs; ratio line when songs/artists ≥ 2; a category stands out when its share is ≥1.35× the all-placed share and it has ≥5 songs (integer arithmetic like the Punchcard); concentration when one artist carries ≥ 40% of the songs.
  - `hexItems(data, idx, countryId, {metric, layer, y0, y1, solo}) → [{kind:'song'|'artist', id, cat, active}]` sorted active first, then layer category rank, then id.
  - `notDrawn(data, agg, metric) → {noHexes:[{id,name,n}], overflow:number}` (countries with items and no `cartograms[metric].active[id]`; summed items beyond each country's hex count).
  - `tableRows(agg, data) → [{id,name,songs,artists,ratio}]` sorted by songs desc then name; `coverageLine(meta) → string` (`"759 of 1,347 songs placed on a country · 265 of 643 artists"`, thousands separators, singular/plural correct).
  - `finderHits(query, data, idx) → [{kind:'country'|'artist'|'song', id, title, sub}]` (max 8; case/diacritics folded; countries first; empty query → []).
  - `histogram(data, idx, yearRange) → number[]` songs per year (mapped songs only).

- [ ] **Step 1: Failing tests** with a 6-song / 4-artist / 3-country fixture: collaboration counted in both countries; `songs`, `artists`, `ratio`; solo marks `matchedSongs` without removing; median BPM `null` at 9 audio songs and a number at 10; window logic including null years; `availableLayers` without and with stances; insights silent below 10 songs, lift at exactly 1.35× with 5 songs fires and with 4 songs does not; `hexItems` order; `notDrawn` for a country with no atlas hexes and for overflow (items 12, hexes 10 → overflow 2); `coverageLine` exact string; `finderHits('venez')` finds Venezuela; empty data yields empty structures with no NaN.
- [ ] **Step 2:** run → FAIL. **Step 3:** implement. **Step 4:** PASS. Commit.

### Task 6: `worldUrlState.js` (pure URL state)

**Files:**
- Create: `frontend/src/components/explore/world/worldUrlState.js`
- Test: `frontend/src/components/explore/world/worldUrlState.test.js`

**Interfaces:**
- Produces: `deriveWorld(search, {data, idx}) → {view, proj, metric, layer, heat, c, y0, y1, solo}` and `formatWorld(state, search) → search string`. Defaults (omitted from the URL): `view='geo'`, `proj='globe'`, `metric='songs'`, `layer='genre'`, `heat='off'`, `c=null`, `y0/y1 = yearRange`, `solo=null`. Valid: `view` geo|hex; `proj` globe|flat; `metric` songs|artists; `layer` ∈ `availableLayers(data)`; `heat` off|bpm|lufs|count; `c` ∈ `idx.placed`; `y0,y1` integers inside `yearRange`, and `y0>y1` is swapped; `solo` a category code present in the data for the layer. `formatWorld` keeps params it does not own and uses literal commas none needed.

- [ ] **Step 1: Failing tests:** every default is absent from the formatted string; each invalid value (`c=999`, `layer=stance` without stances, `heat=x`, `y0=1800`, `y0=2020&y1=1990`, `solo=nope`) falls back/gets fixed; round trip; unknown foreign params preserved.
- [ ] **Step 2-4:** FAIL → implement → PASS. Commit.

### Task 7: `worldRenderer.js` and `useWorldCanvas.js` (the port)

**Files:**
- Create: `frontend/src/components/explore/world/worldRenderer.js`, `frontend/src/components/explore/world/useWorldCanvas.js`
- Test: `frontend/src/components/explore/world/worldRenderer.test.js` (only the pure parts: state defaults, `pickHexCountry`, morph timing)

**Interfaces:**
- Consumes: `worldGeo.js`, `worldModel.js` (`aggregate`, `hexItems`, `catColor`, `heatValue`, `heatRange`).
- Produces: `createRenderer({canvas, data, idx, reducedMotion}) → renderer` with `renderer.update({view, proj, metric, layer, heat, y0, y1, solo, selected, hover})` (cheap; recomputes aggregates only when a data-affecting key changed), `renderer.resize(w,h,dpr)`, `renderer.pick(x,y) → {kind:'country', id}|{kind:'hex', countryId, item}|null`, `renderer.flyTo(countryId)`, `renderer.setProj('globe'|'flat')` (1550 ms smootherstep morph; immediate when `reducedMotion`), `renderer.pan/zoom/rotate(dx,dy,…)`, `renderer.start()` / `renderer.stop()` (cancels `requestAnimationFrame`; no timers survive `stop`), `renderer.stats() → {hexDrawn:{songs,artists}}`. `useWorldCanvas({data, idx, state, onPick, onHover}) → {canvasRef, renderer}` creates on mount, destroys on unmount, forwards pointer events (drag rotates on the globe and pans on flat/hex, wheel and pinch zoom, tap picks; hover only for non-touch), resizes with a `ResizeObserver`, and reads `matchMedia('(prefers-reduced-motion: reduce)')`.
- Port from the prototype, dropping every `document.getElementById` and the global `DATA`/`state`: atmosphere and globe (1479-1640), Equal Earth (1640-1740), morph (1741-1892), ring donuts and ripples (1305-1440), heat surfaces (1274-1290), unit hexes and `drawWorldHex` (1905-2110), pick (2207-2245), fly (2406-2452), pan/zoom handlers (2290-2400). Palette is the prototype's dark one only. No ripples on idle (static when reduced motion).

- [ ] **Step 1: Failing tests** for the pure parts: initial renderer state values; the morph progress function returns 0→1 over 1550 ms and jumps to the target when `reducedMotion`; `pickHexCountry` on a two-country hex pack returns the owner.
- [ ] **Step 2-4:** FAIL → port → PASS (`node --test`).
- [ ] **Step 5: Chrome check** (`npm run dev` is already running; the backend serves the new route): temporarily load the renderer through the page built in Task 8, or a throwaway route-less harness is NOT allowed in the repo; do this check at the end of Task 8. This task is complete when its tests and `npm run lint` pass.
- [ ] Commit.

### Task 8: The page: data hook, HUD, dock, legend, year range, route, landing

**Files:**
- Create: `frontend/src/components/explore/world/useWorldData.js` (module-cached fetch, 5-minute TTL, like `useWordsData`), `frontend/src/components/explore/world/ExploreWorld.jsx`, `WorldHud.jsx`, `WorldDock.jsx`, `WorldLegend.jsx`, `YearRange.jsx`, `frontend/src/api/worldService.js` (`fetchWorld()`), `frontend/src/styles/explore-world.css`
- Modify: `frontend/src/App.jsx` (route `world` under `/explore`, import the CSS), `frontend/src/utils/exploreOptions.js` (World: `to:'/explore/world'`, `soon:false`, hint "Where the artists come from: a globe that unfolds into a map, and a hex map where one hexagon is one song."), `frontend/src/utils/pageTitles.js` (`['/explore/world','Explore: World']`), `frontend/src/utils/pageTitles.test.js`, `frontend/src/utils/exploreOptions` test if one exists
- Test: `frontend/src/utils/pageTitles.test.js`; the exploreOptions expectation for `optionForPath('/explore/world')`.

**Interfaces:**
- Consumes: Tasks 4-7. State lives in the URL through `worldUrlState` (`useSearchParams`, `replace`); a draft year range is shown at once and written after 300 ms of calm (reuse the `useEraDraft` idea if it fits, else a small local timer cleared on unmount).
- Produces: `/explore/world` page with: HUD row (Songs | Artists toggle; Globe/Map | World Hex toggle; Globe | Flat toggle in geo view; Map | Table toggle; Layers button on phones); dock (Colour by layers from `availableLayers`; Heat Off/Tempo/Loudness/Count; legend with spotlight on hover and solo on click, `aria-pressed`); year range (two `<input type="range">` plus an SVG sparkline from `histogram`, Play button sweeping `y1` from `y0`, instant under reduced motion); coverage line from `coverageLine(meta)`; under the map, the `notDrawn` note ("Not on the hex map yet: Venezuela (8 songs). N songs have no room in the atlas."); loading and failure lines (failure: "The map could not load. Try again."). Empty window: "No songs in this window."

- [ ] **Step 1: Failing tests:** `pageTitles` has the world title; `optionForPath('/explore/world')` returns the World option; `EXPLORE_OPTIONS` World has `soon:false`.
- [ ] **Step 2-4:** FAIL → implement → PASS (`node --test`).
- [ ] **Step 5: Verify in Chrome** (tab 1605158633, 1280 px): `http://localhost:5173/explore/world` loads; the globe shows, drag rotates, Globe→Flat unfurls and back; World Hex draws and Songs|Artists switches; legend solo dims others; year range filters and the coverage line stays; reload keeps the URL state; console has no errors; the landing card is now a link. Record what you saw in the ledger. Fix what is wrong before committing.
- [ ] **Step 6:** `node --test && npm run lint && npm run build && npm run check:bundle`; commit.

### Task 9: Country dossier drawer, Finder, Table view, accessibility

**Files:**
- Create: `frontend/src/components/explore/world/CountryDrawer.jsx`, `WorldFinder.jsx`, `WorldTable.jsx`
- Modify: `ExploreWorld.jsx` (wire them), `frontend/src/styles/explore-world.css`
- Test: `frontend/src/components/explore/world/worldModel.test.js` (extend for any helper added), `frontend/src/utils/songListNav.test.js` unchanged

**Interfaces:**
- Consumes: `countryInsights`, `tableRows`, `finderHits`, `SongDrawer`'s modal behaviour (focus moves in and is trapped, Escape closes, `inert` while closed; copy the pattern from `components/explore/data/SongDrawer.jsx`, do not fork its file).
- Produces: dossier with four counts (Songs, Artists, Songs per artist, Share of placed songs), the insights lines, a Songs | Artists tab with a title/artist filter, song rows linking `/song/:id` with `state={{ fromLabel: 'Back to World', ...listState(ids) }}` and artist rows linking `/artist/:id`; Finder opened by `/` or a button (combobox pattern: input, listbox, arrows, Enter selects and flies to the country, Escape closes); Table view = the shared `.adm`-free plain table `<table>` of `tableRows` (columns Country, Songs, Artists, Songs per artist; each country name is a button that opens the dossier), inside a labelled `role="region"` with `tabIndex=0`; the canvas wrapper carries `role="img"` with an `aria-label` that gives the coverage line and points to the Table view; a polite status announces the selected country; arrow keys on the focused map region step the selection through countries by songs rank.

- [ ] **Step 1:** write failing tests for any new pure helper (for example `worldModel.rankNeighbour(rows, id, +1|-1)`: wraps, `null` id starts at the top).
- [ ] **Step 2-4:** FAIL → implement → PASS.
- [ ] **Step 5: Chrome check:** click a country on the globe and in hex mode (drawer opens, URL has `c=`); Escape closes and focus returns; Finder finds "venez" and a song title; Table view lists every placed country and opens the dossier; song link has the Back label and Previous/Next; at a real narrow viewport (same-origin iframe of the page, width 390) there is no sideways scroll, the dock is behind the Layers button and the drawer is full height; inject axe (restart `scratchpad/axeserve.js` on 127.0.0.1:5290, stop it by PID afterwards) into the page and the iframe and record violations (fix any). Ledger the results.
- [ ] **Step 6:** full frontend checks; commit.

### Task 10: Styling polish, docs, final verification

**Files:**
- Modify: `frontend/src/styles/explore-world.css`, `CLAUDE.md` (a World bullet next to the Words/Stories ones: the endpoint, stance gate, atlas drift rule, files), `docs/PROJECT_STATE.md` (Latest, Decision Log: confirmed-only countries, atlas regular requirement, stance gate; Changelog; Next Tasks incl. launch-checklist items and backlog: Lenses 07/08, Compare, Story Lenses, scenes, Languages layer), `docs/PROJECT_PLAN.md` (item vii), `docs/ACCESSIBILITY_CHECK.md` (World surfaces sweep table; "Last reviewed" date unchanged), `docs/FEATURE_INVENTORY.md` only if it lists Explore options
- Create (optional if time): a landing screenshot card image `frontend/src/assets/explore/world.jpg` wired in `exploreImages.js` (retake from the real page at 1280×720, under 120 KB)

- [ ] **Step 1:** polish pass in Chrome at 1280 and in a narrow iframe (spacing, tokens only, focus rings visible, tooltips not clipped); confirm there is no `node_modules`-style asset in `frontend/public/` and `npm run build` passes its `prebuild` check.
- [ ] **Step 2:** `cd backend && npm test` and `cd frontend && node --test && npm run lint && npm run build && npm run check:bundle`; read every number; record in the ledger.
- [ ] **Step 3:** `node backend/scripts/checkWorldAtlas.js` once more and put its summary line in `PROJECT_STATE.md` ("atlas drift today: N countries; expected to clear after the final re-export").
- [ ] **Step 4:** update the docs listed above; commit; hand the curator the numbered smoke steps (program, address, exact actions, expected result), including: open `/explore/world`; drag the globe; Flat; World Hex; Songs | Artists; colour by Genre/Vocals/Tone; solo a legend item; narrow the year range; click a country; Finder; Table view; open on a phone-width window; confirm the coverage line equals your Review countries progress. Wait for an explicit "Merge".
