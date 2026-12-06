# Security hardening before going public - design

Date: 2026-11-29. Status: for the curator's approval. Plan: `docs/superpowers/plans/2026-11-29-security-hardening.md`.
Source: `docs/MAIN_PROJECT_SECURITY_REVIEW.md` (an outside review), each finding checked against the code, the live server and the live database on 2026-11-29. The verdicts are in section 7.

## 1. Intent and why

The site will be hosted publicly (Phase 5). Two promises must hold once it is: **no secret is readable by a visitor, and no full copyrighted lyric or AI transcript is reachable by a visitor.** Today neither holds if the repo is deployed as it stands:

- the admin password is compiled into the frontend bundle (`VITE_ADMIN_PASSWORD`); the bundle already in `frontend/dist` contains it, and the admin login screen is only a comparison in the browser;
- anyone holding it can call `/api/admin/*`, which serves all full lyrics and transcripts;
- several public routes can be written to or abused without any login.

## 2. Decision already made (curator, 2026-11-29): approach A

**The admin stays on the curator's PC and is never hosted.** Only the public site is hosted, with the admin routes switched off, a database role that cannot read lyrics, and a database copy that contains no lyrics. Admin keeps a real server-side login so the password never sits in any bundle.

Approaches considered and set aside: (B) host the admin behind a login, (C) host it behind a private network (Tailscale / Cloudflare Access). Both put the lyrics database online, so a lyric leak becomes a hosting risk and not only a code risk, and both need a second hosted environment. If the admin is ever hosted later, that is a new design.

## 3. How the local / live relationship works (answers the curator's question)

- **On the PC, the site and the admin share one database.** The public pages read the same local PostgreSQL the admin writes to, so a save in the admin shows on the local site straight away (the dataset payload is cached for 60 seconds, so Explore > Data can lag by up to a minute; a refresh is enough).
- **The hosted site is a separate copy, a snapshot.** It has its own database. Nothing the admin does changes it until the curator **publishes a snapshot**: dump the public tables from the local database (lyric and private tables excluded), load them into the hosted database, and (for frontend changes) deploy the new build. Between publishes the live site is frozen at the last snapshot. This is the intended model.
- The snapshot procedure is written down in `docs/PUBLISH_SNAPSHOT.md` (Part C) with two small scripts that print the exact dump command and check the copy has no lyrics. Building the hosting itself (platform, deploy pipeline) stays Phase 5.2.
- **Decided 2026-12-06 (curator): launch read-only, live submissions off.** Bringing visitor suggestions down to the local Inbox is the separate, later suggestions project (see `PROJECT_PLAN.md` Deferred and the `PROJECT_STATE.md` Decision Log), not part of this hardening or of Phase 5.2.

## 4. Goals, non-goals, anti-goals

Goals: close every finding that is real; keep the lyric privacy guarantee provable by tests and by database permissions, not only by code convention; keep the curator's workflow (one launch file, same URLs, same admin).

Non-goals: hosting, deploy pipeline, a Content-Security-Policy for the static host (the allow-list is recorded in section 6 for Phase 5.2), multi-user accounts, password hashing (the password only ever lives in the backend's local `.env`), hosting the admin, removing `details` from admin error responses (local and authenticated; the UI does not read them), a lyric-excerpt copyright policy (curator's judgement; Part A produces a report to review).

Anti-goals: anything that makes the admin harder to launch; anything that risks the 650-song dataset (no data migrations, no deletes of curated rows; the only data-adjacent change is deleting a playlist through a route that already existed in public form).

## 5. Design

Three parts, three branches, each ending in a smoke test and the curator's "Merge".

### Part A - close the public holes (independent of everything else)

