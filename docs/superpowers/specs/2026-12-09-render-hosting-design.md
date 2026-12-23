# Phase 5.2: hosting on Render (design)

_Written 2026-12-09 for the curator's approval. Sources: the curator's decisions in conversation, `docs/PUBLISH_SNAPSHOT.md`, the security hardening design, and Render's own pricing, PostgreSQL and Blueprint pages (read 2026-12-09)._

## Intent

Put the public site on the internet, cheaply, deploying from GitHub, without ever exposing lyrics, transcripts, the curator's private notes or the admin. The live site is the read-only snapshot already designed in Phase 5.1: the admin stays on the curator's PC.

## Decisions already made (not reopened)

- **Render**, one Web Service plus one Render Postgres database (curator, 2026-12-09, after comparing Render, Fly.io, Railway, Neon, DigitalOcean and Hetzner).
- **Cost accepted:** about US$13 a month (A$20), plus possible GST. Web Service "less than 1 CPU", 512 MB RAM, US$7; Postgres "less than 1 CPU", 256 MB RAM, US$6; storage US$0.30 per extra GB. Render's pricing page does not say what storage the US$6 tier includes, so Task 1 checks it.
- **~~Launch on the free `onrender.com` address, custom domain later.~~ Revised 2026-12-23:** the first deploy and smoke run on the `onrender.com` address, but the domain (candidate: `theveganplaylist.org`, looked free on 2026-12-09; the curator registers it, at a registrar that is not Render) is registered **before the public launch**, because Cloudflare's free plan cannot sit in front of an `onrender.com` address (section 7).
- **A known monthly fee, never a surprise bill (curator, 2026-12-23).** Render has no spending cap and includes 5 GB of outbound traffic a month on the Hobby workspace, then bills US$0.15 per GB (Render's docs, read 2026-12-23). The curator accepts Render plus three switchable guards (section 7) and wants to see each guard's effect on visitors and be able to roll it back. A flat-price host (a small Hetzner or DigitalOcean server with 500 GB to 20 TB included) was discussed and is the fallback if the guards prove inadequate; it would mean doing operating-system updates, backups and server security ourselves.
- **Read-only launch, snapshot data, admin never hosted** (Decision Log, 2026-12-06).

## Goals

1. Every push to `main` on GitHub builds and deploys the site automatically.
2. One server serves both the built website and `/api`, so the site needs no CORS and no second host.
3. Publishing data is the existing snapshot routine, with the restore target now Render Postgres.
4. Moving to a custom domain is a Render dashboard step plus DNS records, with no code change (now done before launch, see section 7).
5. The worst-case bandwidth bill has a ceiling the curator chose, and every guard that enforces it can be switched off from the dashboard.

## Non-goals and anti-goals

- No admin, no submissions, no lyrics, no private tables on the host. A deploy that makes any of them reachable is a failure even if the site works.
- No free tier for the live site: the free web service sleeps and the free database is not for a site people rely on (Render's page does not state the free database's expiry, and a sleeping site is the wrong first impression). Not needed, because the curator is happy to pay.
- No staging environment, no autoscaling, no Docker (YAGNI; Render builds Node directly). **No CDN except Cloudflare's free plan in front of the site (added 2026-12-23, section 7).**
- Not in this phase: public suggestions, the launch checklist (Phase 5.3). (The domain purchase moved into this phase on 2026-12-23.)

## Approaches considered

- **A. One Web Service serves the API and the built frontend (chosen).** Express serves `frontend/dist` and falls back to `index.html` for page routes. Same origin, so nothing needs CORS or a second deploy. The cost is a small server change.
- **B. Static Site for the frontend plus a separate Web Service for the API.** Cheaper to serve the pages, but two services, a rewrite rule for `/api` or CORS plus a changed `VITE_` base URL, and two things to keep in step. The frontend uses relative `/api`, so this changes more code than A. Rejected.
- **C. Fly.io (considered earlier, rejected by the curator for setup effort).** Not pursued.

## Design

### 1. The server serves the website (small code change)

- New environment switch `SERVE_FRONTEND`, on only when exactly `true` (the same convention as `ENABLE_ADMIN` and `SUBMISSIONS_ENABLED`). Locally it is unset, so the curator's PC behaves exactly as today (Vite on 5173 proxies to the API).
- With it on, `createApp` serves `frontend/dist` (hashed asset files cached for a long time, `index.html` not cached) and answers any other `GET` that is not under `/api` with `index.html`, so `/song/12` and `/explore/map` work on a refresh. An unknown `/api/...` path stays a JSON 404, never `index.html`.
- `createApp({ staticDir })` takes the directory as an option so a test can point it at a small fixture folder. `server.js` passes `../frontend/dist` only when the switch is on, and refuses to start if `index.html` is missing there (a clear message at boot, not blank pages later).

### 2. Content-Security-Policy

`helmet` already runs; its default policy blocks what the site loads. Replace it with an explicit policy (the site loads only these outside its own origin, found by reading the frontend source and `index.html`):

| Directive | Allows |
|---|---|
| `default-src` | `'self'` |
| `script-src` | `'self'` |
| `style-src` | `'self'`, `https://fonts.googleapis.com`, and `'unsafe-inline'` (React `style={{}}` attributes; scripts stay locked down) |
| `font-src` | `https://fonts.gstatic.com` |
| `img-src` | `'self'`, `data:`, `https://i.scdn.co` (album art), `https://img.youtube.com` |
| `frame-src` | `https://www.youtube.com` (the video embed) |
| `connect-src` | `'self'` |

The artwork hosts are confirmed by the smoke test in a real browser (console shows no blocked requests), not only by reading source. Links to Spotify, Bandcamp and the like are ordinary links and need no entry.

### 3. Build and start (`render.yaml` Blueprint, committed)

- One `render.yaml` at the repo root declares the Web Service (`runtime: node`, plan `0.5c-512mb`, `healthCheckPath: /api/test`, auto-deploy on commit) and the database (plan `0.1c-256mb`, region chosen once, the nearest to the curator and visitors; a later move is a data move, so it is decided now).
- **Build command runs from the repo root**, not from `frontend/`, because the About pages import `backend/data/*.md?raw` from outside the frontend package: install backend and frontend dependencies, then `npm --prefix frontend run build` (the existing `prebuild` guard that keeps `frontend/public/` clean runs too). **Start command** `node backend/server.js`. The Node version is pinned with `NODE_VERSION` so Render cannot move it silently.
- Environment: `HOST=0.0.0.0`, `SERVE_FRONTEND=true`, `TRUST_PROXY=1`, `DB_STATEMENT_TIMEOUT_MS=15000`, the `DB_*` connection values for the **restricted role** `vegan_playlist_web` (the password is set by the curator in the dashboard and never committed; `sync: false`), `NODE_ENV=production`. `ENABLE_ADMIN`, `SUBMISSIONS_ENABLED`, `CORS_ALLOWED_ORIGINS` and every Spotify, YouTube or admin secret are **not set**; a test asserts `render.yaml` names none of them.
- Render's Spotify credentials are needed only if a public route calls Spotify; Task 2's check lists what the public app needs at startup so nothing is guessed.

### 4. Database connection

- The web server connects to Render Postgres as `vegan_playlist_web`, over Render's private network (the internal URL; the external URL is slower and only for the curator's PC).
- **Open question, resolved by Task 1:** Render says internal connections use optional TLS with self-signed certificates, so our `DB_SSL=true` (certificate-verified) would fail. The planned answer is one new value, `DB_SSL=private`, meaning encrypted but not certificate-checked, accepted only for the private network; `DB_SSL=true` stays verified for any external connection. This is a small, tested change to `database/poolConfig.js`.
- **Render's PostgreSQL pages do not say whether its login can `CREATE ROLE` and grant on columns**, which the restricted role needs (`scripts/webRoleSql.js`). Task 1 finds out before any code is written, on the real database. If it can: unchanged. If it cannot: fallback is to have the snapshot step blank the curator's private note columns in the copy before restoring (they are not needed on the live site), and connect as Render's user; `verifySnapshot.js` then also asserts those columns are empty. The curator is told which case applies before Task 2 starts.

