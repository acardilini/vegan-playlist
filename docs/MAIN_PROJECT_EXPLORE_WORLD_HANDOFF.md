# Main-Project Handoff Specification: `Explore › World` (Globe / Equal Earth + Gastner–Newman World Hex Atlas)

> **Status:** Production World Hex Atlas pipeline (`src/core/build_world_hex_atlas.py`) & approved v7 interactive prototype ready (`2026-12-13`)
> **Analysis Repo:** `c:\Users\Owner\.gemini\antigravity\scratch\vegan-playlist-analysis`
> **Reference Template (in this repo):** [`docs/explore_world_template.html`](./explore_world_template.html) (data-free `__WORLD_DATA__` HTML/CSS/Canvas reference mirrored from `vegan-playlist-analysis/docs/explore_world_template.html`; keep live sketchbook previews in `scratch/` out of this repo)
> **Target Route & Tab:** `/explore/world` — geographic tab alongside `Map` (`/explore`), `Data` (`/explore/data`), and `Words` (`/explore/words`) inside [`frontend/src/pages/ExplorePage.jsx`](../frontend/src/pages/ExplorePage.jsx) and [`frontend/src/App.jsx`](../frontend/src/App.jsx)

---

## 1. Overview & Locked v7 Design Decisions

`Explore › World` lets visitors explore the global geography of **The Vegan Playlist** across `43` active artist countries (`1,324 / 1,347` mapped published songs, `624 / 643` mapped published artists, `1967–2026`) and `110+` zero-song context nations without losing geographic legibility.

### Locked UI & Cartographic Decisions (User-Approved)
1. **Streamlined 2-Mode Architecture:**
   - **`1 · Globe / Map` (`view = 'geo'`):** Smooth **3D Globe ↔ Equal Earth Flat Map** unfurl morph (`1550ms` `smootherstep` staged easing — rotating/centering smoothly first before unrolling from sphere to oval, and rolling back smoothly into a tilted sphere in reverse). Renders **Country Metric Heatmaps** (`Off`, `BPM`, `LUFS`, `% Vegan`, `Count`) and flat area-proportional segmented rings (linear count-to-area scaling: `outerR = 4.5 + sqrt(val / maxVal) * maxR`), with zero relief extrusion, zero arcs/marbles/scatter dots.
   - **`2 · World Hex` (`view = 'hex'`):** **Gastner–Newman Fluid-Diffusion Unified World Hex Atlas** (`1 hex = 1 song` or `1 artist` on an aligned pointy-top hex grid):
     - Active countries expand to fit their exact song/artist count while retaining recognizable continental positions & silhouettes.
     - Giant low-count countries (e.g., Russia, Brazil, India, South Africa) preserve a proportional muted land floor (`floor_frac = 0.22`) inside their crisp outer perimeter border alongside their colored item cells.
     - Every zero-song nation renders as muted gray hex tiles with **distinct per-country outer borders** (`hexGhostCountryEdge`) and hover identification (`0 songs in catalogue`).
     - **Strict water channels & island separation:** New Zealand is enforced as **2 separate islands** across Cook Strait (`NZ_islands = 2`), **UK ≠ Ireland**, **Australia ≠ New Zealand**, Mediterranean separation keeps **Europe ≠ Africa**, while **South America** nations connect naturally.
2. **Decluttered Gallery-Grade Single-Row Chrome:**
   - **Single-Row Top HUD:** Brand badge (`Global Atlas`), 2-mode toggle (`1 · Globe / Map` | `2 · World Hex`), contextual `Globe` | `Flat` projection toggle (hidden in World Hex), Keyboard Finder pill, `Songs` | `Artists` metric toggle, **`Explore ▾`** popover (Regions + 5 curated Story Lenses), and **`⚙`** popover (Theme: `Dark Atlas` / `Parchment`, Motion: `Alive` / `Calm`, contextual `Auto-Spin` / `Reset View`, and `Unmapped` dossier).
   - **Slim Collapsible Left Dock (`226px`, `#leftDock`):** Compact **Color By** chips (`Genre`, `Vocals` [7 official V2.1 styles], `Tone`, `Stance`, `Languages`), interactive **Legend** (hover spotlights matching slices/hexes across the entire Earth; click solos), contextual **Surface Heatmap** (hidden in World Hex), **Subculture Scene** rings (`Straight Edge`, `Anarcho-Punk`, `Hardline`), and `‹` collapse toggle (`Filters ›` restore pill) that shifts the canvas center cleanly.