1. **App factory.** `backend/app.js` exports `createApp({ admin, limits })`; `server.js` only reads env and listens. Needed so hardening can be tested without a port. Nothing requires `server.js` today.
2. **Central error handling.** A final error handler returns `{error}` only (400 for a bad JSON body, 413 for too large, else 500), never a stack. Verified live: today a malformed JSON body returns a full stack with local file paths.
3. **Headers, CORS, limits.** `X-Powered-By` off; `helmet()` defaults (the API serves JSON, so a CSP belongs on the static host); `cors()` replaced by an allow-list from `CORS_ALLOWED_ORIGINS` (default: no CORS headers; the dev proxy and same-origin hosting need none); global JSON limit 100 KB with 5 MB kept only on `/api/admin`; `express-rate-limit`: general 300 requests/minute/IP on public APIs, 5 submissions/hour/IP on `/api/submissions/submit`. `TRUST_PROXY` env for the hosted proxy.
4. **Remove public writes and the unused proxy.** Public `POST/PUT/DELETE /api/playlists*`, `POST /api/youtube/songs/:id/videos`, `GET /api/youtube/songs/missing-videos` and `GET /api/spotify/playlist/:id` are deleted: nothing public calls them (checked). The admin Playlists tab used the public DELETE, so it gets `DELETE /api/admin/playlists/:id`. The admin has its own video and sync routes already.
5. **Unpublished songs.** The public analysis routes (`GET /api/analysis/song/:id` and `.../songs/:id/similar`) check that the song is `included` and `published` and answer 404 otherwise. **The check goes in the route (a small `liveSongs.isLive`), not in `getSongAnalysis`:** the admin workbench calls that function for unpublished songs and must keep working. Verified live: 17 of 20 unpublished songs with analysis are served today; `/similar` serves unpublished songs even with no analysis.
6. **Input hygiene.** Shared `parseId` and `clampPaging` (limit at most 100, page at least 1, bad numbers fall back to defaults, a non-numeric id is a 400) on every public route that takes them. Public `details: error.message` removed (6 sites). The `console.log` of the request body in the admin update route removed.
7. **Submissions.** Length caps (title, artist, album 200; reason 2000; name 100; email 254; URL 300; lyrics excerpt **500**), `youtube_url` must be http(s), non-strings are a 400 (a numeric album name is a 500 today), the insert returns only safe columns, rate-limited.
8. **Links.** A shared `isSafeHttpUrl` on the frontend wraps every database URL rendered as a link (song and artist pages). The four hardcoded `http://localhost:5000` fetches become relative `/api/...`.
9. **Clean-up and dependencies.** Delete `/bulk-upload`, `multer`, `csv-parser`, the empty `uploads/`; run `npm audit fix` in both packages (backend today: 1 critical, 5 high, 2 moderate; frontend: 2 high, react-router); delete `frontend/public/vector_space.json` and add a `prebuild` guard that fails the build if `frontend/public/` holds anything not on an allow-list (the file was rewritten today at 21:21 by something; the builder finds out what). Delete the stale `frontend/dist`.
10. **Privacy tests.** `lyrics_privacy.test.js` gains a "no new file may reference the lyric / transcript tables" check (an allow-list of the files that legitimately do, including existence-only checks in `analysis.js`) and runtime checks that public payloads carry no key named lyrics, transcript or translation. A report script lists the 20 evidence quotes over 400 characters for the curator to judge.

### Part B - admin authentication and the on/off switch

