# Explore Landing Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn `/explore` into a landing page of five cards (Map, Stories, Data, Words, and a non-clickable "Coming soon" World map), move the map to `/explore/map`, and give every other Explore page a slim "← Explore" header instead of the tab row.

**Architecture:** One pure options list (`utils/exploreOptions.js`) feeds the landing page and the header title. `ExplorePage` becomes a shell that shows the slim header on every child route except the index; the index route is a new `ExploreLanding` that redirects old map links (any query string) to `/explore/map`. Previews are small fixed SVG/div drawings. Frontend only.

**Tech Stack:** React 19 + react-router-dom (existing), plain CSS in `components.css` with tokens, `node --test` for pure utils (no component test harness exists).

**Spec:** `docs/superpowers/specs/2026-12-09-explore-landing-design.md`

## Global Constraints

- Branch `session-explore-landing` from `main`; commit with `git commit -F <scratchpad file>` and explicit `git add` paths; end commit messages with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Do not merge or push before the curator's smoke and "Merge".
- Frontend only: no backend, route-prefix test, or database change.
- Tokens only (`--bg-*`, `--text-*`, `--border-*`, `--accent-*`, `--space-*`, `--radius-*`, `--explore-cat-1..7`); no raw colours.
- The World map card is **not a link and not focusable**: dashed border, "Coming soon" tag, no route and no page behind it.
- Previews are decorative: `aria-hidden="true"`, no text a screen reader would announce.
- Card list order and wording are fixed by the spec: Map, Stories, Data, Words, World map. Hint text is copied verbatim from the spec's "Hint wording".
- The site nav's Explore item must be highlighted on every `/explore...` page (today `NavigationMenu` matches `window.location.pathname` exactly, so it is only lit on `/explore`).
- No emoji. Lint must stay at 0 errors (4 existing warnings are fine); `npm run build` clean; `node --test "src/**/*.test.js"` stays green (362 before this work).

## Review Focus

- A shared map link with a query string at `/explore` (`?space=...&colour=...&view=...`) must land on `/explore/map` with the **same** query, and the map must draw its saved state. (Task 1 tests the rule; Task 2 checks it in the browser.)
- `/explore` with no query shows the landing page, not the map; `/explore/` (trailing slash) behaves the same.
- An unknown path under `/explore` (for example `/explore/nonsense`) must not show a blank page under a header: send it to `/explore`. (Task 2.)
- The coming-soon card must not be a link or tab stop, and must read as unavailable. (Task 3 browser check.)
- Phone width (about 390 px): one column of cards, header wraps without overflow. (Task 3.)
- The song page's Back from a map song must return to `/explore/map?...` with the map state intact. (Task 4 browser check.)
- Nav highlight must not light "Explore" on unrelated paths such as `/explorer` or `/artist/1`. (Task 1 test.)

---

### Task 1: Pure options list, map-link rule and nav-active rule

**Files:**
- Create: `frontend/src/utils/exploreOptions.js`, `frontend/src/utils/exploreOptions.test.js`
- Create: `frontend/src/utils/navActive.js`, `frontend/src/utils/navActive.test.js`

**Interfaces:**
- Produces (`exploreOptions.js`):
  - `EXPLORE_OPTIONS`: array of `{ key: 'map'|'stories'|'data'|'words'|'world', to: string|null, title: string, hint: string, soon: boolean }` in that order. `to` is `/explore/map`, `/explore/stories`, `/explore/data`, `/explore/words`, and `null` for `world` (`soon: true`, title `World map`). Hints are the spec's wording verbatim.
  - `optionForPath(pathname: string): option | null` - the live option whose `to` equals the path or is a path-prefix of it (`/explore/stories/from-shouts-to-growls` gives Stories); a trailing slash is tolerated; the coming-soon option and any non-Explore path give `null`.
  - `hasMapState(search: string): boolean` - true when the query string (with or without a leading `?`) holds at least one parameter; `''`, `'?'` are false.