3. **Timeline Histogram Sparkline + Dual-Handle Year Scrubber (`1967 — 2026`):**
   - Yearly SVG sparkline directly behind the `Start`–`End` handles, live-tinted by solo/hovered Legend categories (`fill-opacity: 0.86` inside `[yearStart, yearEnd]`, `0.18` outside) + era quick chips + time animation playback (`▶`).
4. **Full Keyboard & `Tab` Autocomplete Song/Artist Finder (`/`):**
   - Press `/` anywhere to focus search; `ArrowUp` / `ArrowDown` steps through matches; **`Tab`** completes the predicted title (and locates on a second `Tab` or `Enter`).
   - Selecting any song/artist auto-expands conflicting year/category filters, flies to that country in Globe/Equal Earth/World Hex, pins the item in the Country Dossier, and pulses an expanding ring (`locatePulse`) over that exact hex or country ring.
5. **Musicology Insights, Concentration Context & Side-by-Side Comparison:**
   - Country Dossier displays `Songs / artist` ratio, highest category lift (`≥ 1.35×` global share), and concentration notes (`Single-artist` / `Concentrated catalogue`) so spikes like Peru (`30` songs, `1` artist) read accurately alongside broad scenes like Spain (`15` songs, `15` artists).
   - **Compare Mode (`Compare` button or `Shift+Click` any second active country):** Widens the dossier to `560px`, highlights Country B on the map in blue (`#52ade6`), and shows side-by-side KPIs, stacked `layer` bars, and decade activity bars (`1970s–2020s`).

---

## 2. Mirrored Static Atlas JSON (`backend/data/world_hex_atlas.json`) & Auto-Sync

