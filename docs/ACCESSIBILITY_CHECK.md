# Accessibility check (public site, WCAG 2.2 AA)

How to repeat the automated sweep by hand. Design: `docs/superpowers/specs/2026-12-19-accessibility-review-design.md`. Admin (`/admin/*`) is out of scope.

## Run a sweep

1. Start the backend (`cd backend && npm run dev`) and the frontend (`cd frontend && npm run dev`, port 5173). `axe-core` is a frontend devDependency (`npm install` in `frontend`).
2. Serve the checker on a spare port with this one-file server (save it anywhere outside the repo, for example `axeserve.js`):

   ```js
   const http = require('http'), fs = require('fs');
   http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/javascript', 'Access-Control-Allow-Origin': '*' });
     fs.createReadStream(process.argv[2]).pipe(r); }).listen(5290, '127.0.0.1');
   ```

   Run `node axeserve.js <absolute path to frontend/node_modules/axe-core/axe.min.js>`. Note its process id; stop that process (and only that one) when finished. Do not put axe in `frontend/public/` (`npm run build` fails on anything there).
3. Open a route from the list below in Chrome. For a phone width use a **real narrow viewport**: load the route in a same-origin `<iframe>` of width 375 (320 for the reflow check) and inject axe into the iframe's document (`iframe.contentDocument`). Capping the page with `document.body.style.maxWidth` does NOT trigger `@media (max-width)` rules and hides phone-only problems.
4. In the page's console (or the browser tool's script runner) run, once per page load:

   ```js
   await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'http://127.0.0.1:5290/axe.min.js'; s.onload = res; s.onerror = () => rej(new Error('blocked')); document.head.appendChild(s); });
   const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
   r.violations.map(v => [v.id, v.impact, v.nodes.length, v.nodes.slice(0, 3).map(n => n.target.join(' '))]);
   ```

   To see the shell's landmark and heading issues too, run once more with `values: ['best-practice']`.
5. Record the counts in the table below. A sweep of a client-rendered page must wait until the page has loaded its data (give it 1.5 s, or wait for the main heading).
6. axe finds roughly a third of problems. The manual checks in the design (keyboard, zoom, target size, reduced motion, charts) are separate and are recorded in the review ledger and the statement.

## Routes

| Route | Notes |
| --- | --- |
| `/` | Home |
| `/search?q=propagandhi` | Browse with results; also open the filter sections and the mobile filter drawer |
| `/song/7` | A song with analysis, audio timeline and similar songs |
| `/artists` | Artist search |
| `/artist/7` | An artist page |
| `/my-playlist` | My playlist: empty, with songs, with the clear-list confirmation open, and the shared view `/my-playlist?songs=<ids>` (item vi, 2026-12-20) |
| `/suggest` | Shows "not open yet" unless `SUGGESTIONS_ENABLED=true`; check both if possible |
| `/about`, `/about/analysis`, `/about/reference` | About tabs |
| `/explore` | Landing |
| `/explore/map`, `/explore/map?dim=3d` | Map, 2D and 3D |
| `/explore/words` | Words |
| `/explore/stories` | Stories index |
| `/explore/stories/from-shouts-to-growls`, `/explore/stories/who-do-we-hear-from`, `/explore/stories/who-gets-named` | The shipped stories (list: `backend/data/stories`) |
| `/explore/data` | Data landing |
| `/explore/data/over-time`, `/sound`, `/punchcard`, `/animals`, `/voices`, `/themes` | The six lenses (and one with a drawer open, for example `?drw=` values) |
| `/accessibility` | The statement (after Task 9 of the review plan) |

## Results

Violations from the WCAG A/AA tags, per route, at 1280 px and in a true 375 px viewport, each page scrolled through so every reveal had run. The final sweep (2026-12-20) also ran the `best-practice` tag (0 everywhere) and checked for horizontal scroll (none), and the 320 px reflow check passed on every route above.

