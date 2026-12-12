# Explore > Data, Phase 5: the Animals & Industries lens (design)

Date: 2026-12-13. Status: draft for curator approval. Launch sequence step 3 (`docs/PROJECT_STATE.md` > Next Tasks). Builds on the approved sketchbook design (`docs/superpowers/specs/2026-12-10-explore-data-sketchbook-design.md`, the "Phase 5" row), the handoff (`docs/MAIN_PROJECT_EXPLORE_DATA_HANDOFF.md`, Lens 4) and the look reference (`docs/explore_data_sketchbook_template.html`, `renderAnimalsLens`). Where this document and the template differ, this document wins (differences listed under "Corrections to the template"). Curator decision 2026-12-13: build the **full version** (packed song-dot bubbles, leader-line labels, the dot flight, the fingerprint card).

## Intent and why

The Data landing has six question cards; three are built. The fourth, **"Which animals and industries do songs talk about?"**, shows what the catalogue sings about. Each bubble is one animal or one industry, and every dot inside it is one song, so a visitor sees both how much a subject is named and which songs name it. A "Show" toggle swaps Named animals and Industries, and "Highlight songs" lights up one genre, attitude or mood inside every bubble so a visitor can see, for example, that metal sings about cows and slaughterhouses while folk sings about dogs.

Live figures (2026-12-13, from `GET /api/analytics/dataset`): 1,013 lyric-coded songs; 874 name at least one target; 345 (34%) name an animal and 619 (61%) an industry. 22 animal and 22 industry bubbles, 21 and 20 of them with at least 3 songs. About 520 dots in Named animals and about 980 in Industries (a song naming several subjects is a dot in each bubble). 16 other target codes (consumer demand, apathy, speciesism, ...) are not animals or industries and stay out, as the server grouping already decides.

## Goals

- A working `/explore/data/animals` lens: three side-by-side clusters of bubbles (animals: Farmed / Companion & Lab / Wild & Marine; industries: Farming & Slaughter / Lab Testing / Fashion, Hunting & Captivity), a dot per song spiralled inside each bubble, labels on leader lines outside the rings, a Highlight pills row, a selected-bubble fingerprint card, a song drawer, a Table view and URL state.
- The roughly 1.15 second **flight** of song dots when switching Show or Highlight: switching Show sends each song's first dot from its old bubble to its new one; switching Highlight glides dots to the new inner core.
- A phone form (a list of bubbles) and the landing card's live miniature; the strip pill.
- Every figure honest: a 3-song floor stated in the caption, dots-versus-songs stated, counts shown instead of percentages for tiny groups.

## Non-goals (deferred)

- Phases 6-7 (Holding the Mic, Theme Arcs, cleanup). No backend, payload or route change. No keyboard-focusable dots (the Table view and the phone list are the keyboard path, as in every lens). No bubble search, no export, no animating the labels.

## Anti-goals

- Typing taxonomy ids in the frontend: group membership comes from the payload's `labels.target_groups` (`{ [code]: { kind, group } }`) and `labels.target_group_names`; the template's id lists are not copied.
- A percentage printed from fewer than 10 songs.
- Any `innerHTML`, any lyric or transcript text, any new network request.
- Counting dots as songs: the caption says how many dots stand for how many songs.

## Constraints