All heavy fluid-diffusion geometry and pointy-top hex coordinates are precomputed offline in Python ([`src/core/build_world_hex_atlas.py`](file:///C:/Users/Owner/.gemini/antigravity/scratch/vegan-playlist-analysis/src/core/build_world_hex_atlas.py)) and automatically refreshed on `project_and_export.py` runs (unless `--skip-world-atlas` is passed).

### 2.1 Mirrored Single-Source Data Files in This Repo
- [`backend/data/world_hex_atlas.json`](../backend/data/world_hex_atlas.json) (`version: "1.0"`, `~198 KB`) — **automatically mirrored verbatim** from `vegan-playlist-analysis/data/world_hex_atlas.json`. Contains **ONLY** Natural Earth 110m simplified polygons, country display overrides/centroids, canonical `countryNameToId` / `islandGroups` maps, summary counts, and precomputed `hex_atlas.songs` & `hex_atlas.artists` coordinate grids. **Zero** song titles, artist names, lyrics, transcripts, or catalogue arrays appear inside this file.
- [`backend/data/acoustic_codebook.json`](../backend/data/acoustic_codebook.json) — governs the 7 official `vocal_style` codes & labels (`HARSH_SCREAMED_GROWL`, `RAW_SHOUTED`, `GANG_CHANT`, `CLEAN_MELODIC`, `RAP_TOASTING`, `SPOKEN_WORD`, `INSTRUMENTAL`).

### 2.2 Static Atlas Schema (`backend/data/world_hex_atlas.json`)
```json
{
  "version": "1.0",
  "generated_at": "2026-12-13T00:59:52+00:00",
  "meta": {
    "countryCount": 43,
    "mappedSongs": 1324,
    "totalPublishedSongs": 1347,
    "mappedArtists": 624,
    "totalPublishedArtists": 643,
    "unmappedArtists": 19,
    "countryNameToId": { "USA": "840", "GBR": "826", "...": "..." },
    "islandGroups": { "826": "UK", "372": "IE", "036": "AU", "554": "NZ" }
  },
  "geo": {
    "countries": [
      { "id": "840", "iso3": "USA", "name": "United States", "region": "Americas", "lon": -98.5, "lat": 39.8, "polys": [[[-90.0, 42.0], "..."]] }
    ]
  },
  "hex_atlas": {
    "songs": {
      "scale": 38.85,
      "nzIslands": 2,
      "active": {
        "840": { "hexes": [[q, r], "..."], "itemCount": 478, "center": [cx, cy], "anchor": [ax, ay] }
      },
      "ghosts": { "156": [[q, r], "..."] }
    },
    "artists": { "scale": 27.318, "nzIslands": 2, "active": {}, "ghosts": {} }
  }
}
```

### 2.3 Graceful Handling When Live DB Counts Grow Between Atlas Rebuilds
`backend/data/world_hex_atlas.json` is rebuilt automatically whenever `project_and_export.py` runs. If a new published song is added via the admin UI *before* the next atlas rebuild:
- **Globe & Equal Earth (`view = 'geo'`):** Read 100% from the live PostgreSQL query and update immediately with zero lag.
- **World Hex (`view = 'hex'`):** The frontend renders up to `info.hexes.length` slots cleanly (`for (let i = 0; i < info.hexes.length; i++)`) — it never crashes if live count exceeds `info.hexes.length` by 1–2 tracks before the next rebuild, while `renderDrawer()` still lists 100% of live DB songs & artists for every country. Re-running `python src/core/build_world_hex_atlas.py` (or `project_and_export.py`) re-balances the hex atlas to exact 1:1 capacity.

---

## 3. Privacy & `lyrics_privacy.test.js` Compliance

**CRITICAL:** `backend/test/lyrics_privacy.test.js` statically scans public route/service source files for forbidden substrings:
- `song_lyrics`
- `translation` (anywhere — including comments or variable names)
- `song_audio_transcripts`
- `audio_samples`

**Required Rules in `backend/services/world.js` and `backend/routes/analytics.js`:**
1. **Never** join or mention `song_lyrics`, `song_audio_transcripts`, `audio_samples`, `sonic_evidence`, `lyric_summary`, or `sample_details`.
2. **Never** expose private `artist_enrichment_proposals` text (`proposed_bio`, `proposed_vegan_notes`, `proposed_members`, `raw_sources`) or visitor submission notes (`submission_reason`). Only read public-safe `artists.country` (falling back to `aep.proposed_country`), `aep.artist_vegan_stance`, and `aep.scene_tags`.
3. Reuse `${analysis.LATEST_ANALYSIS}` (selecting strictly `sla.lyrical_tone` and `sla.detected_languages`) to determine `has_lyric = (lla.song_id IS NOT NULL)` without touching `song_lyrics` directly.
4. Register `'services/world.js'` inside `backend/test/lyrics_privacy.test.js` alongside `'services/words.js'` and `'services/dataset.js'`.

---

## 4. Backend Implementation (`GET /api/analytics/world`)

Mirror the `GET /api/analytics/dataset` & `GET /api/analytics/words` architecture: `CACHE_MS = 60 * 1000`, `buildWorldPayload(db)`, `getWorldPayload(db)`, `_clearCache()`.

### 4.1 Static Atlas Loader (`backend/services/worldAtlas.js`)
Load `backend/data/world_hex_atlas.json`, `backend/data/acoustic_codebook.json`, `backend/data/master_metadata_codebook.json`, and `backend/data/genre_hierarchy.json` once cleanly at startup:
- Build `countryNameToId` (`Map`, lowercased keys + explicit `meta.countryNameToId`).
- Extract `tones` (`master_metadata_codebook.json` → `lyrical_tone.codes`) and `vocals` (`acoustic_codebook.json` → `dimensions.vocal_style.codes`, yielding the exact 7 official styles).

### 4.2 PostgreSQL Queries (`backend/services/world.js`)

**Query 1 — Published Artists & Country Resolution:**
```sql
SELECT a.id,
       a.name,
       COALESCE(NULLIF(btrim(a.country), ''), aep.proposed_country) AS raw_country,
       COALESCE(aep.artist_vegan_stance, 'UNKNOWN') AS stance,
       COALESCE(aep.scene_tags, ARRAY[]::text[]) AS scene_tags,
       NULLIF(btrim((a.genres)[1]), '') AS primary_genre
FROM artists a
LEFT JOIN artist_enrichment_proposals aep ON aep.artist_id = a.id
WHERE a.id IN (
    SELECT DISTINCT sa.artist_id
    FROM song_artists sa
    JOIN songs s ON s.id = sa.song_id
    WHERE s.status = 'included' AND s.published = true
)
ORDER BY a.id ASC;
```

**Query 2 — Published Included Songs (Zero Lyric/Transcript Columns):**
```sql
WITH song_artist_ids AS (
    SELECT sa.song_id,
           ARRAY_AGG(sa.artist_id ORDER BY sa.id) AS artist_ids
    FROM song_artists sa
    JOIN songs s ON s.id = sa.song_id
    WHERE s.status = 'included' AND s.published = true
    GROUP BY sa.song_id
),
primary_artist AS (
    SELECT DISTINCT ON (sa.song_id)
           sa.song_id,
           NULLIF(btrim((a.genres)[1]), '') AS artist_genre
    FROM song_artists sa
    JOIN artists a ON a.id = sa.artist_id
    WHERE array_length(a.genres, 1) > 0
    ORDER BY sa.song_id, sa.id ASC
)
SELECT s.id,
       s.title,
       CASE
           WHEN al.release_date IS NOT NULL AND al.release_date::text ~ '^[0-9]{4}'
           THEN SUBSTRING(al.release_date::text FROM 1 FOR 4)::int
           ELSE NULL
       END AS release_year,
       NULLIF(btrim(s.genre), '') AS song_genre,
       pa.artist_genre,
       (lla.song_id IS NOT NULL) AS has_lyric,
       (la.song_id IS NOT NULL) AS has_audio,
       lla.lyrical_tone,
       lla.detected_languages,
       la.tempo_bpm,
       la.tempo_stability,
       la.loudness_lufs,
       la.vocal_style,
       la.inferred_parent_genre,
       COALESCE(sai.artist_ids, ARRAY[]::int[]) AS artist_ids
FROM songs s
LEFT JOIN albums al ON al.id = s.album_id
LEFT JOIN song_artist_ids sai ON sai.song_id = s.id
LEFT JOIN primary_artist pa ON pa.song_id = s.id
LEFT JOIN ${analysis.LATEST_ANALYSIS} lla ON lla.song_id = s.id
LEFT JOIN ${audioAnalysis.LATEST_AUDIO} la ON la.song_id = s.id
WHERE s.status = 'included' AND s.published = true
ORDER BY s.id ASC;
```

### 4.3 Exact API Response Shape (`GET /api/analytics/world`)
Matches the `DATA` contract consumed directly by [`docs/explore_world_template.html`](./explore_world_template.html):
```json
{
  "meta": {
    "totalSongs": 1347,
    "mappedSongs": 1324,
    "unmappedSongs": 23,
    "totalArtists": 643,
    "mappedArtists": 624,
    "unmappedArtists": 19,
    "countryCount": 43,
    "yearRange": [1967, 2026],
    "atlasVersion": "1.0"
  },
  "geo": { "countries": [ "...from world_hex_atlas.json..." ] },
  "cartograms": {
    "songs": { "fullHex": { "...from world_hex_atlas.json..." } },
    "artists": { "fullHex": { "...from world_hex_atlas.json..." } }
  },
  "artists": [
    { "id": 12, "n": "Propagandhi", "c": "124", "st": "EXPLICIT_VEGAN_BAND", "sc": ["anarcho_punk"] }
  ],
  "songs": [
    {
      "id": 101,
      "t": "Potemkin City Limits",
      "y": 2005,
      "g": "punk",
      "ha": true,
      "hl": true,
      "bpm": 176,
      "lufs": -6.4,
      "vocs": ["RAW_SHOUTED", "CLEAN_MELODIC"],
      "vb": "RAW_SHOUTED",
      "tone": "INDICTMENT",
      "langs": ["English"],
      "aids": [12],
      "cs": ["124"]
    }
  ],
  "labels": {
    "genres": { "punk": "Punk" },
    "tones": { "INDICTMENT": "Indictment" },
    "vocals": { "HARSH_SCREAMED_GROWL": "Harsh / Screamed" },
    "stances": { "EXPLICIT_VEGAN_BAND": "Explicit Vegan Band" },
    "scenes": { "straight_edge": "Straight Edge", "anarcho_punk": "Anarcho-Punk", "hardline": "Hardline" }
  }
}
```
> Note: Mount `router.get('/world', ...)` in `backend/routes/analytics.js` alongside `/dataset` and `/words`. Normalize `detected_languages` with the same canonical helper used in `dataset.js` / `lyric_utils.py`, and treat `tempo_stability === 'UNMETERED'` as `bpm: null`.

---

## 5. Frontend Integration (`/explore/world`) & Recreation Guide

1. **Routing & Tab Navigation:**
   - Add `<NavLink to="/explore/world">World</NavLink>` in [`frontend/src/pages/ExplorePage.jsx`](../frontend/src/pages/ExplorePage.jsx) and `<Route path="world" element={<ExploreWorld />} />` in [`frontend/src/App.jsx`](../frontend/src/App.jsx).
   - Add `fetchWorldDataset()` hitting `GET /api/analytics/world`.
2. **Stage Container Sizing Inside `ExplorePage`:**
   - Measure the stage container via `ResizeObserver` (`min-height: 640px`, `height: calc(100vh - 150px)`) rather than hardcoding `window.innerWidth × window.innerHeight`, keeping HiDPI `<canvas>` (`Math.min(2, devicePixelRatio)`) and HUD/docks scoped to `position: relative` container bounds.
3. **Preserve Core Engine Modules From [`docs/explore_world_template.html`](./explore_world_template.html):**
   - `frontend/src/utils/worldGeo.js`: `eeNorm`, `projectEqualEarth`, `projectGlobeVec`, `panForEE`, `splitRingDateline`, `smootherstep`, `pointInRing`, `pixelToAxial`.
   - `frontend/src/utils/worldModel.js`: `recomputeAggregates`, `assignCountryItemsForCartograms`, `computeCountryInsight`, `STORY_LENSES`, Finder rank/sort helpers.
   - `frontend/src/components/explore/ExploreWorld.jsx`: HiDPI Canvas `requestAnimationFrame` loop (`drawGlobe`, `drawEqualEarth`, `drawGeoMorph`, `drawWorldHex`), Finder keyboard controller (`/`, `ArrowUp`, `ArrowDown`, `Tab`, `Enter`, `Escape`), collapsible `#leftDock`, Sparkline scrubber, and Country Dossier / Compare Mode drawer.
4. **Song Click-Through & Back Restoration (`/song/:songId`):**
   - Replace bare `<a href="/song/${s.id}">` from the standalone template with React Router `<Link to={`/song/${s.id}`} state={{ from: `${location.pathname}${location.search}`, fromLabel: 'Back to World' }}>`.
   - Sync compact URL params cleanly with `{ replace: true }`: `view` (`geo`|`hex`), `proj` (`globe`|`flat`), `metric` (`songs`|`artists`), `layer`, `heat`, `c` (selected country ID), `cmp` (compare country ID), `y0`/`y1`, `lens`, `solo`, `scene` — omitting defaults so `/explore/world` stays clean and `← Back to World` restores the exact map state and drawer.
5. **Reduced Motion & Accessibility:**
   - Default `motion` to `'calm'` and skip morph animation (`dur = 0`) when `window.matchMedia('(prefers-reduced-motion: reduce)').matches`.

---

## 6. Verification Checklist Before Merging Main-Project PR

1. **Privacy & Atlas Tests:**
   - `node --test backend/test/lyrics_privacy.test.js` passes with `'services/world.js'` included in the privacy scan list.
   - Unit test for `backend/services/world.js` confirms `0` private fields and exact API schema parity with `docs/explore_world_template.html`.
2. **Production Atlas Check:**
   - `python src/core/build_world_hex_atlas.py --check-only` exits `0` (`nzIslands === 2`, `0` forbidden keys).
3. **Frontend Build & Smoke Check:**
   - `npm run lint` and `npm run build` in `frontend/` exit `0`.
   - Verify **Globe ↔ Equal Earth (`Flat`)** `1550ms` smooth unfurl morph in both directions, **World Hex** 2-island New Zealand + gray country borders, **`/` + `Arrow` + `Tab`** search prediction, Legend hover spotlight, Sparkline timeline scrubbing, Story Lenses, Country Dossier Insights, **`Shift+Click` Country Comparison**, and **`← Back to World`** restoration from `/song/:songId`.
