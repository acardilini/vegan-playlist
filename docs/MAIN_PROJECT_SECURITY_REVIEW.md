# Main Project Security Review & Remediation Spec (`vegan-playlist`)

**Audit date:** 2026-11-29  
**Audited repository (read-only):** `C:\Users\Owner\Documents\AI Applications\vegan-playlist`  
**Scope:** Static source inspection of backend (`server.js`, `routes/`, `services/`, `database/`, `test/`), frontend (`src/`, `vite.config.js`, `public/`), environment templates/metadata (no real secret values reproduced), git tracking history, and read-only checks against live PostgreSQL `vegan_playlist`.

---

## 1. Executive Summary & Compliance Verdict Against Core Requirements

| Core Requirement | Current Status | Summary Verdict |
|---|---|---|
| **1. No passwords, API keys, or sensitive data accessible online to users** | **FAIL (Pre-Deployment Blocker)** | `ADMIN_PASSWORD` is intentionally mirrored as `VITE_ADMIN_PASSWORD` in `frontend/.env.local` and imported directly into client JS (`frontend/src/api/adminApi.js`, `AdminLayout.jsx`). Any Vite production build (`vite build`) inlines the plaintext 24-character admin password into the public frontend bundle (`dist/assets/*.js`). Server-side secrets (`SPOTIFY_CLIENT_SECRET`, `YOUTUBE_API_KEY`, `DB_PASSWORD`, `backend/.spotify-token.json`) stay on the backend and have **never** been committed to git history. |
| **2. No full copyrighted lyrics accessible to users** | **AT RISK via Admin Auth Leak (Public Layer Clean)** | Public read routes (`spotify.js`, `playlists.js`, `youtube.js`, `submissions.js`, `analytics.js`, `analysis.js`, `content.js`, `stories.js`) never query `song_lyrics` or `song_audio_transcripts` (verified by `backend/test/lyrics_privacy.test.js`). Live public fields contain only brief excerpts or analytical evidence. **However**, because `VITE_ADMIN_PASSWORD` is exposed in client JS, any visitor can extract the password and call `/api/admin/workbench/:id` (`curation.js`) or `/api/admin/all-songs` (`routes/admin.js`) to retrieve all **`883` full copyrighted lyrics** in `song_lyrics` and **`622` AI draft transcripts** in `song_audio_transcripts`. |

### Key Public Exposure Snapshot (Verified `2026-11-29`)
- **Full copyrighted lyrics & AI draft transcripts in local DB:** `883` songs with non-empty `song_lyrics.lyrics`, `622` rows with non-empty `song_audio_transcripts.transcript`, `0` rows with lyrics in `manual_songs`.
- **Public excerpt & evidence lengths (live songs):**
  - `songs.lyrics_highlights`: `74` live songs, max length `545` chars (`0` rows `> 600` chars).
  - `song_audio_analysis.sample_details[].transcript_excerpt` (curator-approved `show_audio_samples IS TRUE`): max length `323` chars (`0` rows `> 500` chars).
  - `song_lyric_analysis` (`themes` / `topics` / `advocacy` / `moral_frames`) `evidence`: max length `799` chars (`20` items `> 400` chars).
  - Git-tracked `vegan_playlist_complete_data.csv` (`272,522` bytes, `691` rows): catalogue metadata and scalar codes only (no lyrics).
- **Other Critical / High Blockers Found:** Unauthenticated mutation endpoints (`POST/PUT/DELETE /api/playlists/*`, `POST /api/youtube/songs/:songId/videos`), an unauthenticated Spotify API proxy (`GET /api/spotify/playlist/:playlistId`), wide-open `cors()` with no rate limiting or security headers, `20` unpublished songs accessible via `GET /api/analysis/song/:id`, retired `4.63 MB` `frontend/public/vector_space.json` still on disk (ready to be bundled into `frontend/dist/`), and PostgreSQL running under the `postgres` superuser role.

---

## 2. Detailed Security Findings & Remediation Specs