| Route | 1280 px | 375 px | Date |
| --- | --- | --- | --- |
| `/` (baseline before fixes) | 2 rules: color-contrast (79 nodes), label-content-name-mismatch (24) | - | 2026-12-19 |
| `/` | 0 | 0 | 2026-12-20 |
| `/search?q=propagandhi` | 0 | 0 | 2026-12-20 |
| `/song/7` | 0 | 0 | 2026-12-20 |
| `/artists` | 0 | 0 | 2026-12-20 |
| `/artist/7` | 0 | 0 | 2026-12-20 |
| `/playlists` | 0 | 0 | 2026-12-20 |
| `/suggest` | 0 | 0 | 2026-12-20 |
| `/about` | 0 | 0 | 2026-12-20 |
| `/about/analysis` | 0 | 0 | 2026-12-20 |
| `/about/reference` | 0 | 0 | 2026-12-20 |
| `/explore` | 0 | 0 | 2026-12-20 |
| `/explore/map` | 0 | 0 | 2026-12-20 |
| `/explore/map?dim=3d` | 0 | 0 | 2026-12-20 |
| `/explore/words` | 0 | 0 | 2026-12-20 |
| `/explore/stories` | 0 | 0 | 2026-12-20 |
| `/explore/stories/from-shouts-to-growls` | 0 | 0 | 2026-12-20 |
| `/explore/stories/who-do-we-hear-from` | 0 | 0 | 2026-12-20 |
| `/explore/stories/who-gets-named` | 0 | 0 | 2026-12-20 |
| `/explore/data` | 0 | 0 | 2026-12-20 |
| `/explore/data/over-time` | 0 | 0 | 2026-12-20 |
| `/explore/data/sound` | 0 | 0 | 2026-12-20 |
| `/explore/data/punchcard` | 0 | 0 | 2026-12-20 |
| `/explore/data/animals` | 0 | 0 | 2026-12-20 |
| `/explore/data/voices` | 0 | 0 | 2026-12-20 |
| `/explore/data/themes` | 0 | 0 | 2026-12-20 |
| `/accessibility` | 0 | 0 | 2026-12-20 |

### My playlist surfaces (item vi, 2026-12-20): a sweep of the new surfaces only, NOT a review

Not an accessibility review, so the statement's "Last reviewed" date was not changed. Same method (axe A/AA tags + best-practice, real iframe widths, the page scrolled and its buttons pressed where noted).

| Surface | 1280 px | 375 px |
| --- | --- | --- |
| `/my-playlist` empty | 0 | 0 |
| `/my-playlist` with 6 songs | 0 | 0 |
| `/my-playlist` with "Clear all 6 songs?" open | 0 | 0 |
| `/my-playlist?songs=...` shared view | 0 | 0 |
| `/` with some cards Added | 0 | 0 |
| `/?genres=Blues` with Add all / Open all pressed (YouTube link shown) | 0 | 0 |
| `/artist/192` (Add all + row buttons) | 0 | 0 |
| `/song/341` (hero Add, similar-song Add buttons) | 0 | 0 |

Best-practice: 0 everywhere. No horizontal scroll at 1280 or 375; at 320 px `/my-playlist`, filtered Browse and the artist page have no horizontal scroll and 0 violations. By hand (in the browser): Remove moves focus to the next row's Remove, else the previous, else the heading; Clear list moves focus to Keep, and the heading after Yes, clear; the one polite status region announces every add, remove and clear.

## Manual checks (recorded in the review ledger, summarised here)

- Keyboard: skip link, route focus, map (arrows / + / - / 0), year strip, drawers (inert while closed, Escape, focus returns), story marks (Enter / Space), Reference jump links.
- Reflow at 320 px and text spacing (1.4.12) on every public route; target size 24 px; focus not covered by the sticky Reference bar; reduced motion by reading the CSS and the hooks (the media query cannot be emulated from the browser tool).
- Never done: a real screen reader, a physical phone, any browser but Chrome. The statement at `/accessibility` says so; keep it true.

### World surfaces (item vii, 2026-12-20): a sweep of the new surfaces only, NOT a review

Not an accessibility review, so the statement's "Last reviewed" date was not changed. Same method (axe A/AA tags + best-practice, real iframe widths).

| Surface | 1200 px | 390 px |
| --- | --- | --- |
| `/explore/world` (globe) | 0 | 0 |
| `/explore/world` Flat with a shaded layer | n/a | 0 |
| `/explore/world` World Hex, Tone layer | n/a | 0 |
| `/explore/world` Table view | 0 | n/a |
| `/explore/world` with a country panel open | 0 | 0 |
| `/` after Site text and footer changes | 0 | 0 | 2026-12-21 |
| `/explore`, `/explore/data` | 0 | 0 | 2026-12-21 |
| `/my-playlist` and the shared view `?songs=` | 0 | 0 | 2026-12-21 |
| `/suggest`, `/accessibility` | 0 | 0 | 2026-12-21 |

Found and fixed: the two year sliders were 16 px tall (target size, WCAG 2.5.8), now 24 px. No horizontal scroll at 390 px. By hand: the country panel moves focus to its title, traps Tab, closes on Escape and returns focus; the Finder opens with `/`; arrow keys step through countries with a polite announcement and Enter opens one; the Table view is the non-pointer path to every number. Not tested: a real screen reader or phone.