### 5. Publishing data (the snapshot routine on Render)

- Restore from the PC to the database's **external URL** with `pg_restore --no-owner --no-privileges`, into an empty database (Render's guidance), then run the role SQL, then `verifySnapshot.js`, which must end `clean`. `docs/PUBLISH_SNAPSHOT.md` gets the exact Render commands (replacing "chosen in Phase 5.2").
- Render's external access is open to any IP with valid credentials by default; the plan sets the allow-list to the curator's address if it is stable, otherwise leaves it open and relies on the strong generated password. Curator's call at the time.
- **Backups:** Render keeps 3 days of point-in-time recovery on the paid database. The real backup is the snapshot file on the PC (keep the last few), as `PUBLISH_SNAPSHOT.md` already says.

### 6. Custom domain (a dashboard step; now before launch)

Add the domain under the service's Settings > Custom Domains, add the DNS record Render shows at the registrar (or in Cloudflare, section 7), wait for the verification. Render issues and renews the HTTPS certificate. The security policy uses `'self'`, so nothing in code names the domain. Render includes two custom domains on its default workspace plan.

### 7. Cost protection (added 2026-12-23)

**What costs money.** The base is fixed: US$7 (web) + US$6 (database) a month, a US$0 Hobby workspace, plus about US$10 a year for the domain. The only meter is outbound bandwidth: 5 GB included, then US$0.15 per GB, with no cap. Render does not bill traffic Cloudflare classifies as a DDoS attack, but a slow scraper looks like ordinary traffic and is billed. Compute and database do not scale with traffic (one fixed instance each), and the public site calls no paid third-party service (no AI, no email, no fetching of visitor-supplied addresses), so an attacker can slow the site but not run up any other bill.

