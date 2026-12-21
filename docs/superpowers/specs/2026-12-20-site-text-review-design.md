# Site text review and editing (admin) - design

Date: 2026-12-20. Branch: `session-last-items` (same branch; merged together with the last-items work).

## Intent and why
The curator wants to review the site's general text (about, home, explore, stories, footer, buttons) in the admin: see the pages as a site map, read each block of text, tick it reviewed and say what should change, and edit the long-form pages directly. They also want text to be able to live in the database (it travels with the snapshot, so a wording change on the hosted site needs no code deploy). Brainstorm outcome (2026-12-20): **option 2 plus the `siteText` fallback approach**: a review tracker, a direct editor for the Markdown pages, and a small database-backed override mechanism that a few strings use now and the rest can adopt in batches after launch.

## Goals
- Admin page **Site text** (`/admin/text`), two tabs:
  - **Review:** left, the site map (one entry per page or section, with "n of N reviewed" and an Open page link); right, that section's blocks (715 from `docs/TEXT_AUDIT.md`). Per block a **Reviewed** tick and a decision: *OK*, *Change* (new wording in a box) or *Cut*. Filters: All, Not reviewed, Changes to apply. Saved as you go.
  - **Pages:** edit `about.md`, `analysis.md`, `accessibility.md` (the files `/api/content/:slug` serves live) in a textarea with a Preview toggle and Save.
- **`siteText` mechanism:** a public table `site_text(text_key, text)` of curator overrides, `GET /api/content/text`, and a frontend hook `useSiteText()` returning `text(key, fallback)`: the override if one exists, else the string already written in the code (so a page can never be blank). A **registry** `backend/data/site_text_keys.json` lists the keys and their code fallbacks. Pilot keys (7): `footer.feedback`, `explore.lead` and the five Explore card hints. A block in the Review tab whose text is a registry fallback shows a **Live** pill: its *Change* wording is published as the override at once; choosing OK or Cut, or clearing it, removes the override (the code text shows again).
- A script prints the changes to apply (Change and Cut) with their source files, for the blocks that are still in code.
- Review state survives re-generating the inventory when a block's text did not change.

## Non-goals / anti-goals
- No change to public wording or behaviour: with no overrides the site reads exactly as today. No new public feature (freeze 23 December): the mechanism is dormant until the curator changes a keyed block.
- No editing of story files from the admin (their `@` blocks and `{{tokens}}` need a live data check; stories stay files). No raw HTML anywhere: override text and the Markdown pages render as plain text / the existing escaping Markdown renderer.
- Not moving all 715 blocks into the database now: later batches, each adding keys to the registry.

## Approaches considered
1. Tracker only: cheapest, but nothing the curator writes ever goes live from the admin.
2. **Tracker + Markdown page editor + `siteText` fallback (chosen).** Small, safe before the freeze, and gives the route to option 3 in batches.
3. Everything in the database now: rewrite of nearly every page (links and live numbers inside sentences, plurals), accessibility re-check, new failure mode when the text request fails. Deferred, not rejected.

## Design
- **Inventory:** `backend/data/text_inventory.json` = `{ generated, sections: [{ id, title, source, route|null, blocks: [{ id, element, text, key|null }] }] }`, produced from `docs/TEXT_AUDIT.md` by `backend/scripts/importTextAudit.js` (the audit is generated from the rendered pages by a generator that lives outside the repo, so the import starts from the Markdown). Block ids are the audit ids. `key` is set when the block's text equals a registry fallback.
- **Tables (migration 036):** `text_review(text_id PK, text_hash, reviewed, decision ok|change|cut, edit <=1000, reviewed_at, updated_at)` PRIVATE; `site_text(text_key PK, text <=500, updated_at)` PUBLIC (travels in the snapshot; the web role gets SELECT through `webRoleSql.js`, and `publicSmoke` covers the route). `text_hash` = sha1 of the block text at save: a differing current hash flags the row **stale** and it is not counted as reviewed.
- **Service `services/textReview.js`:** `list(db)`, `save(db, id, {reviewed, decision, edit})` (validates id against the inventory, decision, boolean `reviewed`, edit length; `change` needs wording; other decisions clear it; for a keyed block `change` upserts `site_text` and anything else deletes it, all in one transaction). `services/siteText.js` `publicTexts(db)` returns `{key: text}` limited to registry keys. **`services/contentPages.js`:** `PAGES` Map shared with `routes/content.js` (still the only slug-to-file lookup), `readPage`, `writePage(dir, slug, markdown)` (validates: string, not blank, <= 100,000 characters, no NUL; keeps the file's existing line endings; writes a temp file and renames).
- **Routes (admin guard):** `GET /api/admin/text-review`, `PUT /api/admin/text-review/:id`, `GET /api/admin/pages`, `GET|PUT /api/admin/pages/:slug`. **Public:** `GET /api/content/text` (registered before `/:slug`), fixed error text, no admin data.
- **Frontend:** `utils/siteText.js` (pure `pick(texts, key, fallback)`), `components/useSiteText.js` (module-cached fetch like `useSuggestionsStatus`), pilot wiring in `SuggestNudge.jsx` and `ExploreLanding.jsx`; admin `TextReviewArea.jsx` + `PagesEditor.jsx` over pure `utils/textReviewModel.js`; nav item **Site text**.
- **Drift guard:** a test asserts every registry key appears as `text('<key>'` in the frontend source and every registry fallback appears as an inventory block, so code, registry and inventory cannot diverge unnoticed.

## Constraints
Freeze 23 December (admin-only plus a dormant public mechanism). `docs/ADMIN_UI.md`. Sentinel `ZZZTXR` etc. Every test that writes uses injected inventories / temp directories / sentinel keys: **never the real `backend/data/*.md` files and never real registry keys** (lesson from the Apple-link incident).

## Left to the builder
Labels and layout; the section-to-route map; the pilot keys' exact ids. Mark calls in the final message.

## Revision 2026-12-21 (after the curator's smoke)

The curator found the Review tab (a per-block tracker) too granular and asked for a page-by-page editor instead: see and edit the text of a page, including the Data stories and general pages such as Home; song and artist pages are excluded (their text comes from the records). Calls made:
- **Removed:** the Review tab, `text_review` (table dropped, it held one smoke-test tick), `textReview.js`, the audit inventory and importer, `textChanges.js`. `docs/TEXT_AUDIT.md` stays as a reading copy.
- **Site text is now three groups:** Site pages (static lines per page through `siteText`: `backend/data/site_text_pages.json` lists pages and fields, `site_text_keys.json` holds the text written in the code; `services/siteFields.js` list/save/reset; routes `GET /api/admin/site-text`, `PUT|DELETE /api/admin/site-text/:key`), Pages (the three Markdown files) and Stories (`story:<slug>`, saved only if `loadStory` accepts it in a temporary copy of the stories folder).
- **Wired keys (22):** Home (5), Explore (6), Data landing (7), Suggest intro, My playlist (2), footer link. Text built from live data (chart captions, filter labels, tooltips) is not editable here.
- A saved line equal to the code text removes its override; a blank or over-500-character line is refused.

