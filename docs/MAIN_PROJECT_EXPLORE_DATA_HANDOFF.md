# Explore › Data Redesign Handoff: 6-Card Landing Gallery + 6 Live-DB Visual Lenses (`vegan-playlist`)

> **Reference Template (Data-Free):** Open **`docs/explore_data_sketchbook_template.html`** in this same `docs/` folder for the complete, curator-approved CSS, layout, miniature preview SVGs, interactive lens geometry, radial leader-line packing, and `950–1,150ms` SVG transitions. That template has `const DATA = __SKETCHBOOK_DATA__;` and contains **zero** embedded song data or private text.

> **Live Database Guarantee:** All 6 landing card previews and all 6 interactive visualizations MUST read directly from the existing live PostgreSQL endpoint **`GET /api/analytics/dataset`** (`backend/services/dataset.js`). Never commit static JSON snapshots or hardcoded counts—whenever songs, lyric codings, or audio analyses are added or updated in PostgreSQL, every card preview and chart updates automatically.

> **Privacy & Legacy Audio Invariants (Enforced by `backend/test/lyrics_privacy.test.js` & `backend/test/legacyAudio.test.js`):**
> 1. `backend/services/dataset.js` MUST NEVER reference `song_lyrics`, `translation`, `song_audio_transcripts`, or `audio_samples`, and MUST NEVER return `evidence`, `lyric_summary`, `sonic_evidence`, or `sample_details`.
> 2. Read lyric fields strictly through `analysis.LATEST_ANALYSIS` (which gates junk/blank/stale rows via `song_lyric_flags`).
> 3. Read audio fields strictly through `audioAnalysis.LATEST_AUDIO` (`audio_status = 'OK'`). Never read deprecated Spotify audio columns (`s.energy`, `s.danceability`, `s.valence`) or retired `song_lyric_analysis` acoustic columns.

---

## 1. What Changes From the Current `/explore/data`

The current `/explore/data` redirects to `/explore/data/over-time` and renders two stacked charts per tab (`OverTimeTab.jsx`, `ArgumentsTab.jsx`) with auto-generated prose (`insightSentences`, `strongestSentence`) and a forced global `DataFilterBar`.

This redesign replaces that with the curator-approved **question-first architecture**:
1. **Default Landing Page (`/explore/data`):** A calm **6-card editorial gallery** (`3 × 2` on desktop, `2 × 3` on tablet, `1` column on mobile). Each card renders a **live-data miniature SVG preview** of its chart, a coverage eyebrow, a plain-English question title, a 1-line subtitle, and an `Open view →` affordance.
2. **One Question, One Spacious View:** Clicking a card opens that single full-width view with a compact top bar (`← All views` back to `/explore/data`, plus 6 quick-switch pills across the views) and only the controls tailored to that question. Remove the old forced global `DataFilterBar` and remove all canned auto-generated prose between charts.
3. **Interactive Song Drawer + Browse Deep Links:** Clicking any dot, bubble, ribbon, era, voice, or arc opens a slide-over **Matching Songs Drawer** listing matching live songs (each linking to `/song/:songId`) plus a **"Browse matching songs ↗"** `<Link>` built with `frontend/src/utils/browseUrlState.js`.

---

## 2. Backend Contract: Expanding `GET /api/analytics/dataset` (`backend/services/dataset.js`)

Keep the single-response `GET /api/analytics/dataset` endpoint (`backend/routes/analytics.js`, 60s TTL cache + `_clearCache()`). Expand `buildDataset(db)` using existing services (`analysis`, `audioAnalysis`, `metadataCodebook`, `acousticCodebook`, `genres`) so every new field stays in lockstep with live PostgreSQL:

### 2.1 SQL `SELECT` Additions
In `backend/services/dataset.js`:
- Keep existing joins (`songs s`, `LEFT JOIN albums al`, `LEFT JOIN ${analysis.LATEST_ANALYSIS} sla`, `LEFT JOIN ${audioAnalysis.LATEST_AUDIO} sau`) and filter `WHERE s.status = 'included' AND s.published = true`.
- **Add from `sau` (`audioAnalysis.LATEST_AUDIO`):**
  - `sau.tempo_bpm`, `sau.tempo_stability`, `sau.loudness_lufs`, `sau.musical_mode`, `sau.sonic_intensity`, `sau.production_texture`, `sau.musical_mood`
  - *(Already selected)* `sau.vocal_style`, `sau.inferred_parent_genre`
- **Add from `sla` (`analysis.LATEST_ANALYSIS`):**
  - `sla.perspective`
  - `sla.topics`
  - *(Already selected)* `sla.lyrical_tone`, `sla.themes`, `sla.advocacy`, `sla.moral_frames`, `sla.emotions`, `sla.target_audience`

### 2.2 Multi-Value Arrays (Remove `[0]` Truncation) & Per-Song Schema
Previously `dataset.js` truncated `frm`, `act`, `emo`, and `avoc` to their first valid element (`[0] || null`). Update them to emit **full validated, deduplicated code arrays** (matching `thm` and `tgt`):
- `act`: `validCodes(row.advocacy, 'advocacy')`
- `frm`: `validCodes(row.moral_frames, 'moral_frames')`
- `tgt`: `validCodes(row.topics, 'topics')`
- `thm`: `validCodes(row.themes, 'themes')`
- `emo`: deduped `codebook.cleanSelection('emotions', row.emotions)`
- `avoc`: deduped `acoustic.cleanSelection('vocal_style', row.vocal_style)`
- `amood`: deduped `acoustic.cleanSelection('musical_mood', row.musical_mood)`
- Single scalars:
  - `persp`: `codebook.cleanSelection('perspective', row.perspective)[0] || null`
  - `tone`: `codebook.cleanSelection('lyrical_tone', row.lyrical_tone)[0] || null`
  - `aud`: `codebook.cleanSelection('target_audience', row.target_audience)[0] || null`
  - `aint`: `acoustic.cleanSelection('sonic_intensity', row.sonic_intensity)[0] || null`
  - `atex`: `acoustic.cleanSelection('production_texture', row.production_texture)[0] || null`
- Objective MIR:
  - `bpm`: `row.has_audio && row.tempo_bpm != null && row.tempo_stability !== 'UNMETERED' ? Math.round(Number(row.tempo_bpm)) : null`
  - `lufs`: `row.has_audio && row.loudness_lufs != null ? Math.round(Number(row.loudness_lufs) * 100) / 100 : null`
  - `mode`: `row.has_audio && (row.musical_mode === 'major' || row.musical_mode === 'minor') ? row.musical_mode : null`

```ts
// Slim public-safe song object emitted in GET /api/analytics/dataset
{
  id: number,
  t: string,          // songs.title
  a: string,          // comma-joined artists
  y: number | null,   // release year
  g: string | null,   // getParentGenre(catalogue_genre) || getParentGenre(audio_genre) || null
  ha: boolean,        // has OK audio analysis
  hl: boolean,        // has visible non-junk lyric analysis
  bpm: number | null, // null when UNMETERED
  lufs: number | null,
  mode: 'major' | 'minor' | null,
  aint: string | null,
  atex: string | null,
  amood: string[],
  avoc: string[],
  persp: string | null,
  tone: string | null,
  aud: string | null,
  emo: string[],
  thm: string[],
  tgt: string[],
  act: string[],
  frm: string[],
}
```

### 2.3 Payload `meta` & `labels`
Compute dynamically on each `buildDataset(db)` run:
- `meta`:
  - `total`: `songs.length`
  - `audio`: `songs.filter(s => s.ha).length`
  - `lyric`: `songs.filter(s => s.hl).length`
  - `both`: `songs.filter(s => s.ha && s.hl).length`
  - `years`: `[minYear, maxYear]` over non-null `s.y` (fallback `[null, null]`)