- Frontend only, reading the `DataPage` outlet context `{data, songs, labels, meta}`. Song fields used: `id, t, a, y, g, hl, ha, tone, amood, tgt`; labels used: `tgt, genres, tone, amood, target_groups, target_group_names`. Only songs with `hl` count (a target comes from the lyric coding).
- Reuse the kit: `ChartFrame` (card, Table view, caption, `minChartWidth`, `table.onRow`), `SongDrawer` + `drawerModel.js`, `LensTooltip`, `Toggle`, `lensCommon.js`, `utils/lensUrlState.js` conventions, `labelFor` from `overTimeText.js`, `browseHref` from `utils/browseUrlState.js`, and the dot-flight kit `dotFlight.js` / `useDotFlight.js` (the Sound Shape lens's mechanism: a dot is keyed `${songId}:${occurrence}`, an entering dot starts at that song's `:0` dot in the previous layout, a leaving dot glides to its `:0` dot in the new one; the layout moves by CSS transform transitions, so React does not re-render per frame).
- **Kit change:** `dotDiff` must keep whatever extra fields a dot carries (it currently copies only `id, laneKey, colourIndex, x, y, r` to a leaving dot); the Animals dots need a colour class and a highlight flag to fade out correctly. The change is additive and keeps the Sound Shape lens and its tests unchanged.
- Hand-rolled SVG at the measured width, tokens only (no raw colours; categorical `--explore-cat-*`, highlight `--accent-ember-60`, muted blue from `--explore-cat-1` at reduced opacity); `noInnerHtml.test.js` keeps passing; `prefers-reduced-motion` removes the flight.
- Phone-first: below the width the bubbles need, the lens shows the list form; never sideways scrolling.
- Pure, DOM-free model modules with `node --test` tests.

## Approaches considered

- **A. SVG, reusing the Sound Shape flight kit (chosen).** About 1,000 circles is well inside what the Sound lens already draws (about 2,000). The flight is the same mechanism, so it is proven, and elements give hover, click and the Table fallback for free.
- **B. Canvas for the dots, SVG for rings and labels.** Faster on huge counts but loses per-dot hover and click and needs its own animation loop; unnecessary at this size.
- **C. A per-dot requestAnimationFrame tween like the template.** Works, but re-renders about 1,000 elements per frame in React or needs imperative DOM; the CSS-transition kit does the same flight without it.

## The design (decided parts)

### The model (`animalsModel.js`, pure)

`buildAnimals(songs, labels, { mode, highlight })` returns `{ mode, bubbles, groups, songsIn, dots, ... }`:

