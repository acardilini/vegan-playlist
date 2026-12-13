# Explore > Data, Phase 6a: Holding the Mic lens Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `/explore/data/voices` ("Who is holding the mic?"): one row per narrative perspective with a share bar, five trait dots (Emotions | Vocal delivery | Genres), typical sound, voice and dot drawers, a phone card layout, URL state, and a live landing card with a miniature.

**Architecture:** Frontend only. The pure Punchcard model (`buildPunchcard`) supplies rows x columns, shares, lift and floors; a new pure `micModel` shapes it into voices; `micText` and URL state are pure and `node --test`-tested; the page is an HTML grid of buttons with a small SVG dot per cell, inside the existing kit (`ChartFrame`, `SongDrawer`, `LensTooltip`, `Toggle`).

**Tech Stack:** React 18 + Vite, react-router-dom, `node:test`, CSS tokens in `frontend/src/styles/components.css`.

**Spec:** `docs/superpowers/specs/2026-12-13-explore-data-phase6a-holding-the-mic-design.md` (approved by the curator 2026-12-13). Where this plan and the spec differ, the spec wins.

**Branch:** the executor creates `session-explore-data-phase6a` from `main` before Task 1. Paths are repo-relative; frontend commands run from `frontend/`.

## Global Constraints

- Frontend only; no backend, payload or route change; no new network request (reads the outlet context `{data, songs, labels, meta}`).
- No `innerHTML` / `dangerouslySetInnerHTML` under `components/explore/data/` (`noInnerHtml.test.js`). Voice names, trait names and song text are React text nodes.
- Tokens only (`--explore-cat-*`, `--accent-ember-60`, `--text-*`, `--bg-*`, `--border-*`, `--space-*`).
- Perspective, emotion, vocal-style and genre codes come only from the payload (`labels.persp`, `labels.emo`, `labels.avoc`, `labels.genres`); a code with no label shows the code. The only hard-coded copy is `VOICE_NOTES` (one line per known perspective code; an unknown code shows none).
- Floors: a voice row needs `MIN_N` (10) lyric songs with a perspective; fewer = a chip with a count and no percentage. Median BPM/LUFS only from 10 audio-analysed songs, else `—`. A percentage is only ever printed for a denominator of 10 or more (rows already guarantee it).
- "Stands out" is the Punchcard's rule (`LIFT_MIN` 1.35, `COUNT_MIN` 5), shown by ember colour AND a ring, never colour alone.
- Phone-first: the grid reflows to stacked voice cards below `MIC_STACK_W` (640 px of measured width); no sideways scroll at any width.
- Song links carry `state={{ fromLabel: 'Back to Data' }}` (inside `SongDrawer`). URL: every value validated, invalid falls back to the default, writes use `replace`, the lens owns only `cmp` and `drw` and preserves foreign params.
- The Punchcard's Build-your-own menu and URL allow-list must not change (`DIM_KEYS`, `PUNCH_DIMS`).
- Do not run `taskkill /IM node.exe`; stop only processes you started. Never print `ADMIN_PASSWORD` / `DB_PASSWORD`. `git add` explicit paths only. Vite can serve a stale transform: `touch` edited files and reload before judging the browser. Repo files are CRLF in the working copy: edit existing files with a Python read/replace/write that preserves line endings, not a PowerShell rewrite.

## Review Focus

1. **Vocal delivery with too few audio songs for a voice** (e.g. a voice of 10 whose audio songs number under 10): the voice is still listed (voices come from perspective counts, not from the audio-limited grid), its dots show as empty and its sound shows `—`; nothing throws (Tasks 2, 5).
2. **No perspective in the payload / older labels / tiny data:** the lens shows its empty message, draws nothing, throws nothing (Tasks 2, 3, 5).
3. **Forged or stale URL** (`cmp=bogus`, `drw=zzz`, `drw=cow:zzz`, a `drw` for a voice or trait that the other comparison does not draw): defaults, drawer closed, URL cleaned; changing the comparison closes the drawer (Tasks 4, 5).
4. **A voice with fewer than 10 songs:** a chip with a count only; its drawer works; it never gets a percentage (Tasks 2, 3, 5).
5. **Narrow widths and long names:** stacked cards with no sideways scroll and no clipped text at 340 px (Task 5).