### CRITICAL-1: Plaintext `VITE_ADMIN_PASSWORD` Bundled into Public Frontend JavaScript
- **Observed in:**
  - `frontend/src/api/adminApi.js` (`L4`: `export const ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD;`, `L7`: `const headers = { 'X-Admin-Password': ADMIN_PASSWORD };`)
  - `frontend/src/components/admin/AdminLayout.jsx` (`L35`: client-side `if (pw === ADMIN_PASSWORD)`)
  - `frontend/.env.local` (holds 24-char password matching `backend/.env` `ADMIN_PASSWORD`), `frontend/.env.example` (`L2`), `backend/.env.example` (`L11–12`).
- **Risk:** Vite replaces every `import.meta.env.VITE_*` reference at build time with a literal string in compiled static assets. Even locally if exposed over LAN, or online in any deployed build, anyone opening DevTools or viewing the JS bundle can read `ADMIN_PASSWORD` directly, bypass the `AdminLayout` UI check, and invoke every `/api/admin/*` and `/api/spotify-auth/start|status` endpoint.
- **Remediation:**
  1. Remove `VITE_ADMIN_PASSWORD` completely from `frontend/src/api/adminApi.js`, `frontend/src/components/admin/AdminLayout.jsx`, `frontend/.env.local`, `frontend/.env.example`, and `backend/.env.example`.
  2. Rotate `ADMIN_PASSWORD` immediately before any deployment.
  3. Replace the client-side check and static header with a server-side authentication flow: `POST /api/admin/login` verifies the password against an Argon2id or bcrypt hash (or `crypto.timingSafeEqual`) stored strictly on the backend, then issues an `HttpOnly`, `Secure`, `SameSite=Strict` session cookie (short TTL, server-side invalidation on `POST /api/admin/logout`), OR place `/admin` and `/api/admin/*` behind Zero Trust SSO (e.g., Cloudflare Access, Tailscale Serve, or reverse-proxy basic/OIDC auth).

### CRITICAL-2: Copyrighted Lyrics & Transcripts Co-Located Behind Publicly Reachable `/api/admin/*`
- **Observed in:**
  - `backend/services/curation.js` (`L382` reading `song_audio_transcripts`, `L423` reading `song_lyrics.lyrics`, `translation`, `source_url`)
  - `backend/routes/admin.js` (`L81, L92` returning `ms.lyrics` from `manual_songs`; `L160–200, L298` inserting/updating `manual_songs.lyrics`)
  - `backend/test/lyrics_privacy.test.js` (`L6–60` verifying public routes do not reference `song_lyrics`, `translation`, or `song_audio_transcripts`).
- **Risk:** Coupled with CRITICAL-1 (or any future admin auth bypass / credential leak), `/api/admin/workbench/:id` and `/api/admin/all-songs` serve full copyrighted lyrics (`883` songs) and full spoken/sung AI transcripts (`622` rows) over HTTP. Additionally, `lyrics_privacy.test.js` currently checks `PUBLIC_ROUTES` for `song_lyrics`, whereas services imported by public routes could theoretically introduce an indirect leak if only routes are scanned for `song_lyrics`.
- **Remediation (Defense-in-Depth):**
  1. **Production DB exclusion + role separation:** Do **not** copy `song_lyrics`, `song_audio_transcripts`, or `manual_songs.lyrics` into the public production database (keep them strictly in the local curation PostgreSQL instance), and revoke `SELECT` on those tables/columns from the public web role.
  2. **Disable admin mount in public production:** Gate `app.use('/api/admin', ...)` and `/api/spotify-auth/*` behind `process.env.ENABLE_ADMIN === 'true'` (defaulting to `false` on any public host) or bind them strictly to `localhost` / VPN / Tailscale / Zero Trust IP allowlist.
  3. **Harden tests & excerpt caps:**
     - Extend `backend/test/lyrics_privacy.test.js` so `services/` (excluding admin-only services such as `curation.js`, `junkLyrics.js`, `bandcampLyrics/`) is also asserted free of `song_lyrics` and `manual_songs.lyrics`, and add runtime response-shape checks for `/api/spotify/songs/:id` and `/api/analysis/song/:id`.
     - Review the `20` `song_lyric_analysis` `evidence` entries exceeding `400` chars (max `799` chars) to confirm none reproduce overly long copyrighted passages.
     - Enforce a strict length cap on `song_submissions.lyrics_excerpt` (e.g., `<= 500` chars) so external submitters cannot push full lyrics into storage.