- Produces (`navActive.js`): `isNavActive(pathname: string, path: string): boolean` - `/` matches only exactly; any other `path` matches exactly or when the pathname starts with `path + '/'`, so `/explore` is active on `/explore/data` but not on `/explorer`.
- Consumes: nothing.

- [ ] **Step 1: Write the failing tests** in the two test files (node:test + `assert/strict`, like `dataUrlState.test.js`). `exploreOptions.test.js`: five options in order with the right `to`; only `world` is `soon` and has `to === null`; every non-soon option has a non-empty `hint`; `optionForPath('/explore/stories/some-slug').key === 'stories'`, `optionForPath('/explore/data/over-time').key === 'data'`, `optionForPath('/explore/words/').key === 'words'`, `optionForPath('/explore/map').key === 'map'`; `optionForPath('/explore')` and `optionForPath('/artists')` are `null`; `hasMapState('?space=thematic&colour=genre')`, `hasMapState('view=1,2,3')` are true; `hasMapState('')` and `hasMapState('?')` are false. `navActive.test.js`: `/` active only on `/`; `/explore` active on `/explore`, `/explore/` and `/explore/data/over-time`, not on `/explorer`, `/artist/1`, `/`; `/artists` active on `/artists` and not on `/artist/1`.
- [ ] **Step 2: Run to verify they fail.** Run (from `frontend/`): `node --test src/utils/exploreOptions.test.js src/utils/navActive.test.js`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement both modules** as specified (plain ES modules, no React imports).
- [ ] **Step 4: Run to verify they pass.** Same command. Expected: all PASS.
- [ ] **Step 5: Commit** `frontend/src/utils/exploreOptions.js`, `exploreOptions.test.js`, `navActive.js`, `navActive.test.js` as `feat: explore options list, map-link rule and nav-active rule`.

---

### Task 2: Shell, routes, old-link redirect, nav highlight

**Files:**
- Create: `frontend/src/pages/ExploreLanding.jsx` (a stub landing for now, completed in Task 3)
- Modify: `frontend/src/pages/ExplorePage.jsx`, `frontend/src/App.jsx`, `frontend/src/components/NavigationMenu.jsx`

**Interfaces:**
- Consumes: `optionForPath`, `hasMapState` from `utils/exploreOptions.js`; `isNavActive` from `utils/navActive.js`.
- Produces: `ExploreLanding` default export (no props): renders `<Navigate to={{ pathname: '/explore/map', search }} replace />` when `hasMapState(location.search)`, otherwise the landing (Task 3 fills the body; this task renders only `<h1>Explore</h1>`).

- [ ] **Step 1: `ExplorePage.jsx`.** Replace the tab row. Read `useLocation()`; if the pathname (trailing slash trimmed) is exactly `/explore`, render just `<Outlet />` inside the `.explore-page` wrapper (the landing has its own `h1`). Otherwise render, above the `Outlet`, `<header className="explore-head">` with `<Link to="/explore" className="explore-back">← Explore</Link>` (use the `←` character) and `<h1>{option.title}</h1>` where `option = optionForPath(pathname)`; if `option` is `null`, render no title. Remove the `NavLink`s and the `explore-tabs` nav. Update the file comment.
- [ ] **Step 2: `App.jsx` routes.** Under `/explore`: index -> `<ExploreLanding />`; add `<Route path="map" element={<ExploreMap />} />`; keep `stories`, `stories/:slug`, `words`, `data` (with its children) unchanged; add a final `<Route path="*" element={<Navigate to="/explore" replace />} />` inside the `/explore` route. Import `ExploreLanding`.
- [ ] **Step 3: `ExploreLanding.jsx`** as in Interfaces.
- [ ] **Step 4: `NavigationMenu.jsx`.** Replace `window.location` and the exact-match `isActive` with `useLocation()` from `react-router-dom` and `isNavActive(pathname, path)`, so the menu re-renders and highlights on navigation. Behaviour for every other item is unchanged.
- [ ] **Step 5: Static checks.** Run (from `frontend/`): `npm run lint` (0 errors), `npm run build` (clean), `node --test "src/**/*.test.js"` (all pass). Expected: green.
- [ ] **Step 6: Browser check (Chrome on the dev server at `http://localhost:5173`).** `/explore` shows only the "Explore" heading (stub); `/explore?space=thematic&colour=genre` ends at `/explore/map?space=thematic&colour=genre` with the map drawn; `/explore/map` shows "← Explore" and the title "Map"; `/explore/stories`, `/explore/data` (sub-tabs Over time and Arguments beneath the header) and `/explore/words` each show the header with their title; `/explore/nonsense` lands on `/explore`; the nav's Explore item is highlighted on `/explore/data` and not on `/artists`. Fix anything that differs before continuing.
- [ ] **Step 7: Commit** the four files as `feat: explore shell with back-link header, /explore/map route and old-link redirect`.

