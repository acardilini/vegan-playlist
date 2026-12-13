# Explore > Data, Phase 6b: Theme Arcs lens Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `/explore/data/themes` ("Which ideas travel together?"): an arc diagram of themes or moral arguments, arcs for pairs that stand out against chance, hover/select to reveal every partner, an idea card, pair and idea drawers, a pairs list on phones, URL state, and a live landing card with a miniature.

**Architecture:** Frontend only. A new pure `themesModel` counts ideas and pairs from the payload (`s.thm` / `s.frm`) and applies the Punchcard's "stands out" rule; `themesText`, `themesGeometry` and URL state are pure and `node --test`-tested; the page is an SVG chart at the measured width inside the existing kit (`ChartFrame`, `SongDrawer`, `LensTooltip`, `Toggle`).

**Tech Stack:** React 18 + Vite, react-router-dom, `node:test`, CSS tokens in `frontend/src/styles/components.css`.

**Spec:** `docs/superpowers/specs/2026-12-13-explore-data-phase6b-theme-arcs-design.md` (approved by the curator 2026-12-13). Where this plan and the spec differ, the spec wins.

**Branch:** the executor creates `session-explore-data-phase6b` from `main` before Task 1. Paths are repo-relative; frontend commands run from `frontend/`.

## Global Constraints

- Frontend only; no backend, payload or route change; no new network request (reads the outlet context `{data, songs, labels, meta}`).
- No `innerHTML` / `dangerouslySetInnerHTML` under `components/explore/data/` (`noInnerHtml.test.js`). Idea names and song text are React text nodes.
- Tokens only (`--explore-cat-*`, `--accent-ember-60`, `--text-*`, `--bg-*`, `--border-*`, `--space-*`).
- Idea codes, names and families come only from the payload (`labels.thm`, `labels.frm`, `labels.thm_group`, `labels.thm_group_names`); a code with no label shows the code; a code with no family is `other`, named `Other`.
- Floors: an idea is drawn only with `MIN_NODE` = 15 songs; a pair counts from `MIN_PAIR` = 5 shared songs; "stands out" is the Punchcard's rule (`LIFT_MIN` 1.35, `COUNT_MIN` 5, imported, never retyped), compared in integer arithmetic; a percentage is printed only for a denominator of 10 or more, else the count.
- Chance is measured against the pool = lyric-coded songs (`s.hl`) with at least one distinct code of that kind; a song counts once per idea (duplicate codes in a song collapse).
- A stand-out is shown by ember colour AND the key/tooltip word `stands out`, never colour alone; revealed non-standout arcs are dashed.
- Phone-first: below `arcsMinWidth()` (720 px of measured width) the chart is replaced by the pairs list (the Table form); no sideways scroll at any width, down to 340 px.
- Song links carry `state={{ fromLabel: 'Back to Data' }}` (inside `SongDrawer`). URL: every value validated, invalid falls back to the default, writes use `replace`, the lens owns only `ide`, `sel` and `drw` and preserves foreign params.
- The Punchcard, Holding the Mic and Animals lenses must not change behaviour.
- Do not run `taskkill /IM node.exe`; stop only processes you started. Never print `ADMIN_PASSWORD` / `DB_PASSWORD`. `git add` explicit paths only (three untracked world-map files in the repo are not ours: `backend/data/world_hex_atlas.json`, `docs/MAIN_PROJECT_EXPLORE_WORLD_HANDOFF.md`, `docs/explore_world_template.html`). Vite can serve a stale transform: `touch` edited files and reload before judging the browser. Repo files are CRLF in the working copy: edit existing files with a Python read/replace/write that preserves line endings, not a PowerShell rewrite.

## Review Focus