**Measured weight (2026-12-23, compressed, local server, real catalogue).** First visit: about 350 KB of scripts and styles (one 312 KB script, 34 KB CSS), cached by the browser afterwards. Heavy payloads: Explore map points 161 KB, World 118 KB, Words 106 KB, Data 79 KB, playlist export 39 KB, stories 16-30 KB, codebook 16 KB; Explore landing card images about 250 KB. Light: a search 2-11 KB, a song page about 7 KB, an artist page under 1 KB. YouTube video, Spotify and Bandcamp art and Google Fonts come from their own servers and cost nothing here. A casual first visit is about 0.4-0.6 MB, so 5 GB is roughly 10,000 first visits a month. The risk is automation: the general limit allows 300 requests a minute per address, which on the 161 KB payload is about 70 GB a day from one address.

**Three guards, each a dashboard switch with a rollback** (plan Tasks 4a-4d and 8b):

| Guard | What it does | Switch (default) | A visitor sees | Rollback |
|---|---|---|---|---|
| Heavy-payload limit | 20 requests a minute per address on the six heavy payloads | `HEAVY_LIMIT_PER_MIN` (20; `0` = off) | normal browsing never reaches it; past it a page shows its error state (made friendly if blank) | set `0` |
| Daily bandwidth budget | counts bytes sent per UTC day; at the limit answers 503 and a two-line "resting" page | `BANDWIDTH_BUDGET_MB` (off) + `BANDWIDTH_BUDGET_MODE` (`log`, or `enforce`) | nothing until it trips; then the busy page until the next UTC midnight. It trades availability for cost | unset it, or use `log` |
| Cloudflare free plan in front | serves cached copies of the static files and the heavy payloads, so Render sends them about once per five minutes | DNS proxy toggle, a Cache Rule, `CDN_CACHE=true` | usually faster; site text and About edits can take up to 5 minutes to appear; rarely a "checking your browser" screen | grey-cloud the DNS records; unset `CDN_CACHE` |

**Details that matter.** The budget counts compressed bytes (it sits before `compression`), keeps its count in memory (a restart resets it; one instance only), and never touches `/api/test`, the health check. Behind Cloudflare the server sees two proxies, so `TRUST_PROXY` may need to be `2` instead of `1`; the plan tests this from two networks rather than logging addresses. If someone requests the `onrender.com` address directly they bypass Cloudflare; the budget and the heavy limit are the protection for that traffic, and the plan closes the address if Render allows. Cloudflare's free rate-limiting rule (one rule) shows its own plain page to abusers; custom error pages are a paid feature, so the budget's page is the only branded refusal. **Recorded for later:** if bandwidth is still a worry after the first months, code-splitting the 312 KB script (so the map code does not load on the home page) is the cheapest further saving.

**Alternative (not chosen):** a flat-price virtual server (Hetzner: about EUR 4-6 a month with 20 TB included; DigitalOcean: 500-1,000 GiB included, US$0.01 per GiB over; prices from search results on 2026-12-23, check before relying). It would remove the bandwidth worry but make us responsible for patching, backups, firewall and deploys.

## What the curator does (one time)

1. Create the Render account and connect it to GitHub (an account and billing are the curator's to create; the assistant will not).
2. Run the one-time database checks in Task 1 (create the database, run two SQL statements, report the result).
3. Set the restricted role's password in the Render dashboard.
4. After each deploy and each data snapshot, look at the live site (a short checklist is in the plan).
5. Register the domain, create the free Cloudflare account and change the nameservers; add the Cloudflare Cache Rule and rate rule; judge each guard's effect on a visitor (plan Tasks 4d and 8b) and read the Render and Cloudflare bandwidth figures monthly.

## Review points the tests must pin

- `SERVE_FRONTEND` off: `/` is not served and nothing changes; on: `/song/1` returns the page, `/api/nope` returns JSON 404, `/api/admin/...` is 404.
- The policy header on the page carries exactly the table above.
- `render.yaml` never sets the admin, submissions or any secret.
- Missing `frontend/dist/index.html` stops the server at boot with a clear message.

## Risks

- **Unknown Render database permissions** (above); caught in Task 1 before building around them.
- **The one-minute-stale 60 s caches and a cold start after a deploy:** the first request after a deploy is slower; acceptable.
- **Storage:** about 59 MB of data plus indexes on a 256 MB-RAM database; the first restore shows whether the included disk is enough. If not, extra storage is US$0.30/GB.
- **A guard that hurts visitors:** the budget refuses visitors when it trips, the heavy limit can catch many visitors behind one address, and caching delays site-text edits by up to five minutes. Each has a switch and the curator reviews its effect before launch (plan Task 4d), so a guard can be loosened or dropped without a deploy.
- **Cloudflare is a second point of failure** and an outage there takes the site down with it; the rollback is to grey-cloud the DNS records.
- **Price drift and GST:** the figures above are Render's list prices on 2026-12-09, in USD; Render's pages do not mention Australian GST, so the first invoice is the answer.
