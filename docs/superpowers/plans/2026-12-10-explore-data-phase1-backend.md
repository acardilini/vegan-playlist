# Explore > Data sketchbook, Phase 1: backend payload Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expand `GET /api/analytics/dataset` with everything the six new lenses need (full code arrays, sound and perspective fields, `meta`, lens groupings), harden its cache, and compress the response, without changing what the current Over time and Arguments tabs show.

**Architecture:** `services/dataset.js` keeps its single-payload shape and its only data sources (`analysis.LATEST_ANALYSIS`, `audioAnalysis.LATEST_AUDIO`, the two codebooks, `genres`). New songs fields and labels are added; `frm/act/emo/avoc` change from first-code strings to arrays, and a small frontend adapter (`legacyDataset.js`, used only by `SliceLayout`) keeps the old views reading first codes until they are deleted. Lens groupings come from a new pure module `services/datasetGroups.js`. The cache copies the in-flight dedupe and stale-if-error pattern of `services/words.js`. `compression` middleware is added in `app.js`.

**Tech Stack:** Node/Express 5, PostgreSQL (`pg`), `node:test` (backend: `cd backend && node --test --test-concurrency=1 test/<file>`; frontend: `cd frontend && node --test`), React/Vite (adapter only).

**Spec:** `docs/superpowers/specs/2026-12-10-explore-data-sketchbook-design.md` (source handoff: `docs/MAIN_PROJECT_EXPLORE_DATA_HANDOFF.md`; geometry reference `docs/explore_data_sketchbook_template.html`, not used in this phase).

## Global Constraints