1. **`middleware/adminAuth.js`** `createAdminAuth({ password, secret, ttlMs })`. `verifyPassword` hashes both sides with SHA-256 and uses `crypto.timingSafeEqual`; an empty or unset password never matches. **Session = a signed cookie** `vp_admin=<expiry>.<HMAC-SHA256>` using `ADMIN_SESSION_SECRET`: HttpOnly, SameSite=Strict, Path=/api, 12 hours. Stateless on purpose: the admin dev server restarts on every code save (nodemon), and an in-memory session store would log the curator out each time. If the secret is unset a random one is generated per process (works, logs out on restart, warns). Logout clears the cookie; rotating the secret ends every session.
2. **Routes** `POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/session`, ahead of the guard. Login failures are limited to 5 per 15 minutes per IP.
3. **`requireAdmin`** accepts a valid session cookie **or** the `X-Admin-Password` header (kept for curl, scripts and the existing route tests; it is never in a bundle once `VITE_ADMIN_PASSWORD` is gone). It **no longer reads the password from the query string or body.** `admin.js` and `spotifyAuth.js` both use it (the duplicate is deleted; `spotifyAuth`'s existing `adminPassword` option keeps working for its tests).
4. **Frontend.** `adminFetch` sends the cookie and no password. `AdminLayout` asks `GET /api/admin/session` on load (so a page reload no longer logs the curator out), logs in through the server, and any 401 from the admin API returns the screen to the login form. `VITE_ADMIN_PASSWORD` and `ADMIN_PASSWORD` are removed from the frontend. A `check:bundle` script fails if the built bundle contains the backend's `ADMIN_PASSWORD` (it never prints it).
5. **`ENABLE_ADMIN`.** Off unless exactly `true`. When off, `/api/admin/*` and `/api/spotify-auth/*` are not mounted (404, not 401) and the admin, curation and lyric services are never even `require`d (tested in a fresh process). When on, the server refuses to start without an `ADMIN_PASSWORD` of at least 12 characters.
6. **Binding.** `HOST` defaults to `127.0.0.1`, so the PC's admin API is not reachable from the LAN; the hosted environment sets `HOST=0.0.0.0`. The dev proxy target becomes `http://127.0.0.1:5000` so Windows `localhost` resolving to IPv6 cannot break it.
7. **Launcher.** `start-vegan-playlist.bat` and `stop-vegan-playlist.bat` keep their names and behaviour; the backend window gets `ENABLE_ADMIN=true` set by the launcher itself, so the curator's routine is unchanged and a deployed server can never turn the admin on by accident.
8. **Rotation (curator action, cannot be done by the assistant):** after Part B merges, set a new `ADMIN_PASSWORD` in `backend/.env`, add an `ADMIN_SESSION_SECRET`, delete the `VITE_ADMIN_PASSWORD` line from `frontend/.env.local`. Part B's steps say exactly how.

### Part C - the data boundary (what makes "no lyrics online" true)

1. **`backend/database/dataBoundary.js`** lists every table as `PUBLIC` (read by the live site; copied in the snapshot), or `PRIVATE` (never copied with data). Private: `song_lyrics`, `song_audio_transcripts`, `manual_songs`, `song_submissions` (holds submitter emails), the four `artist_enrichment_*` tables, `artist_merges`, `leads`, `duplicate_dismissals`, `song_processing`, `spotify_update_log` and the legacy manual tables. A test fails when any table in the database is in neither list, so a future migration cannot add an unclassified table.
2. **Least-privilege role.** `scripts/webRoleSql.js` prints SQL, generated from that list, creating `vegan_playlist_web`: SELECT on public tables only (and no SELECT on the private-looking columns of `songs` and `artists`, such as `your_review` and `discography_review_notes`; the exact list is settled by the smoke in step 3), INSERT-only on `song_submissions`, `statement_timeout` 15 s. **The curator runs the SQL and chooses the role's password**; the assistant does not create roles or handle that password.
3. **Proof by smoke.** `npm run smoke:public` starts the public-only app with the restricted role and hits every public route with real ids; it fails on any non-2xx or permission error, and asserts the role cannot read `song_lyrics`. This is what proves the grants are complete before the first deploy.
4. **Database config.** `db.js` reads `DB_SSL=true` (certificate-verified TLS) and `DB_STATEMENT_TIMEOUT_MS` from env through a small pure `poolConfig(env)`; the local default stays as today.
5. **Snapshot tooling and doc.** `scripts/snapshotCommand.js` prints the `pg_dump` command (private tables schema-only), `scripts/verifySnapshot.js` connects to a target database and fails if any private table other than `song_submissions` has rows, and `docs/PUBLISH_SNAPSHOT.md` states the routine and answers the "image of the site" question.

## 6. Constraints and records for later

- Do not weaken: parameterized SQL, the `Map`-based content and story lookups, the Bandcamp SSRF guard, the Spotify OAuth state handling, React without raw HTML, the existing privacy tests.
- Work on the curator's PC: no taskkill of all node, explicit `git add` paths, never type or print `ADMIN_PASSWORD`, DB credentials or the new role's password.
- **Phase 5.2 notes (not built now):** a CSP on the static host allowing `i.scdn.co` (cover art), `img.youtube.com` and `www.youtube.com` (embeds) and the Google Fonts hosts (to be confirmed against `index.html`); `CORS_ALLOWED_ORIGINS` if the static site and API have different origins; `TRUST_PROXY`; `HOST=0.0.0.0`; `DB_SSL=true`; bringing live submissions down to the local Inbox.
- **Accepted risk:** the hosted copy contains whole public tables, including admin-only columns, unless the column grants in Part C step 2 are applied; the web role cannot read them, so only a flaw in the role setup would expose them.

## 7. Verdicts on the outside review

| Finding | Verdict | Where handled |
|---|---|---|
| C1 password in bundle | Confirmed; the built bundle contains it | B |
| C2 lyrics behind `/api/admin` | Confirmed; a consequence of C1, fixed by C1 + approach A | B, C |
| C3 public write routes | Confirmed; nothing public calls them | A4 |
| C4 Spotify proxy | Confirmed, severity High (quota abuse, no data) | A4 |
| H1 admin auth details | Confirmed; unset password already fails closed | B |
| H2 CORS, headers, limits | Confirmed | A3 |
| H3 unpublished songs | Confirmed (17 of 20 served); the review's fix location would break the admin workbench | A5 |
| H4 superuser DB role | Confirmed; the review's table names for the grant list were partly wrong | C |
| M1 limits and ids | Confirmed (`limit=100000` returned 920 KB; `limit=abc` leaked a Postgres error) | A6 |
| M2 `details` leaks | Confirmed; public fixed, admin left (local, authenticated, UI never reads it) | A6 |
| M3 URLs and submission caps | Confirmed in part | A7, A8 |
| M4 multer upload | Confirmed; dead code | A9 |
| M5 hardcoded localhost | Confirmed | A8 |
| `vector_space.json` | Confirmed; being rewritten by something | A9 |
| Found additionally | Stack traces on bad JSON; `npm audit` (1 critical, 5 high backend, 2 high frontend); API bound to all interfaces; duplicated auth check | A2, A9, B |

## 8. Left to the builder

Exact rate-limit numbers beyond those named, the wording of error messages, the helmet option set, which `songs` / `artists` columns the public code never reads (the smoke settles it), and the file layout of small helpers, following the repo's existing patterns.
