# Accessibility review (pre-freeze item v) — design

Date: 2026-12-19. Branch: `session-accessibility`. Curator decisions: fix everything found; add an accessibility statement; method A (automated sweep first, then manual passes).

## Intent and why

The public site is about to go on Render for real visitors, most of them on a phone. Before the 23 Dec 2026 feature freeze it should meet **WCAG 2.2 level AA**, and say honestly what it does and does not meet. The curator gave no specific complaint or legal requirement behind it: the aim is a properly accessible launch, not a minimum-compliance exercise.

## Goals

- Every **public** route (Home, Browse/search, Song, Artists, Artist, Playlists, Playlist, Suggest, About x3, Explore landing, Map, Words, Stories index and each story, Data landing and the six lenses) passes an automated axe-core sweep with **zero violations** at desktop (1280 px) and phone (about 375 px) widths, or each remaining item is a documented, justified exception.
- The manual passes below find nothing left at AA, or what is left is written in the statement as a known limitation.
- A permanent guard against the cheapest regressions: `eslint-plugin-jsx-a11y` in the frontend lint, clean.
- A public **accessibility statement** page, linked from the footer, that claims only what was verified.
- "Fix everything you find": every issue found is fixed, including minor ones, unless fixing it would change what a feature is (then it goes in the statement with a reason and the curator is told).

## Non-goals and anti-goals

- **Admin** (`/admin/*`) is not public and is out of scope. It keeps whatever it has.
- No committed browser test suite (no Playwright/CI infrastructure; YAGNI for a four-day window). The sweep is a repeatable checklist, not code.
- No visual redesign. Fixes use the existing tokens; a colour change happens only where contrast fails, and the smallest token change that passes.
- No claim of WCAG **conformance** certified by a third party, and no claim about screen readers that were not used. The statement says how it was checked (automated tool, keyboard, browser zoom and narrow widths) and that no real screen reader or physical phone was used.
- Must not risk the 650-song dataset: this work touches frontend markup, CSS and one content file. No database or backend data change.

## Constraints

- Phone-first design is already a project rule; this review verifies it (no sideways scroll at 320 px, tables below 560 px for charts).
- Hand-rolled SVG and canvas stay (no charting dependency). Charts already have a Table view; the review checks that the Table view is reachable by keyboard and named, and that the SVG itself is either properly exposed or properly hidden.
- Repo files are CRLF; edit per hunk.
- The curator prefers less UI chrome: no accessibility widgets (no font-size or contrast toggles). Respect browser settings instead.

## Approaches considered

A. **Automated sweep first, then manual passes** (chosen by the curator): add `jsx-a11y` lint; inject axe-core into each public page in Chrome; fix; then manual passes for what automation cannot see. Most thorough; leaves a lint guard behind; most work.
B. Manual walk-through only: no tooling, but misses contrast, missing names and bad ARIA that machines catch, and leaves no guard.
C. A plus a committed Playwright/CI test: durable, but a browser download and test infrastructure the freeze window does not justify.

## Method

1. **Lint guard.** Add `eslint-plugin-jsx-a11y` (recommended rules) to `frontend/eslint.config.js`; fix all findings. Lint stays at 0 errors.
2. **Automated sweep.** Add `axe-core` as a frontend devDependency. In Chrome (the project's existing browser tooling), load it into the running Vite page from the dev server and run it per route, per width, with the WCAG 2.0/2.1/2.2 A and AA tags. Record violations per route; fix; re-run until clean. The route list lives in `docs/ACCESSIBILITY_CHECK.md` so the sweep can be repeated by hand later.
3. **Manual passes** (page families, in this order, each ended with a re-run of the sweep):
   1. Shared layout and nav: landmarks (`header`, `nav`, `main`, `footer`), a **skip link**, one `h1` per page, document title and language, route-change focus handling (a new page moves focus to a sensible place), visible focus everywhere, no keyboard trap.
   2. Browse/search, Song, Artist, Playlists, Suggest: form labels and errors, filter sidebar (collapsible sections, checkboxes), pagination, embedded YouTube player (title, no autoplay), the Turnstile widget, alt text for cover art, link purpose, the Previous/Next song buttons, status messages announced.
   3. Explore Map and Words: the canvas views already have hidden button mirrors; check the **dragging alternative** (WCAG 2.5.7: pan/zoom by buttons or keys exist), the year-strip handles by keyboard, the 3D view's keyboard path, and that pointer-only hover is never the only way to a fact.
   4. Data lenses and Story charts: SVG exposure (`role`, names, or hidden with an equivalent), drawer/dialog focus handling (move in, trap, Escape, return focus), tooltips not hover-only, Table views, colour never the only carrier of meaning (ember/blue worlds, standout rings), contrast of chart text and marks against the dark surface (3:1 for graphics, 4.5:1 for text).
   5. About, Reference, Analysis explainer, Stories index/story pages: Markdown heading order, link text, jump nav, long tables, the story reveal animations.
4. **Whole-site WCAG 2.2 checks** done once, by hand, because axe cannot see them: 200% browser zoom and 320 px reflow (1.4.10), text spacing override (1.4.12), target size minimum 24 px (2.5.8), focus not obscured by the sticky header (2.4.11), consistent navigation (3.2.3), `prefers-reduced-motion` honoured by every animation including the story reveals and chart transitions (2.3.3 as good practice), no content that flashes.
5. **Fix** every finding in the owning file (components, CSS tokens); add a pure-function test for any new logic (for example focus-target selection), not for markup.

## The accessibility statement

- A page at `/accessibility`, linked from the footer ("Accessibility"). Copy lives in **`backend/data/accessibility.md`**, served by the existing `GET /api/content/:slug` (one new entry in the hard-coded slug `Map` in `routes/content.js`, so path traversal stays impossible by construction) and bundled as the same build-time fallback the About pages use (`MarkdownPage`). The curator can edit the file and refresh.
- Contents: the standard aimed for (WCAG 2.2 AA); the date of this review; how it was checked (axe-core sweep, keyboard-only use, zoom and narrow-width checks; **not** a real screen reader or physical device); what is known to be limited (written from the actual findings, for example the Explore map's canvas and 3D view, and anything fixed only partly); how to report a problem.
- Plain language, no legal boilerplate, no claim that was not verified. Every limitation names what a visitor can do instead (for example the Table view of a chart).
- **Contact route is the curator's call.** The Suggest form has fixed kinds and stores nothing about the sender, so it does not fit an access report. Default in the doc: a line the curator fills in (an email address or another channel). Left as a clearly marked placeholder in the file until they choose; the statement is not published as final without it.

## Testing

- `npm run lint` clean including `jsx-a11y`.
- axe sweep: zero violations per route and width (recorded in the ledger and summarised in `docs/ACCESSIBILITY_CHECK.md`).
- `node --test` stays green; new pure helpers get node tests.
- Backend: a test that `GET /api/content/accessibility` answers and an unknown slug still 404s.
- Browser checks for each manual family, recorded honestly (what was seen, what was not).
- End-session smoke per CLAUDE.md, then the curator smokes with numbered steps.

## Left to the builder

Which exact fixes each finding needs; the skip-link and focus-on-route-change implementation; the wording of the statement's limitations (written from the real findings, not drafted in advance); the order of fixes within a family.

## Open questions for the curator

1. How should visitors report an accessibility problem (email address or other channel)? Needed before the statement is final.