1. **Fewer than two drawable ideas / payload without `thm` or `frm` / labels missing:** the lens shows its empty message, draws nothing, throws nothing (Tasks 1, 2, 5).
2. **Forged or stale URL** (`ide=bogus`, `sel=zzz`, `drw=a:b` for a pair that is not drawn, a `drw` or `sel` from the other idea set, a pair key in swapped order): defaults, no selection, drawer closed, URL cleaned; changing `ide` clears `sel` and `drw` (Tasks 3, 5).
3. **An idea with no partner at all** (no pair reaches 5 songs): its tooltip says so, its card lists no partners, nothing throws (Tasks 2, 5).
4. **Honest wording for non-standouts:** a revealed partner below chance is described `less often than chance`, never `stands out`; the big-themes caption sentence appears for Themes only (Tasks 2, 5).
5. **Narrow and mid widths:** the pairs list with no sideways scroll or clipped names at 340 px; at 720 to 900 px, 19 dots and rotated labels do not overlap and nothing leaves the box (Tasks 4, 5).

---

### Task 1: The pure model

**Files:**
- Create: `frontend/src/components/explore/data/themesModel.js`
- Test: `frontend/src/components/explore/data/themesModel.test.js`

**Interfaces:**
- Consumes: `labelFor(labels, labelKey, code)` from `overTimeText.js`; `LIFT_MIN`, `COUNT_MIN` from `punchcardModel.js`; `MIN_N` not needed.
- Produces (all exported):
  - `IDEAS = [{ id: 'thm', label: 'Themes', noun: 'theme' }, { id: 'frm', label: 'Moral arguments', noun: 'moral argument' }]`, `DEFAULT_IDEA = 'thm'`, `MIN_NODE = 15`, `MIN_PAIR = 5`.
  - `buildArcs(songs, labels, { idea } = {}) -> { idea, ideaLabel, noun, pool, nodes, arcs, families, omitted }`:
    - `nodes[i] = { code, label, n, solo, soloShare, group, groupName, groupIndex, partners }`, in display order (Themes: family order from the key order of `labels.thm_group_names`, then songs desc, then code; an unknown or missing family is `other` / `Other`, last; Moral arguments: songs desc, then code; `group`/`groupName` null and `groupIndex` 0). `partners[j] = { code, count, lift, stands }` for every other drawn idea sharing at least `MIN_PAIR` songs with it: standouts first, then count desc, then code.
    - `arcs[i] = { a, b, key, count, lift, stands, songs }` for every pair of drawn ideas with `count >= MIN_PAIR`; `a` is the idea earlier in display order, `key = a + ':' + b`; sorted standouts first, then count desc, then key. `songs` is the shared songs (ascending id).
    - `families = [{ id, name, from, to }]` contiguous node-index ranges for Themes (`[]` for Moral arguments). `omitted` = ideas under `MIN_NODE`. `pool` = number of songs in the pool.
    - `lift = (shared * pool) / (nA * nB)`; `stands = shared >= COUNT_MIN && shared * pool * 100 >= Math.round(LIFT_MIN * 100) * nA * nB` (integer arithmetic).
  - `arcsFor(model, code) -> arc[]`: with a `code`, every arc whose `a` or `b` is that code (all partners); with `null` / unknown, the standout arcs only.
  - `emptyArcs(idea)` shape = the above with empty `nodes` / `arcs` / `families`, `pool 0`, `omitted 0`.

