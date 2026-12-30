# Explore › Map: Remove Region Labels Handoff (`vegan-playlist`)

> **Decision (`2026-12-30`):** Remove floating region/section labels from **`Explore › Map`** (both 2D and 3D) and remove the **`Labels`** overlay toggle. Keep `Colour by`, legend spotlighting, hover cards, neighbour `Lines`, and the guided walk as the map's reading tools.
> **Scope:** Code-only cleanup in `vegan-playlist`. **Zero database migrations**, **zero UMAP re-projections**, and **zero copy changes** required in `backend/data/analysis.md` or `frontend/src/utils/exploreOptions.js` (neither mentions map region labels).
> **Privacy:** No lyric, transcript, or private fields involved.

---

## 1. Rationale & Audit Evidence (`2026-12-30`)

Auditing `backend/services/explore.js`, `backend/services/exploreRegions.js`, `frontend/src/components/explore/mapLabels.js`, and `ExploreMap.jsx` against the live `1,065`-song UMAP projections (`dashboard_prototype/vector_space.json`) surfaced four structural issues:

1. **Sound-space vocabulary mismatch:** `explore.js` (`labelItems`) still passes only lyrical `THEME_COLUMNS` + `genre` even when `space.key === 'audio'`. Because acoustic descriptors are never passed, Sound space renders lyrical labels on an acoustic map — e.g. `Vivisection · Punk` (`23%` vivisection), `Human Health & Wellness · Hip-Hop` (`34%`), `Retributive Justice · Metal` (`34%`), and `Care Ethics` (`45%`).
2. **Low purity makes labels misleading:** The `MIN_TERM_SHARE = 0.2` (`20%`) floor lets regions be named after codes that 70–75% of their songs do not carry:
   - **Holistic (`k=8`):** `Ecocentrism · Metal` (`25%`, `36/145`), `Societal Hypocrisy · Punk` (`25%`, `36/143`), `Direct Confrontation · Metal` (`29%`, `47/160`), `Moral Consistency · Pop` (`31%`, `22/71`).
   - **Thematic (`k=8`):** `Vivisection` (`44%`, `63/143`), `Apathy` (`50%`, `68/136`), plus one `92`-song cluster with no distinctive term and no label at all.
3. **Continuous UMAP topology:** Holistic (`k=8` silhouette `0.397`) and Thematic (`972`-song connected continent + `92`-song detached lobe) behave as continuous gradients rather than 8 discrete districts. Two independent Euclidean k-means cuts (`k=8` and `k=24`) impose non-hierarchical Voronoi borders and place one Sound-space centroid in empty space (`4.4×` median 1-NN distance).
4. **Visual friction & unnecessary compute:** Static labels contradict active `Colour by`, `Spotlight`, `Search`, and `Year` filters, pop in/out during 3D orbit, and add 12 k-means runs (`3 spaces × 2 dims × 2 levels`) per `/api/analysis/explore/points` payload build.

Removing the floating labels eliminates all four issues cleanly while keeping `Colour by`, legend spotlighting, hover cards, neighbour lines, and the guided walk intact.

---

## 2. Exact Backend Changes (`vegan-playlist/backend/`)

### Delete Files
- `backend/services/exploreRegions.js`
- `backend/test/exploreRegions.test.js`

### Edit `backend/services/explore.js`
1. Remove the import at line 10:
   ```js
   const { buildTieredLabels } = require('./exploreRegions');
   ```
2. Remove `THEME_COLUMNS` (line 167 — only used by `labelItems`).
3. Remove `labelItems`, `termLabel`, and `labelsFor` (lines 318–351).
4. In `mapPayload` (lines 410–414), remove `labels2d` and `labels3d` from each `spaces` object:
   ```js
   spaces: spaces.map(s => ({
     key: s.key,
     label: s.label,
     description: s.description,
     has3d: !!s.column3d,
   })),
   ```
5. Remove `labelItems` from `module.exports` (line 583).

### Edit `backend/test/explore.test.js`
1. Remove the four label-specific tests:
   - `'cluster labels count each column once, though targets has two colour-by views'` (lines 256–260)
   - `'mapPayload serves labels2d and labels3d per space'` (lines 634–652)
   - `'labels are stable between payload builds'` (lines 654–662)
   - `'labelItems keeps only mapped songs and codebook-known terms'` (lines 664–678)
2. *(Optional)* Inside the existing `'mapPayload assembles spaces, legends, coverage and songs'` test, assert that region label fields are no longer served:
   ```js
   assert.ok(p.spaces.every(s => s.labels2d === undefined && s.labels3d === undefined));
   ```