### CRITICAL-3: Unauthenticated Write & Delete Routes on `/api/playlists/*` and `/api/youtube/*`
- **Observed in:**
  - `backend/routes/playlists.js`:
    - `POST /api/playlists` (`L112`): anyone can create arbitrary public playlists.
    - `POST /api/playlists/:id/songs` (`L137`, `L148`): anyone can add songs to any playlist (also note `L148` omits `AND is_public = true` when checking if the playlist exists).
    - `DELETE /api/playlists/:id/songs/:songId` (`L198`): anyone can remove songs from any playlist.
    - `PUT /api/playlists/:id` (`L223`): anyone can rename, edit descriptions, or flip `is_public`.
    - `DELETE /api/playlists/:id` (`L253`): anyone can delete any playlist.
  - `backend/routes/youtube.js`:
    - `POST /api/youtube/songs/:songId/videos` (`L102–161`): anyone can insert YouTube videos for any `songId` (without even checking `status = 'included' AND published = true`), and because `is_primary` defaults to `true` (`L105`, `L130–135`), an unauthenticated attacker can unset and replace the curator's primary video on every song page with spam or malicious content.
    - `GET /api/youtube/songs/missing-videos` (`L164–215`): internal curation/batch-processing queue exposed publicly without auth.
- **Remediation:**
  1. Require admin authentication (`authenticateAdmin`) on all playlist write/update/delete routes (`POST /`, `POST /:id/songs`, `DELETE /:id/songs/:songId`, `PUT /:id`, `DELETE /:id`) and on `POST /api/youtube/songs/:songId/videos` and `GET /api/youtube/songs/missing-videos` — or remove them if superseded by `/api/admin/*`.

### CRITICAL-4: Unauthenticated Spotify API Proxy (`GET /api/spotify/playlist/:playlistId`)
- **Observed in:** `backend/routes/spotify.js` (`L33–97`).
- **Risk:** Uses the server's `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` via `clientCredentialsGrant()` (`L21–30`) and loops `while (true)` paginating 50 tracks at a time (`L46–57`) for any caller-supplied `playlistId`. Any external caller can abuse this endpoint to exhaust Spotify API rate limits/quotas or trigger memory/latency exhaustion against the backend by requesting huge playlists concurrently.
- **Remediation:** Move `/api/spotify/playlist/:playlistId` behind `authenticateAdmin` (or delete it if unused by the public UI), validate `playlistId` against `/^[A-Za-z0-9]{22}$/`, cache access tokens until expiry instead of requesting a new token per request, and cap maximum pages fetched.

### HIGH-1: Weaknesses in Admin Auth Transport, Comparison, Logging & Brute-Force Protection
- **Observed in:**
  - `backend/routes/admin.js` (`L34`: reads `ADMIN_PASSWORD` from `req.query.admin_password` and `req.body.admin_password` as well as `x-admin-password`; `L37`: non-constant-time `!==`; `L649`: `console.log('Request body:', req.body)` in `PUT /update-song/:id`).
  - `backend/routes/spotifyAuth.js` (`L14–15`: `given !== pw()` non-constant-time string check).
- **Risk:** Accepting `admin_password` in query strings (`?admin_password=...`) leaks credentials into browser history, `Referer` headers, and web server/proxy access logs; accepting it in `req.body` risks writing it into console/error logs whenever request bodies are dumped (`L649`). There is also no rate limiting or lockout against brute-force guessing, and missing `ADMIN_PASSWORD` env var (`undefined`) could behave unexpectedly if comparisons aren't guarded with non-empty length checks.
- **Remediation:**
  1. Fail closed at startup/request if `process.env.ADMIN_PASSWORD` (or password hash) is empty/unset.
  2. Never accept credentials in query parameters (`req.query`) or arbitrary mutation bodies (`req.body.admin_password`); remove `console.log('Request body:', req.body)` at `backend/routes/admin.js:649`.
  3. Compare credentials using `crypto.timingSafeEqual` (after hashing or equal-length SHA-256 digests so lengths never leak) or Argon2id/bcrypt verification.
  4. Apply strict per-IP rate limiting and exponential backoff on login/admin routes.

