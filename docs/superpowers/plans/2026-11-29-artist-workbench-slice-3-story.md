# Artist workbench slice 3: Story Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the temporary Details panel (bio, advocacy notes, "No advocacy notes needed") on the artist page with section **3 Story**: editable short summary and advocacy notes, a vegan stance, and the analysis's staged suggestions and evidence beneath them, each taken only by an explicit curator click.

**Architecture:** Migration 031 adds `artists.vegan_stance`; `artists.update` (still the single writer) accepts it. `artistEnrichment.getReview` gains a read-only `story` block (the staged bio, notes and stance when they differ from what is stored, plus cleaned evidence) and a new `acceptStory(db, artistId, field)` writes the server-re-read staged value through `artists.update`; it is never part of `acceptAll`. The frontend gains a pure `storyText.js`, a `StorySection` (with `EvidenceList`) built on the shared `useEnrichmentReview` hook, and `ArtistDetailsPanel` is deleted.

**Tech Stack:** Node/Express + PostgreSQL (node:test), React 19 + Vite, `docs/ADMIN_UI.md` classes.

**Spec:** `docs/superpowers/specs/2026-11-27-artist-workbench-redesign-design.md` (sections 5.2 "3 Story", 5.5 "Migration 031", "Reader", "Writer", 5.6 slice 3, constraints in 3). Slice 2 plan: `docs/superpowers/plans/2026-11-27-artist-workbench-slice-2-basics.md`.

## Global Constraints