---

## 3. Exact Frontend Changes (`vegan-playlist/frontend/`)

### Delete Files
- `frontend/src/components/explore/mapLabels.js`
- `frontend/src/components/explore/mapLabels.test.js`

### Edit `frontend/src/components/explore/ExploreMap.jsx`
1. Remove the `mapLabels` import (line 13):
   ```js
   import { labelsAtZoom, placeLabels, truncateLabel } from './mapLabels';
   ```
2. Remove `extentsFor` and `projectPoint` from the `./mapGeometry` import (line 8 — only used by `drawLabels`).
3. Remove `showLabels` (line 125), keeping `showLines`:
   ```js
   const showLabels = deriveFlag(params, 'labels');
   ```
4. In the canvas draw `useEffect` (lines 277–446):
   - Remove `haloColour`, `labelFont`, `labelSet`, `extents`, and `drawLabels()`.
   - Simplify `drawFrame(points)` by removing the `withLabels = true` parameter and the `if (withLabels) drawLabels();` call.
   - Update the tween call (line 438) to call `drawFrame(...)` without the `t >= 1` second argument.
   - Remove `showLabels` and `spaceMeta` from the draw `useEffect` dependency array (`spaceMeta` remains used in JSX for `spaceMeta.description`, not inside the canvas draw effect).
5. Update `<OverlayToggles>` (lines 572–577) to pass only `lines` props:
   ```jsx
   <OverlayToggles
     lines={showLines}
     onLines={(on) => setParam('lines', on ? null : '0')}
   />
   ```

### Edit `frontend/src/components/explore/MapToolbar.jsx`
1. Simplify `OverlayToggles({ lines, onLines })` (lines 51–63) to render only the `Lines` toggle button inside `<div className="seg" role="group" aria-label="Overlays">` (matching the single-button `Drift` pill at lines 40–44):
   ```jsx
   export function OverlayToggles({ lines, onLines }) {
     return (
       <div className="seg" role="group" aria-label="Overlays">
         <button type="button" aria-pressed={lines} onClick={() => onLines(!lines)}>
           Lines
         </button>
       </div>
     );
   }
   ```
2. Update the file header comment (line 3) and `OverlayToggles` comment (line 50) to remove mentions of `Labels`.

### Keep / Minor Tidy
- **`frontend/src/components/explore/exploreUrlState.js`:** Keep `deriveFlag` (still used for `lines`). Existing shared links carrying `?labels=0` or `?labels=1` are ignored harmlessly.
- **`frontend/src/components/explore/exploreUrlState.test.js`:** Update the `deriveFlag` test (lines 206–212) to assert against `'lines'` instead of `'labels'`.
- **`frontend/src/components/explore/mapGeometry.js` / `mapGeometry.test.js`:** Keep intact (`extentsFor` and `projectPoint` remain exported and unit-tested). Optionally update the comment on `placeAt` (line 53) that mentions cluster labels.
- **CSS:** No edits required — `.explore-sidetools` and `.seg` already style single-button pills (e.g. `Drift`).

---

## 4. Verification Checklist

1. **Backend tests:**
   ```bash
   cd backend && npm test
   ```
   Confirm all suites pass (including `explore.test.js` and `lyrics_privacy.test.js`), with `exploreRegions.test.js` removed.
2. **Frontend pure unit tests:**
   ```bash
   node --test frontend/src/components/explore/*.test.js
   ```
   Confirm all suites pass (including `exploreUrlState.test.js` and `mapGeometry.test.js`), with `mapLabels.test.js` removed.
3. **Frontend lint & build:**
   ```bash
   cd frontend && npm run lint && npm run build
   ```
4. **Browser smoke check on `/explore/map`:**
   - Switch between **`Thematic`**, **`Sound`**, and **`Holistic`** in both **2D** and **3D**: confirm no floating text labels appear and space/dimension tweens remain smooth.
   - Confirm only the **`Lines`** overlay toggle appears under the zoom buttons and still toggles neighbour lines when a song is selected.
   - Load a legacy URL such as `/explore/map?labels=0&space=audio` and verify it renders cleanly without errors.

---

## 5. Out-of-Scope Note (Separate Tracked Item)

During the `2026-12-30` audit, we also confirmed that `explore.js` (`mapRows`) still gates all rows on `ELIGIBLE('s')` (lyrics + lyric analysis), which keeps roughly ~230 audio-only songs out of Sound space. That change is already tracked separately in `MAIN_PROJECT_PHASE2_AUDIO_HANDOFF.md` §4.2 and is intentionally kept out of this label-removal PR.
