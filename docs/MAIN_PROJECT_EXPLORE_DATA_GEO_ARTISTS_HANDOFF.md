# Main-Project Handoff Specification: `Explore › Data` — Lenses 07 (Geography) & 08 (Artists)

> **Reference Template (Data-Free):** Open **`docs/explore_data_geo_artists_template.html`** in this same `docs/` folder for the curator-approved HTML/CSS/SVG layout, unified card grammar (`.viz-card` + `.viz-head` + `.viz-legend`), interactive controls, Share-Shift alluvial geometry, staggered beeswarm packing, and Matching Songs Drawer. That template injects via `__DATA_JSON__` and contains **zero** embedded song rows, artist names, or private text.

> **Live Database Guarantee:** Both new lenses MUST read directly from live PostgreSQL (`GET /api/analytics/dataset` or `GET /api/analytics/world`). Never commit static song/artist snapshots or hardcode counts — as published songs, lyric/audio codings, and artist records update in PostgreSQL, both lenses and their landing gallery preview SVGs update automatically.

> **Privacy & Legacy Audio Invariants (Enforced by `backend/test/lyrics_privacy.test.js` & `backend/test/legacyAudio.test.js`):**
> 1. Backend analytics services (`dataset.js`, `world.js`) MUST NEVER reference `song_lyrics`, `translation`, `song_audio_transcripts`, or `audio_samples` anywhere (including SQL, JS identifiers, or comments), and MUST NEVER return `evidence`, `lyric_summary`, `sonic_evidence`, `sample_details`, `proposed_bio`, `proposed_vegan_notes`, `proposed_members`, or `submission_reason`.
> 2. Read lyric fields strictly through `analysis.LATEST_ANALYSIS` (`lla.lyrical_tone`, `lla.detected_languages`) where `(lla.song_id IS NOT NULL)` signals coded lyric availability without touching lyric text.
> 3. Read audio fields strictly through `audioAnalysis.LATEST_AUDIO` (`audio_status = 'OK'`). Never read deprecated Spotify audio columns (`s.energy`, `s.danceability`, `s.valence`) or retired acoustic columns on `song_lyric_analysis`.

---

## 1. Integration Into `/explore/data` (`frontend/src/`)

This package extends [`MAIN_PROJECT_EXPLORE_DATA_HANDOFF.md`](./MAIN_PROJECT_EXPLORE_DATA_HANDOFF.md) by expanding the `/explore/data` question-first gallery from **6 cards → 8 cards** (`4 × 2` on wide desktop, `2 × 4` on tablet, `1` column on mobile):

- **Lens 07 · Geography** (`/explore/data/geography`) — *"Where does this music come from — and how does each place sound?"*
  - Complements the spatial globe/cartogram (`/explore/world`) with ranked statistical breakdowns, breadth-vs.-depth comparisons, and multi-decade international expansion. Includes a subtle cross-link (`<Link to="/explore/world">Open World Atlas ↗</Link>`).
- **Lens 08 · Artists** (`/explore/data/artists`) — *"Who makes this music — and do vegan bands write more of it?"*
  - Quantifies how artist commitment tier (`artist_vegan_stance`) amplifies catalog song credits and unpacks the single-song long tail vs. prolific catalog pillars.

### Navigation & Chrome Updates (`App.jsx` & `DataPage.jsx`)
- Add routes in `frontend/src/App.jsx`:
  - `/explore/data/geography` → **GeographyLens** (Lens 07)
  - `/explore/data/artists` → **ArtistsLens** (Lens 08)
- Inside `DataPage.jsx`:
  - Top bar when viewing a lens: keep `← All views` (back to `/explore/data`) + quick-switch pills across Lenses `01–08`. Do **not** include a redundant `Gallery` pill next to `← All views` (clicking the brand badge or `← All views` returns to `/explore/data`).
  - Keep stage subtitles to a single concise metadata line (e.g., mapped counts & click-to-inspect cue) — zero canned auto-prose paragraphs.

