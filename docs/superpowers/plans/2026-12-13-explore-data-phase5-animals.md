# Explore > Data, Phase 5: Animals & Industries lens Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the `/explore/data/animals` lens ("Which animals and industries do songs talk about?"): packed song-dot bubbles with leader-line labels, Show and Highlight controls, a dot flight, a fingerprint card, a drawer, a phone list, URL state, and a live landing card with a miniature.

**Architecture:** Frontend only. Pure model, geometry, text and URL-state modules (all `node --test`-tested) feed a hand-rolled SVG chart inside the existing Data kit (`ChartFrame`, `SongDrawer`, `LensTooltip`, `Toggle`, and the Sound Shape flight kit `dotDiff` / `useDotFlight`). The lens reads the one module-cached dataset through the `DataPage` outlet context.

**Tech Stack:** React 18 + Vite, react-router-dom, plain SVG with CSS transform transitions for the flight, `node:test` (no render-test runner), CSS tokens in `frontend/src/styles/components.css`.

**Spec:** `docs/superpowers/specs/2026-12-13-explore-data-phase5-animals-design.md` (approved by the curator 2026-12-13). Where this plan and the spec differ, the spec wins.

**Branch:** the executor creates `session-explore-data-phase5` from `main` before Task 1 (not a task). All paths are relative to the repo root; frontend commands run from `frontend/`.

## Global Constraints