- `backend/services/dataset.js` and `backend/routes/analytics.js` must not contain, even in comments: `song_lyrics`, `translation`, `song_audio_transcripts`, `audio_samples` (`test/lyrics_privacy.test.js`).
- No retired audio names in `backend/routes|services|utils` or `frontend/src`: `sonic_energy, emotional_mood, rhythmic_style, acoustic_type, vocal_delivery, acoustic_facets, acousticFacets, acousticSelectionClauses, s.energy, s.danceability, s.valence, custom_mood, audioFeatures` (`test/legacyAudio.test.js`).
- Lyric fields only through `analysis.LATEST_ANALYSIS`; sound fields only through `audioAnalysis.LATEST_AUDIO`; live songs only (`s.status = 'included' AND s.published = true`). Codes only: never read or return `evidence`, `lyric_summary`, `sonic_evidence`, sample details, or any text column.
- Every code array is codebook/taxonomy-gated, in listed order, **deduplicated** (`cleanSelection` does not dedupe).
- Backend test files use one unique fixture prefix; this phase keeps `ZZZDSET` (dataset) and adds `ZZZDSG` (groups, no DB rows needed) and `ZZZDSC` (cache). Run backend tests with `--test-concurrency=1`.
- Staged git paths explicitly (`git add <paths>`); never `git add backend` (untracked `backend/docs/` is deliberate). Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`; on PowerShell use `git commit -F <scratchpad file>`.
- YAGNI deviations from the handoff, decided in the spec: no `mode` field. **`aud` stays** (scalar, first valid code) because the current Arguments `flowModel` reads it; it is deleted with the old views in Phase 7. `coverage` stays beside the new `meta` for the same reason.

## Review Focus

1. Song with an audio row but a null tempo, or `tempo_stability = 'UNMETERED'`: `bpm` is `null`, never `0` or the raw value (Task 1).
2. Song whose `perspective`, `lyrical_tone` or mood is a suppressed/legacy/`ERROR` code, or null: the field is `null`/`[]`, and the label dictionaries do not contain it (Tasks 1, 2).
3. Duplicate or unknown codes inside any array: output is deduplicated, unknown dropped, order kept (Task 2).
4. An unpublished or non-included song carrying a code no live song has: that code must not appear in `labels` (Task 2).
5. Two simultaneous cold requests, and a rebuild that fails after a good build: one DB build for the first, last good payload served for the second, a cold failure still rejects (Task 4). Also an empty catalogue: `meta.years` is `[null, null]` and nothing throws (Task 1).

---

### Task 1: Sound and perspective fields plus `meta`

**Files:**
- Modify: `backend/services/dataset.js`
- Test: `backend/test/dataset.test.js`

**Interfaces:**
- Consumes: `audioAnalysis.LATEST_AUDIO` columns `tempo_bpm, tempo_stability, loudness_lufs, sonic_intensity, production_texture, musical_mood`; `analysis.LATEST_ANALYSIS` columns `perspective, topics`; `analysis.SUBDIM.topics`, `analysis.label('topics', code)`; `codebook.cleanSelection/codeLabel('perspective'|...)`; `acoustic.cleanSelection/codeLabel('sonic_intensity'|'production_texture'|'musical_mood', ...)`.
- Produces (song object gains): `bpm: number|null`, `lufs: number|null`, `aint: string|null`, `atex: string|null`, `amood: string[]`, `persp: string|null`, `tgt: string[]`. Payload gains `meta: {total, audio, lyric, both, years: [min|null, max|null]}` and `labels.{persp, tgt, amood, aint, atex}` (code -> label for codes carried by live songs only). New exported pure function `buildMeta(songs): meta`.

- [ ] **Step 1: Extend the test helpers and write failing tests** in `backend/test/dataset.test.js`: extend `mkAudio` with optional `intensity`, `texture`, `mood` (text[]) columns and `mkLyricFull` with optional `topics` (same `ev()` shape as themes) and `perspective`. Tests (names exact):
  - `bpm and lufs come from the OK audio row, rounded` : bpm 120.4 -> `120`, lufs -9.456 -> `-9.46`.
  - `UNMETERED tempo and a missing tempo give a null bpm`: stability `'UNMETERED'` -> `null`; `bpm: null` -> `null`; a song with no audio -> `bpm`, `lufs`, `aint`, `atex` null and `amood` `[]`.
  - `aint, atex and amood are codebook-gated; amood is deduplicated`: `intensity 'HEAVY_INTENSE'`, `texture 'HEAVY_DISTORTED'`, `mood ['UPBEAT_JOYFUL','ZZZ_BOGUS','UPBEAT_JOYFUL']` -> `amood` `['UPBEAT_JOYFUL']`; bogus intensity -> `null`.
  - `persp is the codebook-valid perspective; legacy codes give null`: `'STORYTELLER'` -> `'STORYTELLER'`; `'ERROR'` and `null` -> `null`; `labels.persp.STORYTELLER === 'Personal Storyteller'`; `labels.persp` has no `ERROR`.
  - `tgt keeps listed order, drops unknown codes and duplicates`: use two real ids from `analysis.taxonomy.targets` (e.g. `cows`, `pigs`) plus `'zzz_bogus'` and a repeat -> `['cows','pigs']`; `labels.tgt.cows` is a non-empty string.
  - `buildMeta counts and year range`: `buildMeta([{ha:true,hl:false,y:1990},{ha:true,hl:true,y:2005},{ha:false,hl:true,y:null}])` -> `{total:3, audio:2, lyric:2, both:1, years:[1990,2005]}`; `buildMeta([])` -> `{total:0,audio:0,lyric:0,both:0,years:[null,null]}`.
  - Update the existing `the payload carries no provenance, text or sample fields` key assertion to the new sorted key list (`a, act, aint, amood, atex, aud, avoc, bpm, emo, frm, g, ha, hl, id, lufs, persp, t, tgt, thm, tone, y`) and also assert `Object.keys(d).sort()` equals `['coverage','labels','meta','songs']`.

- [ ] **Step 2: Run to confirm failure.** Run: `cd backend && node --test --test-concurrency=1 test/dataset.test.js`. Expected: the new tests FAIL (fields missing), existing ones still pass except the key assertion.

- [ ] **Step 3: Implement in `services/dataset.js`.** Add the eight columns to the SELECT (`sau.tempo_bpm, sau.tempo_stability, sau.loudness_lufs, sau.sonic_intensity, sau.production_texture, sau.musical_mood`; `sla.perspective, sla.topics`), a local `uniq(arr)` helper, the song fields exactly as listed in Interfaces (`bpm = tempo_bpm != null && tempo_stability !== 'UNMETERED' ? Math.round(Number(tempo_bpm)) : null`; `lufs = loudness_lufs != null ? Math.round(Number(loudness_lufs) * 100) / 100 : null`; `tgt = validCodes(row.topics, 'topics')`; scalars via `[x = null] = cleanSelection(...)`), label collection into `labels.persp/tgt/amood/aint/atex` for emitted codes only, and `buildMeta(songs)` exported and used for the payload's `meta`. Keep `coverage` unchanged.

- [ ] **Step 4: Run to confirm pass.** Same command. Expected: all `dataset.test.js` tests PASS.

- [ ] **Step 5: Run the guards.** Run: `cd backend && node --test --test-concurrency=1 test/lyrics_privacy.test.js test/legacyAudio.test.js`. Expected: PASS.

- [ ] **Step 6: Commit** `git add backend/services/dataset.js backend/test/dataset.test.js` — "feat(data): sound, perspective and target fields plus meta in the dataset payload".

---

### Task 2: Full code arrays for `frm`, `act`, `emo`, `avoc` and the legacy adapter

**Files:**
- Modify: `backend/services/dataset.js`, `backend/test/dataset.test.js`, `frontend/src/pages/SliceLayout.jsx`
- Create: `frontend/src/components/explore/data/legacyDataset.js`, `frontend/src/components/explore/data/legacyDataset.test.js`

**Interfaces:**
- Consumes: Task 1's `dataset.js` structure (`uniq`, `validCodes`).
- Produces: songs `frm`, `act`, `emo`, `avoc` are `string[]` (deduplicated, gated, listed order; `[]` when none). `aud` stays `string|null`. Labels for these four now cover **every** code carried by a live song, not only the first. Frontend `legacySongs(songs): song[]` returns songs whose `frm, act, emo, avoc` are the first element or `null` (all other fields untouched, input not mutated).

- [ ] **Step 1: Rewrite the three affected backend tests** (they asserted first-code strings): `frm and act are the first valid code` -> `frm and act keep every valid code in listed order, deduplicated` (input `moralFrames ['zzz_bogus', F0, F1, F0]` -> `[F0, F1]`; `advocacy [A0]` -> `[A0]`; empty advocacy -> `[]`); `emo, aud and avoc ...` -> `emo and avoc keep every codebook-valid value, deduplicated; aud stays the first valid code` (`emotions ['ZZZ_BOGUS','GRIEF','OUTRAGE','GRIEF']` -> `['GRIEF','OUTRAGE']`; vocal `['ZZZ_BOGUS','RAW_SHOUTED','CLEAN_MELODIC']` -> `['RAW_SHOUTED','CLEAN_MELODIC']`; aud unchanged); `a song with no lyric analysis ...` -> `aud` null, `frm/act/emo/avoc/thm` all `[]`. Add `labels cover every code, not just the first` (two emotions, two vocals, two frames: all four-plus labels present) and **`labels do not include codes carried only by non-live songs`**: an unpublished song with a distinct theme/frame/emotion code that no live song has -> that code absent from `labels.thm/frm/emo`.

- [ ] **Step 2: Write the failing adapter test** `legacyDataset.test.js` (node:test): `legacySongs` maps `{frm:['a','b'],act:[],emo:['x'],avoc:['v','w'],aud:'q',thm:['t1','t2'],id:1}` to `{frm:'a',act:null,emo:'x',avoc:'v',aud:'q',thm:['t1','t2'],id:1}`; leaves `thm`, `aud` and every other key unchanged; does not mutate its input; tolerates a song already carrying a string or `null` (returns it as is).

- [ ] **Step 3: Run both to confirm failure.** `cd backend && node --test --test-concurrency=1 test/dataset.test.js` and `cd frontend && node --test src/components/explore/data/legacyDataset.test.js`. Expected: FAIL.

- [ ] **Step 4: Implement.** In `dataset.js`: `frm = validCodes(row.moral_frames, 'moral_frames')`, `act = validCodes(row.advocacy, 'advocacy')`, `emo = uniq(codebook.cleanSelection('emotions', row.emotions))`, `avoc = uniq(acoustic.cleanSelection('vocal_style', row.vocal_style))`; collect labels for every code of each. In `legacyDataset.js`: `export function legacySongs(songs)` (file header comment: temporary, deleted with the old Over time/Arguments views in Phase 7). In `SliceLayout.jsx`: `const allSongs = useMemo(() => (data ? legacySongs(data.songs) : []), [data]);` (the only call site).

- [ ] **Step 5: Run to confirm pass.** Backend `dataset.test.js`; then the whole frontend suite `cd frontend && node --test` (all existing tests still pass: `flowModel` fixtures bypass the adapter) and `cd frontend && npm run lint` (0 errors).

- [ ] **Step 6: Commit** `git add backend/services/dataset.js backend/test/dataset.test.js frontend/src/pages/SliceLayout.jsx frontend/src/components/explore/data/legacyDataset.js frontend/src/components/explore/data/legacyDataset.test.js` — "feat(data): full code arrays in the dataset payload, legacy adapter for the old tabs".

---

### Task 3: Lens groupings from the taxonomy

**Files:**
- Create: `backend/services/datasetGroups.js`, `backend/test/datasetGroups.test.js` (sentinel `ZZZDSG`; pure, no DB rows)
- Modify: `backend/services/dataset.js`, `backend/test/dataset.test.js`

**Interfaces:**
- Consumes: `analysis.taxonomy` (`targets`, `themes`, `hierarchy`), `analysis.SUBDIM`, `analysis.subDimensionLabel('themes', subId)`.
- Produces (`datasetGroups.js` exports): `ANIMAL_GROUPS = { farmed: 'Farmed Animals', companion: 'Companion & Lab', wildlife: 'Wild & Marine' }`, `INDUSTRY_GROUPS = { agri: 'Farming & Slaughter', testing: 'Lab Testing', other_ind: 'Fashion, Hunting & Captivity' }`, `LAB_COMPANION_IDS = ['mice_rats', 'primates', 'rabbits_hares']`, `targetGroups(taxonomy): { [targetId]: { kind: 'animal'|'industry', group: <key above> } }`, `themeGroups(taxonomy): { groups: {[themeId]: subDimensionId}, names: {[subDimensionId]: label} }`. Payload gains `labels.target_groups`, `labels.target_group_names` (`{...ANIMAL_GROUPS, ...INDUSTRY_GROUPS}`), `labels.thm_group`, `labels.thm_group_names`. All four are static (derived from the taxonomy, not from songs).

- [ ] **Step 1: Write failing tests** in `datasetGroups.test.js`:
  - `every animal and industry target lands in exactly one group`: for every `taxonomy.targets` item with `sub_dimension` in `farmed_domesticated | wild_marine | exploitative_industries`, `targetGroups(taxonomy)[id]` exists; none of the other target ids (`systemic_actors`) appears.
  - `animal rule`: `farmed_domesticated` with group `mammals|birds` -> `farmed`; group `companions` -> `companion`; `LAB_COMPANION_IDS` -> `companion` (including `rabbits_hares`, which is `farmed_domesticated/mammals`, and `primates`/`mice_rats`, which are `wild_marine`); every other `wild_marine` -> `wildlife`.
  - `industry rule`: group `agriculture` -> `agri`; `testing` -> `testing`; `entertainment` and `materials` -> `other_ind`.
  - `LAB_COMPANION_IDS all exist in the taxonomy` (a renamed id fails loudly).
  - `a target in an unknown sub-dimension or group is left out rather than guessed` (call with a synthetic taxonomy `{targets:[{id:'zzz',sub_dimension:'wild_marine',group:'zzz'}], ...}` -> `wildlife`; with `sub_dimension:'zzz'` -> absent).
  - `themeGroups`: every theme id maps to its `sub_dimension`, `names[sub]` is a non-empty string for each.
  In `dataset.test.js` add `payload carries the lens groupings` asserting the four label keys exist and `labels.target_groups.cows` equals `{kind:'animal', group:'farmed'}`, and a runtime allow-list `labels keys are exactly the reviewed set`: `Object.keys(d.labels).sort()` equals `['act','amood','aint','atex','aud','avoc','emo','frm','genres','persp','target_group_names','target_groups','tgt','thm','thm_group','thm_group_names','tone']` (a new label dictionary must be a deliberate edit to this list).

- [ ] **Step 2: Run to confirm failure.** `cd backend && node --test --test-concurrency=1 test/datasetGroups.test.js test/dataset.test.js`. Expected: FAIL (module missing).

- [ ] **Step 3: Implement `datasetGroups.js` and wire it into `buildDataset`.** The module takes the taxonomy as an argument (so the synthetic-taxonomy test works) and is pure. Add the four label keys to the returned `labels`; update the Task 1 key-list test only if it inspects `labels` keys (it does not).

- [ ] **Step 4: Run to confirm pass,** then `node --test --test-concurrency=1 test/lyrics_privacy.test.js test/legacyAudio.test.js`. Expected: PASS.

- [ ] **Step 5: Commit** `git add backend/services/datasetGroups.js backend/services/dataset.js backend/test/datasetGroups.test.js backend/test/dataset.test.js` — "feat(data): lens groupings for targets and themes, derived from the taxonomy".

---

### Task 4: Cache hardening (in-flight dedupe, stale-if-error)

**Files:**
- Modify: `backend/services/dataset.js`
- Create: `backend/test/datasetCache.test.js` (sentinel `ZZZDSC`; no fixtures, builds are stubbed)

**Interfaces:**
- Produces: `getDataset(db, { now = Date.now, log = console.warn, build = buildDataset } = {})`. Behaviour: a fresh cache is returned; concurrent callers share one in-flight build; on a failed rebuild with a cached copy the old payload is served and the retry is delayed 10 s (`RETRY_MS`); with no cached copy the error rejects and the next call tries again. `_clearCache()` also clears the in-flight promise. Existing `getDataset(db)` callers and the existing `getDataset is cached until cleared` test are unchanged.

- [ ] **Step 1: Write failing tests** in `datasetCache.test.js` using a stub `build` and a fake `now`: `two simultaneous cold calls share one build` (stub counts calls, resolves after a tick; both results strictly equal; count `1`); `a fresh copy is served without rebuilding for 60 s, then rebuilds`; `a failed rebuild serves the last good payload and retries after 10 s` (log called once, then after `now += 11_000` the build runs again); `a cold failure rejects and the next call retries` (first build throws -> rejects; second succeeds).

- [ ] **Step 2: Run to confirm failure.** `cd backend && node --test --test-concurrency=1 test/datasetCache.test.js`. Expected: FAIL.

- [ ] **Step 3: Implement** by mirroring `getWordsPayload` in `services/words.js` (lines ~174-212): module state `cached`, `cacheUntil`, `inflight`; constants `CACHE_MS = 60 * 1000`, `RETRY_MS = 10 * 1000`. The log message must not contain the forbidden words from Global Constraints and must not print SQL or stack (use `err.code || err.name`).

- [ ] **Step 4: Run to confirm pass:** `node --test --test-concurrency=1 test/datasetCache.test.js test/dataset.test.js test/lyrics_privacy.test.js`. Expected: PASS.

- [ ] **Step 5: Commit** `git add backend/services/dataset.js backend/test/datasetCache.test.js` — "feat(data): dedupe and stale-if-error for the dataset cache".

---

### Task 5: Response compression

**Files:**
- Modify: `backend/app.js`, `backend/package.json`, `backend/package-lock.json`
- Create: `backend/test/compression.test.js` (sentinel `ZZZCMP`)

**Interfaces:**
- Produces: `createApp` compresses any response over the default 1 KB threshold when the client sends `Accept-Encoding: gzip`. Mounted directly after `helmet()`. The 100 KB request-body limit and error handler are untouched.

- [ ] **Step 1: Write the failing test** `compression.test.js`: start `createApp({ admin: false })` on port 0 (see how `lyrics_privacy.test.js` does it), request `/api/analytics/dataset` with `node:http` and header `Accept-Encoding: gzip`, assert `content-encoding === 'gzip'` and that gunzipping the body gives JSON with a `songs` array; a second request without `Accept-Encoding` returns no `content-encoding` header. Close the server and `pool.end()` in `after`.

- [ ] **Step 2: Run to confirm failure.** `cd backend && node --test --test-concurrency=1 test/compression.test.js`. Expected: FAIL (no `content-encoding`).

- [ ] **Step 3: Install and mount.** `cd backend && npm install compression` (the project's first compression dependency; the curator was told in the review that the backend has none and the payload will be ~670 KB), then `app.use(compression())` immediately after `app.use(helmet())` in `app.js`.

- [ ] **Step 4: Run to confirm pass,** plus `node --test --test-concurrency=1 test/publicInput.test.js` (the public-input suite still passes). Run `cd backend && npm audit --omit=dev` and report the result for `compression` and its dependencies (no new high/critical).

- [ ] **Step 5: Commit** `git add backend/app.js backend/package.json backend/package-lock.json backend/test/compression.test.js` — "feat(api): gzip responses".

---

### Task 6: Verify, measure and document

**Files:**
- Modify: `docs/PROJECT_STATE.md`, `docs/PROJECT_PLAN.md`, `CLAUDE.md` (the `services/dataset.js` paragraph), `docs/superpowers/specs/2026-12-10-explore-data-sketchbook-design.md` (the "Calls I made" line about `aud`)

- [ ] **Step 1: Full backend suite.** Run: `cd backend && node --test --test-concurrency=1`. Expected: all PASS. Report the totals.

- [ ] **Step 2: Frontend suite, lint and build.** Run `cd frontend && node --test`, `npm run lint`, `npm run build`, `npm run check:bundle`. Expected: tests PASS, lint 0 errors (4 pre-existing warnings are known), build OK, `ok`.

- [ ] **Step 3: Public-role smoke.** Run `cd backend && npm run smoke:public`. Expected: PASS for `/api/analytics/dataset` as the restricted role. If `WEB_DB_USER` / `WEB_DB_PASSWORD` are not set in `backend/.env`, say so in the report instead of claiming it passed.

- [ ] **Step 4: Measure against the live database.** From the scratchpad folder (not `backend/`), with absolute requires and dotenv loaded by absolute path, build the dataset and record: JSON bytes, gzipped bytes, uncached build time (expect ~351 KB before; ~670 KB after), and the `meta` object. Check counts: `meta.total 1347`-ish, `meta.both <= min(audio, lyric)`, `bpm` non-null count equals audio rows minus UNMETERED and missing tempo.

- [ ] **Step 5: Browser smoke of the unchanged tabs.** Start backend and frontend (check the :5000 process tree first, per the stale-server hazard; nodemon may need a restart for new services), open `/explore/data/over-time` and `/explore/data/arguments`: charts, Table views and the Arguments flow render exactly as before (same counts as the previous smoke: default preset shows a Table sum equal to its caption), no console errors, Network shows the dataset response with `content-encoding: gzip`. Touch a changed file and reload before declaring the Vite page ready (stale-transform hazard).

- [ ] **Step 6: Docs.** `PROJECT_STATE.md`: advance the current session, add a Changelog entry (payload fields, sizes measured in Step 4, compression added, `aud` kept until Phase 7, the Phase 7 deletion list: `legacyDataset.js`, `aud`, `coverage`), Decision Log entry for target groups living server-side. `PROJECT_PLAN.md`: mark this phase done and list Phases 2-7 from the spec. `CLAUDE.md`: update the `services/dataset.js` paragraph (new fields, arrays, `meta`, groupings, cache behaviour, compression, adapter). Spec: change "Dropped `mode` and `aud`" to "Dropped `mode`; `aud` is dropped with the old views in Phase 7".

- [ ] **Step 7: Commit** `git add docs/PROJECT_STATE.md docs/PROJECT_PLAN.md CLAUDE.md docs/superpowers/specs/2026-12-10-explore-data-sketchbook-design.md` — "docs: record Explore Data Phase 1 (backend payload)". Pushing and merging follow the End-Session routine, on the curator's go-ahead.
