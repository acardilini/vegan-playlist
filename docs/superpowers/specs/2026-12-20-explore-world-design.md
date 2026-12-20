# Explore › World (globe, flat map and World Hex) — design

Date: 2026-12-20. Pre-freeze item (vii) (freeze 23 December 2026). Source material: `docs/MAIN_PROJECT_EXPLORE_WORLD_HANDOFF.md`, the reference prototype `docs/explore_world_template.html` and the atlas `backend/data/world_hex_atlas.json` (all from the analysis project). Lenses 07 Geography and 08 Artists (`docs/MAIN_PROJECT_EXPLORE_DATA_GEO_ARTISTS_HANDOFF.md`) are **not** part of this item.

## Intent

Visitors see where the music comes from. `/explore/world` shows the catalogue on a map of the world in two views:

1. **Globe / Map**: a 3D globe that unfurls into a flat Equal Earth map. Countries with songs are coloured and carry a ring that shows what their songs are like.
2. **World Hex**: every country redrawn so that one hexagon is one song (or one artist) and country size follows the music, not the land.

The Explore landing already has a "World map" card marked "Coming soon". This item switches it on. The curator said the countries will be confirmed before launch and the map must grow as they are; a stance layer must be able to switch on later when stance is published.

## Goals

- Build only from **confirmed** data: `artists.country` (set through the Review countries queue or the artist page). No proposal table is read.
- Honest coverage: a line such as "759 of 1,347 songs placed on a country" that rises as countries are confirmed. `International` and unrecognised names are counted as not placed.
- Songs | Artists switch; colour by Genre, Vocals or Tone (the three layers the live data supports); legend that spotlights or solos a category; country heat surfaces (Off, Tempo, Loudness, Count); year range with a sparkline and Play; a country panel (Dossier) listing the country's songs and artists, with a few computed insights; a keyboard Finder; the view in the URL.
- **Phone-first and accessible**: a Table view of the same numbers (country, songs, artists, songs per artist) is always one tap away and is the screen-reader and keyboard path; the canvas is not the only way to read anything. `prefers-reduced-motion` turns off the unfurl animation and idle motion.
- Stance (and later scene) layers draw from the payload **when it contains them**; with no stance in the payload the layer simply is not offered.

## Non-goals

- Compare mode (Shift+Click), the five Story Lenses, the Explore ▾ popover, the parchment theme and the motion/theme settings popover: not in this release (the site is dark only; reduced-motion follows the system).
- Subculture "scene" rings and the Languages layer: no confirmed storage for scenes, and languages need a separate review. Neither is built.
- Lenses 07 and 08 (they need this payload plus published stance); they go to the backlog.
- Any change to who may read `artist_enrichment_proposals` or `artists.vegan_stance`. Publishing stance is a later curator decision (see Stance below).

## Anti-goals

- Never place an artist on a country that was not confirmed, and never show a proposal as if it were fact.
- No private text in the payload (no lyrics, notes, proposals, stance while unpublished).
- No sideways page scroll on a phone; no map-only information.

## Approaches considered

| | What | Trade-off |
|---|---|---|
| **A (chosen)** | Port the prototype's renderer into the app: pure tested maths and model modules, one imperative canvas renderer, React around it; build to a payload from the live database. | Most work, but matches how the Map and Words pages are built and keeps the prototype's quality. |
| B | Embed the prototype HTML in an iframe fed by the endpoint. | Fast, but not accessible, not themed, no router state, one more place for CSS to drift; rejected. |
| C | A much smaller country-bubble map of our own. | Quick, but discards the atlas the analysis project delivered and the hex idea the curator wants; rejected. |

## Design

### Backend