- [ ] **Step 1: Write the failing tests** (`themesModel.test.js`; helper `song(over)` = `{ id: nextId++, hl: true, thm: [], frm: [], ...over }` and `many(n, over)`). Fixture A (Themes), pool 100: 30 songs `thm ['a','b']`, 10 `['a']`, 20 `['b','c']`, 40 `['c']`, 5 `[]`, 3 `hl: false` with `['a','b']`. Assertions:
  - `pool === 100`; with no `thm_group` every node is in family `other` (`groupName 'Other'`) and the order is songs desc: `c (60), b (50), a (40)`.
  - `arcs.map(x => x.key)` is `['b:a', 'c:b']`; `b:a` has `count 30`, `lift 1.5`, `stands true`; `c:b` has `count 20`, `lift` close to `0.667`, `stands false`; no arc for `a`,`c` (0 shared).
  - `a.solo === 10`, `a.soloShare === 0.25`; `c.solo === 40`; `b.solo === 0`.
  - `partners` of `b`: `[a (stands), c]`; of `a`: only `b`.
  - With `labels = { thm: {a:'Alpha',b:'Bravo',c:'Charlie'}, thm_group: {a:'g1',b:'g1',c:'g2'}, thm_group_names: {g1:'Group One',g2:'Group Two'} }`: node order `b, a, c` (family then songs), `families` = `[{id:'g1', name:'Group One', from:0, to:1}, {id:'g2', name:'Group Two', from:2, to:2}]`, labels are `Bravo, Alpha, Charlie`, arc keys `['b:a', 'b:c']`.
  - A song with `thm ['a','a']` counts once (add one and check `a.n`).
  - Add 12 songs `['d']` to a fresh copy: `omitted === 1`, no node `d`.
  - `idea: 'frm'` reads `frm` (a copy of fixture A under `frm`): same numbers, `families` is `[]`, `ideaLabel 'Moral arguments'`.
  - Standout boundary: pool 200 with X and Y each in 100 songs: 67 shared (`lift 1.34`) -> `stands false`; 68 shared (`lift 1.36`) -> `stands true` (fixtures: 67 `[x,y]` + 33 `[x]` + 33 `[y]` + 67 `[z]`; 68 `[x,y]` + 32 `[x]` + 32 `[y]` + 68 `[z]`).
  - `arcsFor(model, 'b')` returns both arcs; `arcsFor(model, null)` and `arcsFor(model, 'zzz')` return only the standout arc; `arcsFor` with a code of `constructor` returns the standouts.
  - Degenerate: `buildArcs(undefined)`, `buildArcs([])`, `buildArcs(songs, undefined)`, songs with no `thm` field, an unknown `idea` (behaves as `thm`), a single drawable idea (nodes length 1, arcs `[]`) never throw; `buildArcs` is deterministic (`JSON.stringify` of two builds is equal, songs omitted from the string by comparing keys/counts).
- [ ] **Step 2: Run to verify RED** - `node --test src/components/explore/data/themesModel.test.js`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `themesModel.js` per the signatures above: build a `Map` of code -> songs (a `Set` per song), a `Map` of pair key -> songs; use `Map`s everywhere a code is a key.
- [ ] **Step 4: Run to verify GREEN.** Expected: PASS.
- [ ] **Step 5: Commit** `git add` both files; message `feat(data): Theme Arcs model (ideas, pairs, stands-out rule)`.

---

### Task 2: Text

**Files:**
- Create: `frontend/src/components/explore/data/themesText.js`
- Test: `frontend/src/components/explore/data/themesText.test.js`

**Interfaces:**
- Consumes: `buildArcs` output (Task 1), `labelFor`, `pct` from `overTimeText.js`, `LIFT_MIN`, `COUNT_MIN`, `browseHref` from `utils/browseUrlState.js`.
- Produces (all exported, pure strings/objects):
  - `EMPTY_MESSAGE = 'Not enough songs carry these ideas yet (an idea needs 15 songs).'`; `KEY_STANDOUT = 'Orange arc: stands out (at least 1.35× chance, 5+ shared songs)'` (numbers from the constants); `KEY_PARTNER = 'Dashed blue arc, shown for the selected idea: shares 5+ songs, about chance or less'`; `KEY_SIZE = 'Dot size = number of songs'`; `BACKDROP = 'The biggest ideas appear in so many songs that they overlap with everything about as often as chance would; arcs show the pairings that go beyond that.'`.
  - `themesCaption(model) -> string`: `Based on N lyric-coded songs that carry at least one theme.` (`moral argument` for frames; `1 lyric-coded song` singular) + ` A song counts once per idea; arcs join ideas that share a song.` + (if `omitted > 0`) ` K ideas in fewer than 15 songs are not drawn.` (`1 idea ... is not drawn.`) + (if the highest `soloShare` among nodes with `n >= 25` is `>= 0.15`; ties by `n` desc then code) ` <Label> stands alone in P% of its songs.` + (Themes only) ` ` + `BACKDROP`.
  - `chanceText(lift) -> '2.3× chance'` (one decimal); `relationText(arc) -> 'stands out' | 'a little above chance' (lift >= 1.1) | 'about chance' (lift >= 0.9) | 'less often than chance'`.
  - `arcTip(model, arc) -> { title: 'A + B', lines: ['N songs together', '2.3× chance, stands out', 'Click to list them.'] }`; `nodeTip(model, node) -> { title, lines: ['N songs', 'Stands alone in P% of them' (only when n >= 10, else 'Stands alone in K of them'), 'Top partners: X (N songs, 2.3×), ...' (up to 3) | 'No pairing shares 5+ songs'] }`.
  - `ideaCard(model, node) -> { title, count, soloLine, partners: [{ code, label, text }] (at most 6, standouts first, `text = '<N> songs, <chanceText>' + ', stands out'` for a standout), hidden: number of partners not listed }`.
  - `resolveNode(model, code) -> node | null` (array `find`, never a plain-object lookup).
  - `themesDrawer(model, key) -> { title, sub, songs, browseHref, note: null } | null`: key `a:b` in the model's order for a drawn arc -> title `A + B`, sub `N songs sharing both`, `browseHref({ themes: [a, b] })` (Themes) or `({ moral_frames: [a, b] })`; key `code` of a drawn idea -> title its label, sub `N songs`, Browse with the one code; anything else (forged, swapped order, other set, `constructor`, non-string, empty) -> `null`.
  - `themesTable(model) -> { head: ['Pair', 'Songs', 'Times chance', 'Stands out'], rows, arcKeys }`: one row per arc in model order, `rows[i] = ['A + B', n, '2.3×', 'Yes' | 'No']`, `arcKeys[i]` the arc key.