- **Option A invariant:** the web app never writes `artist_enrichment_proposals`; only `services/artistEnrichment.js` may reference the proposals/review tables (test-enforced); never `SELECT *` there.
- **Relaxed read rule (spec 3):** `artistEnrichment.js` may now additionally read exactly `proposed_bio`, `proposed_vegan_notes`, `artist_vegan_stance`, `advocacy_confidence`, `evidence_snippets`, `evidence_urls`. `bio_source`, `propose_no_advocacy_notes`, `proposed_wikidata_qid`, `proposed_website_url`, `wikipedia_url`, `wikipedia_extract`, `bandcamp_bio_raw`, `bandcamp_location_raw` stay unread (the scan test keeps them).
- **Nothing is filled, ticked or set without the curator's click.** `acceptAll` ("Accept all shown") never includes Story. `accept-story` names only a field (`bio` | `advocacy_notes` | `stance`); the server re-reads the staged value and writes that, never a value the client sends.
- "Use this" is **Replace with this** when a text is already saved (explicit, never automatic).
- Stance values (the analysis's six; "Not set" is stored as `NULL`): `EXPLICIT_VEGAN_BAND`, `VEGAN_MEMBERS`, `VEGETARIAN_OR_ANIMAL_RIGHTS`, `THEMATIC_OR_SINGLE_SONG`, `SEARCHED_UNVERIFIED`, `NOT_SEARCHED`.
- Single writers stay: `artists.update` (never identity), `bandCheck.saveIdentity`, `artistFacts`, `artistMerge`. No write path touches songs, lyrics or `song_artists`.
- Public reads are unchanged: `vegan_stance` and the staged story never reach `/api/spotify/*`.
- Frontend: tokens only (`--space-*`, `--text-*`), `docs/ADMIN_UI.md` classes (`.aw-section`, `.aw-section-head`, `.aw-section-body`, `.adm-list`, `.adm-row`, `.adm-pill`, `.adm-sub`); pure logic in `frontend/src/utils/*.js` with `node --test`; backend tests use a unique sentinel per file and `--test-concurrency=1`.
- Commits: `git commit -F <file>` ending `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`; `git add` explicit paths only (never `docs/MAIN_PROJECT_ARTIST_ENRICHMENT_HANDOFF.md`, `backend/docs/`, `docs/examples/`). Never `taskkill` all node; never type `ADMIN_PASSWORD`; never click a control that opens `window.confirm` in the browser review.
- Nothing merges to `main` before the curator says "Merge" after a smoke test.

## Review Focus

- The live staged stance column holds a value outside the six (`UNVERIFIED`, 5 rows): it must be offered as **no suggestion**, never written (Task 2), and `artists.update` must reject it (Task 1).
- Some staged evidence URLs are not real sources (`https://www.youtube.com/watch?v=placeholder_from_search`) or not http(s): they are dropped from the evidence list (Task 2).
- A staged text equal to the stored text (ignoring surrounding whitespace) offers nothing; an empty staged text offers nothing (Task 2).
- `accept-story` for a field with nothing to offer is `NOT_FOUND` and changes nothing; an unknown field is `BAD_INPUT` (Task 3).
- An artist with no staged proposal (about 120 of 921) still gets an editable Story section with no suggestion blocks and no evidence (Tasks 2 and 5).
- Long staged text or many evidence rows must not break the page: server caps (Task 2), five evidence rows shown with "+ n more" (Tasks 4 and 5).

---

### Task 1: Migration 031 and the stance in `artists`

**Files:**
- Create: `backend/database/migrations/031_vegan_stance.sql`
- Modify: `backend/services/artists.js` (`get` select, `update`, exports)
- Test: `backend/test/artists.test.js` (sentinel `ZZZART`)

**Interfaces:**
- Produces: column `artists.vegan_stance TEXT NULL` with a CHECK of the six values; `STANCES` (array of the six strings, exported from `services/artists.js`); `get(db, id)` rows carry `vegan_stance` (string or `null`); `update(db, id, { vegan_stance })` accepts one of `STANCES` or `null` (clears), else `BAD_INPUT` with a message naming the field.

- [ ] **Step 1: Write the failing tests** in `backend/test/artists.test.js`:
  - `update stores a vegan stance, null clears it, and get returns it` (store `VEGAN_MEMBERS`, assert `get().vegan_stance`; update `{ vegan_stance: null }` then `get().vegan_stance === null`).
  - `update rejects a stance outside the six` for `'UNVERIFIED'`, `'explicit_vegan_band'` (wrong case), `''`, `7`, `{}` : each `BAD_INPUT`, stored value unchanged.
  - `the public site never reads vegan_stance`: read `backend/routes/spotify.js` as text and assert it does not contain `vegan_stance`.
- [ ] **Step 2: Run** `cd backend && node --test test/artists.test.js` → the new tests FAIL (column missing).
- [ ] **Step 3: Write the migration** (additive, idempotent, header comment like `030_member_role.sql`): `ALTER TABLE artists ADD COLUMN IF NOT EXISTS vegan_stance TEXT;` then a `DO $$` block adding constraint `artists_vegan_stance_check CHECK (vegan_stance IS NULL OR vegan_stance IN (<the six>))` only if absent (look it up in `pg_constraint`). Apply it to the dev database with `psql` (same method as migration 030; never edit the database any other way).
- [ ] **Step 4: Implement** in `services/artists.js`: add `vegan_stance` to `get`'s select; export `STANCES`; in `update` validate with a `Set` (null clears, anything else not in the set is `BAD_INPUT 'vegan_stance must be one of the allowed values'`) and `set('vegan_stance', value)`.
- [ ] **Step 5: Run** `node --test test/artists.test.js` → all PASS.
- [ ] **Step 6: Commit** `feat(artists): vegan_stance column and writer (migration 031)`.

---

### Task 2: The reader's `story` block

**Files:**
- Modify: `backend/services/artistEnrichment.js` (`PROPOSAL_COLS`, the artist select in `getReview`, new `cleanEvidence`, `buildStory`; export `cleanEvidence`, `buildStory`)
- Modify: `backend/test/enrichmentRead.test.js` (the scan test only)
- Create: `backend/test/enrichmentStory.test.js` (sentinel `ZZZENS`, its own `mkArtist`/`mkStoryProposal`/`clean`, proposal and review rows cascade from the artist)

**Interfaces:**
- Consumes: `STANCES` from `./artists`.
- Produces:
  - `cleanEvidence(snippets, urls) -> [{ url, claim, snippet }]`: pure. Rows come from `snippets` (a JSON array of `{url, claim, snippet}`; anything else is ignored), then any `urls` entry (text array) not already present is added with `claim`/`snippet` `null`. Keeps only `http:`/`https:` URLs whose text does not contain `placeholder`; dedupes by URL; trims `claim` to 400 and `snippet` to 600 characters; returns at most 20 rows; never throws on malformed input.
  - `buildStory(proposal, stored) -> { bio, advocacy_notes, stance, stance_confidence, evidence }` where `stored = { bio, vegan_advocacy_notes, vegan_stance }`: `bio` / `advocacy_notes` are the staged text (trimmed) only when non-empty and different from the stored text (trimmed), else `null`; `stance` is the staged value only when it is one of `STANCES`, is not `'NOT_SEARCHED'`, and differs from `stored.vegan_stance`, else `null`; `stance_confidence` is `advocacy_confidence` (string) only when `stance` is non-null, else `null`; `evidence = cleanEvidence(...)`.
  - `getReview(...)` carries `story: buildStory(...)` when `has_proposal` is true (the `{has_proposal: false}` shape is unchanged).

- [ ] **Step 1: Update the scan test** in `enrichmentRead.test.js`: remove `'proposed_bio'`, `'proposed_vegan_notes'`, `'artist_vegan_stance'`, `'advocacy_confidence'`, `'evidence_urls'`, `'evidence_snippets'` from `EXCLUDED_PROPOSAL_COLS` (keep the other eight), and update the test title and the comment above it to say the six story columns are now read by design.
- [ ] **Step 2: Write the failing tests** in `enrichmentStory.test.js`:
  - `cleanEvidence` (pure): drops `javascript:` and `ftp:` URLs and the `placeholder_from_search` YouTube URL; dedupes; adds a URL that has no snippet with null claim and snippet; truncates a 1,000-character snippet to 600; caps 30 inputs at 20; `cleanEvidence(null, undefined)`, `cleanEvidence('x', 5)` and `cleanEvidence([null, 3, {url: 5}], [])` return `[]`.
  - `buildStory` (pure): staged text equal to stored (extra whitespace) → `null`; empty or whitespace staged text → `null`; stored empty and staged present → the staged text; stance `UNVERIFIED` → `null`; stance `NOT_SEARCHED` → `null`; stance equal to stored → `null`; stance `EXPLICIT_VEGAN_BAND` with confidence `HIGH` and nothing stored → `stance: 'EXPLICIT_VEGAN_BAND', stance_confidence: 'HIGH'`.
  - `getReview` integration: an artist with a staged bio, notes, stance and two evidence rows returns them in `story`; after `artists.update` stores the same bio, `story.bio` is `null`; an artist with no proposal returns `{has_proposal: false, ...}` with no `story`.
- [ ] **Step 3: Run** `node --test test/enrichmentStory.test.js test/enrichmentRead.test.js` → new tests FAIL (`cleanEvidence is not a function`), the scan test passes only once Step 4 names no excluded column.
- [ ] **Step 4: Implement** the three functions and extend `PROPOSAL_COLS` with the six columns (explicit names, no `*`); `getReview`'s artist select gains `bio, vegan_advocacy_notes, vegan_stance`. Use a `Set` for the allowed stances.
- [ ] **Step 5: Run** `node --test --test-concurrency=1 test/enrichmentStory.test.js test/enrichmentRead.test.js test/enrichmentRoutes.test.js` → PASS (the routes test's reference scan must still pass).
- [ ] **Step 6: Commit** `feat(enrichment): read-only story block (staged bio, notes, stance, evidence)`.

---

### Task 3: `acceptStory` and its route

**Files:**
- Modify: `backend/services/artistEnrichment.js` (`acceptStory`, export), `backend/routes/admin.js` (route after `accept-all`)
- Test: `backend/test/enrichmentStory.test.js` (add), `backend/test/enrichmentRoutes.test.js` (add one route test if that file already drives routes over HTTP; otherwise cover the route in the story test file the same way)

**Interfaces:**
- Consumes: `buildStory`/`getReview` (Task 2), `artists.update` (Task 1).
- Produces: `acceptStory(db, artistId, field) -> review` (the fresh `getReview`). `field` must be `'bio'`, `'advocacy_notes'` or `'stance'`, else `BAD_INPUT 'Unknown story field'`. It re-reads the review; when `story[field]` is `null` it throws `NOT_FOUND 'Nothing proposed for that field'`; otherwise it writes through `artists.update` (`bio`; `vegan_advocacy_notes`; `vegan_stance`) and returns `getReview`. Route `POST /api/admin/artists/:id/enrichment/accept-story` body `{ field }` (400 `BAD_INPUT` unless `field` is a string), errors through the existing `artistError`.

- [ ] **Step 1: Write the failing tests:**
  - `acceptStory bio` stores the staged text, then `story.bio` is `null`; the stored text is exactly the server's staged value (the test passes nothing but the field name).
  - `acceptStory advocacy_notes` writes `vegan_advocacy_notes`; `acceptStory stance` writes `vegan_stance`.
  - Replacing: with a different bio already stored, `acceptStory bio` replaces it (the explicit "Replace with this").
  - `acceptStory stance` with staged `UNVERIFIED` → `NOT_FOUND`, stored stance unchanged; unknown field `'website'` → `BAD_INPUT`; an artist with no proposal → `NOT_FOUND` (via the existing `reviewWithProposal` behaviour).
  - `acceptAll never touches Story`: an artist with staged bio, notes, stance plus an unrelated fillable field; after `acceptAll`, `bio`, `vegan_advocacy_notes` and `vegan_stance` are still empty and `story` still offers all three.
  - Route test: `POST .../accept-story` with `{}` and with `{ field: 7 }` → 400; with `{ field: 'bio' }` → 200 and the review.
- [ ] **Step 2: Run** `node --test --test-concurrency=1 test/enrichmentStory.test.js` → new tests FAIL.
- [ ] **Step 3: Implement** `acceptStory` (model on `acceptField`) and the route (model on `accept-all`).
- [ ] **Step 4: Run** the same command plus `test/enrichmentWrite.test.js test/enrichmentRoutes.test.js test/artists.test.js` → PASS.
- [ ] **Step 5: Commit** `feat(enrichment): accept-story writes a staged bio, notes or stance on the curator's click`.

---

### Task 4: Pure Story helpers

**Files:**
- Create: `frontend/src/utils/storyText.js`, `frontend/src/utils/storyText.test.js`
- Modify: `frontend/src/utils/enrichmentText.js` only if a label map is reused (otherwise untouched)

**Interfaces:**
- Produces (all pure, no DOM):
  - `STANCE_OPTIONS`: array of `{ value, label }` in this order: `EXPLICIT_VEGAN_BAND` "Explicitly vegan", `VEGAN_MEMBERS` "Vegan members", `VEGETARIAN_OR_ANIMAL_RIGHTS` "Vegetarian or animal rights", `THEMATIC_OR_SINGLE_SONG` "Themes in the songs only", `SEARCHED_UNVERIFIED` "Searched, nothing reliable found", `NOT_SEARCHED` "Not searched". Backed by a `Map`.
  - `stanceLabel(value) -> string`: the label, `'Not set'` for `null`/`''`, and the raw value for an unknown one (never throws, never reads an inherited property: use the `Map`).
  - `storyStatus(artist, story) -> { label, tone }`: `{ label: 'N to review', tone: 'todo' }` where N counts the non-null of `story.bio`, `story.advocacy_notes`, `story.stance` (when `story` exists); else `{ label: 'done', tone: 'ok' }` when `artist.bio` and `artist.vegan_stance` are set and (`artist.vegan_advocacy_notes` is set or `artist.no_advocacy_notes_needed`); else `{ label: 'not started', tone: 'todo' }` when none of bio, notes, stance is set; else `{ label: 'in progress', tone: 'todo' }`. "Set" means a non-blank trimmed string.
  - `evidenceDomain(url) -> string`: the hostname without a leading `www.`; the input unchanged when it is not a parsable URL.
  - `visibleEvidence(rows, expanded, limit = 5) -> { shown, hidden }`: first `limit` rows (all when `expanded`) and the count not shown.

- [ ] **Step 1: Write the failing tests** (names and assertions as above; include `stanceLabel('constructor')` returns `'constructor'`, `stanceLabel(null)` returns `'Not set'`, `storyStatus` for each of the four outcomes and for `story` undefined, `evidenceDomain('https://www.thegauntlet.com/artist/Sankara')` is `thegauntlet.com`, `evidenceDomain('nonsense')` is `'nonsense'`, `visibleEvidence` with 7 rows → `{shown: 5 rows, hidden: 2}` and expanded → `{shown: 7 rows, hidden: 0}`).
- [ ] **Step 2: Run** `cd frontend && node --test src/utils/storyText.test.js` → FAIL (module missing).
- [ ] **Step 3: Implement** `storyText.js` to the signatures above.
- [ ] **Step 4: Run** the same → PASS.
- [ ] **Step 5: Commit** `feat(admin): pure Story helpers (stance labels, status, evidence rows)`.

---

### Task 5: The Story section, wired into the workbench

**Files:**
- Create: `frontend/src/components/admin/StorySection.jsx`, `frontend/src/components/admin/EvidenceList.jsx`
- Modify: `frontend/src/components/admin/useEnrichmentReview.js` (add `acceptStory`), `frontend/src/components/admin/ArtistWorkbench.jsx` (render `StorySection`, remove the `aw-todo` note and `ArtistDetailsPanel`), `frontend/src/styles/admin.css` (only the few classes the section needs, tokens only)
- Delete: `frontend/src/components/admin/ArtistDetailsPanel.jsx`

**Interfaces:**
- Consumes: `useEnrichmentReview` result `enr` (`enr.review`, `enr.act`, `enr.base`, `enr.error`, `enr.errorScope`, `enr.busy`), `save(patch) -> {ok, error?}` and the `onIdentitySaved` reload from `ArtistWorkbench`, `AutoText` from `SavedField`, Task 4 helpers.
- Produces: `acceptStory(field)` on the hook: `act(() => api(`${base}/accept-story`, { method: 'POST', body: { field } }), { identity: true, scope: 'story' })` (`identity: true` reloads the artist, which re-seeds the text boxes). `<StorySection artist enr save />` and `<EvidenceList rows />`.

- [ ] **Step 1: Add `acceptStory`** to the hook and return it; render `<StorySection artist={artist} enr={enr} save={save} />` in the Details tab after `BasicsSection` (replacing the `aw-todo` line and the `aw-stack`/`ArtistDetailsPanel` block); delete `ArtistDetailsPanel.jsx`.
- [ ] **Step 2: Build `StorySection`** as `<section className="aw-section" aria-labelledby="aw-sec-story">`, head `3 · Story` with the `storyStatus` pill, body in this order, all always visible:
  1. **Short summary:** `AutoText` (multiline, label "Short summary", saves `{ bio }`). When `enr.review?.story?.bio` exists, beneath it a "Suggested by the analysis" block (the staged text, read-only) and one button: **Use this** when the stored bio is blank, **Replace with this** otherwise; it calls `enr.acceptStory('bio')`.
  2. **Advocacy notes:** the same pattern for `vegan_advocacy_notes` / `story.advocacy_notes` / field `'advocacy_notes'`, with the existing **No advocacy notes needed** checkbox (saves `{ no_advocacy_notes_needed }`, shows a failed save's message) beside it.
  3. **Vegan stance:** a `<select>` with "Not set" plus `STANCE_OPTIONS`, value `artist.vegan_stance || ''`, saving `{ vegan_stance: value || null }` and showing a failed save's message with the select staying on the saved value (controlled by `artist`); beneath it, when `story.stance` exists, "Suggested: {stanceLabel} · {confidence} confidence" and a **Confirm** button calling `enr.acceptStory('stance')`.
  4. **Evidence:** `EvidenceList rows={story.evidence}` when there are rows; each row is the domain (`evidenceDomain`, opening the URL in a new tab with `rel="noopener noreferrer"`) plus the quoted snippet (claim as the lead line); five rows shown, "+ n more" button expands in place (`visibleEvidence`). No evidence heading when none.
  Errors: `enr.error` with `enr.errorScope === 'story'` shows as `admin-message error` at the top of the body. All buttons are `disabled={enr.busy}`. An artist with no proposal renders only the editable fields. Nothing here ever fills a field automatically.
- [ ] **Step 3: Verify** `cd frontend && npm run lint` (0 errors; the 4 old warnings only), `node --test` (all pass, including Task 4's), `npm run build` (clean).
- [ ] **Step 4: Browser review in a throwaway mock harness** (method in the `admin-ui-mock-harness-review` memory: a mock Vite harness on :5199, never the real admin, never typing the password; remove the harness after). Scenarios: rich proposal (all three suggestions, 7 evidence rows incl. one very long snippet), suggestion equal to stored (no block), empty artist with a proposal, artist with no proposal, a failed save. Check: Use this fills and the block disappears; Replace with this on a filled box; stance select saves and a bad save keeps the old value; Confirm; "+ 2 more" expands; no horizontal scroll at 390px; keyboard order; the "No advocacy notes needed" box still works.
- [ ] **Step 5: Commit** `feat(admin): Story section replaces the details panel`.

---

### Task 6: Verification and docs

**Files:**
- Modify: `CLAUDE.md` (the `services/artistEnrichment.js` entry: the relaxed read rule and `story` block / `acceptStory`; `services/artists.js` stance; the frontend list: `StorySection`, `EvidenceList`, `storyText.js`, `ArtistDetailsPanel` gone), `docs/PROJECT_STATE.md` (Current State entry with curator smoke steps; Next Tasks), `docs/PROJECT_PLAN.md` (slice 3 marked built)

- [ ] **Step 1: Run the full suites:** `cd backend && node --test --test-concurrency=1` (all pass; `lyrics_privacy.test.js` and `enrichmentRoutes.test.js` included), `cd frontend && node --test && npm run lint && npm run build`.
- [ ] **Step 2: Check the live data once, read-only:** count of artists whose staged stance is outside the six (expect 5, `UNVERIFIED`) and that `getReview` for one rich artist returns a `story` block (run from the scratchpad with absolute requires, never inside `backend/`).
- [ ] **Step 3: Update the docs** as listed. The `PROJECT_STATE.md` entry carries these **curator smoke steps:** (1) check the :5000 process tree, restart the backend (migration 031 is already applied to the dev database), `cd frontend && npm run dev`; (2) an artist with staged story: section 3 shows summary and advocacy notes with "Suggested by the analysis" blocks, a stance select with a suggestion and confidence, and evidence rows; (3) Use this on an empty summary, Replace with this on a filled one (the box updates, the block goes); (4) edit a summary by hand and tab away (saves); (5) change the stance, then Confirm a suggested stance on another artist; set it back to Not set; (6) tick No advocacy notes needed; (7) evidence: links open the source, "+ n more" expands, no placeholder YouTube links; (8) an artist with no staged proposal: Story is editable with no suggestions; (9) "Accept all shown" in Basics leaves Story untouched.
- [ ] **Step 4: Commit** `docs: artist workbench slice 3 (Story)` and push the branch `session-artist-workbench-story`. Do not merge.

---

## Self-review notes

- Spec coverage: migration 031 and `update` whitelist (Task 1); reader `story` block with relaxed read list and updated scan test (Task 2); `accept-story` never part of `acceptAll` (Task 3); Story section with editable bio/notes, suggestion blocks with Use this / Replace with this, stance select with Confirm, evidence five-plus-n-more, no-advocacy-notes checkbox kept (Tasks 4-5); artists with no proposal (Tasks 2, 5); catalogue review notes already live on the Catalogue tab since slice 1.
- Left out on purpose (not in the spec's Story list): `bio_grounded`, `bio_source`/`bio_sources` chips, `scene_tags`, the staged `propose_no_advocacy_notes`, and the Stage 4C verdict text. Each is a later add if the curator wants it; none is read.