### HIGH-2: Wide-Open CORS, Missing Security Headers, Global `5mb` JSON Limit, and Missing Rate Limiting
- **Observed in:**
  - `backend/server.js` (`L9`: `app.use(cors());`, `L10`: `app.use(express.json({ limit: '5mb' }));`, no `helmet()`, no `app.disable('x-powered-by')`, no `express-rate-limit`).
  - `backend/routes/submissions.js` (`L6–101`): public `POST /api/submissions/submit` writes directly to `song_submissions` with no rate limit or bot/spam mitigation (`submission_reason`, `submitter_name`, `song_title`, `lyrics_excerpt` also lack explicit max-length checks).
- **Remediation:**
  1. Replace `app.use(cors())` with an explicit origin allowlist (`CORS_ALLOWED_ORIGINS`) — or omit CORS headers completely in production if the React SPA and `/api` are served on the same origin.
  2. Install and enable `helmet()` (with Content Security Policy allowing Spotify CDN artwork `i.scdn.co` and `https://www.youtube.com` iframe embeds where required) and `app.disable('x-powered-by')`.
  3. Reduce global `express.json({ limit: '100kb' })` in `backend/server.js` and mount `{ limit: '5mb' }` strictly on the admin playlist cross-check router/endpoint that requires it.
  4. Add `express-rate-limit`:
     - Strict limit on `/api/submissions/submit` (e.g., 5–10 submissions/hour/IP, plus length caps on all string fields and honeypot/CAPTCHA if public spam occurs) and `/api/admin` login.
     - Reasonable burst limits on heavy read endpoints (`/api/spotify/search`, `/api/spotify/browse-facets`, `/api/analysis/songs/:id/similar`, `/api/analysis/explore/points`, `/api/analytics/dataset`).

### HIGH-3: Unpublished Song Exposure (`/api/analysis/song/:id`, `/similar`, and Leftover `vector_space.json`)
- **Observed in:**
  - `backend/services/analysis.js` (`getSongAnalysis`, `L104–111`) and `backend/services/audioAnalysis.js` (`getSongAudio`, `L191–201`): query `song_lyric_analysis` and `song_audio_analysis` by `songId` without verifying `songs.status = 'included' AND songs.published = true`. Live DB check on `2026-11-29` shows **`20` unpublished/non-included songs** currently have `song_lyric_analysis` rows retrievable via `GET /api/analysis/song/:id`.
  - `backend/services/explore.js` (`similarFor`, `L538–588`): `similarByEmbedding` checks `ELIGIBLE('s')` (`hasRealLyricsExists` + `hasAnalysisExists`) on lyric-derived embeddings, and filters *candidates* (`s2`) by `published = true`, but does not enforce `s.status = 'included' AND s.published = true` on the target `songId` itself for `'sound'` or `genreFallback` (`L553–572`).
  - `frontend/public/vector_space.json`: retired in `.gitignore` (`L163`) for previously leaking non-live songs, yet a **`4,631,767`-byte (`1,316`-song)** file still sits in `frontend/public/` on disk. Currently all `1,316` IDs in that snapshot match live songs (`0` non-live leaked right now), **but** because `vite build` copies everything in `frontend/public/` into `frontend/dist/`, leaving this unmaintained file on disk risks stale data exposure whenever songs are unpublished or retired in PostgreSQL.
- **Remediation:**
  1. Update `getSongAnalysis`, `getSongAudio`, and `explore.similarFor` to require `s.status = 'included' AND s.published = true` on the requested `songId` (returning `null` / `404` otherwise).
  2. Delete `frontend/public/vector_space.json` from disk (it is already ignored in `.gitignore`).