- **Eligible songs:** `hl` songs. A bubble is a target code whose group kind matches the mode (`animals` -> kind `animal`, `industries` -> kind `industry`), carrying at least `MIN_BUBBLE = 3` songs; a song counts once per code (duplicates in `tgt` ignored).
- **Groups:** the three groups of the mode, ordered Farmed, Companion, Wild (animals) and Agri, Testing, Other (industries); names from `labels.target_group_names`; a code whose group is not one of the three is left out, never guessed. A group with no bubble over the floor is not drawn.
- **Bubble radius** `R = max(17, sqrt(n / maxN) * 76)` before the layout scale (the template's rule; the largest bubble of the mode is the biggest); **dot radius and spiral:** song k of a bubble sits at `c * sqrt(k)` from the centre at angle `k * 137.508 degrees` (a Vogel spiral) with `c` and the dot radius chosen from `R` and `n` so every dot fits inside the ring. Songs are ordered so **highlighted songs take the inner positions** (stable by song id), then the rest.
- **Highlight options** (`highlightOptions(songs, labels)`): `none` plus the four most common genres, the four most common attitudes and the three most common musical moods among the songs in either mode, as `{ id: 'g:<code>' | 't:<code>' | 'm:<code>', label, test(song) }`, labels from the payload dictionaries (genre `other` excluded). Nothing is hard-coded: a code that stops being common drops out. A mood needs audio (`ha`); the pill's note says so in the Table and caption when a mood is active ("N of the M songs have a measured mood").
- **Counts:** `songsIn` is the number of distinct songs in the mode, `dotsTotal` the number of dots; `matchOf(bubble)` is `{ matched, total }` for the active highlight (null when `none`).
- **Dot keys** are `${songId}:${occurrence}` where occurrence counts that song's dots in bubble order, so the flight between modes works through the existing `dotDiff`.

### The layout (`animalsGeometry.js`, pure)

`layoutAnimals(built, width)`:

- Three cluster centres at 1/6, 3/6 and 5/6 of the width, a scale `s = min(1, width / 1080)` applied to radii, gaps and fonts' reserved space; bubbles relax inside their cluster by the template's rule (pulled to the centre, pushed apart to `a.r + b.r + 8` within a group and `+ 56` between groups, clamped to the canvas margins), **deterministic** (no random source; initial offsets from the code's characters as the template does; fixed iteration count).
- **Labels:** each bubble's label is placed outside its ring beside the rim, or at the end of a short hairline leader line when the rim side is taken; a label box must not overlap a ring, another label or the canvas edge (`boxClear`, axis-aligned boxes; text width estimated at 7 px per character at the design font size, fixed pixel text, not scaled); a label that cannot be placed is shortened (`short` names such as "Fish & Marine") and, as a last resort, left to the tooltip and the Table, never drawn overlapping. Returns `{ height, groups: [{id, x, y}], bubbles: [{code, x, y, r}], dots: [{key, id, bubble, x, y, r, highlighted}], labels: [{code, x, y, anchor, leader}] }`.
- `animalsMinWidth` = the narrowest container at which the layout still fits without overlap (the builder fixes the constant in the browser at 760 / 1024 / 1280 px; below it the list form shows).

### Look and behaviour (`AnimalsLens.jsx`, `AnimalsChart.jsx`)

- Controls: `Show` toggle (Named animals | Industries); `Highlight songs` pill row (`aria-pressed`, one active; `None` = group colours).
- A key above the chart: with no highlight, "1 dot = 1 song, coloured by group"; with a highlight, an orange dot "matches `<label>` (clustered in the centre)" and a muted blue dot "other songs about that subject".
- Chart: group headings in their colour over each cluster; one ring per bubble (selected ring white and thicker); song dots; labels dimmed (about half opacity) at rest and bright when the pointer is over the ring, one of its dots or its label, or when it is selected. Hover over a ring shows `Cows (120 songs)` plus, with a highlight, `Metal: 30 of 120 (25%)` (count only below 10 songs); hover over a dot shows title, artist, year, genre. **Click a ring selects it; click a dot opens that song's page** (`/song/:id`, `state={{ fromLabel: 'Back to Data' }}`; Back restores the lens from the URL).
- **Fingerprint card** below the chart for the selected bubble (default: the largest of the mode): name and song count; Top genres, Top attitudes and "Paired industries" / "Paired animals" (three each, `n of N`, plus a percentage only when `N >= 10`); a button `Open N songs` opening the `SongDrawer` (songs capped at the kit's `DRAWER_LIMIT`, a Browse link filtering `targets=<code>`, noting that Browse counts a subject anywhere on a song).
- **Flight:** switching Show flies each song's first dot from its old bubble to its new one (the rest fade in beside it); switching Highlight glides dots into the new core; 1,150 ms ease; none under reduced motion. Rings and labels cross-fade in the new mode.
- **Table / phone form:** one row per bubble: `Subject`, `Group`, `Songs`, and `Matches <highlight>` (count and, from 10 songs, a share) when a highlight is on; ordered by songs then name; the first cell opens that bubble's drawer. This is the Table view on a wide screen and the only view when the container is narrower than `animalsMinWidth`.
- Caption: `Based on N lyric-coded songs; X name an animal (a%) and Y name an industry (b%). Bubbles with fewer than 3 songs are left out (k subjects). A song that names several subjects is a dot in each: D dots stand for S songs.` (the percentages are of all lyric-coded songs). An empty mode reads `No subject has 3 songs yet.`

### URL state (`utils/lensUrlState.js`: `deriveAnimals` / `formatAnimals`)

`shw` (`animals` default omitted | `industries`), `hl` (highlight id, default omitted = none; accepted only when it matches `^[gtm]:[A-Za-z0-9_-]{1,40}$`; dropped once data loads when it is not one of the current pills), `sel` (selected target code, `^[A-Za-z0-9_-]{1,40}$`, dropped when it is not a drawn bubble of the mode, replaced by the default), `drw` (the open drawer's bubble code, dropped when it is not a drawn bubble). Changing Show clears `sel` and `drw`; changing Highlight keeps `sel`; every value validated, writes use `replace`, foreign params preserved.

### Landing and strip

`dataLenses.js`: `animals` becomes `built: true` (its `to`, title, hint and eyebrow stay); the strip gains the pill automatically. `AnimalsPreview.jsx` + `previewModel.js` `animalsPreview(songs, labels)` draw the card's miniature: the Named animals bubbles as group-coloured rings with dots, sized by song count, decorative (`aria-hidden`). The landing screenshot assets are unaffected (they belong to the Explore landing, not this one).

### Corrections to the template

1. Group membership from the payload, not copied id lists.
2. Highlight pills built from the data (top genres, attitudes, moods), not a fixed list; "Upbeat / Playful" (two moods merged in code) becomes single mood pills.
3. Percentages only from 10 songs; counts below.
4. The caption states dots versus songs.
5. Phones get a list, not a scaled-down canvas; the layout is computed at the measured width with fixed-pixel text (the template scaled one 1080 x 510 picture).
6. Clicking a song dot goes to the song page (the template said "click a dot to open" without saying what).

## Tests (what the plan must pin)

- `animalsModel.test.js`: group and kind come from the labels only (a code with no group is omitted); the 3-song floor; a song counted once per code; highlight options built from data (ordering, `other` genre excluded, mood needs `ha`); highlighted songs take the inner spiral positions, stable ordering; every dot fits inside its ring; dot keys and occurrences (a song in two bubbles gets `:0` and `:1`); `songsIn` vs `dotsTotal`; empty and tiny datasets; determinism.
- `animalsGeometry.test.js`: no two rings overlap, none leaves the canvas, deterministic; no label box overlaps a ring, another label or the edge; leader lines only when needed; the min-width rule; layout at 760 / 1080 / 1280.
- `animalsText.test.js`: caption (all numbers, the dots-versus-songs sentence, the empty mode), Table rows and order, tooltips (counts versus percentages at the 10 boundary), fingerprint content (top-3 ordering, paired counterpart), Browse link.
- `lensUrlState` tests for `deriveAnimals` / `formatAnimals`; `dotFlight` test that a leaving dot keeps extra fields (and the existing Sound tests unchanged); `previewModel` test for `animalsPreview`; `dataLenses` test updated; `noInnerHtml` passes.
- Frontend lint 0 errors, `npm run build`, `npm run check:bundle`, the whole frontend suite, backend suite untouched and green, `npm run smoke:public`.

## Calls I made (curator can overrule)

1. SVG with the existing flight kit (approach A); the dot-click goes to the song page.
2. Highlight pills come from the data: top 4 genres, top 4 attitudes, top 3 moods (11 pills at most) instead of the template's fixed eleven.
3. Counts under 10 songs, percentages from 10.
4. The list form shows below the narrowest width the layout fits (about 760 px, fixed in the browser); a phone never gets a scaled-down canvas.
5. The default selected bubble is the largest of the mode; switching Show clears the selection and drawer.
6. Bubble labels use short names where they are long (as the template does), and a label that cannot be placed without overlap is left to the tooltip and Table.
7. Payload unchanged; the `aud` / `coverage` leftovers stay for Phase 7.

## Left to the builder

The packing and label-placement constants (iteration count, gaps, margins, font estimate), the spiral constants, exact colours within tokens, which short names, the miniature's layout, CSS class names (`data-animals-*`), and the minimum width constant (checked at 760 / 1024 / 1280 px in the browser).

## Smoke test (curator, after the build)

1. `/explore/data`: the Animals & Industries card is live with a miniature; the strip shows the new pill.
2. Open it: three clusters of bubbles, a dot per song inside each, labels outside the rings, a key, a fingerprint card for the largest bubble, and a caption with the dots-versus-songs sentence.
3. Hover a ring and a dot (tooltips); click another ring (the card changes, the URL gains `sel`); click `Open N songs` (drawer, Browse link).
4. Switch Show to Industries and back: song dots fly between bubbles (about a second).
5. Pick each kind of Highlight pill: highlighted dots move to the centre in orange; the tooltip shows `x of y`; the key changes.
6. Click a song dot: the song page opens; Back returns to the same view.
7. Reload with a highlight, a selection and a drawer open: all return. Table view lists bubbles; at a narrow width (or a 390 px phone) the list replaces the bubbles with no sideways scrolling.
8. Over Time, Sound Shape, Punchcard and Stories still work.