- [ ] **Step 1: Write the failing tests** with fixture A + labels from Task 1 (plus `thm_group`), asserting the exact strings above: caption for Themes (pool 100, nothing omitted) is exactly `Based on 100 lyric-coded songs that carry at least one theme. A song counts once per idea; arcs join ideas that share a song. Charlie stands alone in 67% of its songs. ` + `BACKDROP` (`c` has `n 60 >= 25` and the highest `soloShare`, 40/60); caption for frames has no BACKDROP and says `moral argument`; singular pool of 1 is not reachable (fewer than two ideas) so test `lyric-coded song` only through a hand-built model `{ pool: 1, ... }`; `omitted` sentence singular/plural; `relationText` at lifts 1.5 (stands), 1.2 (`a little above chance`), 1.0 (`about chance`), 0.67 (`less often than chance`); `arcTip`/`nodeTip` lines (including the `No pairing shares 5+ songs` line for a node built from a fixture with no pair of 5); `ideaCard` limits to 6 partners and reports `hidden`; `themesDrawer` for `b:a` (title, sub, `browseHref` equals `browseHref({ themes: ['b','a'] })`), for `a` (single code), `null` for `a:b` (swapped), `zzz`, `a:b:c`, `''`, `null`, `undefined`, `42`, `constructor`, `__proto__`, and for a frames model the href uses `moral_frames`; `themesTable` rows, order and `arcKeys`; `resolveNode` returns null for `constructor`.
- [ ] **Step 2: Run to verify RED** - `node --test src/components/explore/data/themesText.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `themesText.js`.
- [ ] **Step 4: Run to verify GREEN.** Expected: PASS.
- [ ] **Step 5: Commit** `git add` both files; message `feat(data): Theme Arcs text (caption, key, tips, drawers, table)`.

---

### Task 3: URL state

**Files:**
- Modify: `frontend/src/utils/lensUrlState.js` (add after the Mic section)
- Test: `frontend/src/utils/lensUrlState.test.js` (append; extend the import)

**Interfaces:**
- Produces: `THEME_IDEAS = ['thm', 'frm']`, `deriveThemes(params) -> { idea, selected, drawer }` (defaults `'thm'`, `null`, `null`), `formatThemes(state, prevParams) -> URLSearchParams`. `ide` is valid when in `THEME_IDEAS` and written only for `frm`; `sel` valid when it matches the existing `FOCUS_RE` (`^[A-Za-z0-9_-]{1,40}$`); `drw` valid when it matches `^[A-Za-z0-9_-]{1,40}(:[A-Za-z0-9_-]{1,40})?$` (the Mic's `MIC_DRAWER_RE`; reuse it). `formatThemes` deletes its own params (`ide`, `sel`, `drw`) first and keeps every other param. Whether `sel` / `drw` fit the loaded data is for the lens.

- [ ] **Step 1: Write the failing tests:** defaults for empty params; `ide=frm` read, `ide=bogus` and `ide=` fall back; `sel` valid (`animal_suffering`) and invalid (`a b`, `a:b`, `''`, 41 chars, `<script>`) -> `null`; `drw` valid (`a`, `a:b`, `moral_duty:care_ethics`) and invalid (`a b`, `a:b:c`, `:x`, `x:`, `''`, `<script>`) -> `null`; `formatThemes` omits defaults, writes `ide=frm&sel=...&drw=...`, refuses invalid values, clears a closed drawer and a cleared selection, keeps a foreign param (`page=3`); `formatThemes(deriveThemes(p), p)` is stable and idempotent.
- [ ] **Step 2: Run to verify RED** - `node --test src/utils/lensUrlState.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** in the style of `deriveMic` / `formatMic`.
- [ ] **Step 4: Run to verify GREEN.** Expected: PASS.
- [ ] **Step 5: Commit** `git add` both files; message `feat(data): Theme Arcs URL state (ide, sel, drw)`.