- `labels` (built strictly from `genres`, `codebook`, `acoustic`, and `analysis.SUBDIM` / `analysis.label` — zero emoji `short_tag`s):
  - `genres`: `{ [g]: titleCase(g) }`
  - `persp`, `tone`, `emo`, `aud`: maps of `{ [code]: codebook.codeLabel(dim, code) }` for all valid non-suppressed codes present or in codebook
  - `thm`, `tgt`, `act`, `frm`: maps of `{ [code]: analysis.label(col, code) }`
  - `thm_group`: `{ [themeId]: analysis.SUBDIM.themes.get(themeId)?.sub_dimension || 'other' }` (used to group Theme Arcs by taxonomy family)
  - `target_groups`: `{ [topicId]: { sub_dimension, group } }` from `analysis.SUBDIM.topics` (used to separate **Named Animals** [`farmed_domesticated`, `wild_marine`] from **Industries** [`exploitative_industries`] and group them into Farmed / Companion & Lab / Wild & Marine vs. Farming & Slaughter / Lab Testing / Fashion, Hunting & Captivity)
  - `amood`, `aint`, `atex`, `avoc`: maps of `{ [code]: acoustic.codeLabel(dim, code) }`

> **Privacy Check:** Confirm `dataset.js` does not contain the words `song_lyrics`, `translation`, `song_audio_transcripts`, or `audio_samples` anywhere (including comments!) because `backend/test/lyrics_privacy.test.js` runs a substring check over `services/dataset.js`.

---

## 3. Routes & Frontend Architecture (`frontend/src/`)

### 3.1 Routing (`App.jsx` & `DataPage.jsx`)
Update `/explore/data` routes in `frontend/src/App.jsx` so `/explore/data` lands directly on the 6-card gallery and each visual lens has a clean bookmarkable route:

- `/explore/data` (`index`) → **DataLanding** (6-card gallery)
- `/explore/data/sound` → **SoundLens** (Lens 1: Sound Shape Beeswarm)
- `/explore/data/over-time` → **OverTimeLens** (Lens 2: Bump Chart + Scrubber + Streamgraph)
- `/explore/data/punchcard` → **PunchcardLens** (Lens 3: Sound × Message Punchcard + Build Your Own)
- `/explore/data/animals` → **AnimalsLens** (Lens 4: Song-Dot-Packed Animal & Industry Bubbles)
- `/explore/data/voices` → **VoicesLens** (Lens 5: Holding the Mic Fingerprints)
- `/explore/data/themes` → **ThemesLens** (Lens 6: Theme & Moral Argument Arcs)
- Legacy redirects to preserve old links:
  - `/explore/data/arguments` → `<Navigate to="/explore/data/punchcard" replace />`
  - `/explore/data/stories` and `/explore/data/stories/:slug` → keep existing redirects to `/explore/stories`
  - `/dashboard` → keep existing redirect to `/explore/data`

Inside `DataPage.jsx`:
- Fetch `/api/analytics/dataset` once via `useDataset()` and pass `{ data, songs, labels, meta }` down via `<Outlet context={...} />`.
- When on `/explore/data` (landing index), hide the pill navigation bar and render the `3 × 2` card grid directly on `--bg-canvas`.
- When on any of the 6 detail routes, show a slim navigation strip with `← All views` linking back to `/explore/data` plus the 6 quick-switch links (`Sound Shape`, `Over Time`, `Punchcard`, `Animals & Industries`, `Holding the Mic`, `Theme Arcs`).

