# Site text review (admin) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An admin page where the curator reads every block of site text grouped by page, ticks it reviewed and records OK / Change (with wording) / Cut.

**Architecture:** A static JSON inventory (from `docs/TEXT_AUDIT.md`) plus a private `text_review` table for state; a small service and two admin routes; one admin area over a pure model.

**Tech Stack:** Node/Express + `pg` + `node:test`; React/Vite, pure modules tested with `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-20-site-text-review-design.md`

## Global Constraints

- Same branch `session-last-items`. Commit trailer `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. `git add` explicit paths. No push, no merge.
- No public page, route or text changes. Admin only. No public route may name `text_review` (a test asserts it).
- New table is PRIVATE in `backend/database/dataBoundary.js`; migration `backend/database/migrations/036_text_review.sql`, applied to the dev database by running it with the project's psql method (see the ledger of earlier migrations).
- Files are CRLF (some LF): edit with a normalise/replace/restore helper. Backend tests: unique sentinel `ZZZTXR`, clean up in `after`. Frontend tests are pure.
- Never type `ADMIN_PASSWORD`; the curator's :5000 and :5173 servers stay running. Tests that write to the real database touch only sentinel rows.
- Admin UI follows `docs/ADMIN_UI.md`.

## Review Focus

1. A review saved for text that later changed must not count as reviewed (stale flag).
2. An unknown id, a bad decision, `change` without wording, or an over-long edit is refused with fixed text and writes nothing.
3. The `edit` text is plain text everywhere (no HTML rendering).
4. The inventory import is deterministic and loses no row of the audit.

---

### Task 1: Refresh the audit and import it as an inventory

**Files:** Create `backend/scripts/importTextAudit.js`, `backend/data/text_inventory.json`, `backend/test/textInventory.test.js`. Modify `docs/TEXT_AUDIT.md` (regenerated).

**Interfaces:** Produces `parseAudit(markdown): { sections: [{ id, title, source, route, blocks: [{ id, element, text }] }] }` (exported pure) and the JSON file `{ generated, sections }`. `route` comes from a fixed `ROUTES` Map of section title to path, else `null`.

- [ ] **Step 1:** Regenerate the audit pages with the scratchpad pipeline (`audit/run.sh`, `assemble.py`) so the footer and Explore text match the current site; keep the curator-facing preamble of `docs/TEXT_AUDIT.md`.
- [ ] **Step 2: Failing test** `textInventory.test.js`: `parseAudit` on a small fixture Markdown returns the sections, rows and sources; a pipe inside a cell is not split; a row with an empty Text is skipped; ids are unique across the real file `backend/data/text_inventory.json`; every section has a `source` and at least one block; the JSON block count equals the number of table rows in `docs/TEXT_AUDIT.md`.
- [ ] **Step 3:** Implement `parseAudit` and the script (`node scripts/importTextAudit.js` reads `docs/TEXT_AUDIT.md`, writes the JSON, prints the counts). Run it.
- [ ] **Step 4:** Run the test file. Commit `feat(admin): site text inventory from the audit`.

### Task 2: State table, service and routes

**Files:** Create `backend/database/migrations/036_text_review.sql`, `backend/services/textReview.js`, `backend/test/textReview.test.js`, `backend/test/textReviewRoutes.test.js`. Modify `backend/database/dataBoundary.js`, `backend/routes/admin.js`.

**Interfaces:** Consumes the inventory JSON. Produces `textReview.list(db) -> { sections: [{ id, title, source, route, total, reviewed, changes, blocks: [{ id, element, text, reviewed, decision, edit, stale }] }] }`, `textReview.save(db, id, { reviewed, decision, edit }) -> block`, errors with `.code` `BAD_INPUT` / `NOT_FOUND`; routes `GET /api/admin/text-review`, `PUT /api/admin/text-review/:id` (400/404 with fixed text, never `error.message`).

- [ ] **Step 1: Failing tests (sentinel `ZZZTXR`; the service takes an injectable inventory so fixtures use ids `ZZZTXR-1`...):** list merges state onto the inventory; saving `{reviewed:true, decision:'ok'}` shows reviewed; `change` with wording stores it and `change` without wording is `BAD_INPUT`; `cut` and `ok` clear a stored edit; an edit over 1000 characters, a decision outside the three, a non-boolean `reviewed` and an unknown id are refused and write nothing; a row saved against different text reads `stale: true`, is not counted in `reviewed`, and saving again refreshes the hash; counts per section (`total`, `reviewed`, `changes`); route 401 without the admin header; the route file never appears in a public router (grep test: no file under `routes/` other than `admin.js` names `text_review`).
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Migration (`text_review(text_id TEXT PRIMARY KEY, text_hash TEXT NOT NULL, reviewed BOOLEAN NOT NULL DEFAULT false, decision TEXT CHECK (decision IN ('ok','change','cut')), edit TEXT CHECK (edit IS NULL OR length(edit) <= 1000), reviewed_at TIMESTAMP, updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)`), classify it in `PRIVATE_TABLES`, apply it to the dev database, implement the service and routes.
- [ ] **Step 4:** Run the two files, then `cd backend && npm test` (data boundary and privacy tests included). Commit `feat(admin): site text review service and routes`.

### Task 3: The Site text admin page

**Files:** Create `frontend/src/utils/textReviewModel.js`, `frontend/src/utils/textReviewModel.test.js`, `frontend/src/components/admin/TextReviewArea.jsx`. Modify `frontend/src/components/admin/AdminLayout.jsx` (nav item **Site text**), `frontend/src/App.jsx` (route `/admin/text`), `frontend/src/styles/admin.css`.

**Interfaces:** Pure `sectionProgress(section) -> {reviewed, total, changes}`, `filterBlocks(blocks, filter)` for `all | todo | changes` (a stale block counts as todo), `savePayload(block)`, `decisionLabel(d)` via a `Map`.

- [ ] **Step 1: Failing model tests** for the four helpers (including `decisionLabel('constructor')` not a function).
- [ ] **Step 2:** Implement the model, then the area: left rail of sections with `reviewed/total` and an **Open page** link when `route` is set; right, a filter row (All, Not reviewed, Changes to apply), then an `.adm-list` table: Reviewed tick, Text (plain text, `white-space: pre-wrap`), Decision select, a wording textarea shown for Change; each change saves at once with a small "Saved" / error status; stale rows show "text changed since you reviewed it".
- [ ] **Step 3:** `node --test`, `npx eslint src`, `npm run build`, `npm run check:bundle`. Commit `feat(admin): Site text review page`. Note: the browser check needs the curator's login; verify what is possible without it and say so.

### Task 4: Changes-to-apply script and docs

**Files:** Create `backend/scripts/textChanges.js` (pure `formatChanges(rows)` exported + test in `backend/test/textChanges.test.js`). Modify `docs/PROJECT_STATE.md` is left to the last-items Task 11.

- [ ] **Step 1: Failing test** for `formatChanges`: groups by section, prints id, source file, current text and the new wording or `CUT`, and prints "No changes to apply." for none.
- [ ] **Step 2:** Implement `formatChanges` and `main` (read-only: joins `text_review` with the inventory; run from `backend/`).
- [ ] **Step 3:** Run the test, then the full backend and frontend suites. Commit `feat: print the site text changes to apply`.
