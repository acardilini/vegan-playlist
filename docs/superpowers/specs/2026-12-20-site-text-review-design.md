# Site text review (admin) - design

Date: 2026-12-20. Branch: `session-last-items` (same branch; merged together with the last-items work).

## Intent and why
The curator wants to review the site's general text (about, home, explore, stories, footer, buttons) in the admin, not in a Markdown file: see the pages as a site map, read each block of text, tick it as reviewed and say what should change. The curator asked for this after seeing `docs/TEXT_AUDIT.md` (715 text blocks in 28 sections). They chose **option 1**: a review tracker only. Nothing on the public site becomes editable from the admin.

## Goals
- An admin page **Site text** (`/admin/text`): left, the site map (one entry per page or section, each with "n of N reviewed" and a link that opens the page); right, that section's text blocks.
- Per block: a **Reviewed** tick and a decision: *OK*, *Change* (with the new wording in a box) or *Cut*. Saved as you go.
- Filters: All, Not reviewed, Changes to apply (Change and Cut).
- A script prints the changes to apply, each with its source file, so they can be applied to the code in one pass (Claude does this, as Task 10 of the last-items plan does for the audit).
- Review state survives re-generating the inventory when the text itself did not change.

## Non-goals / anti-goals
- No editing of live site text from the admin, no Markdown editor, no change to any public page or route. (Option 2/3 in the brainstorm: not chosen; direct editing of the Markdown pages can be a later backlog item.)
- No public route may read the review table; no visitor data is involved.
- The inventory is not a translation or CMS layer: it is a reading copy.

## Approaches considered
1. **Review tracker (chosen).** Static inventory file plus a small private table of review state. Cheap, safe before the 23 December freeze.
2. Tracker plus direct editing of the Markdown pages: more code and a second writer of `backend/data/*.md`; deferred.
3. All text in the database: rewrites nearly every page; rejected before the freeze.

## Design
- **Inventory:** `backend/data/text_inventory.json` = `{ generated, sections: [{ id, title, source, route|null, blocks: [{ id, element, text }] }] }`, produced from `docs/TEXT_AUDIT.md` by `backend/scripts/importTextAudit.js` (the audit is generated from the rendered pages; the existing generator lives outside the repo, so the import starts from the Markdown). Block ids are the audit ids (`HOME-3`). A section's `route` comes from a fixed map in the importer (a section with no public route has none).
- **State:** web-owned, PRIVATE table `text_review(text_id PK, text_hash, reviewed, decision ok|change|cut|null, edit, reviewed_at, updated_at)`, migration 036, classified private in `dataBoundary.js` (never in a snapshot, never read by a public route; `edit` is plain text, max 1000 characters, never rendered as HTML). `text_hash` is the sha1 of the block text when the row was saved: when the current inventory text hashes differently the row is flagged **changed since reviewed** and is not counted as reviewed.
- **Service** `services/textReview.js`: `loadInventory()` (cached), `list(db)` -> sections with each block merged with its state and `stale`, plus per-section counts; `save(db, id, {reviewed, decision, edit})` validates the id against the inventory, the decision against the three values and the edit length; `change` requires a non-empty edit; any other decision clears the edit; `reviewed` is a boolean. Routes `GET /api/admin/text-review`, `PUT /api/admin/text-review/:id`, behind the existing admin guard, fixed error text.
- **Frontend:** `components/admin/TextReviewArea.jsx` over pure `utils/textReviewModel.js` (`sectionProgress`, `filterBlocks`, `blockState`), admin nav item **Site text**, route `/admin/text`, `.adm-*` table, phone not required (admin only).
- **Apply script:** `backend/scripts/textChanges.js` prints every Change/Cut with id, section, source file, the current text and the new wording (read-only).

## Constraints
Website feature freeze 23 December 2026 (admin-only addition; no public change). Admin UI standard `docs/ADMIN_UI.md`. Backend tests need a unique sentinel (`ZZZTXR`). Frontend tests are pure `node --test`.

## Left to the builder
Exact wording of labels; the section-to-route map; layout details. Calls to mark in the final message.
