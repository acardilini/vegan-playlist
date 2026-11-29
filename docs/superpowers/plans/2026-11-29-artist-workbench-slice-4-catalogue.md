# Artist Workbench Slice 4 (Catalogue tab) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the artist workbench's Catalogue tab (spec section 5.4) as one flat table of new songs with a New | All switch, a status strip, and a pinned Apply bar, then retire the CSS the old layout leaves dead.

**Architecture:** Front end only. A new pure, node-tested `utils/catalogueModel.js` does every decision (which rows show, source-health pills, the strip message, the apply label); `CatalogueReview.jsx` keeps its existing data loading, choice state, lyrics run and apply logic unchanged and only changes what it renders. The band-check back end, lyrics fetch and per-song behaviour are untouched.

**Tech Stack:** React 19, Vite, `node --test` for pure utils, the `docs/ADMIN_UI.md` table classes (`.adm-list`, `.adm-head`, `.adm-row`, `.adm-col-*`, `.adm-pill`, rules 7 and 8).

**Spec:** `docs/superpowers/specs/2026-11-27-artist-workbench-redesign-design.md` (5.4 "Catalogue tab", 5.6 slice 4).

## Global Constraints

- Admin UI follows `docs/ADMIN_UI.md`: table with a header row, narrow fixed choice columns, ONE flexible Song column; state shown by checkboxes and chips, not label-flipping buttons; text 0.85rem, pills and chips 0.7-0.75rem; tokens only (`--space-*`, `--text-*`, `--border-hairline`), never raw colours.
- **Nothing in the back end changes.** The `/api/admin/band-check/*` and `/api/admin/bandcamp-lyrics/*` calls, request bodies and the apply response stay exactly as `CatalogueReview.jsx` sends and reads them now.
- Behaviour that must survive: Process and Reject are mutually exclusive per song (ticking the same box again clears it); "Process all new" / "Reject all new" act on the songs in view; Refresh keeps choices that are still new and keeps pasted lyrics for songs still listed; the lyrics fetch, "lyrics found / pasted / saved" chips, Read / Add lyrics and Save lyrics for a held song; a failed or partial source never silently hides; apply result message and "Open To be processed" link; `onNeedIdentity(source)` opens the identity row for a suspect source.
- "Mark catalogue reviewed" prompts ("Nothing new left", "n new since you marked this reviewed") appear only after a complete, error-free read (`readOk`), as before; they become one-line messages in the strip.
- Catalogue review notes stay under the table (already so in `ArtistWorkbench.jsx`'s Catalogue tab).
- Do not stage `backend/docs/`, `docs/examples/` or `docs/MAIN_PROJECT_ARTIST_ENRICHMENT_HANDOFF.md`; commit with explicit paths and `git commit -F`.

## Review Focus

- A source whose read failed or is partial, with songs from the other sources still listed: the pill must say so and the table must still show the other songs.
- A label page (`sources.bandcamp.label`): the existing note about hidden credits stays reachable (a collapsible line in the strip), including the no-match wording.
- An artist with no identity at all, and an artist whose catalogue has no new songs: the New view says so and offers All; Apply bar is absent.
- Many new songs (hundreds): the New table is one list, "Select all new" still means every new song, not only the visible page; Refresh mid-selection keeps selections.
- A song on several sources: Found on chips link only where a URL exists; a single-source new song keeps its "one source only" warning.
- Narrow width (390px): the table wraps to stacked cells without horizontal page scroll; the Apply bar stays visible.

---

### Task 1: Pure Catalogue model

**Files:**
- Create: `frontend/src/utils/catalogueModel.js`
- Test: `frontend/src/utils/catalogueModel.test.js`

**Interfaces:**
- Consumes: the band-check payload `data = { artist: { songs }, sources: { spotify|bandcamp|musicbrainz: { status, message, truncated, songs, overlap, label } }, releases: [{ source, name, album_type, release_date, songs: [{ key, title, state: 'new'|'in_catalogue', also_on: string[], sources: { [src]: { url } }, match }] }], counts: { new, in_catalogue, rejected, single_source } | null }`.
- Produces:
  - `songRows(releases, view): Array<{ kind: 'release', name, albumType, year } | { kind: 'song', song, releaseName, year }>` where `view` is `'new'` or `'all'`. `'new'`: only `state === 'new'` songs, flat (no release rows), in release order, each carrying its release name and 4-digit year (or `''`). `'all'`: every song, with a `release` row before each release that has songs.
  - `newSongs(releases): song[]` all `state === 'new'` songs (the Select-all-new set; never depends on `view`).
  - `sourceHealth(sources, { otherSongs: boolean, catalogueSongs: number }): Array<{ key, source, tone: 'error'|'warn'|'info', text, clickable: boolean }>` one pill per source that says something: not ok → `error` with the source message (fallback "could not be read this time"); ok + `truncated` → `warn` partial text (`first 40 releases` for bandcamp, `first 1,000 recordings` for musicbrainz); ok + songs > 0 + overlap 0 + (otherSongs or catalogueSongs > 0) → `warn`, `clickable: true`, the "shares no songs ... check it is the right band" text. A healthy source produces no pill.
  - `stripMessage({ readOk, reviewed, counts }): null | { tone: 'info'|'warn', text, action: 'mark'|'unmark' }`: `readOk && !reviewed && counts.new === 0` → "Nothing new left." / `mark`; `readOk && reviewed && counts.new > 0` → "{n} new since you marked this reviewed." / `unmark`; else `null`.
  - `countsLine(counts): string` → `"3 new · 120 held · 2 rejected · 5 on one source only"`; `''` for null counts.
  - `applyLabel(p, r): string` → `"Apply: process 3 · reject 1"`.

- [ ] **Step 1: Write the failing tests** in `catalogueModel.test.js` covering: `songRows` New (flat, only new songs, release name and year attached, a release with no new songs contributes nothing, undated release year `''`) and All (release rows precede their songs, releases with no songs skipped); `newSongs` ignores the view; `sourceHealth` for failed, partial (both source texts), suspect (clickable, needs otherSongs or catalogueSongs), healthy (none), and ordering by `Object.entries`; `stripMessage` all four outcomes including `readOk: false` → null; `countsLine` text and null; `applyLabel`.
- [ ] **Step 2: Run to verify they fail.** Run: `cd frontend && node --test src/utils/catalogueModel.test.js` Expected: FAIL (module missing).
- [ ] **Step 3: Implement the five functions in `catalogueModel.js`** (pure, no DOM, no imports from components; the source display names come from the caller, so `text` for source pills uses the source key capitalised via a local `Map`: spotify → Spotify, bandcamp → Bandcamp, musicbrainz → MusicBrainz).
- [ ] **Step 4: Run to verify they pass.** Run: `cd frontend && node --test src/utils/catalogueModel.test.js` Expected: PASS.
- [ ] **Step 5: Commit** `feat(admin): pure catalogue model (rows, source health, strip message)`.

---

### Task 2: Rebuild the Catalogue tab render

**Files:**
- Modify: `frontend/src/components/admin/CatalogueReview.jsx` (render only; `load`, `apply`, choice, lyrics and held-lyrics logic stay as they are)
- Modify: `frontend/src/styles/admin.css` (new `.cat-*` rules)

**Interfaces:**
- Consumes: `catalogueModel` from Task 1; existing `useBandcampLyricsRun`, `RunProgress`, `api`, `SOURCES`, `SOURCE_LABEL`, `LabelNote`.
- Produces: the same component props as now (`artistId, identity, onNeedIdentity, onAdded, reviewed, onReviewedChange, refreshKey`); no prop changes, so `ArtistWorkbench.jsx` is untouched.

Layout, top to bottom:
1. **Status strip** (`.cat-strip`, one wrapping row): source-health pills from `sourceHealth` (`.adm-pill` with `is-warn` / `is-error`; a `clickable` one is a button calling `onNeedIdentity(source)`); the `countsLine`; **Refresh**, **Fetch lyrics** (or the "Set a Bandcamp link under Links to fetch lyrics" hint), **Mark catalogue reviewed / Clear reviewed mark**; the `stripMessage` as one line with its one action button; the lyrics `RunProgress` and any lyrics/load error underneath; the Bandcamp `LabelNote` as a collapsible line under the strip.
2. **View switch** `New | All` (a two-button segmented control, `role="tablist"`-free: plain buttons with `aria-pressed`); default New; the New count in its label; "Select all new" and "Reject all new" beside it (act on `newSongs(data.releases)`).
3. **Table** (`.adm-list` with `.adm-head`): columns Process, Reject (narrow `.adm-col-choice`), Song (`.adm-col-name`, flexible, ellipsis, also-on text under it), Release, Year, Found on (source chips; a single-source new song keeps its "one source only" chip; a held match chip links to the song with its `stateChip`), Lyrics (chip, then Read / Add lyrics, `lyricsBits` unchanged). Held songs (All view only) show no checkboxes and are dimmed as `band-held` is today. In All view a release row (name, type, year, and per-release "Process all new" / "Reject all new" when it has new songs) precedes its songs. A lyrics panel opens in a full-width sub-row under its song. Empty New view: "Nothing new to add." with a link-style button to All; no identity: "Set at least one source under Links, then Refresh."
4. **Pinned Apply bar** (`.cat-apply`, sticky bottom): the result message (focus target, as now) and the Apply button labelled by `applyLabel`; hidden when nothing is chosen and there is no result.

- [ ] **Step 1: Write the render.** Replace the toolbar/counts/notes/release markup with the layout above, using the Task 1 functions for every decision. Keep `readOk`, `load`, `apply`, `toggleReviewed`, `saveHeld`, `lyricsBits` as they are; the per-release and "all new" buttons call the existing `setMany`.
- [ ] **Step 2: Run lint and build.** Run: `cd frontend && npm run lint 2>&1 | tail -4 && npm run build 2>&1 | tail -2` Expected: 0 errors, build clean.
- [ ] **Step 3: Browser review through the throwaway mock harness** (not committed; scratchpad harness on :5199, never typing the admin password, stop only your own PID). Scenarios: `many` (60 new songs over 5 releases, three sources healthy), `mixed` (new, held, rejected; one source partial; one failed; one suspect), `label` (Bandcamp label note with `hidden` credits), `none` (no new songs, `reviewed` true then false), `noidentity`. Check: New | All, the pills, the strip message and its action, Select all new + tick one off + Apply label counts, a Read / Add lyrics row opening a full-width sub-row, the sticky Apply bar while scrolling 60 rows, and 390px with no horizontal page scroll. Fix what the review finds.
- [ ] **Step 4: Run the whole frontend suite.** Run: `cd frontend && node --test 2>&1 | grep -E "^# (pass|fail)"` Expected: fail 0.
- [ ] **Step 5: Commit** `feat(admin): flat Catalogue table with New | All, status strip and pinned Apply bar`.

---

### Task 3: Retire dead CSS and update docs

**Files:**
- Modify: `frontend/src/styles/admin.css` (delete rules no source file uses any more)
- Modify: `CLAUDE.md`, `docs/PROJECT_STATE.md`, `docs/PROJECT_PLAN.md`, `docs/ADMIN_UI.md` (only if a rule changed)

**Interfaces:** Consumes Task 2's final markup; produces nothing a later task uses.

- [ ] **Step 1: Find the dead rules.** For each class selector in the `.band-*`, `.inbox-row` (only if unused outside the inbox), `.bcl-*` and `.lyr-*` blocks of `admin.css`, run `grep -rn "<class>" frontend/src --include=*.jsx` and list the ones with no hit. Expected to be dead after Task 2: `band-toolbar`, `band-counts`, `band-counts-list`, `band-release-head`, `band-check`, `band-song`, `band-choice`, `band-footer`, `band-pager` and their media-query lines. Keep any class another component still uses (`band-meta`, `band-chip`, `band-note`, `band-held` if still used, `band-identify*`, `band-source*`, `band-cand*`, `band-paste`).
- [ ] **Step 2: Delete only the confirmed-dead rules** (per-rule `Edit`, not a scripted rewrite; run `grep -nP '[^\x00-\x7F]' frontend/src/styles/admin.css` afterwards to confirm no mojibake).
- [ ] **Step 3: Verify.** Run: `cd frontend && node --test 2>&1 | grep -E "^# (pass|fail)"; npm run lint 2>&1 | grep problems; npm run build 2>&1 | grep -E "built|rror"` Expected: fail 0, 0 errors, built.
- [ ] **Step 4: Docs.** `CLAUDE.md`: replace the `CatalogueReview` description in the Artists-area entry with the flat table / strip / pinned bar and name `utils/catalogueModel.js`. `PROJECT_STATE.md`: a Current State entry for slice 4 with the curator smoke steps (an artist with many new songs: New | All, tick Process / Reject, Select all new, Apply and the result link; a partial or failed source pill; a suspect source pill opens its Links row; Fetch lyrics chips and Read / Add lyrics; Mark reviewed prompt; narrow window), refresh Next Tasks. `PROJECT_PLAN.md`: mark slice 4 and the workbench redesign ◐/☑.
- [ ] **Step 5: Commit** `refactor(admin): retire the old catalogue layout CSS; docs for slice 4`, then push `session-artist-workbench-catalogue` (no merge until the curator says Merge).