---

### Task 3: The landing cards, previews and styles

**Files:**
- Create: `frontend/src/components/explore/ExplorePreviews.jsx`
- Modify: `frontend/src/pages/ExploreLanding.jsx`, `frontend/src/styles/components.css`

**Interfaces:**
- Consumes: `EXPLORE_OPTIONS` from `utils/exploreOptions.js`.
- Produces (`ExplorePreviews.jsx`): named exports `MapPreview`, `StoriesPreview`, `DataPreview`, `WordsPreview`, `WorldPreview` (no props) and a default `PREVIEWS` object `{ map, stories, data, words, world }` mapping an option `key` to its component. Each returns a `div.explore-card-preview` with `aria-hidden="true"`.

- [ ] **Step 1: Previews.** Small fixed drawings matching the approved mockup B, in the site's tokens: Map = about 20 dots in five clusters coloured `var(--explore-cat-1)`..`--explore-cat-7` (SVG `viewBox="0 0 200 70"`); Stories = a few text-line bars and three small tiles (divs, `--text-secondary` / `--border-hairline` / `--bg-surface-raised`); Data = six stacked bars, `--explore-cat-1` lower and `--explore-cat-2` upper segment, over a baseline; Words = a few words in different sizes, one or two in `--accent-ember-60`; World = a faded dot cluster in three groups (`--text-muted` at low opacity) inside a dashed frame. No `<text>` in the SVGs.
- [ ] **Step 2: `ExploreLanding.jsx` body.** Under the redirect rule, render `<section className="explore-landing">` with `<h1>Explore</h1>`, `<p className="explore-lead">Five ways into the catalogue.</p>` and `<ul className="explore-cards">` mapping `EXPLORE_OPTIONS`. A live option renders `<li><Link to={o.to} className="explore-card"> preview, <h2 className="explore-card-title">{o.title}</h2>, <p className="explore-card-hint">{o.hint}</p> </Link></li>` (the whole card is the single link). The `soon` option renders `<li><div className="explore-card explore-card-soon">` preview, a `<span className="explore-card-tag">Coming soon</span>`, the title and hint, as a plain `div` (no `href`, no `tabindex`, no role).
- [ ] **Step 3: CSS in `components.css`**, near the Explore page block: delete the now-unused `.explore-tabs`, `.explore-tab`, `.explore-tab:hover` and `.explore-tab.active` rules (confirm with a grep that nothing else uses them first). Add `.explore-back` (small `--text-secondary` link, no underline, hover `--text-primary`, visible `:focus-visible` outline using the site's focus colour), `.explore-landing`, `.explore-lead`, `.explore-cards` (list reset; CSS grid of three columns, two columns at a medium width and one column at about 560 px and below; `gap: var(--space-4)`), `.explore-card` (flex column, `--bg-surface`, 1px `--border-hairline`, `--radius-md`, padding `--space-4`, hover border `--border-strong`, `:focus-visible` outline), `.explore-card-preview` (fixed-height box, `--bg-canvas`, hairline border, content centred, SVG fills it), `.explore-card-title`, `.explore-card-hint` (`--text-secondary`, small), `.explore-card-soon` (dashed hairline border, transparent background, title and hint in `--text-muted`, no hover change, `cursor: default`), `.explore-card-tag` (small uppercase pill, `--text-muted`, hairline border). Keep `.explore-head` wrapping and make it `align-items: baseline; gap: var(--space-4)`.
- [ ] **Step 4: Static checks.** Same three commands as Task 2 Step 5. Expected: green.
- [ ] **Step 5: Browser check (Chrome).** At `/explore` see five cards in a 3 + 2 grid with previews, the first four are links to `/explore/map`, `/explore/stories`, `/explore/data`, `/explore/words`; the World map card is dashed, tagged "Coming soon", and `document.querySelectorAll('.explore-card-soon a, .explore-card-soon [tabindex]').length` is `0` and pressing Tab from the Words card does not land on it; each live card shows a focus ring on keyboard focus; at a 390 px window width there is one column and no horizontal scroll (`document.documentElement.scrollWidth <= innerWidth`); the previews have `aria-hidden="true"`. Fix anything that differs before continuing.
- [ ] **Step 6: Commit** `frontend/src/components/explore/ExplorePreviews.jsx`, `frontend/src/pages/ExploreLanding.jsx`, `frontend/src/styles/components.css` as `feat: explore landing page cards with previews and a coming-soon world map card`.

---

### Task 4: Hand-off checks and docs

**Files:**
- Modify: `CLAUDE.md`, `docs/PRD.md`, `docs/PROJECT_STATE.md`

- [ ] **Step 1: Browser check of the flows that cross pages (Chrome).** From the landing click Map, move the map (zoom, pick a colour), click a dot, open the song, press the page's Back: the URL is `/explore/map?...` with the map state restored. From the landing click Stories then a story; "← Explore" and "All stories" both work. Open Data, switch Over time and Arguments (the slice query string still carries). Open the old shared-link form `/explore?space=thematic` and `/explore/data/stories`: both redirect correctly.
- [ ] **Step 2: Full suites.** Run `npm run lint`, `npm run build` and `node --test "src/**/*.test.js"` from `frontend/`; record the test count in the state doc. Backend is untouched, so it is not re-run.
- [ ] **Step 3: `CLAUDE.md`.** In the Frontend structure, replace the sentence describing `ExplorePage` as a tab shell (it now: `/explore` is the landing page of option cards from `utils/exploreOptions.js` `EXPLORE_OPTIONS`, `/explore/map` the vector map, Stories, Data and Words as routes under it with a "← Explore" header, an unknown `/explore/...` path redirects to `/explore`, and a `/explore` URL carrying a query string redirects to `/explore/map` with it so old shared map links work); note `NavigationMenu` highlights by `isNavActive` prefix match; and note the World map card is a non-clickable "Coming soon" entry (`soon: true`, `to: null`) to be switched on when artist countries are confirmed.
- [ ] **Step 4: `docs/PRD.md`.** Update the Explore rows of the feature inventory: `/explore` is the landing page (cards), the map is at `/explore/map`, and add a World map row marked planned (coming soon, waiting on confirmed artist countries).
- [ ] **Step 5: `docs/PROJECT_STATE.md`.** Add a Current State bullet and a Changelog entry for this session (built on `session-explore-landing`, frontend only, check results, the curator's three decisions, the nav-highlight fix, the redirect rule), marked "awaiting the curator's smoke and Merge". Add the smoke steps in chat when handing over (smoke steps are written in the chat, not only in the doc).
- [ ] **Step 6: Commit** the three docs as `docs: explore landing page`.
