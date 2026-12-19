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
3. Open a route from the list below in Chrome. At a phone width, resize the window to about 375 px (or, if the tool ignores resizing, cap the page: `document.body.style.maxWidth='375px'; document.body.style.margin='0'`).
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
| `/playlists` | (the catalogue has no public playlists, so only the empty page is checked; `/playlist/:id` has no live example) |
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

Violations from the WCAG A/AA tags, per route, at 1280 px and about 375 px. A dash means not yet run.

| Route | 1280 px | 375 px | Date |
| --- | --- | --- | --- |
| `/` (baseline before fixes) | 2 rules: color-contrast (79 nodes), label-content-name-mismatch (24) | - | 2026-12-19 |
