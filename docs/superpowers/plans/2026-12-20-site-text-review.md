# Site text review and editing (admin) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An admin Site text page (review tracker + Markdown page editor) and a dormant database-backed `siteText` override mechanism with a safe code fallback.

**Architecture:** A static JSON inventory (from `docs/TEXT_AUDIT.md`) plus a private `text_review` table; a public `site_text` override table read through `GET /api/content/text`; a frontend hook returning the override or the in-code string; a small file editor for three Markdown pages.

**Tech Stack:** Node/Express + `pg` + `node:test`; React/Vite, pure modules tested with `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-20-site-text-review-design.md`

## Global Constraints

- Same branch `session-last-items`. Commit trailer `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. `git add` explicit paths. No push, no merge.
- With no override the public site must read exactly as today: no public wording, layout or behaviour change.
- No public route may name `text_review`. `site_text` is PUBLIC and `text_review` PRIVATE in `backend/database/dataBoundary.js`; migration `backend/database/migrations/036_text_review.sql`, applied to the dev database with the project's psql method.
- **Tests must never write the real `backend/data/*.md` files, a real registry key, or real inventory ids**: inject an inventory, registry and directory (lesson: an unscoped test once confirmed real data). Sentinels: `ZZZTXR` (review), `ZZZTXS` (site text), `ZZZTXP` (pages).
- No raw HTML rendering of override text or `edit` text. Fixed error text, never `error.message`.
- Files are CRLF (some LF): edit with a normalise/replace/restore helper. After overwriting a Vite-served file, `touch` it. `frontend/public/` stays empty except `vite.svg`.
- Never type `ADMIN_PASSWORD`; the curator's :5000 and :5173 servers stay running. Admin UI follows `docs/ADMIN_UI.md`.

## Review Focus

1. A review saved for text that later changed must not count as reviewed (stale).
2. An unknown id, bad decision, `change` without wording, or over-long text is refused and writes nothing; a keyed block's override and its review row change together or not at all.
3. The public text route returns only registry keys, plain text, and never fails the page: with the route down the code text still shows.
4. The Markdown writer cannot be pointed at any file but the three pages, keeps line endings, and a failed write leaves the old file intact.
5. Inventory import is deterministic and loses no audit row.

---

### Task 1: Refresh the audit; build the inventory and registry

**Files:** Create `backend/scripts/importTextAudit.js`, `backend/data/text_inventory.json`, `backend/data/site_text_keys.json`, `backend/test/textInventory.test.js`. Modify `docs/TEXT_AUDIT.md` (regenerated).

**Interfaces:** Produces `parseAudit(markdown, registry): { sections }` (pure; each section `{ id, title, source, route, blocks:[{id, element, text, key}] }`; `route` from a fixed `ROUTES` Map by section title, else null; `key` when `text` equals a registry fallback) and the two JSON files. Registry = `{ "footer.feedback": "Feedback on this page", "explore.lead": "Five ways into the catalogue.", "explore.hint.world|map|data|words|stories": <the hint strings in frontend/src/utils/exploreOptions.js> }`.

- [ ] **Step 1:** Regenerate the audit pages with the scratchpad pipeline (`audit/run.sh`, `assemble.py`); keep the curator-facing preamble.
- [ ] **Step 2: Failing tests:** `parseAudit` on a fixture (sections, rows, source, a pipe inside a cell, empty-text rows skipped, a registry fallback gets its `key`); on the real JSON: ids unique, every section has `source` and blocks, the block count equals the audit's table rows, every registry fallback appears as exactly one block with that key.
- [ ] **Step 3:** Implement and run `node scripts/importTextAudit.js`.
- [ ] **Step 4:** Tests; commit `feat(admin): site text inventory and registry`.

### Task 2: Tables, review service, override store and admin routes

**Files:** Create `backend/database/migrations/036_text_review.sql`, `backend/services/textReview.js`, `backend/test/textReview.test.js`, `backend/test/textReviewRoutes.test.js`. Modify `backend/database/dataBoundary.js`, `backend/routes/admin.js`.

**Interfaces:** `createTextReview({ inventory, registry })` (defaults load the JSON files) returns `{ list(db), save(db, id, {reviewed, decision, edit}) }`; `list` -> `{ sections: [{ id, title, source, route, total, reviewed, changes, blocks: [{ id, element, text, key, reviewed, decision, edit, stale }] }] }`; errors `BAD_INPUT` / `NOT_FOUND`. Routes `GET /api/admin/text-review`, `PUT /api/admin/text-review/:id` (400/404 fixed text).

- [ ] **Step 1: Failing tests (injected inventory and registry, ids `ZZZTXR-1...`, key `ZZZTXR.key`):** list merges state; `ok`+reviewed shows reviewed; `change` stores wording; `change` without wording, edit over 1000, decision outside the three, non-boolean `reviewed`, unknown id are refused and write nothing; `ok`/`cut` clear a stored edit; stale (saved against other text) is `stale: true`, uncounted, refreshed by saving again; per-section counts; keyed block: `change` upserts `site_text`, `ok`/`cut`/clearing deletes it, text over 500 refused, and a forced failure rolls both back; route 401 without admin header; no file under `routes/` other than `admin.js` names `text_review`.
- [ ] **Step 2:** Run (FAIL). **Step 3:** Migration, boundary, apply the migration to the dev database, service, routes. **Step 4:** the two test files, then `cd backend && npm test`. Commit `feat(admin): site text review service, tables and routes`.

### Task 3: Public override route and the frontend hook

**Files:** Create `backend/services/siteText.js`, `backend/test/siteTextPublic.test.js`, `frontend/src/utils/siteText.js`, `frontend/src/utils/siteText.test.js`, `frontend/src/components/useSiteText.js`. Modify `backend/routes/content.js`, `backend/scripts/publicSmoke.js`, `frontend/src/components/SuggestNudge.jsx`, `frontend/src/pages/ExploreLanding.jsx`.

**Interfaces:** `siteText.publicTexts(db, registry) -> { [key]: text }` (registry keys only, non-blank); `GET /api/content/text -> { texts }` registered before `/:slug`; frontend pure `pick(texts, key, fallback)` (own-keys only, non-blank string else fallback); `useSiteText() -> (key, fallback) => string` (module-cached fetch; null/failed = fallback).

- [ ] **Step 1: Failing tests:** `publicTexts` ignores non-registry keys and blank text; the route answers `{texts}` and `/api/content/about` still works; `pick` falls back for missing, blank, non-string and inherited keys (`constructor`); a drift test: every registry key appears as `text('<key>'` somewhere under `frontend/src` and each registry fallback equals the string used there (hints from `exploreOptions.js`).
- [ ] **Step 2:** Implement, wire the 7 keys (`SuggestNudge` link text; `ExploreLanding` lead and each card hint), add the route to `publicSmoke.js`.
- [ ] **Step 3:** Backend full suite; frontend tests, lint, build, check:bundle. In Chrome check the footer link and `/explore` read exactly as before (no override set). Commit `feat: siteText overrides with code fallback (dormant)`.

### Task 4: Markdown page editor (backend)

**Files:** Create `backend/services/contentPages.js`, `backend/test/contentPages.test.js` (sentinel `ZZZTXP`, temp directory). Modify `backend/routes/content.js` (use the shared Map), `backend/routes/admin.js`.

**Interfaces:** `contentPages.PAGES` (Map slug -> file), `list()`, `readPage(dir, slug)`, `writePage(dir, slug, markdown)` -> `{ slug, markdown }`; errors `BAD_INPUT` / `NOT_FOUND`. Routes `GET /api/admin/pages` (`[{slug, title}]`), `GET|PUT /api/admin/pages/:slug`.

- [ ] **Step 1: Failing tests (temp dir copy of three fixture files):** unknown slug (including `constructor`, `../x`) `NOT_FOUND`; blank, non-string, NUL, > 100,000 characters `BAD_INPUT` writing nothing; a CRLF file stays CRLF and an LF file stays LF; the write is atomic (a stubbed rename failure leaves the old file and no temp file); routes require the admin header; `/api/content/:slug` still serves the same text.
- [ ] **Step 2-4:** Implement; backend suite; commit `feat(admin): edit the Markdown pages from the admin`.

### Task 5: The Site text admin page

**Files:** Create `frontend/src/utils/textReviewModel.js` and `.test.js`, `frontend/src/components/admin/TextReviewArea.jsx`, `PagesEditor.jsx`. Modify `frontend/src/components/admin/AdminLayout.jsx` (nav **Site text**), `frontend/src/App.jsx` (route `/admin/text`), `frontend/src/styles/admin.css`.

**Interfaces:** Pure `sectionProgress(section)`, `filterBlocks(blocks, filter)` (`all|todo|changes`; stale counts as todo), `savePayload(block)`, `decisionLabel(d)` via a `Map`.

- [ ] **Step 1: Failing model tests.** **Step 2:** Implement the model, then the area: tabs **Review | Pages** (`?tab=`); Review per the spec (Live pill for keyed blocks, "text changed since you reviewed it" for stale, saves at once with a small status); Pages: a page select, textarea, Preview toggle (existing escaping Markdown renderer, `{{tokens}}` shown as written), Save, "Saved" / error, a note that edits change the file in the working tree.
- [ ] **Step 3:** `node --test`, eslint, build, check:bundle; inspect what is possible without the curator's login and say so. Commit `feat(admin): Site text page`.

### Task 6: Changes-to-apply script and docs

**Files:** Create `backend/scripts/textChanges.js` (pure `formatChanges(rows)` + `main`), `backend/test/textChanges.test.js`. Modify `docs/CURATOR_DATA_WORK.md` (a short "Site text" step).

- [ ] **Step 1: Failing test:** groups by section, prints id, source file, current text and new wording or `CUT`, skips keyed blocks already live, prints "No changes to apply." for none. **Step 2:** Implement (read-only). **Step 3:** Full backend and frontend suites; commit `feat: print the site text changes to apply`.

## Revision 2026-12-21 (after the curator's smoke)

The curator found the Review tab (a per-block tracker) too granular and asked for a page-by-page editor instead: see and edit the text of a page, including the Data stories and general pages such as Home; song and artist pages are excluded (their text comes from the records). Calls made:
- **Removed:** the Review tab, `text_review` (table dropped, it held one smoke-test tick), `textReview.js`, the audit inventory and importer, `textChanges.js`. `docs/TEXT_AUDIT.md` stays as a reading copy.
- **Site text is now three groups:** Site pages (static lines per page through `siteText`: `backend/data/site_text_pages.json` lists pages and fields, `site_text_keys.json` holds the text written in the code; `services/siteFields.js` list/save/reset; routes `GET /api/admin/site-text`, `PUT|DELETE /api/admin/site-text/:key`), Pages (the three Markdown files) and Stories (`story:<slug>`, saved only if `loadStory` accepts it in a temporary copy of the stories folder).
- **Wired keys (22):** Home (5), Explore (6), Data landing (7), Suggest intro, My playlist (2), footer link. Text built from live data (chart captions, filter labels, tooltips) is not editable here.
- A saved line equal to the code text removes its override; a blank or over-500-character line is refused.