---

## 2. Live PostgreSQL Backend Contract (2 Integration Options)

The template (`docs/explore_data_geo_artists_template.html`) uses the exact field names shared with [`MAIN_PROJECT_EXPLORE_WORLD_HANDOFF.md`](./MAIN_PROJECT_EXPLORE_WORLD_HANDOFF.md). Choose either integration option below:

### Option A (Recommended): Extend `GET /api/analytics/dataset` (`backend/services/dataset.js`)
Extending `buildDataset(db)` keeps `/explore/data` on a **single cached HTTP response** (`60s` TTL + `_clearCache()`) while adding only ~50 KB raw (~12 KB gzipped) overhead for the artist and country lookups:

1. **Country Reference (`geo.countries`):** Load simplified country metadata (`id`, `iso3`, `name`, `region` — **strip `polys` and `hex_atlas`**) once cleanly at startup from [`backend/data/world_hex_atlas.json`](../backend/data/world_hex_atlas.json) via `backend/services/worldAtlas.js`.
2. **Query A1 — Published Artists & Country Resolution (Privacy-Safe):**
   ```sql
   SELECT a.id,
          a.name,
          COALESCE(NULLIF(btrim(a.country), ''), aep.proposed_country) AS raw_country,
          COALESCE(aep.artist_vegan_stance, 'UNKNOWN') AS stance,
          COALESCE(aep.scene_tags, ARRAY[]::text[]) AS scene_tags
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
   Resolve `raw_country` → canonical numeric ISO ID `c: string | null` using `worldAtlas.countryNameToId` and filter `sc` to valid tags (`straight_edge`, `anarcho_punk`, `hardline`). Emit:
   ```ts
   artists: Array<{ id: number; n: string; c: string | null; st: string; sc: string[] }>
   ```
3. **Per-Song Fields Added to Existing `songs` Items:**
   - Join `song_artists` aggregated per `s.id` (`ARRAY_AGG(sa.artist_id ORDER BY sa.id) AS aids`) and emit:
     - `aids`: `number[]` (unique published artist IDs credited on the song)
     - `cs`: `string[]` (unique resolved ISO numeric country IDs derived from `aids` → `artist.c`)
     - *(Existing `dataset.js` fields already cover `id`, `t`, `y`, `g`, `ha`, `hl`, `tone`, `avoc` / `vocs`.)*
4. **`meta` & `labels` Additions:**
   - `meta`: `totalSongs`, `mappedSongs`, `unmappedSongs`, `totalArtists`, `mappedArtists`, `unmappedArtists`, `countryCount`, `yearRange`.
   - `labels.stances` (`EXPLICIT_VEGAN_BAND` → `"Explicit Vegan Band"`, `VEGETARIAN_OR_ANIMAL_RIGHTS` → `"Vegetarian / AR"`, `VEGAN_MEMBERS` → `"Vegan Members"`, `THEMATIC_OR_SINGLE_SONG` → `"Thematic / Single Song"`, `SEARCHED_UNVERIFIED` → `"Searched Unverified"`, `UNKNOWN` → `"Pending / Unknown"`) and `labels.scenes` (`straight_edge` → `"Straight Edge"`, `anarcho_punk` → `"Anarcho-Punk"`, `hardline` → `"Hardline"`).
   - `labels.vocals` (strictly the 7 official `vocal_style` codes from `backend/data/acoustic_codebook.json`), `labels.tones` (`lyrical_tone` from `backend/data/master_metadata_codebook.json`), `labels.genres` (title-cased parent genres).

### Option B: Consume `GET /api/analytics/world` Directly
If `Explore › World` is already deployed at `GET /api/analytics/world`, `GeographyLens` and `ArtistsLens` can consume that endpoint directly without altering `dataset.js` — every key (`meta`, `geo.countries`, `artists`, `songs`, `labels`) matches verbatim (simply ignore `cartograms` and `country.polys`).

### `lyrics_privacy.test.js` Compliance Checklist
- Confirm neither `backend/services/dataset.js` nor `backend/services/world.js` contains the substrings `song_lyrics`, `translation`, `song_audio_transcripts`, or `audio_samples` anywhere (including comments).
- Confirm `proposed_bio`, `proposed_vegan_notes`, `proposed_members`, `raw_sources`, and `submission_reason` are never selected or serialized.
- Verify `node --test backend/test/lyrics_privacy.test.js` passes before merging.

---

## 3. Pure Frontend Logic Modules (`node --test` Covered)

Mirror the rest of `Explore › Data` by isolating pure aggregation, coordinate math, and packing helpers in DOM-free modules under `frontend/src/components/explore/data/`:

- **`geographyModel.js`**
  - `buildCountryStats(songs, artists, countries)`: aggregates per-country `songs`, `artists`, `songCount`, `artistCount`, `ratio` (`songs / artists`), `domGenre`, `vegArtists`, and `vegPct` (`EXPLICIT_VEGAN_BAND` share).
  - `buildCountryProfiles(countryStats, { colorBy, metric, scale })`: slices top 15 countries by `songCount` plus an aggregated tail (`Other (N countries)`), deduplicating multi-country collaborations cleanly and returning category segments (`genre` top 7 + Other, `vocals`, `tone`, `stance`).
  - `computeScatterLayout(countryStats, { scale, width, height, pad })`: projects `artistCount` vs. `songCount` in `log` or `linear` space plus diagonal `songs/artist` guide lines (`1×`, `2×`, `5×`, `15×`).
  - `buildDecadeSpread(songs)`: groups mapped songs with release years by decade (`1960s`–`2020s`) into `us_uk` (`840`, `826`), `other_anglo` (`036`, `124`, `554`, `372`), `non_anglo`, and active `countries.size`.
- **`artistsModel.js`**
  - `buildStanceSummary(artists)`: computes per-stance `artistCount`, `credits`, `artistShare`, `creditShare`, `pp` shift (`(creditShare - artistShare) * 100`), `mean`, and exact `median`.
  - `packBeeswarmLanes(artists, { scale, maxCount, laneHeight, xRange })`: deterministic collision-free `(x, y)` dot placement per `(stance, songCount)` bucket (`sqrt` or `linear` X scale) plus close-x standoff placement (`above` vs. `below`) for top standout labels when `|x₁ - x₂| < 110px`.
  - `buildOutputBuckets(artists)` & `filterTopArtists(artists, { bucket, stance, genre, limit: 30 })`: computes the 4 output cohorts (`1`, `2–4`, `5–9`, `10+`) with per-bucket stance composition percentages and sorted Top 30 leaderboard rows.

---

## 4. Approved Visual & Interaction Specs

Adopt the shared minimal card grammar from `docs/explore_data_geo_artists_template.html` (aligned with the warm dark `oklch` design system / `colors.css`):
- **Unified `.viz-card` Container:** Replace stacked control/legend boxes with a single cohesive card per figure:
  - `.viz-head`: figure title + compact 1-line subtitle on the left; essential `.inline-controls` on the right.
  - `.viz-legend`: clickable solo/filter swatch strip immediately below `.viz-head`, bonded directly above the bars/SVG.
- **No Auto-Prose & Minimal Controls:** Include only the essential interactive toggles per sub-view; surface exact counts, means, medians, and ratios on hover tooltips.

### Lens 07 · Geography (`/explore/data/geography`)
1. **Sub-mode 1 — `Country Profiles`:**
   - Top 15 countries + `Other (N countries)` horizontal stacked bars with `songs/artist` ratio badges (highlighting `≥ 4.0×` compact/single-artist scenes).
   - Header controls: `Color` (`Genre` | `Vocals` | `Tone` | `Stance`), `Metric` (`Songs` | `Artists`), `Scale` (`Volume` | `100% Share`).
   - Clickable inline legend solos categories across all bars; clicking a segment opens the drawer filtered by `country + category`, clicking a row opens all mapped songs for that country (honoring any solo filter).
2. **Sub-mode 2 — `Breadth vs. Depth`:**
   - All active countries plotted by `Unique Artists` (X) vs. `Mapped Songs` (Y), bubble area scaled by `sqrt(songCount)`, with dashed `1×`, `2×`, `5×`, `15×` ratio diagonals and curated non-overlapping priority country labels.
   - Header controls: `Axes` (`Log` | `Linear`) and `Color` (`Dominant Genre` | `% Vegan Bands` | `Region`).
3. **Sub-mode 3 — `Global Spread`:**
   - Stacked decade bars (`US & UK`, `Other Anglosphere (AU, CA, NZ, IE)`, `Non-Anglosphere`) paired with an overlaid `Active Countries` polyline and per-decade country counts.
   - Header controls: `Scale` (`Volume` | `100% Share`); click any decade tier segment to inspect songs from that era/tier.
4. **Header Cross-Link:** Include `<Link to="/explore/world">Open World Atlas ↗</Link>` cleanly in the page chrome.

### Lens 08 · Artists (`/explore/data/artists`)
1. **Sub-mode 1 — `Commitment vs. Output`:**
   - **Top Card (Standalone `.viz-card` above all beeswarm controls) — `Share-Shift: % of Artists → % of Song Credits`:**
     - Clean alluvial ribbon diagram (`leftX = 215`, `rightX = 525`, `colW = 16` inside `940 × 176` viewBox) over all published artists with zero toolbar clutter above it. Displays `% of artists`, `% of song credits`, raw credit totals, and `+pp` / `-pp` amplification shifts. Hovering highlights the band and shows mean/median tooltip; clicking opens all songs by that stance tier.
   - **Bottom Card (Unified `.viz-card`) — `Artist Output Distribution Across Stance Tiers`:**
     - Header controls (essential pair only): `Color` (`Stance` | `Genre` | `Scene`) and `Scale` (`Sqrt` | `Linear`). No redundant separate Scene filter bar (`Color: Scene` + clicking a legend pill solos any scene).
     - Interactive `.viz-legend` directly below `.viz-head` and immediately above the beeswarm SVG, including a `◆ Lane mean` cue.
     - Multi-lane deterministic beeswarm (`1 → maxCount` song credits): per-lane white mean diamond (`◆`) with hover tooltip showing exact `mean` & `median` (no redundant overlapping text next to the diamond, keeping the left lane subtitle clean), and staggered (`above` / `below`) standout artist labels. Clicking any dot opens **Artist Spotlight** in the drawer.
2. **Sub-mode 2 — `Prolific & Long Tail`:**
   - **Top Row:** 4 compact clickable output bucket cards (`1 song`, `2–4 songs`, `5–9 songs`, `10+ songs`) showing `% of artists`, artist count, total song credits, and a horizontal stance composition bar. Clicking a card toggles bucket filtering on the leaderboard below.
   - **Bottom Card (Unified `.viz-card`) — `Top 30 Artists` Leaderboard:**
     - Header displays `Top N Artists (of M matching)`, active `Bucket: X ×` clear pill (when selected), and a single compact `Genre` `<select>`.
     - Directly below `.viz-head`, an inline `.viz-legend` stance swatch strip acts simultaneously as the **color key** (for both bucket bars and leaderboard bars) and as a **1-click stance filter**.
     - Ranked horizontal bars colored by stance with country ISO badges and exact credit counts; clicking any row opens **Artist Spotlight** in the drawer.

### Shared Matching Songs & Artist Drawer
- Slide-over drawer triggered by any country bar/segment/bubble, decade tier, alluvial ribbon, artist dot, or leaderboard row.
- Displays 4 live KPIs (`Songs`, `Artists`, `Countries`, `% Vegan Bands`), live text search filter, song cards linking to `/song/:songId`, clickable stance-coded artist chips (pivoting directly to that artist's catalog), and a **"Browse matching songs ↗"** `<Link>` built via `frontend/src/utils/browseUrlState.js`.

---

## 5. Verified Live Corpus Reference Numbers (`2026-12-13`, Non-Hardcoded Sanity Benchmarks)

Use these live-verified counts only to sanity-check staging queries against PostgreSQL (never hardcode them in UI or API responses):

- **Geographic Coverage:** `1,347` published songs (`1,324` mapped across `43` active countries; `23` unmapped), `643` published artists (`624` mapped; `19` unmapped).
- **Top Countries (Songs / Artists / Ratio):** US `478 / 216` (`2.2×`), UK `316 / 139` (`2.3×`), Australia `74 / 29` (`2.6×`), Germany `69 / 32` (`2.2×`), Canada `58 / 27` (`2.1×`), Sweden `44 / 28` (`1.6×`), Italy `37 / 15` (`2.5×`), New Zealand `32 / 8` (`4.0×`), Peru `30 / 1` (`30.0×` single-artist spotlight), Netherlands `21 / 13`, France `18 / 13`, Portugal `17 / 3` (`5.7×`).
- **Decade International Spread:** `1960s` (`1`), `1970s` (`6`), `1980s` (`41`, `90.2%` Anglosphere), `1990s` (`108`, `86.1%` Anglosphere), `2000s` (`213`, `64.3%` Anglosphere / `35.7%` Non-Anglosphere), `2010s` (`489`, `74.2%` Anglosphere), `2020s` (`466`, `68.2%` Anglosphere / `31.8%` Non-Anglosphere across `35` countries).
- **Artist Output by Stance (`643` published artists):**
  - `EXPLICIT_VEGAN_BAND`: `191` artists (`29.7%`), `707` song credits, mean **`3.70`**, median `2.0`, max `31` (*To The Grave* `31`, *Futuro Vegan Pop* `30`, *Earth Crisis* `28`).
  - `VEGETARIAN_OR_ANIMAL_RIGHTS`: `92` artists, `223` credits, mean **`2.42`**, median `1.0`, max `30`.
  - `VEGAN_MEMBERS`: `65` artists, `123` credits, mean **`1.89`**, median `1.0`, max `7`.
  - `THEMATIC_OR_SINGLE_SONG`: `230` artists (`35.8%`), `303` credits, mean **`1.32`**, median `1.0`, max `11`.
  - `SEARCHED_UNVERIFIED`: `65` artists, `74` credits, mean **`1.14`**, median `1.0`, max `5`.
- **Output Buckets:** `1 song` = `441` (`68.6%`), `2–4 songs` = `137`, `5–9 songs` = `45`, `10+ songs` = `20`.

---

## 6. Main-Project Verification Checklist

1. `node --test backend/test/*.test.js` — confirm `lyrics_privacy.test.js` (zero forbidden substrings in `dataset.js` / `world.js`) and `legacyAudio.test.js` pass cleanly.
2. `node --test` on the new pure frontend models (`geographyModel.js` and `artistsModel.js`) verifying decade splits, ratio calculations, collision-free beeswarm coordinates, standoff label placement, and output bucket filtering.
3. `cd frontend && npm run lint && npm run build` with `0` warnings/errors.
4. Live-DB smoke test in `/explore/data`:
   - Verify `/explore/data` opens cleanly on the 8-card gallery with live SVG previews on cards 07 & 08.
   - Verify Lens 07 (`Country Profiles`, `Breadth vs. Depth`, `Global Spread`, and `Open World Atlas ↗` link) and Lens 08 (`Share-Shift Alluvial` above `Beeswarm`, `Prolific & Long Tail` buckets + clickable stance key leaderboard).
   - Verify drawer drill-downs, `/song/:songId` navigation, `browseUrlState` deep links, and mobile stacking.