### 3.2 Pure Logic Modules (`node --test` Covered)
Mirror `ExploreMap`'s pattern by keeping aggregation, circle-packing, radial label placement, and lift calculations in pure DOM-free JS modules under `frontend/src/components/explore/data/`:
- `beeswarmModel.js`: lane building (`genre` top 7 / `vocal_style` 6 codes, `>= 10` floor), deterministic collision-resolved `(x, y)` placement, median computation.
- `overTimeModel.js`: `5-year` era streamgraph series (`<=1979`, `1980–84`, ..., `2025–26` — dynamic upper bound from `meta.years[1]`) + `decade` Bump rankings (`MIN_POINT_N = 10`), supporting `Genres`, `Voices`, `Attitudes` and `Flowing stream` vs `100% Share`.
- `punchcardModel.js`: 4 presets (`Voice × Attitude`, `Genre × Attitude`, `Mood × Attitude`, `Decade × Action`) + open-ended `Build your own` over 12 dimensions, row %, count, and distinctiveness (`lift >= 1.35 && count >= 5`).
- `animalsModel.js`: `Named animals` vs `Industries` grouping (`>= 3` songs), deterministic cluster circle-packing (`minD = a.r + b.r + (sameGroup ? 8 : 56)`), Vogel/Fibonacci spiral song dot coordinates `(dx, dy)` sorting highlighted songs to the inner core, and radial leader-line AABB collision avoidance.
- `voicesModel.js`: 6 primary perspectives + 2 small niche cohorts across `Emotions`, `Vocal delivery`, and `Genres` columns, median `BPM` / `LUFS`, and canonical example songs.
- `themesModel.js`: `Themes` (grouped by `thm_group`) and `Moral frames` (`n >= 15`), solo counts, `Strongest pairings` (`count >= 6 && lift >= 1.25`) vs `Most frequent` (`count >= 15`), plus all `>= 5`-song edges stored for hover reveal.

---

## 4. Detailed Visual & Interaction Specs for the 6 Views

Use `docs/explore_data_sketchbook_template.html` as the exact visual/geometry reference alongside the site's native tokens (`colors.css`, `typography.css`, `components.css`):
- **Palette:** `--explore-cat-1..7` (`#464ffc`, `#859b26`, `#fc2a97`, `#c52f15`, `#708ecd`, `#057558`, `#a82cc2`), `--explore-not-coded` (`#898781`), `--tl-grit` (`#e8601f` — Orange highlight / standout), `--tl-pulse` (`#2a9fdc` — Blue baseline / typical).
- **Motion:** Use `requestAnimationFrame` cubic ease-in-out (`1,050ms` Sound Shape, `950ms` Over Time, `1,150ms` Animals & Industries); always respect `window.matchMedia('(prefers-reduced-motion: reduce)').matches` by jumping immediately to `t = 1`.

1. **Landing Page (`/explore/data`):**
   - 6 cards in a `3 × 2` grid (`gap: 20px`), each with a `178px` dark canvas SVG artwork header generated **live from `dataset`** (`buildPreviewSvg`), coverage eyebrow, question headline, 1-line description, and `Open view →`.

2. **Lens 1 — Sound Shape (`/explore/data/sound`):**
   - Controls: `Measure` (`Speed (BPM)` | `Loudness (LUFS)`) and `Group by` (`Genre` | `Vocal style`).
   - Full-width Beeswarm only (no Ridgeline). Every song is an interactive dot with a crisp white vertical median line per lane. Switching controls smoothly glides existing dots, splits secondary vocal occurrences from primary dots, and fades entering/exiting tracks (`1,050ms`).

3. **Lens 2 — Over Time (`/explore/data/over-time`):**
   - **Bump Chart on top** (`1980s`–`2020s+`, ranks `#1–#6` for decades with `>= 10` coded songs), **Shared Era Scrubber** in the middle (slider + live top-3 readout + `View era songs`), and **Streamgraph below** (`5-year` bins, `Flowing stream` | `100% Share`).
   - Controls: `Track` (`Genres` | `Voices` | `Attitudes`), `Stream style`, and clickable legend spotlighting across both charts (`950ms` smooth transitions).

