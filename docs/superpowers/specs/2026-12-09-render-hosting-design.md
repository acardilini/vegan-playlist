# Phase 5.2: hosting on Render (design)

_Written 2026-12-09 for the curator's approval. Sources: the curator's decisions in conversation, `docs/PUBLISH_SNAPSHOT.md`, the security hardening design, and Render's own pricing, PostgreSQL and Blueprint pages (read 2026-12-09)._

## Intent

Put the public site on the internet, cheaply, deploying from GitHub, without ever exposing lyrics, transcripts, the curator's private notes or the admin. The live site is the read-only snapshot already designed in Phase 5.1: the admin stays on the curator's PC.

## Decisions already made (not reopened)

- **Render**, one Web Service plus one Render Postgres database (curator, 2026-12-09, after comparing Render, Fly.io, Railway, Neon, DigitalOcean and Hetzner).
- **Cost accepted:** about US$13 a month (A$20), plus possible GST. Web Service "less than 1 CPU", 512 MB RAM, US$7; Postgres "less than 1 CPU", 256 MB RAM, US$6; storage US$0.30 per extra GB. Render's pricing page does not say what storage the US$6 tier includes, so Task 1 checks it.
- **Launch on the free `onrender.com` address.** A custom domain is added later (candidate: `theveganplaylist.org`, looked free on 2026-12-09; the curator will register it, at a registrar that is not Render).
- **Read-only launch, snapshot data, admin never hosted** (Decision Log, 2026-12-06).

## Goals

1. Every push to `main` on GitHub builds and deploys the site automatically.
2. One server serves both the built website and `/api`, so the site needs no CORS and no second host.
3. Publishing data is the existing snapshot routine, with the restore target now Render Postgres.
4. Moving to a custom domain later is a Render dashboard step plus DNS records, with no code change.

## Non-goals and anti-goals

- No admin, no submissions, no lyrics, no private tables on the host. A deploy that makes any of them reachable is a failure even if the site works.
- No free tier for the live site: the free web service sleeps and the free database is not for a site people rely on (Render's page does not state the free database's expiry, and a sleeping site is the wrong first impression). Not needed, because the curator is happy to pay.
- No staging environment, no CDN, no autoscaling, no Docker (YAGNI; Render builds Node directly).
- Not in this phase: the domain purchase, public suggestions, the launch checklist (Phase 5.3).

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

### 6. Later: custom domain (not built now, but the design keeps it a dashboard step)

Add the domain under the service's Settings > Custom Domains, add the DNS record Render shows at the registrar, wait for the verification. Render issues and renews the HTTPS certificate. The security policy uses `'self'`, so nothing in code names the domain. Render includes two custom domains on its default workspace plan.

## What the curator does (one time)

1. Create the Render account and connect it to GitHub (an account and billing are the curator's to create; the assistant will not).
2. Run the one-time database checks in Task 1 (create the database, run two SQL statements, report the result).
3. Set the restricted role's password in the Render dashboard.
4. After each deploy and each data snapshot, look at the live site (a short checklist is in the plan).

## Review points the tests must pin

- `SERVE_FRONTEND` off: `/` is not served and nothing changes; on: `/song/1` returns the page, `/api/nope` returns JSON 404, `/api/admin/...` is 404.
- The policy header on the page carries exactly the table above.
- `render.yaml` never sets the admin, submissions or any secret.
- Missing `frontend/dist/index.html` stops the server at boot with a clear message.

## Risks

- **Unknown Render database permissions** (above); caught in Task 1 before building around them.
- **The one-minute-stale 60 s caches and a cold start after a deploy:** the first request after a deploy is slower; acceptable.
- **Storage:** about 59 MB of data plus indexes on a 256 MB-RAM database; the first restore shows whether the included disk is enough. If not, extra storage is US$0.30/GB.
- **Price drift and GST:** the figures above are Render's list prices on 2026-12-09, in USD; Render's pages do not mention Australian GST, so the first invoice is the answer.