- `backend/data/world_hex_atlas.json` is committed as delivered (Natural Earth 110m outlines, `countryNameToId` aliases, `islandGroups`, hex cells; no catalogue text). `services/worldAtlas.js` loads it once and exports: country records, `resolveCountry(name)` → numeric id or null (case and diacritics folded; atlas aliases such as `USA` and `UK` accepted; also any atlas country's own name, so Venezuela resolves; `International` and unknown names → null), and the hex packs.
- `services/world.js` `getWorldPayload(db, opts)` (60 s cache, shared in-flight build, last good copy on a failed rebuild, like `dataset.js`). It builds on `dataset.getDataset` (so lyric and audio gating stays in one place) and adds one query: each live song's artist ids in credit order, and each of those artists' `country` (live songs only, `status='included' AND published=true`). Payload: `{ meta, geo: {countries (id, iso3, name, region, lon, lat, polys)}, cartograms: {songs, artists}, artists: [{id, n, c}], songs: [{id, t, a, y, g, ha, hl, bpm, lufs, avoc, tone, aids, cs}], labels }`.
  `meta`: `totalSongs, mappedSongs, unmappedSongs, totalArtists, mappedArtists, unmappedArtists, countryCount, yearRange, placedByCountry`. A song's `cs` is the set of countries of its credited artists.
- **Stance gate.** `getWorldPayload(db, {stance})` defaults to false. Only when true does the query select `a.vegan_stance` and the payload carry `artists[].st` and `labels.stances`. Today it is false, so the live web role is never asked for a hidden column. Publishing stance later = decide the public wording, take `vegan_stance` out of `HIDDEN_COLUMNS`, re-run the web-role SQL and pass `stance: true` from the route. Scenes follow the same shape once they have confirmed storage (`sc`).
- `GET /api/analytics/world` in `routes/analytics.js`, fixed error reply, no `error.message`. `services/world.js` and `worldAtlas.js` are added to `lyrics_privacy.test.js`'s scanned list; they never name `artist_enrichment_*`, `song_lyrics`, `translation`, `song_audio_transcripts`, `audio_samples`.
- The web role already reads `artists.country`; no new table, so `dataBoundary.js` needs no change.

### Hex honesty

The atlas was baked on 13 December from the analysis project's own counts (1 hex = 1 item). Live counts will differ while countries are being confirmed. Rule: each country's items fill its baked hexes in order (active filter matches first); hexes with no item show as empty room; items beyond the hexes are not drawn and the caption says "N songs not drawn (the atlas has no room)"; a country with songs but no hexes (for example Fiji; Venezuela does have 7) is named under the map and listed in the Table view. When the curator has finished confirming, the analysis project re-exports the atlas from the final data and the new JSON replaces the file; nothing in the code changes. This is recorded as a launch-checklist item.

### Frontend (`frontend/src/components/explore/world/`)

- `worldGeo.js` (pure, node-tested): Equal Earth projection, orthographic globe vectors, dateline ring split, hex axial↔pixel maths, point-in-ring.
- `worldModel.js` (pure, node-tested): aggregation per country and year window (songs, artists, category counts, median BPM and LUFS), layer categories and colours, filters (year range, solo category), country insights (songs per artist; a category stands out at lift ≥ 1.35 and ≥ 5 songs, the Punchcard's rule; concentration), the item list per hex country, the Finder search, the Table rows.
- `worldRenderer.js`: the prototype's drawing code (globe, Equal Earth, the unfurl morph, ring donuts, heat surfaces, hex tiles, labels, hit-testing) in one class with `draw(state, data, size)` and `pick(x, y)`; imperative like `useWordsCanvas`; no DOM outside its canvas.
- `ExploreWorld.jsx` plus small parts (`WorldHud`, `WorldDock`, `WorldLegend`, `YearRange`, `CountryDrawer`, `WorldFinder`, `WorldTable`): React for everything that is text or a control. Drawer is a modal dialog (reuse `SongDrawer` behaviour: focus moves in, Escape closes, `inert` while closed); song rows link to `/song/:id` with `state={{ fromLabel: 'Back to World' }}` and carry a `songList` for Previous/Next; Browse link per country is not offered (no country filter in Browse).
- URL (`utils/worldUrlState.js`, pure, `replace` writes, invalid values fall back): `view` (geo|hex), `proj` (globe|flat), `metric` (songs|artists), `layer`, `heat`, `c` (selected country), `y0`, `y1`, `solo`.
- Phone: below 560 px the dock becomes a "Layers" panel opened from the HUD, the drawer is full height, the Table view is offered first-class. Keyboard: Finder (`/`), Escape, arrows move the selection through countries in the Table view; the canvas is `aria-hidden` apart from a labelled region that points to the Table view.
- Landing: `exploreOptions.js` World entry gets `to: '/explore/world'`, `soon: false`, an honest hint; a screenshot card image is added later in the item; `ExplorePage` route `world`; `pageTitles`; nav highlight comes from `optionForPath`.

### Data truths to surface, not hide

- Coverage line from `meta` (placed songs/artists, countries). Countries are named exactly as `artists.country`; the one stray `USA` spelling resolves to United States and is also fixed in the artist's Basics by the curator.
- `International` artists are never drawn and are counted as not placed.

## Constraints

- Public-route rules (`parseId` not needed: no ids in the request), live-song gate, no `details: error.message`.
- 650-song dataset untouched: this item is read-only on every table.
- Tokens only for colours (`--bg-*`, `--text-*`, `--accent-*`); category palette comes from the prototype's validated dark palette, reconciled with the Explore `--explore-cat-*` / story colours where they already exist.
- No new frontend dependency.

## What is left to the builder (my calls)

- The renderer is ported by copying the prototype's drawing functions and removing their globals (`DATA`, `document.getElementById`); behaviour is checked in Chrome against the prototype with the same data shape.
- Where the prototype computes aggregates in the render loop, the same results are produced by `worldModel.js` and the renderer only reads them.
- Heat surfaces: Off, Tempo (median BPM of audio-analysed songs, country needs ≥ 10 such songs), Loudness (same), Count. "% Vegan" is dropped until stance is published.
- Sparkline and range: one `<input type="range">` pair for keyboard access, with the sparkline drawn in SVG.
- Fewer than 10 songs in a country: no insight sentences, only counts.
- Testing: sentinel `ZZZWLD` for the backend test; a Chrome smoke at 1280 px and in a real narrow iframe; axe sweep recorded in `docs/ACCESSIBILITY_CHECK.md` (a sweep, not a review; "Last reviewed" date unchanged).

## Regular requirement: the atlas is refreshed by the analysis pipeline

The hex atlas depends on how many songs and artists each country has, so **it is not a one-off**. It must be re-exported by the analysis pipeline whenever the catalogue changes enough to move a country's counts: songs added, rejected or published, an artist's country confirmed or changed, a merge. Mechanics:

- The pipeline's export step writes `world_hex_atlas.json` from the live confirmed data (`artists.country`, live songs) and the curator copies it to `backend/data/` (same hand-off as the other mirrored files, such as `acoustic_codebook.json`).
- `world.atlasDrift(payload)` and `node backend/scripts/checkWorldAtlas.js` list every country whose live count differs from the hexes the atlas holds (per mode), plus countries with songs and no hexes. The payload meta carries `atlasGenerated` and `atlasDrift` (number of countries out of step) so a drifting atlas is visible, never silent.
- A request document for the analysis project, `docs/ANALYSIS_PIPELINE_WORLD_ATLAS_REQUEST.md`, states the requirement; `docs/PUBLISH_SNAPSHOT.md` and the End-Session routine in `docs/PROJECT_STATE.md` get a line "run checkWorldAtlas; if drift, ask for a re-export" before a publish.

## Launch checklist additions

1. Finish confirming countries (Review countries; fix the `USA` artist).
2. Ask the analysis project to re-export `world_hex_atlas.json` from the final data and replace the file (and keep doing so as in the regular requirement above).
3. Decide whether to publish stance (then the stance layer appears).
