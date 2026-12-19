# Accessibility Review Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (the curator chose native execution for earlier plans; confirm with them) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every public route meets WCAG 2.2 AA (zero axe violations at 1280 px and 375 px, plus the manual checks), `jsx-a11y` lint is clean and permanent, and a truthful `/accessibility` statement is published.

**Architecture:** Method A from the spec: a lint guard, an axe-core sweep run in Chrome against the running Vite page, then manual passes by page family, each ended by a re-sweep; findings are fixed in the owning component or CSS token. New logic is tiny (a focus-on-route-change policy, a skip link); the statement reuses the existing `/api/content/:slug` + `MarkdownPage` pattern.

**Tech Stack:** React/Vite, `eslint-plugin-jsx-a11y`, `axe-core` (devDependency, injected into the dev page), node:test, Chrome tools.

**Spec:** `docs/superpowers/specs/2026-12-19-accessibility-review-design.md`

## Global Constraints

- Scope: public routes only; `/admin/*` is out (but a shared change must not break it).
- Target: WCAG 2.2 AA. "Fix everything you find"; a finding left open needs a reason in the ledger AND a line in the statement.
- No accessibility widgets, no visual redesign; colour tokens change only where contrast fails, by the smallest change that passes (4.5:1 text, 3:1 graphics and UI).
- Repo files are CRLF: edit per hunk (Edit tool or a Python read/replace/write that preserves line endings). Check `grep -nP '[^\x00-\x7F]'` after a scripted rewrite.
- `frontend/public/` must stay empty except `vite.svg` (`checkPublic.js` fails the build otherwise): never put axe or anything else there.
- Browser tool limits: window resize is ignored by the tool; check narrow layouts by capping the page/panel `max-width` at 320-375 px with JavaScript, say so in the ledger. Never type `ADMIN_PASSWORD`. Stop only processes you started, by PID; the curator's backend (:5000) and Vite (:5173) stay running; use another port (5290) for the axe file server.
- Commits end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`; write the message to a scratchpad file and `git commit -F`; `git add` explicit paths only (never `backend/data/world_hex_atlas.json`).
- Backend tests: `cd backend && npm test` (serial). Frontend: `cd frontend && node --test && npm run lint && npm run build && npm run check:bundle`.
- The statement's contact is the curator's email address. **Do not commit the address until the curator has confirmed the exact address to publish** (the file carries the marker `CONTACT_EMAIL_PLACEHOLDER` until then).
- The statement may claim only what was verified in this review, in plain language, with no certification wording.

## Review Focus

- **Focus on route change must not fire on filter or search updates.** Browse, Map, Words and the Data lenses write state to the URL query constantly; a focus move on every query change would be hostile. Pinned by `shouldMoveFocus` tests (Task 2).
- **`<main>` must not nest.** `AdminLayout` already renders its own `<main>`; the shared shell must not wrap it again (Task 2 checks `/admin` renders exactly one `main`).
- **Hidden mirror buttons must not double-announce or trap.** Words and Map have visually hidden button mirrors and live regions; a fix must not add a second live region saying the same thing (Tasks 4).
- **Dialogs return focus.** `SongDrawer`, the Words drawer and any modal must move focus in, trap, close on Escape and return focus to the opener (Tasks 3-5).
- **The statement must match reality.** Every limitation in it comes from a ledger finding; the placeholder email must not ship (Tasks 9-10 grep for the marker).

---

### Task 1: Tooling, lint guard and the check document

**Files:** modify `frontend/package.json` (+ lockfile), `frontend/eslint.config.js`, any source file `jsx-a11y` flags; create `docs/ACCESSIBILITY_CHECK.md`.

**Interfaces:** Produces the sweep procedure other tasks follow: `docs/ACCESSIBILITY_CHECK.md` holds (a) the route list, each with a representative real id (a live song id, an artist id, a playlist id, a story slug), (b) the exact steps to run axe on one route at 1280 and 375, (c) a results table the later tasks fill in.

- [ ] **Step 1: Install and wire the lint rule.** `cd frontend && npm install --save-dev eslint-plugin-jsx-a11y axe-core`. In `eslint.config.js` add `jsxA11y.flatConfigs.recommended` to the `extends` of the `**/*.{js,jsx}` block. Run `npm run lint`. Expected: a list of new findings (record the count in the ledger).
- [ ] **Step 2: Fix every finding** in its file (real labels, roles, keyboard handlers, `alt`, valid anchors). A rule is turned off in config only for a justified, named false positive, with a one-line comment saying why. Run `npm run lint && node --test && npm run build`. Expected: 0 errors (the 4 old warnings may remain), 737+ tests pass, build clean.
- [ ] **Step 3: Prove the axe route works.** Serve the file with `python -m http.server 5290 --directory frontend/node_modules/axe-core` (note its PID; run in the background). In Chrome on `http://localhost:5173/`, run via the JS tool: create a `<script src="http://localhost:5290/axe.min.js">`, wait, then `await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] } })` and print `violations.map(v => [v.id, v.impact, v.nodes.length])`. Expected: a result object (violations may exist). If the script is blocked, record the reason in the ledger and use a Vite `server.fs.allow` workaround only if it needs no repo change; otherwise ask the curator.
- [ ] **Step 4: Write `docs/ACCESSIBILITY_CHECK.md`:** the procedure from Step 3 as numbered steps (including stopping the server by PID), the route list (Home `/`, `/search?q=...`, `/song/<live id>`, `/artists`, `/artist/<id>`, `/playlists`, `/playlist/<id>`, `/suggest`, `/about`, `/about/analysis`, `/about/reference`, `/explore`, `/explore/map`, `/explore/words`, `/explore/stories`, each shipped story, `/explore/data`, the six lenses `over-time sound punchcard animals voices themes`, `/accessibility`), and an empty results table (route x width -> violations, date).
- [ ] **Step 5: Commit** `chore: jsx-a11y lint guard, axe-core, accessibility check doc`.

### Task 2: Shared layout, skip link, focus on route change, titles

**Files:** create `frontend/src/components/SkipLink.jsx`, `frontend/src/utils/focusPolicy.js`, `frontend/src/utils/focusPolicy.test.js`, `frontend/src/components/useRouteFocus.js`; modify `frontend/src/App.jsx`, `frontend/src/components/NavigationMenu.jsx`, `frontend/src/components/admin/AdminLayout.jsx` (only if needed to avoid a nested `main`), `frontend/src/styles/base.css` / `components.css`, `frontend/index.html` (`lang`, a default `<title>`).

**Interfaces:**
- Produces `shouldMoveFocus(prev: {pathname, search, hash}|null, next: {pathname, search, hash}) -> boolean` (true only when the pathname changed; false for the first render, for a search-only or hash-only change, and for the same location).
- Produces `<SkipLink />` (first focusable element: "Skip to main content", visible on focus, targets `#main-content`).
- Produces `useRouteFocus()` (moves focus to `#main-content` (`tabIndex={-1}`) when `shouldMoveFocus` says so, and never when the user landed with the browser Back and a restore is happening is not required; keep it simple).
- Produces `useDocumentTitle(title)` (sets `document.title` to `"<title> - The Vegan Playlist"`, restores nothing on unmount).

- [ ] **Step 1: Write failing tests** `focusPolicy.test.js`: first render (prev null) -> false; `/search?q=a` -> `/search?q=b` -> false; `/a` -> `/b` -> true; same path, hash change -> false; same everything -> false.
- [ ] **Step 2: Run** `cd frontend && node --test src/utils/focusPolicy.test.js`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `shouldMoveFocus` in `focusPolicy.js`; run the test. Expected: PASS.
- [ ] **Step 4: Landmarks and skip link.** In `App.jsx`: `<SkipLink />` before the header; wrap the public `Routes` output in `<main id="main-content" tabIndex={-1}>` **except** under `/admin` (AdminLayout keeps the only `main`; if wrapping per-route is awkward, change `AdminLayout`'s `<main className="admin-main">` to a `div` and update any `main.admin-main` selector); `NavigationMenu` is wrapped in `<nav aria-label="Main">` if it is not already; the footer gets an "Accessibility" link to `/accessibility` (target of Task 9; the link may 404 to the Explore redirect until Task 9, so add it in Task 9 instead if simpler). `index.html` has `lang="en"`.
- [ ] **Step 5: Route-change focus and titles.** `useRouteFocus` used once in the shell. `useDocumentTitle` used by every public page with a sensible title (Home "The Vegan Playlist - vegan music", song = "Title by Artist", artist = name, Explore pages = their name, story = its title, About pages, Suggest, Accessibility). Where a page loads data, set the title when it arrives.
- [ ] **Step 6: Visible focus and target size.** One global `:focus-visible` rule from tokens (ember outline, offset) that no component rule removes (grep the 56 existing `outline` rules; any `outline: none` without a replacement indicator is fixed); the nav links, footer links and icon-only buttons meet 24 x 24 CSS px with spacing (2.5.8). Sticky header must not hide focused elements (`scroll-padding-top` equal to the header height) (2.4.11).
- [ ] **Step 7: Sweep family 1** (Home, `/about`, `/suggest` for the shared shell) at 1280 and 375 per `ACCESSIBILITY_CHECK.md`; fix every violation; re-run. Expected: 0 violations. Keyboard check in Chrome: Tab from page load reaches Skip link first; activating it moves focus to main; navigating via a nav link moves focus to main and the screen shows the new page; `/admin` still renders exactly one `main` (query `document.querySelectorAll('main').length`). Record in the ledger (what was and was not seen).
- [ ] **Step 8: Run** `node --test && npm run lint && npm run build`; commit `feat(a11y): landmarks, skip link, route focus, titles, focus and target size`.

### Task 3: Browse, Song, Artist, Playlists, Suggest

**Files:** `SearchAndFilter.jsx`, `SearchResults.jsx`, `FilterSection.jsx`, `FilterChips.jsx`, `GenreFilterTree.jsx`, `ThemeFacetTree.jsx`, `ScalarFacetGroups.jsx`, `PaginationControls.jsx`, `SongCard.jsx`, `SimilarSongs.jsx`, `YouTubeEmbed.jsx`, `MoodBadge.jsx`, `InfoTip.jsx`, `LyricalAnalysis.jsx`, `TheSound.jsx`, `AudioTimeline.jsx`, `ArtistDetailPage.jsx`, `ArtistSearchAndFilter.jsx`, `ArtistSearchResults.jsx`, `pages/SongDetailPage.jsx`, `pages/PlaylistsPage.jsx`, `pages/PlaylistDetailPage.jsx`, `pages/SuggestPage.jsx`, `SuggestCorrection.jsx`, `styles/*`.

- [ ] **Step 1: Sweep** every route of this family (search with results and with filters open, a song with analysis and audio, an artist, playlists, a playlist, `/suggest`) at both widths; write the violations list to the ledger. Expected: a finite list.
- [ ] **Step 2: Fix each violation.** Then the manual pass, each item fixed if it fails: every form control has a visible label and programmatic name; the Suggest form's required fields, errors (`aria-invalid`, `aria-describedby`, error summary or `role="alert"`) and the Turnstile widget container are announced; filter sections are real buttons with `aria-expanded`; checkboxes are named by their label (not only a tooltip: `InfoTip` content must also reach keyboard and screen-reader users); pagination is a `nav` with `aria-current`; cover art has meaningful or empty `alt`; the YouTube iframe has a `title` and nothing autoplays; links have distinguishable purpose ("Read more" style text gets context); Previous/Next buttons expose "n of N"; status text (result counts, "no results", suggestion sent) is in a polite live region; colour is not the only carrier of meaning (mood badges, genre tags); the audio timeline canvas has a text alternative (its toggles are the legend) and works by keyboard (the pinned cursor).
- [ ] **Step 3: Dialogs.** Any modal in this family moves focus in, traps it, closes on Escape and returns focus to the opener; verify in Chrome and fix.
- [ ] **Step 4: Re-sweep** the family at both widths. Expected: 0 violations. Record what was checked by keyboard and what was not.
- [ ] **Step 5: Run** `node --test && npm run lint && npm run build`; commit `feat(a11y): browse, song, artist, playlists and suggest pass`.

### Task 4: Explore Map and Words

**Files:** `components/explore/ExploreMap.jsx`, `MapToolbar.jsx`, `YearStrip.jsx`, `SelectedSongCard.jsx`, `useMapTransform.js`, `useOrbitCamera.js`, `pages/ExploreWords.jsx` and its components (`WordsA11yMirror`, drawer, dock), `pages/ExploreLanding.jsx`, `pages/ExplorePage.jsx`, styles.

- [ ] **Step 1: Sweep** `/explore`, `/explore/map` (2D, 3D via `?dim=3d`), `/explore/words` at both widths; ledger the violations.
- [ ] **Step 2: Fix each violation, then the manual pass:** (a) **dragging alternative (2.5.7):** the 2D map can be panned and zoomed with the on-screen buttons or the keyboard (arrows pan, `+`/`-` zoom, Reset); 3D already has arrow-key orbit and the Rotate/Pan switch; confirm every drag gesture has a non-drag path and document any gap; (b) the year strip's two handles are reachable and operable by arrow keys with a spoken value, and Play has a pause path; (c) the canvas has an accessible name and a text equivalent of what it shows (selected song card is announced; the song list for a spotlight is reachable as a list); (d) the map's search/spotlight/colour controls are labelled; (e) hover is never the only way to a fact; (f) Words: the hidden mirror stays the single source of announcements (do not add a second live region); the drawer is `inert` when closed, traps focus when open, Escape closes and focus returns to the opener; (g) `prefers-reduced-motion` stops the map's drift, fly-to eases, Words springs and the year Play sweep's animation (the sweep itself stays user-started).
- [ ] **Step 3: Re-sweep** at both widths; keyboard-only run of the map: select a song without a pointer. Expected: 0 violations; ledger what was seen and not seen.
- [ ] **Step 4: Run** `node --test && npm run lint && npm run build`; commit `feat(a11y): explore map and words pass`.

### Task 5: Data lenses

**Files:** `pages/DataPage.jsx`, `components/explore/data/*` (the six lenses, charts, `ChartFrame`, `SongDrawer`, `LensTooltip`, `Toggle`, `EraScrubber`, `LensLegend`), styles.

- [ ] **Step 1: Sweep** the Data landing and the six lenses at both widths with a lens state that shows a drawer open (`?drw=` values) and one with the Table view; ledger the violations.
- [ ] **Step 2: Fix each violation, then the manual pass:** each chart `svg` is either `role="img"` with a name and short description pointing at the Table view, or a `role="group"` containing focusable named marks, never an unnamed `svg`; every lens's Table view button is reachable and its state announced (`aria-pressed`); `SongDrawer` focus handling (in, trapped, Escape, returns to opener, `inert` while closed) holds in every lens that opens it; `LensTooltip` content is also in the drawer or table (hover is never the only path); chart text and marks meet contrast against `--bg-surface` (compute with the colour tokens; 4.5:1 text, 3:1 marks) and standout/selected states are not colour-only (ring, label or text); toggles are real buttons with `aria-pressed`; the era scrubber and sliders are operable by keyboard; animations (stream glide, dot flight, radius tween) are instant under `prefers-reduced-motion`; below 560 px each lens still shows its table or list with no sideways scroll.
- [ ] **Step 3: Re-sweep** every lens at both widths. Expected: 0 violations; ledger what was checked.
- [ ] **Step 4: Run** `node --test && npm run lint && npm run build`; commit `feat(a11y): data lenses pass`.

### Task 6: Stories

**Files:** `pages/StoriesIndex.jsx`, `pages/StoryPage.jsx`, `components/explore/data/story/*` (panels, `Reveal`, `Prose`), `ChartFrame.jsx`, `components.css` (`story-*`, `story1-*`, `story2-*`), `storyModel`/`storyChartModels`/`targetChartModels` only if a helper needs a name or text.

- [ ] **Step 1: Sweep** the index and every shipped story (`who-do-we-hear-from`, `who-gets-named`, and the earlier stories under `backend/data/stories`) at both widths; ledger the violations. This includes the open **phone-first audit of Stories**: at 375 px confirm no sideways scroll, every chart shows its table form or a stacked layout, text is not clipped, tap targets are 24 px or more.
- [ ] **Step 2: Fix each violation, then the manual pass:** the story page has one `h1` and ordered headings; each panel is a labelled region; `Reveal` content is never hidden from assistive technology or from keyboard focus while "pending" (it must fall back to visible and honour `prefers-reduced-motion`); the Story 1 and Story 2 chart panels: slopegraph lines, ribbon-web dots, treemap cells and genre rows are focusable named buttons with `aria-pressed` that actually work by Enter and Space; their live text (`aria-live="polite"`) is not re-announced on every hover; the unit-field dots have a list equivalent below 560 px; colour is not the only difference between the ember (animal) and blue (industry) marks (labels say animal or industry); the 7 slopegraph line colours are each distinguishable by their direct labels, not only colour; text and mark contrast pass against the surface; cover-art cards have `alt`.
- [ ] **Step 3: Re-sweep** the index and every story at both widths; Chrome keyboard run through one chart of each Story 2 variant. Expected: 0 violations; ledger.
- [ ] **Step 4: Run** `node --test && npm run lint && npm run build`; commit `feat(a11y): stories pass`.

### Task 7: About, Reference, Analysis

**Files:** `pages/AboutPage.jsx`, `pages/about/*`, `components/MarkdownPage.jsx`, styles.

- [ ] **Step 1: Sweep** `/about`, `/about/analysis`, `/about/reference` at both widths; ledger.
- [ ] **Step 2: Fix each violation, then the manual pass:** Markdown headings do not skip levels (an `h1` in the page chrome plus `h2`+ in the copy; if the Markdown carries its own `#`, render it as the `h1` and demote nothing else); the Reference tab's sticky jump nav is a labelled `nav` whose targets exist and receive focus; long tables are scrollable regions with a caption or `aria-label` and keyboard-focusable (`tabIndex=0`) only when they overflow; link text is meaningful; zero-count terms that render as plain text are not styled as links; the tab links show `aria-current="page"`.
- [ ] **Step 3: Re-sweep.** Expected: 0 violations.
- [ ] **Step 4: Run** `node --test && npm run lint && npm run build`; commit `feat(a11y): about pages pass`.

### Task 8: Whole-site manual WCAG 2.2 checks

**Files:** whatever the checks find (styles mainly).

- [ ] **Step 1: Reflow and zoom (1.4.10, 1.4.4):** at 320 px wide (cap the layout width) and at 200% zoom (set `document.documentElement.style.zoom`/font-size or use the CSS-pixel equivalent and say so), every public route shows no horizontal scroll except data tables inside their own scroller and the map canvas; fix what fails. Ledger the routes checked.
- [ ] **Step 2: Text spacing (1.4.12):** inject the standard override (`line-height 1.5`, paragraph spacing 2x, letter-spacing 0.12em, word-spacing 0.16em) and check that no text is clipped or overlaps on Home, a song page, a story, About; fix `overflow: hidden` / fixed-height offenders.
- [ ] **Step 3: Target size and spacing (2.5.8):** measure every interactive element's box on Home, search, a song, the map toolbar, a story and a lens; anything under 24 x 24 CSS px without 24 px of clear space around it is enlarged (padding, not a redesign). Record the measuring script's findings.
- [ ] **Step 4: Focus not obscured (2.4.11), consistent navigation (3.2.3), consistent help (3.2.6), no redundant entry (3.3.7):** tab through Home and a long page with the sticky header present and confirm the focused element is never fully covered; confirm nav order is the same on every public page; the Suggest form does not ask the visitor to retype information it already has. Fix findings.
- [ ] **Step 5: Reduced motion and flashing:** grep every `transition`/`animation`/`requestAnimationFrame` loop in `frontend/src`; each non-essential one is disabled or instant under `prefers-reduced-motion: reduce` (emulate by `matchMedia` override is not possible; confirm via CSS media blocks and the hooks that read the media query, say that in the ledger); nothing flashes more than 3 times a second.
- [ ] **Step 6: Run** `node --test && npm run lint && npm run build`; commit `feat(a11y): reflow, spacing, target size and motion fixes`.

### Task 9: The accessibility statement

**Files:** modify `backend/routes/content.js`, `backend/test/content.test.js`, `frontend/src/App.jsx` (route + footer link), `CLAUDE.md` content bullet later in Task 10; create `backend/data/accessibility.md`, `frontend/src/pages/AccessibilityPage.jsx`.

**Interfaces:** Consumes `MarkdownPage` (fetches `GET /api/content/:slug`, falls back to the `?raw` import). Produces route `/accessibility` and the slug `accessibility`.

- [ ] **Step 1: Write failing test** in `content.test.js`: `GET /api/content/accessibility` answers 200 with `slug: 'accessibility'` and a non-empty `markdown`; an unknown slug and `constructor` still answer 404. Run `cd backend && node --test test/content.test.js`. Expected: FAIL on the new case.
- [ ] **Step 2: Implement:** add `['accessibility', 'accessibility.md']` to the `PAGES` Map; create `backend/data/accessibility.md` (first draft written now from the ledger's findings). Run the test. Expected: PASS.
- [ ] **Step 3: Write the statement** (plain language, short): the standard aimed for (WCAG 2.2 AA) and the review date (2026-12-19 or the actual last day); how it was checked (axe-core automated sweep of every public page at desktop and phone width; keyboard-only use of the main journeys; browser zoom and narrow-width checks; **not** a real screen reader or a physical phone); what works (skip link, landmarks, keyboard use, charts have a Table view, reduced-motion respected, no content depends on colour alone); **Known limitations**, one per ledger finding that is not fully fixed (for example the Explore map's canvas and 3D view are pointer-and-keyboard visual tools: the text equivalent is the song list/spotlight and the selected-song card), each with what to do instead; how to report a problem with the line `Email: CONTACT_EMAIL_PLACEHOLDER` and what to include; a "Last reviewed" date. No legal boilerplate, no "fully compliant" wording.
- [ ] **Step 4: Frontend:** `AccessibilityPage.jsx` renders `MarkdownPage` with slug `accessibility` and the bundled `?raw` fallback (pattern: `pages/about/AboutOverview.jsx`), sets the document title, one `h1`. Add `<Route path="/accessibility" ...>` and the footer link ("Accessibility") in `App.jsx`.
- [ ] **Step 5: Sweep `/accessibility`** at both widths. Expected: 0 violations. Run `cd frontend && node --test && npm run lint && npm run build`.
- [ ] **Step 6: Contact address.** Ask the curator to confirm the exact email address to publish (it will be visible on the live site and in the repository). Only after their answer replace `CONTACT_EMAIL_PLACEHOLDER`. Until then do not commit the address; the task is complete when the marker is replaced and `grep -rn CONTACT_EMAIL_PLACEHOLDER backend frontend/src docs` finds nothing.
- [ ] **Step 7: Commit** `feat(a11y): accessibility statement page`.

### Task 10: Docs, final sweep and verification

**Files:** modify `CLAUDE.md`, `docs/PROJECT_STATE.md`, `docs/PROJECT_PLAN.md`, `docs/ACCESSIBILITY_CHECK.md`.

- [ ] **Step 1: Final sweep** of EVERY route in `ACCESSIBILITY_CHECK.md` at 1280 and 375, filling the results table. Expected: 0 violations everywhere (or a listed exception with its reason, also in the statement).
- [ ] **Step 2: Edit docs** (per hunk, CRLF): `CLAUDE.md` (frontend structure: skip link, `main#main-content`, `focusPolicy`, `useDocumentTitle`, jsx-a11y in lint, `/accessibility` + `backend/data/accessibility.md` + the content slug, the check doc); `docs/PROJECT_STATE.md` (Latest, Decision Log with the calls made and any limitations, Changelog); `docs/PROJECT_PLAN.md` (mark item v built, link spec and plan); `docs/ACCESSIBILITY_CHECK.md` (final results, date).
- [ ] **Step 3: Full verification:** `cd backend && npm test`; `npm run smoke:public`; `cd ../frontend && node --test && npm run lint && npm run build && npm run check:bundle`. Expected: all pass, `check:bundle` prints `ok`; stop the axe file server by its PID; `git status` shows only the untracked atlas file.
- [ ] **Step 4: Commit** `docs: accessibility review built`.