---

### Task 4: Geometry

**Files:**
- Create: `frontend/src/components/explore/data/themesGeometry.js`
- Test: `frontend/src/components/explore/data/themesGeometry.test.js`

**Interfaces:**
- Consumes: the model (Task 1).
- Produces (exported): `ARCS_MIN_WIDTH = 720`, `arcsMinWidth()`, `BASE_Y = 295`, `HEIGHT = 430`, `PAD = 55`, `layoutArcs(model, width) -> { w, h, baseY, nodes: [{ code, x, y, r }], arcs: [{ key, a, b, x1, x2, rx, ry, d, sw, stands }], labels: [{ code, x, y }] }` and `hitTest(layout, x, y, visibleKeys) -> { kind: 'node', code } | { kind: 'arc', key } | null`.
  - Node `x` evenly spread from `PAD` to `width - PAD` (one node sits in the middle), `y = BASE_Y`, `r = max(5.5, sqrt(n / maxN) * 14)`.
  - Arc: `rx = span / 2`, `ry = min(260, max(26, span * 0.42))`, path `M x1,BASE_Y A rx,ry 0 0,1 x2,BASE_Y` (left to right, over the top); `sw` for a standout = `min(6.5, 1.4 + (lift / maxStandoutLift) * 4.5)`, for a non-standout `1.6`.
  - `hitTest`: a node whose centre is within `r + 4` of the point wins; otherwise the visible arc (key in `visibleKeys`, a `Set`) whose curve (sampled at 24 points) is nearest within `max(6, sw / 2 + 4)`; ties go to the standout; nothing near -> `null`. Non-finite input -> `null`.