4. **Lens 3 — Punchcard (`/explore/data/punchcard`):**
   - Presets (`Voice × Attitude`, `Genre × Attitude`, `Mood × Attitude`, `Decade × Action`, `Build your own` Row/Col dropdowns) + `Dot size` (`% of row` | `Song count`).
   - **Visual Key bar** above the matrix explaining **Orange dot** (`>= 1.35×` catalogue average & `>= 5` songs) vs. **Blue dot** (typical share) plus 3 size reference circles.

5. **Lens 4 — Animals & Industries (`/explore/data/animals`):**
   - Controls: `Show` (`Named animals` | `Industries`) + `Highlight songs` pills (`None`, `Metal`, `Punk`, `Hip-Hop`, `Folk`, `Indictment`, `Philosophical`, `Satirical`, `Lamentation`, `Mournful mood`, `Upbeat / Playful`).
   - Tightly packed clusters where **every dot = 1 song** arranged in a Vogel spiral. Highlighted songs cluster from the center outward in **Orange**; others dim to muted **Blue**.
   - **Radial leader-line callout labels** placed **outside** the bubble rings (outer bubbles beside their rim; inner bubbles extending a hairline leader line to clear space), dimmed (`0.52` opacity) at rest and brightening to crisp white when hovering the bubble ring, **any song dot inside it**, or its label (or when selected).
   - Dynamic `1,150ms` song-dot flight when toggling `Named animals ↔ Industries` or changing `Highlight songs`, plus a bottom Fingerprint Card for the selected bubble.

6. **Lens 5 — Holding the Mic (`/explore/data/voices`):**
   - 6 primary perspective rows (`Third-Person Critic`, `Activist / Liberator`, `Personal Storyteller`, `Captive Animal`, `Eyewitness`, `Oppressor Persona`) + clickable chips for small niches (`Animal Revolutionary`, `Clinical Analyst`).
   - Toggle dot columns between `Emotions`, `Vocal delivery`, and `Genres` with a **Visual Key bar** (`Orange` `>= 40%` defining trait vs `Blue` `< 40%`, plus `10% / 40% / 80%` dot-size references), median `BPM` / `LUFS`, and clickable example song chips.

7. **Lens 6 — Theme Arcs (`/explore/data/themes`):**
   - Toggle `Themes` vs `Moral arguments` and `Strongest pairings (lift)` (`count >= 6 && lift >= 1.25`) vs `Most frequent` (`count >= 15`).
   - Clear **Arc Key bar** (`Orange` `>= 1.8×` affinity vs `Blue` moderate); hovering any label reveals all genuine `>= 5`-song partners and shows solo-song count in tooltip.

### 4.1 Matching Songs Drawer & Browse Link
- Whenever a user clicks a mark, keep the slide-over Drawer openable with:
  - Song items linking straight to `/song/:songId`.
  - A **"Browse these songs ↗"** `<Link>` built via `browseUrlState.js` (`parent_genres`, `year_from`, `year_to`, `vocal_style`, `musical_mood`, `lyrical_tone`, `perspective`, `emotions`, `themes`, `targets`, `actions`, `moral_frames`, `tempo_from`, `tempo_to`).

---

## 5. Verification Checklist (Main Project)

1. `node --test backend/test/*.test.js` — specifically verify `lyrics_privacy.test.js` (zero forbidden table/column mentions in `dataset.js`) and `legacyAudio.test.js` pass, plus add/update `dataset.test.js` if present.
2. `node --test` on the new pure frontend model modules (`beeswarmModel.js`, `overTimeModel.js`, `punchcardModel.js`, `animalsModel.js`, `voicesModel.js`, `themesModel.js`).
3. `cd frontend && npm run lint && npm run build` with `0` warnings/errors.
4. Live-DB smoke test at `http://localhost:5173/explore/data`:
   - Confirm `/explore/data` opens on the 6-card landing grid with live SVG previews.
   - Exercise every lens, smooth transition, scrubber, leader-line hover, drawer `/song/:id` link, and `browseUrlState` link.
   - Verify mobile responsive stacking and `prefers-reduced-motion` behaviour.