### HIGH-4: Database Connection Runs as `postgres` Superuser Without Production TLS or Query Timeout
- **Observed in:** `backend/database/db.js` (`L4–10`), `backend/.env` (`DB_USER=postgres`, `DB_HOST=localhost`).
- **Risk:** Connecting the web server as the `postgres` superuser grants unrestricted read/write/DDL/filesystem privileges across the entire cluster — bypassing table-level isolation (including `song_lyrics` and `song_audio_transcripts`) if any query bug or admin misuse occurs. Also omits `statement_timeout` (slow/abusive `LATERAL unnest` vector similarity queries in `explore.js:501–536` or complex facet filters could tie up connections) and TLS config for non-local managed DBs.
- **Remediation:**
  1. Create a dedicated least-privilege PostgreSQL role (e.g., `vegan_playlist_web`) for the public web server with `SELECT` on public tables (`songs`, `albums`, `artists`, `song_artists`, `youtube_videos`, `song_lyric_analysis`, `song_audio_analysis`, `song_coordinates`, `song_embeddings`, `artist_facts`, `artist_members`, `platform_links`, `playlists`, `playlist_songs`) and `INSERT` only on `song_submissions` — explicitly **no `SELECT`** on `song_lyrics`, `song_audio_transcripts`, `manual_songs`, or internal `artist_enrichment_*` staging tables.
  2. Configure `statement_timeout` (e.g., `15000` ms) on the `pg.Pool` and enforce TLS (`ssl: { rejectUnauthorized: true }`) whenever `DB_HOST` is non-local.

### MEDIUM-1: Unbounded Pagination & Unvalidated `:id` Route Parameters
- **Observed in:**
  - `backend/routes/spotify.js`: `GET /search` (`L283, L306`: arbitrary `limit` and negative/huge `offset` via `page`; no `NaN` guard), `GET /artists/search` (`L599, L725`), `GET /songs/:id` (`L217`), `GET /artists/:id` (`L797`).
  - `backend/routes/playlists.js`: `GET /` (`L10–11`: unbounded `limit`), `GET /:id` (`L61`: `parseInt` without `Number.isInteger` / `> 0` check).
  - `backend/routes/youtube.js`: `GET /songs/:songId/videos` (`L31`), `GET /songs/:songId/video/primary` (`L66`), `GET /songs/missing-videos` (`L167`: unbounded `limit`).
  - `backend/routes/analysis.js`: `GET /song/:id` (`L59`: `parseInt(req.params.id)` without validation; compare `L48` on `/songs/:id/similar`, which validates `Number.isFinite`).
  - `backend/routes/admin.js`: `GET /all-songs` (`L55–56`).
- **Risk:** Requesting `?limit=1000000` forces large array aggregations and full-table payloads (resource exhaustion / OOM), while non-numeric `:id` values trigger avoidable PostgreSQL type errors (`500` responses).
- **Remediation:** Add shared helpers `parsePositiveInt(val)` (`400` if invalid) and `clampPagination(page, limit, maxLimit = 100)` across all public and admin routes.

### MEDIUM-2: Internal Error Details Leaked in HTTP 500 JSON Responses
- **Observed in:**
  - `backend/routes/spotify.js` (`L209`, `L371`, `L436`, `L534`, `L580`, `L790`: returns `details: error.message`, plus `L579`: logs `error.stack`).
  - `backend/routes/admin.js` (15+ catch blocks returning `details: error.message`, e.g., `L260`, `L362`, `L408`, `L639`, `L752`, `L815`, `L916`, `L1039`, `L1149`, `L1727`, `L1741`, `L1963`).
- **Risk:** Exposes PostgreSQL constraint names, column/table names, connection errors, and query hints to external callers.
- **Remediation:** Log full error details server-side only (scrubbing any request tokens/URLs), and return generic `{ error: '...' }` JSON without `details: error.message` in HTTP responses.

### MEDIUM-3: Missing External URL Scheme Validation (`http:` / `https:`) & Submission Input Caps
- **Observed in:**
  - `frontend/src/pages/SongDetailPage.jsx` (`L202`: `song.bandcamp_url`, `L212`: `song.soundcloud_url`, `L224`: `platform_links` URL, `L232`: `song.lyrics_url`) and `frontend/src/components/ArtistDetailPage.jsx` (`L130, L140, L150`: `spotify_url`, `bandcamp_url`, `website_url`) render DB URLs directly into `<a href={...} target="_blank" rel="noopener noreferrer">`.
  - `backend/routes/submissions.js` (`L6–74`): accepts arbitrary strings for `youtube_url`, `lyrics_excerpt`, `submission_reason`, `submitter_name`, `song_title`, `artist_name`, `album_name` without explicit `http(s):` validation on `youtube_url` or length caps (only email regex and year `CHECK` constraints exist in DB).