- [ ] **Step 1: Write the failing tests:** for the Task 1 fixture A at widths 720 and 1080 and a 19-node frames model: node `x` strictly increasing inside `[PAD, width - PAD]`, every `r >= 5.5`, `y === BASE_Y`; arcs `x1 < x2`, `d` starts with `M` and contains ` A `, `ry <= 260`, `sw` of a standout `>= 1.4` and `<= 6.5`, non-standout `sw === 1.6`; `arcsMinWidth() === 720`; deterministic (same layout twice, `JSON.stringify`); `layoutArcs` at width 300 and with an empty model returns finite numbers and no nodes; `hitTest` at a dot centre returns that node, at an arc's apex `((x1 + x2) / 2, BASE_Y - ry)` returns that arc when its key is in `visibleKeys` and `null` when it is not, far from everything returns `null`, a point on a dot sitting under an arc returns the node, `hitTest(layout, NaN, 0, new Set())` is `null`.
- [ ] **Step 2: Run to verify RED** - `node --test src/components/explore/data/themesGeometry.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `themesGeometry.js` (elliptical half-arc sampled as `x = cx - rx*cos(t)`, `y = BASE_Y - ry*sin(t)`, `t` in `[0, pi]`).
- [ ] **Step 4: Run to verify GREEN.** Expected: PASS.
- [ ] **Step 5: Commit** `git add` both files; message `feat(data): Theme Arcs geometry (layout, hit test)`.

---

### Task 5: The lens, route, strip and built card

**Files:**
- Create: `frontend/src/components/explore/data/ThemesChart.jsx`, `frontend/src/components/explore/data/ThemesLens.jsx`
- Modify: `frontend/src/App.jsx` (route `themes` inside the `DataPage` group, after `voices`), `frontend/src/utils/dataLenses.js` (`arcs` -> `built: true`), `frontend/src/utils/dataLenses.test.js`, `frontend/src/styles/components.css` (a `data-arcs-*` block after the Mic block)
- Test: `frontend/src/utils/dataLenses.test.js`, `noInnerHtml.test.js` (existing)

**Interfaces:**
- Consumes: Tasks 1-4; `ChartFrame` (`title, legend, caption, empty, minChartWidth, table: {head, rows, onRow}`, `children(width)`), `SongDrawer`, `LensTooltip`, `Toggle`; copy the `toBody` portal, `rootRef`, `tip` state and the `ready` / stale-value effect from `MicLens.jsx` / `AnimalsLens.jsx`.
- Produces: default exports `ThemesChart` (`{ width, model, layout?, selected, onTip, onSelect, onOpenArc }`; `onSelect(code | null)`, `onOpenArc(key)`) and `ThemesLens` (no props).

- [ ] **Step 1: Write the failing test** in `dataLenses.test.js`: built lenses become `['sound', 'time', 'punch', 'animals', 'mic', 'arcs']`, and `arcs` has `to === '/explore/data/themes'` and `stripLabel === 'Theme Arcs'`. Run `node --test src/utils/dataLenses.test.js` - Expected: FAIL; then set `built: true` on `arcs` and re-run - Expected: PASS.
- [ ] **Step 2: Implement `ThemesChart.jsx`:** an SVG of the layout at `width` (height `HEIGHT`): a baseline, family run headings above a Themes run (one text per `families` entry, coloured by family), the arcs (`visible` = `arcsFor(model, active)` where `active` = hovered idea else `selected`; standouts ember at opacity 0.55, a revealed non-standout dashed (`stroke-dasharray`) in `--explore-cat-1` at 0.9; arcs not visible are not drawn when an idea is active, drawn faded 0.05 otherwise only if the active idea hides them), the dots (family colour via `--explore-cat-*`, a Moral arguments dot uses one token that is not `--explore-cat-1`, the active dot ringed), the rotated labels `Name (n)` under the dots, and ONE overlay rect that hit-tests with `hitTest` (pointer move: a node sets the hover and calls `onTip(nodeTip)`, an arc calls `onTip(arcTip)`, nothing clears both; pointer leave clears; touch pointers never set hover; click: a node calls `onSelect(code)` (the same selected code calls `onSelect(null)`), an arc calls `onOpenArc(key)`, empty space calls `onSelect(null)`). Each dot is also a `g` with `role="button"`, `tabIndex={0}`, `aria-pressed`, an `aria-label` (`Name, N songs`), Enter / Space selecting it and focus revealing its partners (so the chart is reachable by keyboard). No `innerHTML`.
- [ ] **Step 3: Implement `ThemesLens.jsx`:** state from `deriveThemes(useSearchParams()[0])`; `update(patch)` = `setParams(prev => formatThemes({ ...deriveThemes(prev), ...patch }, prev), { replace: true })`; `model = useMemo(() => buildArcs(songs, labels, { idea: state.idea }), ...)`; `empty = model.nodes.length < 2`; a control line `Ideas` (`Toggle` over `IDEAS`; changing it calls `update({ idea, selected: null, drawer: null })` and clears the tooltip); `ChartFrame title="Theme arcs"`, `legend` = the key (`KEY_STANDOUT`, `KEY_PARTNER`, `KEY_SIZE` with sample strokes), `caption={empty ? null : themesCaption(model)}`, `empty={empty ? EMPTY_MESSAGE : null}`, `minChartWidth={arcsMinWidth()}`, `table={{ ...themesTable(model), onRow: i => open(arcKeys[i]) }}`; the idea card (`ideaCard`) for the resolved selection, with an `Open N songs` button (`open(code)`) and the partner list; `SongDrawer` from `themesDrawer(model, state.drawer)` with `returnFocusRef`; the stale effect (once `ready`, a `sel` that `resolveNode` cannot find or a `drw` whose `themesDrawer` is null is dropped from the URL); `LensTooltip` and the drawer via `toBody`.
- [ ] **Step 4: Wire the route and CSS.** `App.jsx`: import and add `<Route path="themes" element={<ThemesLens />} />` inside the `DataPage` group. `components.css`: `data-arcs-*` rules (the chart's strokes, dots, labels, family headings, the card, the key strokes, a visible `:focus-visible` outline on the dot groups, the card's partner list that wraps and never overflows; tokens only; `prefers-reduced-motion` needs nothing animated).
- [ ] **Step 5: Static checks** (from `frontend/`): `npm run lint` - Expected: 0 errors (4 known warnings elsewhere); `node --test src/components/explore/data/noInnerHtml.test.js` - Expected: PASS; `npm run build` - Expected: completes.
- [ ] **Step 6: Browser check** (public data; no admin login; the servers may already run on :5000 / :5173, check before starting any; `touch` edited files, reload). With the Chrome tools open `http://localhost:5173/explore/data/themes` and confirm: Themes view with 15 dots in four family runs, orange arcs including Ecological Devastation to Wildlife Extinction, the key, the caption (backdrop sentence and the Human Health line); hover Captivity (blue dashed partners appear, others fade, tooltip); click a dot (idea card, `?sel=` written, `Open N songs` drawer with a Browse link and `?drw=`); click an orange arc (drawer `A + B`, Browse count equal to the drawer count: open the Browse link and compare); switch to Moral arguments (19 dots, `?ide=frm`, selection and drawer cleared); Table view; reload `?ide=frm&sel=ecocentrism` (selection returns) and `?ide=bogus&sel=zzz&drw=a:b` (defaults, URL cleaned); set `.data-lens` `max-width` to 900px, 760px (chart, labels not overlapping), 700px, 420px and 340px (pairs list, `scrollWidth <= clientWidth`, no clipped names); Punchcard, Holding the Mic and Animals still load. Report what you saw.
- [ ] **Step 7: Run the whole frontend suite** - `node --test` (from `frontend/`). Expected: all pass.
- [ ] **Step 8: Commit** `git add` the two components, `App.jsx`, `dataLenses.js`, `dataLenses.test.js`, `components.css`; message `feat(data): Theme Arcs lens, route and live landing card`.