---

### Task 1: Emotions in the Punchcard model, and row/column caps

**Files:**
- Modify: `frontend/src/components/explore/data/punchcardModel.js` (add `DIMENSIONS.emo`; `buildPunchcard` takes `rowMax` / `colMax`)
- Modify: `frontend/src/components/explore/data/punchcardText.js` (`BROWSE_KEYS.emo`)
- Test: `frontend/src/components/explore/data/punchcardModel.test.js`, `frontend/src/components/explore/data/punchcardText.test.js` (append)

**Interfaces:**
- Produces: `DIMENSIONS.emo = { key: 'emo', label: 'Emotions', labelKey: 'emo', max: 6, valuesOf: lyric(s => distinct(s.emo)) }` (not in `DIM_KEYS`); `buildPunchcard(songs, { rowDim, colDim, rowMax, colMax })` where a missing or non-positive-integer cap falls back to that dimension's own `max`; `BROWSE_KEYS.emo === 'emotions'`; `cellBrowseHref('persp', 'X', 'emo', 'OUTRAGE')` returns a Browse href containing `perspective=X` and `emotions=OUTRAGE`.

- [ ] **Step 1: Write the failing tests:** `emo valued from lyric songs only` (a song with `hl: false` gives `[]`, duplicates are collapsed); `DIM_KEYS is unchanged` (still the 12 existing keys, so Build your own has no Emotions); `rowMax and colMax cap the axes and count the rest as cut` (a synthetic grid of 6 persp x 6 emo with `rowMax: 3, colMax: 2` returns 3 rows, 2 cols, `cut.rows === 3`, `cut.cols === 4`, and omitting the caps keeps today's behaviour); `an invalid cap (0, -1, 2.5, 'x') falls back to the dimension max`; `cellBrowseHref persp x emo` contains both filters; `cellBrowseHref persp x avoc` and `persp x g` still work.
- [ ] **Step 2: Run to verify RED** — from `frontend/`: `node --test src/components/explore/data/punchcardModel.test.js src/components/explore/data/punchcardText.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** the dimension, the caps (pass them into the private `axis(dim, counts)` as an optional third argument used instead of `dim.max`), and `BROWSE_KEYS.emo`.
- [ ] **Step 4: Run to verify GREEN** — the same command plus `node --test src/utils/lensUrlState.test.js` (the Punchcard allow-list test must still pass). Expected: PASS.
- [ ] **Step 5: Commit** `git add` the four files; message `feat(data): Emotions dimension and axis caps in the Punchcard model`.

---

### Task 2: Mic model

**Files:**
- Create: `frontend/src/components/explore/data/micModel.js`
- Test: `frontend/src/components/explore/data/micModel.test.js`

**Interfaces:**
- Consumes: `buildPunchcard` (Task 1), `MIN_N`, `quantile` from `./beeswarmModel.js`.
- Produces (named exports):
  - `COMPARISONS = [{ id: 'emo', label: 'Emotions' }, { id: 'avoc', label: 'Vocal delivery' }, { id: 'g', label: 'Genres' }]`, `DEFAULT_CMP = 'emo'`, `ROW_MAX = 7`, `COL_MAX = 5`, `MIC_STACK_W = 640`, `SIZE_REFS = [0.1, 0.4, 0.8]`.
  - `micDotRadius(pct) -> number`: `1.5` for a value that is not above 0, else `max(3, sqrt(pct) * 16)`.
  - `buildMic(songs, { cmp }) -> { cmp, cmpLabel, punch, cols, voices, small, lyricSongs, audioSongs }`: `cmp` falls back to `DEFAULT_CMP`; `punch = buildPunchcard(songs, { rowDim: 'persp', colDim: cmp, rowMax: ROW_MAX, colMax: COL_MAX })`; `cols = punch.cols` (`[{key, n}]`); `lyricSongs` = lyric songs (`hl`) with a perspective (`persp`); `audioSongs` = those that also have `ha`.
    - `voices` (the same list and order whatever `cmp`): perspective codes carried by 10 or more lyric songs, ordered by song count descending then code, at most `ROW_MAX`; each `{ code, n, share: n / lyricSongs, songs (sorted by id), audioN, medBpm, medLufs, denom, cells }` where `audioN` = its `ha` songs, `medBpm` / `medLufs` = the median of its finite `bpm` / `lufs` among `ha` songs, or `null` when fewer than 10 such values, `denom` = that voice's row count in `punch` (0 when `punch` has no row for it), and `cells` = `punch.cells` for that row, ordered by column (`[]` when `punch` has no row).
    - `small`: perspective codes carried by 1-9 lyric songs, `[{ code, n, songs }]`, ordered by count descending then code.
  - Missing or malformed `songs` gives `voices: []`, `small: []`, zero counts, never a throw.

- [ ] **Step 1: Write the failing tests** (`micModel.test.js`, synthetic songs through a `song(over)` helper with `id, hl, ha, persp, emo, avoc, g, bpm, lufs`): voices are the 10+ voices ordered by count then code; a 9-song voice is in `small`, not `voices`; the voice list and order are identical for `emo`, `avoc` and `g`; `share` is of all lyric songs with a perspective (including small voices); a song counts once per voice; cells carry `pct` of the voice's eligible songs; Vocal delivery uses only audio songs (`denom` is the audio count); a voice with 10 lyric songs but 6 audio songs under `avoc` is still listed with `cells: []` and `denom: 0` and `medBpm: null`; medians are exact (e.g. values 100, 120, 140 repeated to 10+ -> 120) and `null` under 10; `cols` has at most 5 entries, the commonest first; `cmp: 'bogus'` behaves as `emo`; `micDotRadius`: `0 -> 1.5`, `0.01 -> 3`, `0.4 -> sqrt(0.4) * 16`, `1 -> 16`; empty, undefined, no-perspective and one-voice inputs return empty structures without throwing; two builds deepEqual; input order does not change the output.
- [ ] **Step 2: Run to verify RED** — `node --test src/components/explore/data/micModel.test.js`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement `micModel.js`** (pure; build `voices` from perspective counts over all lyric songs, then look each voice up in `punch.rows` / `punch.cells` by key).
- [ ] **Step 4: Run to verify GREEN** — the same command. Expected: PASS.
- [ ] **Step 5: Commit** `git add` both files; message `feat(data): Holding the Mic model (voices, caps, medians)`.

---

### Task 3: Mic text

**Files:**
- Create: `frontend/src/components/explore/data/micText.js`
- Test: `frontend/src/components/explore/data/micText.test.js`

**Interfaces:**
- Consumes: `buildMic` result (Task 2); from `./punchcardText.js`: `cellDrawer`, `cellTip`, `punchTable`, `resolveCell`, `cellKey`, `codeLabel`; `labelFor`, `pct` from `./overTimeText.js`; `browseHref` from `../../../utils/browseUrlState.js`; `LIFT_MIN`, `COUNT_MIN`.
- Produces (named exports):
  - `EMPTY_MESSAGE = 'Not enough songs carry a perspective yet (needs 10 per voice).'`; `VOICE_NOTES` (the six lines in the spec, keyed by `CRITIC_PHILOSOPHER`, `ACTIVIST_LIBERATOR`, `STORYTELLER`, `CAPTIVE_ANIMAL`, `WITNESS`, `OPPRESSOR`); `voiceNote(code) -> string | null` (own keys only: `voiceNote('constructor')` is `null`).
  - `KEY_STANDOUT = 'Stands out: at least 1.35× the average, 5+ songs'` (numbers from `LIFT_MIN` / `COUNT_MIN`), `KEY_TYPICAL = 'Typical'`, `sizeRefLabels = ['10%', '40%', '80%']`.
  - `micCaption(model) -> string`: `Based on N lyric-coded songs with a narrative perspective. A song counts once per voice.` + for `avoc`: ` Vocal delivery covers the M of them with audio analysis.` + for `g`: ` Songs with the genre Other are not drawn.` (singular `1 lyric-coded song`).
  - `shareLine(voice) -> '436 songs · 43%'`; `soundLines(voice) -> { bpm: '143 BPM' | '—', lufs: '-8.2 LUFS' | '—' }` (BPM rounded to a whole number, LUFS to one decimal).
  - `voiceLabel(labels, code) -> string` (`labelFor(labels, 'persp', code)`); `traitLabel(model, labels, code)` (`codeLabel(labels, model.cmp, code)`).
  - `micTable(model, labels) -> { head, rows, cellKeys }` (= `punchTable(model.punch, labels)`).
  - `micTip(model, cell, labels) -> { title, lines }` (= `cellTip(model.punch, cell, labels)`).
  - `micDrawer(model, key, labels) -> { title, sub, songs, browseHref, note } | null`: a key of `voice` resolves a drawn voice or a `small` voice (title the voice label, sub `N songs`, `browseHref({ perspective: [code] })`, note `Browse counts a code anywhere on a song, so it can list more songs than this view.`); a key of `voice:trait` resolves through `cellDrawer(model.punch, key, labels)`; anything else, an empty cell or a malformed key is `null`.

- [ ] **Step 1: Write the failing tests:** `voiceNote` for each known code, an unknown code and `'constructor'`; caption for each `cmp` (counts, singular, the avoc and g sentences); `shareLine`; `soundLines` with values, with nulls, rounding; `micTable` equals the Punchcard pairs table for the same build; `micDrawer` for a voice, a small voice (works, no percentage in `sub`), a cell (Browse href contains `perspective=` and `emotions=` / `vocal_style=` / `parent_genres=`), a stale cell, a forged key (`'zzz'`, `'a:b:c'`, `''`, `null`, a key for a voice the other comparison dropped) -> `null`; `KEY_STANDOUT` text carries the thresholds; `EMPTY_MESSAGE` exact.
- [ ] **Step 2: Run to verify RED** — `node --test src/components/explore/data/micText.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement `micText.js`** (pure plain strings).
- [ ] **Step 4: Run to verify GREEN.** Expected: PASS.
- [ ] **Step 5: Commit** `git add` both files; message `feat(data): Holding the Mic text (caption, key, drawers, notes)`.

---

### Task 4: URL state

**Files:**
- Modify: `frontend/src/utils/lensUrlState.js` (add after the Animals section)
- Test: `frontend/src/utils/lensUrlState.test.js` (append; extend the import)

**Interfaces:**
- Produces: `MIC_CMPS = ['emo', 'avoc', 'g']`, `deriveMic(params) -> { cmp, drawer }`, `formatMic(state, prevParams) -> URLSearchParams`. Defaults `cmp 'emo'` (omitted from the URL), `drawer null`. `drw` is valid when it matches `^[A-Za-z0-9_-]{1,40}(:[A-Za-z0-9_-]{1,40})?$`. `formatMic` deletes its own params (`cmp`, `drw`) first and keeps every other param.

- [ ] **Step 1: Write the failing tests:** defaults for empty params; `cmp=avoc` and `g` read; `cmp=bogus` and `cmp=` fall back; `drw` valid forms (`CRITIC_PHILOSOPHER`, `CRITIC_PHILOSOPHER:OUTRAGE`, `ACTIVIST_LIBERATOR:hip-hop`) and invalid (`a b`, `a:b:c`, `:x`, `x:`, empty, 82 chars, `<script>`); `formatMic` omits defaults, writes `cmp=avoc&drw=...`, refuses invalid values, clears a closed drawer, keeps a foreign param (`page=3`); `formatMic(deriveMic(p), p)` is stable.
- [ ] **Step 2: Run to verify RED** — `node --test src/utils/lensUrlState.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `deriveMic` / `formatMic` / `MIC_CMPS` in the style of `deriveAnimals`.
- [ ] **Step 4: Run to verify GREEN.** Expected: PASS.
- [ ] **Step 5: Commit** `git add` both files; message `feat(data): Holding the Mic URL state (cmp, drw)`.

---

### Task 5: The lens, route, strip and built card

**Files:**
- Create: `frontend/src/components/explore/data/MicLens.jsx`, `frontend/src/components/explore/data/MicGrid.jsx`
- Modify: `frontend/src/App.jsx` (route `voices` inside the `DataPage` group, after `animals`), `frontend/src/utils/dataLenses.js` (`mic` -> `built: true`), `frontend/src/utils/dataLenses.test.js`, `frontend/src/styles/components.css` (a `data-mic-*` block after the Animals block)
- Test: `frontend/src/utils/dataLenses.test.js`, `noInnerHtml.test.js` (existing)

**Interfaces:**
- Consumes: Tasks 1-4; `ChartFrame` (`title, legend, caption, empty, table: {head, rows, onRow}`; no `minChartWidth`, so the Chart/Table toggle stays), `SongDrawer`, `LensTooltip`, `Toggle`; copy the `toBody` portal, `rootRef`, `tip` state and the `ready` / stale-value effect from `AnimalsLens.jsx` / `PunchcardLens.jsx`.
- Produces: default exports `MicLens` (no props) and `MicGrid` (`{ width, model, labels, onTip, onOpen }`; `onOpen(key)` takes `voice` or `voice:trait`).

- [ ] **Step 1: Write the failing test** in `dataLenses.test.js`: built lenses become `['sound', 'time', 'punch', 'animals', 'mic']`, and `mic` has `to === '/explore/data/voices'` and `stripLabel === 'Holding the Mic'`. Run `node --test src/utils/dataLenses.test.js` — Expected: FAIL; then set `built: true` on `mic` and re-run — Expected: PASS.
- [ ] **Step 2: Implement `MicGrid.jsx`:** an HTML grid. Header line (voice, the five trait names from `traitLabel`, `Typical sound`). Per voice from `model.voices`: a name button (`onOpen(code)`), `voiceNote`, a share bar (`width` = `max(4%, share)`) with `shareLine`, five dot `button`s in `model.cols` order (an empty or missing cell is a small neutral dot with no button action; each real dot: `<svg viewBox="0 0 38 38">` with a circle of radius `micDotRadius(cell.pct)`, ember fill plus a ring circle when `cell.standout`, blue otherwise; the percentage under it; `aria-label` = `micTip` title + `N songs, P% of the voice` + `stands out` when it does; pointer move (not touch) calls `onTip` with `micTip`, leave clears it; click calls `onOpen(cellKey(voice, col))`), and `soundLines`. Below the grid a chips row `Smaller voices:` with one `button` per `model.small` entry (`Clinical Analyst (7)`) calling `onOpen(code)`; the row is absent when `small` is empty. The root gets the class `is-stacked` when `width < MIC_STACK_W`. No `innerHTML`.
- [ ] **Step 3: Implement `MicLens.jsx`:** state from `deriveMic(useSearchParams()[0])`; `update(patch)` = `setParams(prev => formatMic({ ...deriveMic(prev), ...patch }, prev), { replace: true })`; `model = useMemo(() => buildMic(songs, { cmp: state.cmp }), ...)`; control line `Compare across` (`Toggle` over `COMPARISONS`; changing it calls `update({ cmp, drawer: null })` and clears the tooltip); `ChartFrame title="Holding the mic"`, `legend` = the key (plain text plus two sample dots plus the three size reference dots with `sizeRefLabels`), `caption={empty ? null : micCaption(model)}`, `empty={model.voices.length < 2 ? EMPTY_MESSAGE : null}`, `table={{ ...micTable(model, labels), onRow: i => open(cellKeys[i]) }}`; `SongDrawer` from `micDrawer(model, state.drawer, labels)` with `returnFocusRef`; the stale-drawer effect (once `ready`, a `drw` whose `micDrawer` is null is dropped from the URL); `LensTooltip` and the drawer via `toBody`.
- [ ] **Step 4: Wire the route and CSS.** `App.jsx`: import and add `<Route path="voices" element={<MicLens />} />` inside the `DataPage` group. `components.css`: `data-mic-*` rules (CSS grid with columns `minmax(190px, 1.4fr) repeat(5, minmax(52px, 1fr)) minmax(96px, 0.8fr)`; the share bar; dot buttons with a visible `:focus-visible` outline; `.is-stacked` turns each voice into a card (`display: grid`, name and note first, then the five dots in one row labelled by their trait names, then sound), with `min-width: 0` and wrapping text so nothing overflows; neutral empty dot; tokens only; no raw colours).
- [ ] **Step 5: Static checks** (from `frontend/`): `npm run lint` — Expected: 0 errors (4 known warnings elsewhere); `node --test src/components/explore/data/noInnerHtml.test.js` — Expected: PASS; `npm run build` — Expected: completes.
- [ ] **Step 6: Browser check** (public data; no admin login; the servers may already run on :5000 / :5173, check before starting any; `touch` edited files, reload). With the Chrome tools open `http://localhost:5173/explore/data/voices` and confirm: seven voice rows with descriptions, share bars, five dots, orange ringed standouts (e.g. Disgust for Oppressor Persona under Emotions), typical sound, the key, the caption; the `Smaller voices` chip row (Clinical Analyst (7)); hover a dot (tooltip); click each of Emotions / Vocal delivery / Genres (dots resize, caption changes, `?cmp=` written, drawer closed); click a voice name and a dot (drawer, Browse link, `?drw=`); click the chip; reload `?cmp=avoc&drw=CAPTIVE_ANIMAL:CLEAN_MELODIC` (returns) and `?cmp=bogus&drw=zzz` (defaults, cleaned URL); set `.data-lens` `max-width` to 420px and 340px through the page script to confirm the stacked cards with no horizontal scroll (`scrollWidth <= clientWidth`) and no clipped names; the Table view shows pairs; the Punchcard Build your own still lists no Emotions. Report what you saw.
- [ ] **Step 7: Run the whole frontend suite** — `node --test` (from `frontend/`). Expected: all pass.
- [ ] **Step 8: Commit** `git add` the two components, `App.jsx`, `dataLenses.js`, `dataLenses.test.js`, `components.css`; message `feat(data): Holding the Mic lens, route and live landing card`.

---

### Task 6: Landing miniature

**Files:**
- Create: `frontend/src/components/explore/data/MicPreview.jsx`
- Modify: `frontend/src/components/explore/data/previewModel.js` (`micPreview`), `frontend/src/components/explore/data/DataLanding.jsx`, `frontend/src/styles/components.css` (one small rule if needed)
- Test: `frontend/src/components/explore/data/previewModel.test.js` (append)

**Interfaces:**
- Produces: `micPreview(songs, { w = 320, h = 150 } = {}) -> { rows: [{ y, bar, dots: [{ x, r, standout }] }] }`: one row per voice (at most 7) from `buildMic(songs, { cmp: 'emo' })`, `y` spread evenly inside the box with padding 10, `bar` = the share bar length scaled to the largest share (max 70 px), five dots right of the bar sized by `micDotRadius(pct)` capped so a dot fits its row, all coordinates inside `[0, w] x [0, h]`; `{ rows: [] }` when there are fewer than two voices. Default export `MicPreview({ songs })` (memoised, `aria-hidden`, same `viewBox` and classes as `PunchcardPreview.jsx`, dots with `data-punch-dot` / `is-standout`, bars with a token fill).

- [ ] **Step 1: Write the failing tests:** rows inside the box (including radii), the first row has the longest bar, a standout dot is flagged, at most 7 rows, deterministic; `micPreview([])`, `micPreview(undefined)` and a one-voice dataset return `{ rows: [] }` without throwing.
- [ ] **Step 2: Run to verify RED** — `node --test src/components/explore/data/previewModel.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `micPreview`, `MicPreview.jsx` and the `DataLanding.jsx` branch (`lens.id === 'mic'`).
- [ ] **Step 4: Run to verify GREEN**, then `npm run lint` (0 errors) and `node --test` (all pass).
- [ ] **Step 5: Browser check:** `http://localhost:5173/explore/data` shows a live "Who is holding the mic?" card with a miniature (not "Coming soon"), clicking it opens the lens, and the strip has a `Holding the Mic` pill (`touch` edited files first).
- [ ] **Step 6: Commit** `git add` the files; message `feat(data): Holding the Mic landing miniature`.

---

### Task 7: Docs and full verification

**Files:**
- Modify: `CLAUDE.md`, `docs/PRD.md`, `docs/PROJECT_STATE.md`, `docs/PROJECT_PLAN.md`

- [ ] **Step 1: Update `CLAUDE.md`** (the Data-area bullet, after the Phase 5 text): Phase 6a, `/explore/data/voices` = `MicLens`; `micModel.js` (`buildMic`: voices from perspective counts of 10+, the same list for every comparison, cells from `buildPunchcard` with `rowMax 7` / `colMax 5`, medians from 10 audio songs, `small` voices), `micText.js`, `MicGrid.jsx`, `MicPreview.jsx`, URL `cmp` / `drw` (`deriveMic` / `formatMic`), `emo` added to `DIMENSIONS` but not to `DIM_KEYS`, `buildPunchcard` caps, `BROWSE_KEYS.emo`, orange = the Punchcard's lift rule, the stacked phone cards.
- [ ] **Step 2: Update `docs/PRD.md`** (feature row for `/explore/data/voices`), `docs/PROJECT_PLAN.md` (Phase 6a built, awaiting smoke) and `docs/PROJECT_STATE.md` (Latest bullet, sequence step 4 half-built with 6b Theme Arcs next, changelog, the author's calls in the Decision Log).
- [ ] **Step 3: Full verification.** From `frontend/`: `node --test`, `npm run lint`, `npm run build`, `npm run check:bundle` (`ok`). From `backend/`: `npm test` and `npm run smoke:public` (unchanged; report the counts).
- [ ] **Step 4: Commit** `git add CLAUDE.md docs/PRD.md docs/PROJECT_STATE.md docs/PROJECT_PLAN.md`; message `docs: Explore Data Phase 6a (Holding the Mic) built`.
- [ ] **Step 5: Hand the curator the smoke test** as numbered steps (program, address, exact click, expected result), from the spec's Smoke test 1-10. Wait for the report and an explicit "Merge"; push only when asked.

---

## Self-review

- **Spec coverage:** rows from 10+ voices, same list across comparisons, share, medians, small chips, five commonest columns, orange = lift rule with ring, size references, caption variants, voice and cell drawers with Browse links, URL `cmp` / `drw`, stacked phone cards, Table view, empty message, `emo` outside the menu, landing card and miniature, smoke steps: Tasks 1-7. No example chips (spec non-goal).
- **Names:** `buildMic`, `micDotRadius`, `COMPARISONS`, `MIC_STACK_W`, `micCaption`, `micDrawer`, `micTable`, `micTip`, `voiceNote`, `deriveMic`, `formatMic`, `micPreview` are used with the same signatures where consumed.
- **Review Focus:** each item has a test or a browser step in the owning task (voice without audio cells: Tasks 2 and 5; empty and malformed: Tasks 2, 3, 5; forged URL: Tasks 3, 4, 5; small voices: Tasks 2, 3, 5; narrow widths: Task 5).
- **Proportion:** signatures, values and assertions only; layout constants and CSS are the builder's inside the stated rules.