- Frontend only; no backend, payload or route change; **no new network request** (reads the outlet context `{data, songs, labels, meta}`).
- No `innerHTML` / `dangerouslySetInnerHTML` under `components/explore/data/` (`noInnerHtml.test.js`). Titles, artists and labels are React text nodes.
- Tokens only (`--explore-cat-1..7`, `--accent-ember-60`, `--text-*`, `--bg-*`, `--border-*`, `--space-*`); no raw colours.
- Group membership comes from `labels.target_groups` (`{ [code]: { kind: 'animal' | 'industry', group } }`) and names from `labels.target_group_names`; no taxonomy id is typed in the frontend (the six lens group ids `farmed companion wildlife agri testing other_ind` are the server's, used only for display order and colour slots). A code whose group is not one of the mode's three is left out.
- Only songs with `hl` count. A song counts once per code (duplicates in `tgt` ignored). `MIN_BUBBLE = 3` songs per bubble. A percentage is printed only when its denominator is at least `MIN_N` (10, from `lensCommon.js`); below that, counts only (`2 of 7`).
- Dot flight: 1,150 ms, via `useDotFlight(dots, { ms: 1150 })` and CSS transform transitions; none under `prefers-reduced-motion`. Dot key is `${songId}:${occurrence}`; **the key must not depend on the Highlight**.
- Phone-first: below `animalsMinWidth` the lens shows the bubble list (the Table form), never a scaled-down canvas, never sideways scrolling. Labels are fixed-pixel text.
- Song links carry `state={{ fromLabel: 'Back to Data' }}`. Clicking a song dot navigates to `/song/:id` with that state.
- URL: every value validated, invalid falls back to the default, writes use `replace`, the lens owns only `shw`, `hl`, `sel`, `drw` and preserves other params.
- Do not run `taskkill /IM node.exe`; stop only processes you started, by id. Never print `ADMIN_PASSWORD` / `DB_PASSWORD`. `git add` explicit paths only. Vite can serve a stale transform: `touch` an edited file and reload before judging the browser.

## Review Focus

1. **A mode with no bubbles or an older payload** (no `labels.target_groups`, songs with no targets, every subject under 3 songs): the lens shows `No subject has 3 songs yet.`, draws nothing, throws nothing (Tasks 2, 4, 6).
2. **Forged URLs** (`shw=bogus`, `hl=g:nope`, `hl=<script>`, `sel=zzz`, `drw=zzz`, `sel` of the other mode): fall back to defaults and are cleaned from the URL (Tasks 5, 6).
3. **Changing Show while a drawer is open or a bubble is selected:** drawer closes and selection resets to the largest bubble; changing Highlight keeps the selection (Tasks 5, 6).
4. **A song with duplicate codes or in several bubbles;** dot keys stay the same when only the Highlight changes (Task 2).
5. **Crowded or long labels** (a long subject name, a large bubble beside a small one): no label overlaps a ring, another label or the canvas edge; an unplaceable label is left to the tooltip and Table (Task 3).

---

### Task 1: Dot-flight kit keeps a dot's extra fields

**Files:**
- Modify: `frontend/src/components/explore/data/dotFlight.js` (`dotDiff`, the `leaving.push` object)
- Test: `frontend/src/components/explore/data/dotFlight.test.js` (append)

**Interfaces:**
- Produces: `dotDiff(before, after)` unchanged in signature; each `leaving` entry is now `{ ...dot, x, y, toX, toY }` (every field the dot carried, with `toX`/`toY` added). For a dot with exactly the old fields (`key, id, laneKey, colourIndex, x, y, r`) the result is identical to today's.

- [ ] **Step 1: Write the failing test** in `dotFlight.test.js`: `a leaving dot keeps the extra fields it carried` — `before = [{ key: '5:0', id: 5, laneKey: 'a', colourIndex: 1, x: 1, y: 2, r: 3, highlighted: true, colourClass: 'x' }]`, `after = []`; assert `dotDiff(before, after).leaving[0]` deepEquals the same object plus `toX: 1, toY: 2`.
- [ ] **Step 2: Run to verify RED**
  Run (from `frontend/`): `node --test src/components/explore/data/dotFlight.test.js`
  Expected: FAIL (the extra fields are dropped).
- [ ] **Step 3: Implement** by building each leaving entry from `{ ...d, toX, toY }` instead of copying six named fields.
- [ ] **Step 4: Run to verify GREEN** — `node --test src/components/explore/data/dotFlight.test.js` and `node --test src/components/explore/data/beeswarmModel.test.js src/components/explore/data/previewModel.test.js`. Expected: PASS (the existing `leaving` deepEqual tests still pass unchanged).
- [ ] **Step 5: Commit** `git add` both files; message `feat(data): dot flight keeps a leaving dot's extra fields`.

---

### Task 2: Animals model

**Files:**
- Create: `frontend/src/components/explore/data/animalsModel.js`
- Test: `frontend/src/components/explore/data/animalsModel.test.js`

**Interfaces:**
- Consumes: `MIN_N` from `./lensCommon.js`; `labelFor` from `./overTimeText.js`.
- Produces (named exports):
  - `MIN_BUBBLE = 3`, `MODES = { animals: { id: 'animals', kind: 'animal', label: 'Named animals', groupOrder: ['farmed','companion','wildlife'] }, industries: { id: 'industries', kind: 'industry', label: 'Industries', groupOrder: ['agri','testing','other_ind'] } }`, `GROUP_COLOUR = { farmed: 0, companion: 2, wildlife: 5, agri: 3, testing: 6, other_ind: 1 }` (0-based `--explore-cat-N+1` slots).
  - `highlightOptions(songs, labels) -> [{ id, label, test }]`: the first is `{ id: 'none', label: 'None (group colours)', test: null }`; then the 4 most common genres (`g`, excluding `'other'`), the 4 most common attitudes (`tone`) and the 3 most common musical moods (`amood` codes, a song counts once per code) among `hl` songs that carry at least one animal or industry target; ids `g:<code>`, `t:<code>`, `m:<code>`; labels from `labels.genres` / `labels.tone` / `labels.amood` via `labelFor`; ties by count descending then code ascending; `test(song)` is true when the song carries that code.
  - `buildAnimals(songs, labels, { mode, highlight }) -> { mode, highlight, options, bubbles, groups, lyricSongs, animalSongs, industrySongs, songsIn, dotsTotal, omitted }`:
    - `mode` falls back to `'animals'` when unknown; `highlight` falls back to `'none'` when not one of `options` ids.
    - `bubbles` (display order: group order, then song count descending, then code ascending): `{ code, label, group, groupName, colourIndex, n, songs, entries, matched, short }` where `songs` is the bubble's songs ordered **highlighted first (then song id ascending)**, `entries` is `[{ song, key, highlighted }]` in the same order, `matched` is the number highlighted (0 when `none`), `label` from `labelFor(labels, 'tgt', code)`, `short` a display name (`' and '` -> `' & '`, `'Marine Life'` -> `'Marine'`, `'Minks & Furbearers'` -> `'Furbearers'`, `'Pharmaceutical Testing'` -> `'Pharma Lab'`, `'Cosmetic Testing'` -> `'Cosmetic Lab'`; otherwise the label).
    - `key` is `${song.id}:${occurrence}` where a song's occurrence counts its dots in bubble display order, assigned from songs in id order **before** the highlight sort, so keys never depend on the highlight.
    - `groups`: `[{ id, name, colourIndex }]` for the mode's groups that have at least one bubble (names from `labels.target_group_names`, falling back to the id).
    - `lyricSongs` = count of `hl` songs; `animalSongs` / `industrySongs` = distinct `hl` songs naming at least one animal / industry code; `songsIn` = distinct songs in the drawn bubbles; `dotsTotal` = sum of bubble `n`; `omitted` = number of subjects of the mode with 1-2 songs.
    - A missing `labels`, missing `labels.target_groups`, or a missing `songs` gives an empty result (`bubbles: []`, zero counts), never a throw.

- [ ] **Step 1: Write the failing tests** in `animalsModel.test.js` with a synthetic `labels` (`target_groups` for codes `cow`, `pig`, `dog`, `fox`, `bird` (animals: `farmed`, `farmed`, `companion`, `wildlife`, `wildlife`) and `slaughter`, `lab` (industries: `agri`, `testing`); `target_group_names`; `tgt`, `genres`, `tone`, `amood` dictionaries) and a helper `song(over)`:
  - `groups come from labels only`: a code in `tgt` with no entry in `target_groups`, or with a group not in the mode's three, is omitted.
  - `the floor of 3`: a code with 2 songs is not a bubble and counts into `omitted`; with 3 it is.
  - `a song counts once per code`: `tgt: ['cow','cow','pig']` adds 1 to `cow`.
  - `only lyric-coded songs count`: `hl: false` songs are ignored by every count.
  - `mode selects the kind and falls back`: `mode: 'industries'` gives only industry bubbles; `mode: 'bogus'` behaves as animals.
  - `display order`: bubbles ordered by group order, then `n` descending, then code.
  - `highlight options come from the data`: genre `other` is excluded; at most 4 + 4 + 3 options beyond `none`; ordering by count then code; ids prefixed `g:` `t:` `m:`; a mood on a song without `amood` is not counted.
  - `highlight moves matching songs first and never changes keys`: build once with `highlight: 'none'` and once with `'g:rock'`; for every bubble the set of `key`s is identical, the highlighted songs come first in `songs` and `entries`, `matched` equals the count of matching songs, and `entries[i].highlighted` agrees.
  - `occurrence keys`: a song in two bubbles has `<id>:0` in the earlier bubble and `<id>:1` in the later one; `dotsTotal` counts both while `songsIn` counts the song once.
  - `unknown highlight falls back to none`; `short` names as listed above.
  - `empty and malformed input`: `buildAnimals([], labels, {})`, `buildAnimals(undefined, labels, {})`, `buildAnimals(songs, undefined, {})` and `labels` without `target_groups` all give the empty result with zero counts.
  - `determinism`: two builds are deepEqual; input song order does not change `bubbles`.
- [ ] **Step 2: Run to verify RED**
  Run: `node --test src/components/explore/data/animalsModel.test.js`
  Expected: FAIL (module not found).
- [ ] **Step 3: Implement `animalsModel.js`** per the Interfaces block (pure; no React, no DOM). Approach: index `hl` songs by code from `labels.target_groups` filtered by the mode's kind and group order; assign keys over id-sorted songs per bubble in display order; then stable-sort each bubble's songs by (not highlighted, id).
- [ ] **Step 4: Run to verify GREEN** — `node --test src/components/explore/data/animalsModel.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** `git add` both files; message `feat(data): Animals & Industries model (bubbles, highlight options, dot keys)`.

---

### Task 3: Animals geometry (packing, spiral, labels, hit-test)

**Files:**
- Create: `frontend/src/components/explore/data/animalsGeometry.js`
- Test: `frontend/src/components/explore/data/animalsGeometry.test.js`

**Interfaces:**
- Consumes: the `buildAnimals` result (Task 2).
- Produces (named exports):
  - Constants `DESIGN_W = 1080`, `DESIGN_H = 510`, `BASE_R = 76`, `MIN_R = 17` (initial values), `GAP_SAME = 8`, `GAP_OTHER = 56`, `ANIMALS_MIN_WIDTH = 760` (initial; Task 6 fixes it in the browser), `LABEL_CHAR_PX = 7`, `LABEL_H = 14`.
  - `animalsMinWidth() -> number` (returns `ANIMALS_MIN_WIDTH`).
  - `layoutAnimals(built, width) -> { width, height, scale, groups, bubbles, dots, labels }`:
    - `scale = min(1, width / DESIGN_W)`; `height = round(DESIGN_H * scale)` (at least 360).
    - `groups`: `[{ id, name, colourIndex, x, y }]`, heading anchor x = the mean x of the group's bubbles, y = 24.
    - `bubbles`: `[{ code, group, colourIndex, x, y, r, n, matched }]`; `r = max(MIN_R, sqrt(n / maxN) * BASE_R) * scale`; three cluster centres at 1/6, 3/6, 5/6 of `width`; bubbles start offset deterministically (from the code's char codes), are pulled to their centre and pushed apart to `a.r + b.r + GAP_SAME*scale` (same group) or `+ GAP_OTHER*scale` (different groups) over a fixed 300 steps, and clamped inside the canvas margins (82 px sides, 58 top, 38 bottom, scaled). No random source.
    - `dots`: `[{ key, id, laneKey: code, colourIndex, x, y, r, highlighted }]` for every entry of every bubble: a Vogel spiral, entry k at distance `c * sqrt(k + 0.5)` and angle `k * GOLDEN` (`GOLDEN = Math.PI * (3 - Math.sqrt(5))`) from the bubble centre, with `c` and the common dot radius `dr` of that bubble chosen so that **every dot lies inside the ring (`dist + dr <= r`) and no two dots of a bubble overlap**; the inner positions go to the first entries (so highlighted songs sit in the core).
    - `labels`: `[{ code, text, x, y, anchor, leader, placed }]` where `text` is `short` (falling back to `label`), a label is a box `text.length * LABEL_CHAR_PX` wide and `LABEL_H` high, tried first beside the rim (right, then left, then above, then below) and then at the end of a hairline `leader: { x1, y1, x2, y2 }` pushed outward along the direction away from the cluster centre in steps; a position is accepted only when the box lies inside the canvas (8 px margin, 38 px from the top) and overlaps no bubble ring (radius + 6) and no already placed label (4 px / 3 px padding); a label that fits nowhere has `placed: false` (not drawn; the tooltip and Table still name it).
  - `hitTest(layout, x, y) -> { kind: 'dot', dot } | { kind: 'bubble', bubble } | null`: a dot when the point is within `dot.r + 2` of its centre (nearest wins), else the bubble whose ring contains the point (smallest `r` wins), else null.
  - An empty `built.bubbles` gives `bubbles: [], dots: [], labels: [], groups: []` and a `height` of 360 without throwing.

- [ ] **Step 1: Write the failing tests** in `animalsGeometry.test.js` with a synthetic `built` of three groups x 3-6 bubbles with `n` from 3 to 120 (build it through `buildAnimals` and a synthetic dataset, or hand-built objects with the same shape):
  - `no two rings overlap and none leaves the canvas` at widths 760, 1080 and 1280; rings of the same group are at least `GAP_SAME*scale` apart.
  - `deterministic`: two calls at one width are deepEqual.
  - `every dot is inside its ring, and dots of a bubble never overlap`: for every bubble, `dist(dot, bubble) + dot.r <= bubble.r + 1e-6` and pairwise distance `>= 2 * dr - 1e-6`.
  - `the first entries sit nearest the centre`: dot distance from the centre is non-decreasing in entry order.
  - `dot count and keys match the model`: `dots.length === built.dotsTotal` and the keys equal the model's keys.
  - `labels do not overlap rings, each other or the edge`: for every placed label compute its box and assert the three conditions; a leader exists only when the label is not beside the rim; with a deliberately crowded input (two big bubbles close together) every label is either `placed` without overlap or `placed: false`.
  - `a very long label is shortened or unplaced, never overlapping`.
  - `radius rule`: the largest bubble has `r === BASE_R * scale` and a 3-song bubble has `r >= MIN_R * scale`.
  - `hitTest`: a dot centre returns that dot, a ring's interior returns the bubble, an empty corner returns null; overlapping rings return the smaller; works with an empty layout.
  - `empty built` returns empty arrays and `height === 360`.
  - `animalsMinWidth()` equals `ANIMALS_MIN_WIDTH`.
- [ ] **Step 2: Run to verify RED**
  Run: `node --test src/components/explore/data/animalsGeometry.test.js`
  Expected: FAIL (module not found).
- [ ] **Step 3: Implement `animalsGeometry.js`** per the Interfaces block (pure). Approach for `c` and `dr`: set `dr = 0.8 * c` hmm-free: pick `c` so the outermost entry fits, `c = (r - dr) / sqrt(n - 0.5)`, with `dr = 0.5 * c * 1.5` (so neighbouring spiral dots, about `1.9 * c` apart, cannot touch) and clamp `dr` to `[1.1, 6]`; the tests above are the contract, adjust the constants until they hold.
- [ ] **Step 4: Run to verify GREEN** — `node --test src/components/explore/data/animalsGeometry.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** `git add` both files; message `feat(data): Animals & Industries geometry (packing, spiral, labels, hit-test)`.

---

### Task 4: Animals text (caption, table, tooltips, fingerprint, drawer)

**Files:**
- Create: `frontend/src/components/explore/data/animalsText.js`
- Test: `frontend/src/components/explore/data/animalsText.test.js`

**Interfaces:**
- Consumes: the `buildAnimals` result; `labelFor`, `pct` from `./overTimeText.js`; `MIN_N` from `./lensCommon.js`; `browseHref` from `../../../utils/browseUrlState.js`.
- Produces (named exports):
  - `EMPTY_MESSAGE = 'No subject has 3 songs yet.'`.
  - `countOf(n, total) -> string`: `'7 of 120 (6%)'` when `total >= MIN_N`, else `'2 of 7'`.
  - `animalsCaption(built) -> string`: `Based on {lyricSongs} lyric-coded songs; {animalSongs} name an animal ({a}%) and {industrySongs} an industry ({b}%). Bubbles with fewer than 3 songs are left out ({omitted} subjects). A song that names several subjects is a dot in each: {dotsTotal} dots stand for {songsIn} songs.` (singular/plural handled; the omitted clause only when `omitted > 0`; the dots sentence only when `dotsTotal !== songsIn`; with an active highlight whose id starts `m:` append ` Moods come from the sound analysis, so only songs with a measured mood can match.`).
  - `animalsTable(built, labels) -> { head, rows, bubbleKeys }`: head `['Subject', 'Group', 'Songs']` plus `Matches <option label>` when a highlight is on; one row per bubble ordered by `n` descending then label; the highlight cell is `countOf(matched, n)`; `bubbleKeys[i]` is the code behind row i.
  - `resolveBubble(built, code) -> bubble | null`; `defaultSelected(built) -> code | null` (the bubble with the most songs, ties by code).
  - `bubbleTip(built, bubble) -> { title, lines }` (`Cows (120 songs)`; with a highlight a second line `<label>: <countOf(matched, n)>`; a third `Click to select.`), `dotTip(song, labels) -> { title, lines }` (title `Title — Artist`; lines: genre label and year, joined with ` · `, omitting missing parts).
  - `fingerprint(built, bubble, labels) -> { title, count, genres, attitudes, paired }`: `genres` and `attitudes` are the top 3 `{ label, text }` of the bubble's songs (`g` excluding `other`; `tone`), `text = countOf(n, bubble.n)`; `paired = { heading, items }` with heading `Paired industries` (animals mode) or `Paired animals` (industries mode) and the top 3 codes of the opposite kind carried by the bubble's songs (read through `labels.target_groups`), labelled with `labelFor(labels, 'tgt', code)`; ties by count then label.
  - `bubbleDrawer(built, code, labels) -> { title, sub, songs, browseHref, note } | null`: title the bubble label, sub `120 songs` (plus, with a highlight, ` · <countOf(matched, n)> match <label>`), `songs` = `bubble.songs`, `browseHref = browseHref({ targets: [code] })`, note `Browse counts a subject anywhere on a song, so its number can differ from this bubble.`; null for an unknown code.

- [ ] **Step 1: Write the failing tests** in `animalsText.test.js`: `countOf` at 9 / 10 totals (`'2 of 9'`, `'2 of 10 (20%)'`); caption full text for a synthetic build (every number, plural/singular, omitted clause present/absent, dots sentence present/absent, mood note present only for an `m:` highlight); `EMPTY_MESSAGE` equals the string; table head with and without a highlight, row order, `bubbleKeys`, highlight cell at the 10 boundary; `defaultSelected` and `resolveBubble` (unknown/malformed -> null); tips (title, lines, missing artist/year/genre); fingerprint top-3 ordering, tie-breaks, the `other` genre excluded, the paired heading per mode, a counterpart code with no label falling back to the code; drawer fields, Browse href containing `targets=<code>`, unknown code -> null; empty `built` gives `animalsTable` with no rows and `defaultSelected` null.
- [ ] **Step 2: Run to verify RED**
  Run: `node --test src/components/explore/data/animalsText.test.js`
  Expected: FAIL (module not found).
- [ ] **Step 3: Implement `animalsText.js`** (pure plain strings; no React).
- [ ] **Step 4: Run to verify GREEN** — `node --test src/components/explore/data/animalsText.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** `git add` both files; message `feat(data): Animals & Industries text (caption, table, tips, fingerprint, drawer)`.

---

### Task 5: URL state

**Files:**
- Modify: `frontend/src/utils/lensUrlState.js` (add after the Punchcard section; mirror `derivePunchcard` / `formatPunchcard`)
- Test: `frontend/src/utils/lensUrlState.test.js` (append)

**Interfaces:**
- Produces (named exports): `ANIMALS_SHOWS = ['animals', 'industries']`, `deriveAnimals(params) -> { show, highlight, selected, drawer }`, `formatAnimals(state, prevParams) -> URLSearchParams`.
  - Defaults: `show 'animals'`, `highlight 'none'`, `selected null`, `drawer null`.
  - `derive`: invalid `shw` -> default; `hl` kept only when it matches `^[gtm]:[A-Za-z0-9_-]{1,40}$`, else `'none'`; `sel` and `drw` kept only when they match `^[A-Za-z0-9_-]{1,40}$`, else null. (Whether a `hl` / `sel` / `drw` value fits the current data is checked by the lens, not here.)
  - `format`: writes `shw` unless `animals`, `hl` unless `none`, `sel` / `drw` when non-null and valid; deletes the lens's own params first and preserves every other param.

- [ ] **Step 1: Write the failing tests** (append): defaults for empty params; `shw=bogus` -> `animals`; `shw=industries` read; `hl=g:rock`, `t:INDICTMENT`, `m:UPBEAT_JOYFUL` kept; `hl=x:rock`, `hl=g:`, `hl=g:a b`, `hl=<script>`, a 41-char code, `hl=none` -> `'none'`; `sel` / `drw` valid and invalid (`a b`, empty, 41 chars, `a:b`); `format` omits defaults and the null drawer/selection; writes `shw=industries&hl=g:rock&sel=cows&drw=cows`; clearing `drawer` removes `drw`; a foreign param (`page=3`) survives; `formatAnimals(deriveAnimals(p), p)` is idempotent.
- [ ] **Step 2: Run to verify RED**
  Run: `node --test src/utils/lensUrlState.test.js`
  Expected: FAIL (the new exports are undefined).
- [ ] **Step 3: Implement** `deriveAnimals` / `formatAnimals` and `ANIMALS_SHOWS`, reusing the file's helper style.
- [ ] **Step 4: Run to verify GREEN** — `node --test src/utils/lensUrlState.test.js`. Expected: PASS (earlier lens tests unchanged).
- [ ] **Step 5: Commit** `git add frontend/src/utils/lensUrlState.js frontend/src/utils/lensUrlState.test.js`; message `feat(data): Animals & Industries URL state (shw, hl, sel, drw)`.

---

### Task 6: The lens, chart, route, strip and built card

**Files:**
- Create: `frontend/src/components/explore/data/AnimalsChart.jsx`, `frontend/src/components/explore/data/AnimalsLens.jsx`
- Modify: `frontend/src/App.jsx` (route `animals` inside the `DataPage` group, beside `punchcard`), `frontend/src/utils/dataLenses.js` (`animals` -> `built: true`), `frontend/src/utils/dataLenses.test.js`, `frontend/src/styles/components.css` (new `data-animals-*` block after the Punchcard block)
- Test: `frontend/src/utils/dataLenses.test.js`, `noInnerHtml.test.js` (existing)

**Interfaces:**
- Consumes: Tasks 1-5; `ChartFrame` (`title, legend, caption, empty, minChartWidth, table: {head, rows, onRow}`), `SongDrawer`, `LensTooltip`, `Toggle`, `useDotFlight` (`useDotFlight(dots, { ms })` returns `{ items }` of `{ dot, entering, from, leaving, toX, toY }`); copy the `toBody` portal helper, `rootRef`, `tip` state and the `ready` / stale-value effects from `PunchcardLens.jsx` / `SoundLens.jsx`, and the memoised `Dots` group (stable id order, CSS `transform`, `--x --y --from-x --from-y` for entering dots, `data-entering` / `data-leaving`) from `BeeswarmChart.jsx`.
- Produces: default exports `AnimalsLens` (no props) and `AnimalsChart` (`{ width, built, layout, selected, labels, onTip, onSelect, onOpenSong }`).

- [ ] **Step 1: Write the failing test** in `dataLenses.test.js`: the built lenses are `['sound', 'time', 'punch', 'animals']`, and `animals` has `to === '/explore/data/animals'` and `stripLabel === 'Animals & Industries'`. Run `node --test src/utils/dataLenses.test.js` — Expected: FAIL.
- [ ] **Step 2: Set `built: true`** on `animals` in `dataLenses.js`; re-run. Expected: PASS.
- [ ] **Step 3: Implement `AnimalsLens.jsx`:**
  - State: `deriveAnimals(useSearchParams()[0])`; `update(patch)` = `setParams(prev => formatAnimals({ ...deriveAnimals(prev), ...patch }, prev), { replace: true })`.
  - `options = highlightOptions(...)` through `buildAnimals(songs, labels, { mode: state.show, highlight: state.highlight })`; `built.highlight` is the resolved id.
  - Controls (`data-lens-controls` / `data-lens-ctrl` / `data-lens-ctrl-label` as in the other lenses, stacked in a `data-animals-controls` column like the Punchcard): `Show` Toggle (`Named animals` | `Industries`) and a `Highlight songs` row of pills (`button`s with `aria-pressed`, one per `built.options`).
  - **Show change** calls `update({ show, selected: null, drawer: null })` and clears the tooltip; **Highlight change** calls `update({ highlight })` only (selection and drawer kept).
  - `selectedCode = resolveBubble(built, state.selected) ? state.selected : defaultSelected(built)`; the drawer content is `bubbleDrawer(built, state.drawer, labels)`.
  - **Stale values:** once `ready` (the context has a songs array), an effect removes from the URL a `hl` that is not one of `built.options` (when `state.highlight !== 'none'` and `built.highlight === 'none'`), a `sel` that is not a drawn bubble, and a `drw` that is not a drawn bubble.
  - `ChartFrame title="Animals & industries"`, `legend` = the key line (no highlight: "1 dot = 1 song, coloured by group"; with a highlight: an ember dot "matches <label> (clustered in the centre)" and a muted blue dot "other songs about that subject"; group colours as small dots with the group names), `caption={animalsCaption(built)}`, `empty={built.bubbles.length === 0 ? EMPTY_MESSAGE : null}`, `minChartWidth={animalsMinWidth()}`, `table={{ ...animalsTable(built, labels), onRow: i => open(bubbleKeys[i]) }}` (opens the drawer).
  - Below the chart: the **fingerprint card** for `selectedCode` (title, count, Top genres, Top attitudes, paired list, and a button `Open N songs` that sets `drawer`), rendered as plain text nodes; nothing when no bubble.
  - `SongDrawer` and `LensTooltip` via `toBody`.
- [ ] **Step 4: Implement `AnimalsChart.jsx`:** the caller (the `ChartFrame` render prop) computes `layout = useMemo(() => layoutAnimals(built, width), [built, width])` and passes it in; the chart draws, in this order: group headings (`var(--explore-cat-N)` text, `data-animals-group`), rings (`<circle>` fill very light, stroke group colour at 0.42 opacity, the selected ring white and thicker), the dots group (`useDotFlight(layout.dots, { ms: 1150 })`; a dot's `color` is `var(--explore-cat-<colourIndex+1>)` with no highlight; with a highlight an `is-hl` class (ember fill) or `is-dim` class (muted blue, reduced opacity)), and labels (`text` at about half opacity, full opacity for the hovered or selected bubble; a leader `<line>` when `leader` is set; unplaced labels are not drawn). One transparent overlay `<rect>` hit-tests with `hitTest(layout, x, y)`: on a dot, a dot tooltip (`dotTip`) and a small ring; on a bubble, `bubbleTip` and the bubble's label brightens; click on a dot calls `onOpenSong(id)`; click on a bubble calls `onSelect(code)`; touch pointers show no tooltip. The SVG carries an `aria-label` describing the picture, and `aria-hidden` on the decorative dots group. Bubbles and dots are not keyboard targets.
- [ ] **Step 5: Wire the route and CSS.** `App.jsx`: import `AnimalsLens` and add `<Route path="animals" element={<AnimalsLens />} />` inside the `DataPage` group. In `components.css` add `data-animals-*` rules modelled on the `data-sound-dots` block: dots `circle` with `transition: transform 1150ms cubic-bezier(0.65, 0, 0.35, 1), opacity 1150ms, fill 600ms`, `[data-leaving]` fades, `[data-entering]` runs an entry keyframe from `--from-x/--from-y` (or fades in), `prefers-reduced-motion` removes transitions and animations; the pills row, the key, the fingerprint card; tokens only.
- [ ] **Step 6: Static checks** (from `frontend/`): `npm run lint` — Expected: 0 errors (4 known warnings elsewhere). `node --test src/components/explore/data/noInnerHtml.test.js` — Expected: PASS. `npm run build` — Expected: completes.
- [ ] **Step 7: Browser check** (public data; no admin login). The servers may already run on :5000 / :5173 (check before starting any; `start-vegan-playlist.bat` otherwise); `touch` the edited files and reload. With the Chrome tools open `http://localhost:5173/explore/data/animals` and confirm: three clusters of bubbles with spiral dots inside, labels outside the rings with no overlaps or clipping, the key, the fingerprint card for the largest bubble, the caption sentences; hover a ring and a dot; click another ring (card changes, `?sel=` appears); `Open N songs` (drawer, Browse link, `?drw=`); switch Show to Industries and back (dots fly; sample a dot's `transform` mid-way if the tab's animation frames run, otherwise confirm the end state); each Highlight pill (orange core, tooltip `x of y`); click a song dot (song page opens, Back restores the lens); reload with `?shw=industries&hl=...&sel=...&drw=...` (all return); `?shw=bogus&hl=g:nope&sel=zzz&drw=zzz` (defaults and a cleaned URL). Narrow the card (set `max-width` on `.data-lens` through the page script, since the window cannot be resized) to confirm the list replaces the picture below the minimum, with no sideways scroll, and fix `ANIMALS_MIN_WIDTH` (and the layout constants) so that nothing overlaps at 760, 1024 and 1280 px; keep `animalsGeometry.test.js` green. Report what you saw.
- [ ] **Step 8: Run the whole frontend suite** — `node --test` (from `frontend/`). Expected: all pass.
- [ ] **Step 9: Commit** `git add` the two components, `App.jsx`, `dataLenses.js`, `dataLenses.test.js`, `components.css` and `animalsGeometry.js` if adjusted; message `feat(data): Animals & Industries lens, route and live landing card`.

---

### Task 7: Landing miniature

**Files:**
- Modify: `frontend/src/components/explore/data/previewModel.js` (add `animalsPreview`), `frontend/src/components/explore/data/DataLanding.jsx` (render the preview for `animals`; it needs `labels` from the outlet context)
- Create: `frontend/src/components/explore/data/AnimalsPreview.jsx`
- Test: `frontend/src/components/explore/data/previewModel.test.js` (append)

**Interfaces:**
- Consumes: `buildAnimals`, `MODES` from `./animalsModel.js`.
- Produces: `animalsPreview(songs, labels, { w = 320, h = 150 } = {}) -> { bubbles: [{ x, y, r, colourIndex }] }` (the Named animals bubbles in three columns by group, the largest first within a column, radius `sqrt(n / maxN) * maxR`, at most 4 bubbles per column; `{ bubbles: [] }` when there are none); default export `AnimalsPreview({ songs, labels })` (memoised, `aria-hidden`, same `viewBox` and classes as `SoundPreview.jsx`, circles stroked in the group's `--explore-cat-N`).

- [ ] **Step 1: Write the failing tests** (append to `previewModel.test.js`): with a synthetic dataset of three groups, `animalsPreview` returns bubbles inside `[0, w] x [0, h]` (including their radii), the largest bubble has the largest `r`, colour indexes match the groups, at most 12 bubbles; `animalsPreview([], labels)`, `animalsPreview(undefined, undefined)` and a `labels` without `target_groups` return `{ bubbles: [] }` without throwing.
- [ ] **Step 2: Run to verify RED** — `node --test src/components/explore/data/previewModel.test.js`. Expected: FAIL (`animalsPreview` is not exported).
- [ ] **Step 3: Implement** `animalsPreview`, `AnimalsPreview.jsx`, and the `DataLanding.jsx` branch next to the other previews (`lens.id === 'animals'`, passing `songs` and `labels` from the outlet context).
- [ ] **Step 4: Run to verify GREEN**, then lint — `node --test src/components/explore/data/previewModel.test.js` (PASS) and `npm run lint` (0 errors).
- [ ] **Step 5: Browser check:** `http://localhost:5173/explore/data` shows a live Animals & Industries card with a bubble miniature (not "Coming soon"); clicking it opens the lens; the strip shows the pill (`touch` edited files first).
- [ ] **Step 6: Commit** `git add` the four files; message `feat(data): Animals & Industries landing miniature`.

---

### Task 8: Docs and full verification

**Files:**
- Modify: `CLAUDE.md`, `docs/PRD.md`, `docs/PROJECT_STATE.md`, `docs/PROJECT_PLAN.md`

- [ ] **Step 1: Update `CLAUDE.md`:** in the Data-area bullet (where the Phase 4 text sits) add the Phase 5 paragraph: route `/explore/data/animals` = `AnimalsLens`; the pure `animalsModel.js` (`buildAnimals`, `highlightOptions`, `MODES`, `GROUP_COLOUR`, the 3-song floor, dot keys independent of the highlight), `animalsGeometry.js` (`layoutAnimals`, the spiral, label placement and `hitTest`, `animalsMinWidth`), `animalsText.js`, `AnimalsChart.jsx` / `AnimalsLens.jsx` / `AnimalsPreview.jsx`; URL params `shw`, `hl`, `sel`, `drw` in `derive/formatAnimals`; the 1,150 ms flight through `useDotFlight` (and that `dotDiff` now keeps a leaving dot's extra fields); group membership from `labels.target_groups`; a dot click opens the song page; the list form below `animalsMinWidth`.
- [ ] **Step 2: Update `docs/PRD.md`** (feature inventory row for `/explore/data/animals`), `docs/PROJECT_PLAN.md` (Phase 5 row: built, awaiting smoke) and `docs/PROJECT_STATE.md` (Current State "Latest" bullet, changelog entry, the sequence step 3 marked built-awaiting-smoke with step 4 next, the author's calls in the Decision Log).
- [ ] **Step 3: Full verification.** From `frontend/`: `node --test` (all pass), `npm run lint` (0 errors), `npm run build`, `npm run check:bundle` (prints `ok`). From `backend/`: `npm test` (all pass, unchanged) and `npm run smoke:public` (all checks pass). Report the counts.
- [ ] **Step 4: Commit** `git add CLAUDE.md docs/PRD.md docs/PROJECT_STATE.md docs/PROJECT_PLAN.md`; message `docs: Explore Data Phase 5 (Animals & Industries) built`.
- [ ] **Step 5: Hand the curator the smoke test as explicit numbered steps** (program, address, exact click, expected result), from the spec's Smoke test 1-8. Wait for the curator's report and an explicit "Merge" before merging; push only when asked.

---

## Self-review

- **Spec coverage:** model, floor, groups from labels, highlight options from data, keys independent of the highlight (T2); packing, spiral, labels, hit-test, min width (T3); caption incl. dots-versus-songs, table, tips, counts-below-10, fingerprint, drawer, Browse (T4); URL state `shw hl sel drw` (T5); controls, key, flight, ring selection, dot click to the song page, fingerprint card, list form, stale-value cleanup, route, strip (T6); miniature (T7); kit change (T1); docs and verification (T8). The spec's tests are each in a task.
- **Names:** `buildAnimals`, `highlightOptions`, `layoutAnimals`, `hitTest`, `animalsMinWidth`, `animalsCaption`, `animalsTable`, `bubbleDrawer`, `fingerprint`, `defaultSelected`, `resolveBubble`, `deriveAnimals`, `formatAnimals`, `animalsPreview` are used with the same signatures where consumed.
- **Proportion:** signatures, values and test assertions only; the geometry algorithm is left to the builder inside the stated test contract.