---

### Task 6: Landing miniature

**Files:**
- Create: `frontend/src/components/explore/data/ThemesPreview.jsx`
- Modify: `frontend/src/components/explore/data/previewModel.js` (`themesPreview`), `frontend/src/components/explore/data/DataLanding.jsx`, `frontend/src/styles/components.css` (small rules if needed)
- Test: `frontend/src/components/explore/data/previewModel.test.js` (append)

**Interfaces:**
- Produces: `themesPreview(songs, labels, { w = 320, h = 150 } = {}) -> { dots: [{ x, y, r, colourIndex }], arcs: [{ d, sw }] }` built from `buildArcs(songs, labels, { idea: 'thm' })`: all drawn ideas on a line at `y = h * 0.7`, `r` between 2 and 5 by songs, only the standout arcs (half-ellipses as in `layoutArcs`, scaled to fit the box, `sw` 1 to 3), every coordinate inside `[0, w] x [0, h]` (including radii and arc tops); `{ dots: [], arcs: [] }` when fewer than two ideas are drawn. Default export `ThemesPreview({ songs, labels })` (memoised, `aria-hidden`, same `viewBox` and classes pattern as `PunchcardPreview.jsx`, ember strokes for arcs, family tokens for dots).

- [ ] **Step 1: Write the failing tests:** dots inside the box including radii, arcs inside the box (parse `d` numbers), arcs only for standouts (count equals the standout count of fixture A: 1), `colourIndex` follows the family, deterministic; `themesPreview([])`, `themesPreview(undefined)` and a one-idea dataset return `{ dots: [], arcs: [] }` without throwing.
- [ ] **Step 2: Run to verify RED** - `node --test src/components/explore/data/previewModel.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `themesPreview`, `ThemesPreview.jsx` and the `DataLanding.jsx` branch (`lens.id === 'arcs'`).
- [ ] **Step 4: Run to verify GREEN**, then `npm run lint` (0 errors) and `node --test` (all pass).
- [ ] **Step 5: Browser check:** `http://localhost:5173/explore/data` shows a live "Which ideas travel together?" card with a miniature (not "Coming soon"), clicking it opens the lens, and the strip has a `Theme Arcs` pill (`touch` edited files first).
- [ ] **Step 6: Commit** `git add` the files; message `feat(data): Theme Arcs landing miniature`.