- **Risk:** While React blocks `javascript:` URLs in `href` in modern versions (warning or rendering `about:blank`), validating URLs on both ingest/admin-save and before render ensures no `javascript:`, `data:`, or `file:` schemes enter PostgreSQL or the UI, and bounds storage abuse on public submissions. (Note: `MarkdownPage.jsx` and `story/Prose.jsx` use `react-markdown` without `rehype-raw`, which safely sanitizes links by default, though adding explicit `https?://` filtering in `markdownComponents.a` adds extra assurance.)
- **Remediation:** Introduce a shared `isSafeHttpUrl(url)` check (`^https?:` only) across backend admin/submission writes and frontend link renderers, and enforce explicit field length limits in `POST /api/submissions/submit` (including `lyrics_excerpt <= 500` chars).

### MEDIUM-4: Unrestricted `multer` CSV Upload (`backend/routes/admin.js:48, 557`)
- **Observed in:** `backend/routes/admin.js` (`L48`: `const upload = multer({ dest: 'uploads/' });`, `L557`: `router.post('/bulk-upload', upload.single('csv'), ...)`).
- **Issues:** No `limits: { fileSize: ... }`, no `fileFilter` restricting to `.csv`/`text/csv`, synchronous `fs.unlinkSync` only in specific branches (`L618, L634`), and the endpoint (`L595–602`) currently executes a no-op update (`SET updated_at = CURRENT_TIMESTAMP`).
- **Remediation:** Remove `/bulk-upload`, `multer`, and the empty `uploads/` directory if no longer used; otherwise enforce `limits: { fileSize: 2 * 1024 * 1024, files: 1 }`, CSV type filtering, and `try { ... } finally { ... }` temp-file cleanup.

### MEDIUM-5: Hardcoded `http://localhost:5000` Frontend Fetches & Token Storage Hygiene
- **Observed in:**
  - `frontend/src/api/playlistService.js:1`, `frontend/src/api/spotifyService.js:1`, `frontend/src/components/SongSubmissionForm.jsx:76`, `frontend/src/pages/SongDetailPage.jsx:48` hardcode `http://localhost:5000/...` instead of relative `/api/...` URLs (unlike newer hooks/components `MarkdownPage.jsx`, `useExplorePoints.js`, `useCodebook.js`).
  - `backend/services/spotifyAuth.js:36` stores the Spotify OAuth `refresh_token` in plaintext JSON (`backend/.spotify-token.json`, `0o600` on POSIX — note Windows ACLs handle `chmod` `0o600` differently).
  - `backend/routes/spotifyAuth.js:11` defaults `ADMIN_RETURN_URL` to `http://localhost:5173/admin`.
- **Remediation:**
  1. Convert all remaining `http://localhost:5000/api/...` calls in `playlistService.js`, `spotifyService.js`, `SongSubmissionForm.jsx`, and `SongDetailPage.jsx` to relative `/api/...` paths so HTTPS production hosting works cleanly without mixed-content or cross-origin failures.
  2. Ensure production deployment sets HTTPS `SPOTIFY_REDIRECT_URI` / `ADMIN_RETURN_URL`, and keeps `backend/.spotify-token.json` out of container images and backups (or restricts Windows NTFS permissions / stores encrypted credentials in a secret manager if Spotify push runs in production).

### LOW / Deployment & Supply-Chain Hygiene
- **Production artifact exclusions:** Create a strict deploy ignore/manifest (`.dockerignore` or deploy script) so `backups/`, `backend/backups/`, `backend/.env`, `backend/.spotify-token.json`, `backend/logs/`, `docs/playlist/`, `uploads/`, `debug-genre-filter.html`, `test-filtering.html`, and `.claude/` are never packaged into production servers or static buckets.
- **Dependency audit:** Run `npm audit` in both `backend/` and `frontend/` prior to deployment (`express` 5.1.0, `multer` 2.0.2, `axios` 1.11.0, `vite` 7.0.4, `react-router-dom` 7.7.0) and apply security patches.
- **Git history note:** Verified zero commits of `.env`, `.spotify-token.json`, `backups/`, or `docs/playlist/` in git history. Only `.claude/settings.local.json` and `frontend/public/vector_space.json` appeared historically in git (both now in `.gitignore`; audit `.claude/settings.local.json` history before ever making the repository public).

---