---

### Task 7: Docs and full verification

**Files:**
- Modify: `CLAUDE.md`, `docs/PRD.md`, `docs/PROJECT_STATE.md`, `docs/PROJECT_PLAN.md`

- [ ] **Step 1: Update `CLAUDE.md`** (the Data-area bullet, after the Phase 6a text): Phase 6b, `/explore/data/themes` = `ThemesLens`; `themesModel.js` (`buildArcs`: pool, nodes in family order, arcs from 5 shared songs, the Punchcard's stands-out rule in integer arithmetic, `arcsFor`), `themesText.js`, `themesGeometry.js` (`ARCS_MIN_WIDTH` 720, `hitTest`), `ThemesChart.jsx`, `ThemesPreview.jsx`, URL `ide` / `sel` / `drw` (`deriveThemes` / `formatThemes`), the dropped "Most frequent" toggle, the pairs list on phones.
- [ ] **Step 2: Update `docs/PRD.md`** (feature row for `/explore/data/themes`), `docs/PROJECT_PLAN.md` (Phase 6b built, awaiting smoke) and `docs/PROJECT_STATE.md` (Latest bullet, sequence step 4 complete after merge with Phase 7 cleanup next, changelog, the author's calls in the Decision Log).
- [ ] **Step 3: Full verification.** From `frontend/`: `node --test`, `npm run lint`, `npm run build`, `npm run check:bundle` (`ok`). From `backend/`: `npm test` and `npm run smoke:public` (unchanged; report the counts).
- [ ] **Step 4: Commit** `git add CLAUDE.md docs/PRD.md docs/PROJECT_STATE.md docs/PROJECT_PLAN.md`; message `docs: Explore Data Phase 6b (Theme Arcs) built`.
- [ ] **Step 5: Hand the curator the smoke test** as numbered steps (program, address, exact click, expected result), from the spec's Smoke test 1-10. Wait for the report and an explicit "Merge"; push only when asked.

---

## Self-review

- **Spec coverage:** Themes | Moral arguments toggle, 15-song floor and omitted note, family order and colours, resting standout arcs by the Punchcard's rule, hover and select revealing all 5+ partners (non-standouts dashed, honest wording), idea card with stands-alone share and partners, key, caption with the backdrop sentence and the data-derived solo line, pair and idea drawers with exact Browse links, Table view, phone pairs list below 720 px, empty message, URL `ide` / `sel` / `drw`, landing card and miniature, smoke steps: Tasks 1-7. The dropped "Most frequent" toggle is a non-goal.
- **Names:** `buildArcs`, `arcsFor`, `IDEAS`, `MIN_NODE`, `MIN_PAIR`, `themesCaption`, `themesDrawer`, `themesTable`, `ideaCard`, `resolveNode`, `nodeTip`, `arcTip`, `layoutArcs`, `hitTest`, `arcsMinWidth`, `deriveThemes`, `formatThemes`, `themesPreview` are used with the same signatures where consumed.
- **Review Focus:** each item has a test or a browser step in the owning task (empty and malformed: Tasks 1, 2, 5; forged URL: Tasks 2, 3, 5; no partner: Tasks 2, 5; honest wording: Task 2; narrow and mid widths: Tasks 4, 5).
- **One call beyond the spec:** each dot is also a focusable `button`-role group so the chart is keyboard-reachable (the spec left the keyboard path vague); the Table view and idea card still carry the same facts.
- **Proportion:** signatures, values and assertions only; arc curve shape, label placement details, stroke widths and family colour order are the builder's inside the stated rules.