## 3. Existing Security Strengths (Preserve These Patterns)
- **SQL injection resistance:** Public search, browse filters, analysis, audio, and admin routes consistently use parameterized PostgreSQL queries (`$1, $2, ...`) combined with strict key/column allow-lists (`browseFilters.js`, `explore.js` `SPACE_COLUMN` / `SIMILARITY`, `analysis.js` `PUBLIC_DIMS`, `audioAnalysis.js` `COLUMNS`, `admin.js` `manualSongFields` / `categoryFields`).
- **Path traversal prevention by construction:** `routes/content.js` (`PAGES` `Map`) and `services/stories.js` resolve slugs via `Map` lookups; user input never reaches `fs` path joins.
- **Strong Bandcamp SSRF guard:** `services/bandCheck/bandcamp.js` (`normalizeBandcampOrigin`, `getPage` with `redirect: 'manual'`, same-origin re-check across max 3 hops, and 10s timeouts) prevents server-side redirects to internal IPs or arbitrary hosts.
- **Solid OAuth state & log scrubbing:** `services/spotifyAuth.js` uses `crypto.randomBytes(24)` single-use `state` with 10-minute TTL and deliberately avoids logging OAuth codes, tokens, or raw upstream errors.
- **XSS safety by default:** React JSX escaping plus `react-markdown` without `rehype-raw` (`MarkdownPage.jsx`, `story/Prose.jsx`) and no `dangerouslySetInnerHTML` anywhere in `frontend/src/`.
- **Automated lyric-privacy test suite:** `backend/test/lyrics_privacy.test.js` guards public routes and `dataset.js` against accidentally querying `song_lyrics`, `translation`, `song_audio_transcripts`, or `audio_samples`.

---

## 4. Prioritized Pre-Launch Remediation Checklist

### Phase 1 — Blockers Before Any Public / Online Exposure
1. Remove `VITE_ADMIN_PASSWORD` from frontend code (`adminApi.js`, `AdminLayout.jsx`, `frontend/.env.local`, `.env.example`) and rotate `ADMIN_PASSWORD`.
2. Replace static header admin auth with server-side session login (`HttpOnly`, `Secure`, `SameSite=Strict` cookie + `timingSafeEqual` / hash check) or disable `/api/admin` & `/api/spotify-auth` completely in public deployments (`ENABLE_ADMIN=false`, Zero Trust / localhost only).
3. Keep `song_lyrics` (`883` rows), `song_audio_transcripts` (`622` rows), and `manual_songs.lyrics` strictly out of any public production DB, and connect the public web app via a dedicated least-privilege `vegan_playlist_web` DB role.
4. Require admin auth on all `/api/playlists/*` write/delete routes, `POST /api/youtube/songs/:songId/videos`, `GET /api/youtube/songs/missing-videos`, and `GET /api/spotify/playlist/:playlistId` (or remove unused routes).

### Phase 2 — Hardening Before Public Launch
5. Enforce `status = 'included' AND published = true` in `analysis.getSongAnalysis`, `audioAnalysis.getSongAudio`, and `explore.similarFor` (closing the `20` unpublished song exposure), and delete `frontend/public/vector_space.json` from disk.
6. Replace `cors()` with explicit origin allowlist, add `helmet()` + `app.disable('x-powered-by')`, reduce global `express.json` limit to `100kb`, and add `express-rate-limit` (strict on `/api/submissions/submit` and admin login).
7. Remove `req.query.admin_password`, `console.log('Request body:', req.body)`, and `details: error.message` error leaks across `routes/admin.js` and `routes/spotify.js`.
8. Switch hardcoded `http://localhost:5000` frontend calls to relative `/api/...` URLs and configure DB `statement_timeout` + production TLS.

### Phase 3 — Ongoing Hygiene & Verification Tests
9. Clamp pagination (`limit <= 100`, `page >= 1`), validate positive integer `:id` params, validate `https?:` schemes on external URLs, cap `song_submissions` text lengths (`lyrics_excerpt <= 500` chars), and review the `20` `song_lyric_analysis` `evidence` items `> 400` chars.
10. Remove unused `/bulk-upload` (`multer`/`uploads/`), run `npm audit` in `backend/` and `frontend/`, exclude dev/backup/env artifacts via deploy manifests, and expand `backend/test/lyrics_privacy.test.js` to verify `services/` and runtime public payloads.
