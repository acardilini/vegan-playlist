# Publishing the live site: the snapshot routine

_Written 2026-12-06 (security hardening, Part C). Plain language, for the curator. Hosting is Render (chosen 2026-12-09): one web service plus Render Postgres, described by `render.yaml` at the repo root. The Render-specific parts are marked below._

## The idea in one minute

- **On your PC there is one database, and the site and the admin share it.** When you save something in the admin, your local site shows it straight away (the Explore > Data page can lag by up to a minute because it is cached; a refresh is enough). Lyrics, transcripts and your private notes live here and only here.
- **The live site is a separate copy.** It has its own database. Nothing you do in the admin changes it until you **publish a snapshot**. Between publishes the live site stays exactly as it was at the last snapshot. That is deliberate: you decide when visitors see new curation, and half-finished work never goes live.
- **A snapshot is a copy of the database's public tables, not a picture of the website.** The website's code (pages, styling, the stories and About text) is deployed separately, the same way any code is. So there are two kinds of update:
  1. **Data** (songs, artists, analysis, links): publish a snapshot.
  2. **Code and written content** (a page change, `about.md`, a story file): push to git and deploy. No snapshot needed.
- **The admin is never hosted.** On the live server the admin routes do not exist at all (they return 404), and the live server connects to its database as a restricted role that cannot read lyrics.

## What is, and is not, in a snapshot

The lists live in `backend/database/dataBoundary.js` and a test fails if a new table is not classified, so they cannot drift.

| In the snapshot (rows copied) | Not in the snapshot (empty tables only) |
|---|---|
| songs, artists, albums, artist members, playlists and their songs, YouTube videos, platform links, song and artist links, the analysis tables (lyric analysis, audio analysis, embeddings, map coordinates), sample sources, the word-cloud tables | **lyrics, audio transcripts, manual songs, the suggestions inbox (submitter emails), artist-enrichment staging, merge history, leads, duplicate dismissals, processing logs and old unused tables** |

Two things to know:

- **Your private note columns** (`songs.your_review`, `inclusion_notes`, `status_notes`, `manual_data`, and `artists.discography_review_notes`, `vegan_stance`, `no_advocacy_notes_needed`) travel in the copy because they sit in public tables, but the live server's database role has no permission to read them. Only a mistake in the role setup could expose them, and the public smoke (below) checks that.
- **The curator-chosen lyric highlights** (`songs.lyrics_highlights`, shown on song pages for about 75 songs) are part of the public site by design, so they are in the snapshot. They are not the full lyrics.

## The routine

You do this on your PC, when you want visitors to see new data.

1. **Finish and check locally.** Use the site on `localhost` as normal. If you changed codebooks or ran the analysis pipeline, check Explore and a few song pages. Then run `node scripts/checkWorldAtlas.js` from the `backend` folder: if it lists countries out of step, ask the analysis project for a fresh World atlas export (`docs/ANALYSIS_PIPELINE_WORLD_ATLAS_REQUEST.md`) and copy it into `backend/data/` first, so the World Hex map matches the data you are publishing.
2. **Pull the visitor suggestions first (the gate).** From the `backend` folder run `node scripts/publishGate.js`. It brings every suggestion waiting on the live site down to your computer, checks the live site's suggestions box is empty and then lets the next step work for 60 minutes. If it says FAILED, do not go on: the snapshot command will refuse anyway, and nothing is lost (a suggestion is only deleted from the live site after it is safely saved here).
3. **Make the snapshot file.** From the `backend` folder run `mkdir $HOME\vegan-snapshots -Force`, then `node scripts/snapshotCommand.js vegan_playlist postgres $HOME\vegan-snapshots\snapshot.dump`. It prints one `pg_dump` command (it does not run it, and it contains no password). Copy it into your terminal and run it; `pg_dump` will ask for your database password. The command skips the rows of every private table, and leaves the live site's suggestions box out altogether so a restore cannot wipe suggestions that arrived since the gate. Before going on, check the file is there: `dir $HOME\vegan-snapshots`.
4. **Load it into the hosted database (Render).** In the Render dashboard open the database and copy its **External Database URL** (keep it in your own terminal, never in chat or git). From the `backend` folder run `pg_restore --no-owner --no-privileges --dbname "<External Database URL>?sslmode=require" snapshot.dump`. The dump has no `--clean`, so it must go into an **empty** database: that is true the first time. **Every later publish uses Publishing again, below, not this command.** **The first time, straight after the restore**, run the role SQL against the hosted database (`node scripts/webRoleSql.js`, run with `psql` and the password you chose for the live site's role; it is safe to run again). The dump carries no permissions (`--no-privileges`), so a restore leaves the role without its grants until you do.
   **Publishing again (first done on the live site 2026-12-25).** Do not use the restore command above. In PowerShell, from `backend`, first run `$u = (Read-Host "Database URL") + "?sslmode=require"` and paste the **whole** External Database URL from Render. It starts with `postgresql://`; a host name on its own (what `SUGGESTIONS_PULL_DB_HOST` holds) gives `invalid connection option`, and `backend/.env` does not hold the full address. Then:

   ```
   pg_restore --clean --if-exists --no-owner --no-privileges -f $HOME\vegan-snapshots\restore.sql $HOME\vegan-snapshots\snapshot.dump
   node scripts/webRoleSql.js --grants-only | Out-File -Encoding ascii $HOME\vegan-snapshots\web_grants.sql
   psql -d $u --single-transaction -v ON_ERROR_STOP=1 -q -f $HOME\vegan-snapshots\restore.sql -f $HOME\vegan-snapshots\web_grants.sql
   ```

   The data and the live role's permissions change together or not at all: on any error the old data stays. No password is asked for or changed, and the suggestions box is not touched. About 100 MB goes up, and pages that read data may show errors while it does. Keep `snapshot.dump` and `restore.sql` out of the project folder, and do not run the test suite while `pg_dump` runs (its fixtures would be published).

5. **Check it.** In the same PowerShell window, from the `backend` folder, run `$env:SNAPSHOT_DB_URL = $u; node scripts/verifySnapshot.js; Remove-Item Env:SNAPSHOT_DB_URL`. It prints how many songs of each status the copy holds (check that against what you expect) and must end with `clean`. It fails if a private table holds rows, if the live site's role does not exist, or if the role can touch a private table or read one of your note columns (a restore that was not followed by the role SQL, or an over-granted role). It also checks the suggestions box is still there, that the live role can add to it but not read, change or delete from it, and that the pull role can reach only that box.
6. **Deploy the code** if the website's code or written content changed (push to `main`; Render builds and deploys by itself, `autoDeployTrigger: commit`). Code deploys never touch the data.
7. **Look at the live site.** Open a song page, an artist page, Explore, the Words tab, and check that the numbers match what you saw locally.

Rolling back means restoring the previous snapshot file, so keep the last few.

## Proving the live site's database role is safe (before the first deploy, and after any change)

`cd backend && npm run smoke:public` connects as the restricted role, starts the public-only app, requests every public route with real ids and attempts to read lyrics, transcripts, your note columns and visitor emails. It also checks that the suggestions route does not exist on the public app when suggestions are off, and that the live role can add to the suggestions box and count it but cannot read, change or delete a suggestion. Every line must say `PASS`. It needs `WEB_DB_USER` and `WEB_DB_PASSWORD` in `backend/.env` (the role is created once on your local database from `node scripts/webRoleSql.js`).

## Visitor suggestions (built 2026-12-16)

Visitors can send a new song, a broken link, a correction about a song or an artist, or a note about whether a band is vegan. They are protected by an invisible trap field, a signed form token, Cloudflare Turnstile and daily limits, and nothing about the sender (no email, name or address) is stored.

- **Where they wait.** On the live site, in one table (`visitor_suggestions`) that the live site can only add to: it cannot read, change or delete them. They stay there until you pull them.
- **Pulling them.** `node scripts/pullSuggestions.js --dry-run` shows what would happen; without `--dry-run` it brings them to your computer (new songs go to Inbox, everything else to the Reports queue in the admin) and only then deletes them from the live site. Running it again is safe.
- **You cannot publish without pulling.** Step 2 of the routine (`publishGate.js`) does the pull and the snapshot command refuses without it, and the dump never includes the suggestions box. Two limits: pushing code is not gated (suggestions are not touched by a code deploy), and deleting the whole hosted database by hand would still delete the waiting suggestions.
- **Nothing a visitor writes changes the catalogue.** In Reports you read it, check it on the song or artist page and make any change yourself; Done and Dismiss only mark the report.

### The hosting-day steps (yours; do them in this order)

1. **Cloudflare Turnstile.** Create a free Cloudflare account, open Turnstile, add a widget for the live site's address (managed mode) and copy its **Site Key** and **Secret Key**. Keep the Secret Key out of git and out of chat.
2. **Create the suggestions box on the hosted database.** From the `backend` folder run `psql <hosted connection> -f database/migrations/034_visitor_suggestions.sql`. (Run it only on the hosted database; migration 035 is for your computer only.)
3. **Create the pull role.** Run `node scripts/pullRoleSql.js > pull_role.sql`, then `psql <hosted connection> -v pull_password=<a password you choose> -f pull_role.sql`. Expected: it finishes with no error.
4. **Re-run the live role SQL** on the hosted database so the live role can add to the box: `node scripts/webRoleSql.js > web_role.sql` then `psql <hosted connection> -v web_password=<the live role's password> -f web_role.sql`.
5. **Tell your own computer how to reach the pull role.** In `backend/.env` set `SUGGESTIONS_PULL_DB_HOST`, `SUGGESTIONS_PULL_DB_PORT`, `SUGGESTIONS_PULL_DB_NAME`, `SUGGESTIONS_PULL_DB_USER=vegan_playlist_pull` and `SUGGESTIONS_PULL_DB_PASSWORD` (the password from step 3). Leave `SUGGESTIONS_PULL_DB_SSL` unset so the connection is verified. Then run `node scripts/pullSuggestions.js --dry-run`. Expected: `DRY RUN - nothing changed` and counts (zero at first).
6. **Set the host's settings** (see below): `SUGGESTIONS_ENABLED=true`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET`, `SUGGESTIONS_SIGNING_SECRET` (a long random string, 32+ characters) (the server already allows Cloudflare's Turnstile hosts when suggestions are on).
7. **Check it.** Run `SNAPSHOT_DB_URL=<hosted connection string> node scripts/verifySnapshot.js`; it must end with `clean` and not mention the suggestions box or the pull role. Then send yourself one suggestion from the live site and pull it.

## Settings for the hosted server (Render)

The Blueprint `render.yaml` holds the non-secret settings; everything else is set in the Render dashboard (the web service's **Environment** tab) so a Blueprint sync never overwrites it.

**In `render.yaml`:** `NODE_VERSION=22`, `HOST=0.0.0.0`, `SERVE_FRONTEND=true` (the server serves the built website itself), `TRUST_PROXY=2`, `DB_SSL=private` (encrypted, but without certificate checking, for Render's private database address), `DB_STATEMENT_TIMEOUT_MS=15000`, `DB_USER=vegan_playlist_web`, and `DB_HOST` / `DB_PORT` / `DB_NAME` read from the database. Health check `/api/test`; auto-deploy on every commit to `main`; both services in Singapore.

**Dashboard only (never in git):**
- `DB_PASSWORD`: the password you chose for `vegan_playlist_web`.
- `ENABLE_ADMIN` is **not** set (the admin must stay off).
- `SUGGESTIONS_ENABLED=true` with `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET` and `SUGGESTIONS_SIGNING_SECRET` once suggestions are opened (the server refuses to start with it on and any of them missing). The Content-Security-Policy already allows Cloudflare's Turnstile hosts when suggestions are on.
- `CORS_ALLOWED_ORIGINS`: not needed (the site and the API share one address).
- The cost guards (next section).

**Content-Security-Policy and the Referrer-Policy** are built into the server (`backend/middleware/csp.js`, helmet in `app.js`), so no host setting is needed. Cover art is allowed from `i.scdn.co` (Spotify) plus `*.bcbits.com` (Bandcamp), `yt3.googleusercontent.com` and `encrypted-tbn0.gstatic.com`, the hosts the live catalogue's art actually uses on 2026-12-23. **When new songs bring art from a new host, the images will not show:** find the hosts with a read-only query of the distinct hosts in `albums.images` for live songs, and add them to `csp.js`. The Referrer-Policy is `strict-origin-when-cross-origin` because the default `no-referrer` makes YouTube's embedded player refuse to play (error 153).

**Cost and size notes.** Render's web service is about US$7 and its database about US$6 a month (US$0 Hobby workspace), plus a domain of about US$10 a year. Outbound traffic over 5 GB a month is charged at US$0.15 per GB and Render has no spending cap, which is what the guards below are for.

## Cost guards: switches and rollback

Each guard is a dashboard switch (web service > Environment; changing one restarts the service). None is in `render.yaml`. A guard that is off changes nothing for a visitor.

| Guard | Switch (default) | What a visitor sees when it acts | How to see it working | Rollback |
|---|---|---|---|---|
| Heavy-payload limit: 20 requests a minute per address across the six heavy payloads (Explore map, Data, Words, World, playlist export, stories) | `HEAVY_LIMIT_PER_MIN` (20; `0` = off; always off on your own PC, where the admin is on) | That page shows its usual "could not be loaded, try again" text for the rest of the minute. Normal browsing never reaches it (each heavy payload is loaded about once per five minutes per browser tab session), but a classroom or office sharing one address can. | A tester repeating one heavy address gets HTTP 429 on the 21st request. There is no log line; raise the number if a real visitor reports it. | Set `0`, or a higher number |
| Daily bandwidth budget: adds up the bytes the server sends each UTC day | `BANDWIDTH_BUDGET_MB` (unset = off) and `BANDWIDTH_BUDGET_MODE` (`log`; `enforce` only when spelled exactly) | Nothing until the day's total passes the limit. Then, in `enforce` mode only, a page load shows "The Vegan Playlist is resting. It is very busy today. Please try again in a few hours." (HTTP 503) and an already-open page's data requests fail to that page's normal error text, until the next UTC midnight. `/api/test` (the health check) keeps answering. | Render logs: `bandwidth budget: 50% / 80% / 100% of today's allowance used` (percentages only; in `log` mode the 100% line says it would refuse). Also Render's bandwidth chart. | Unset `BANDWIDTH_BUDGET_MB`, or set the mode to `log`. A restart also resets the day's count. |
| Cloudflare caching in front (needs the domain) | `CDN_CACHE=true` plus a Cloudflare Cache Rule and the proxy (orange cloud) toggle | Usually faster. The heavy payloads and site text can be up to 5 minutes old, so an edit to site text or an About page can take that long to appear. | Cloudflare dashboard > Analytics: the cached-bandwidth percentage (aim for over about 70%) | Remove or unset `CDN_CACHE`, switch the Cloudflare proxy to DNS-only (grey cloud) and/or delete the Cache Rule |
| Cloudflare rate rule: the free plan's one rule on `/api/` paths, generous, for abusers only | Cloudflare dashboard > Security | An abuser sees Cloudflare's own plain block page, not the site's. | Cloudflare > Security events | Delete the rule |

Notes: the budget counts the compressed bytes the server sends and keeps its count in memory (one instance only; a restart resets it). Render puts Cloudflare and its own router in front of the server, so it needs `TRUST_PROXY=2` (checked 2026-12-24 on both web addresses: with 1 the limits counted a relay, so visitors shared them; with 2 the count is steady and a made-up `X-Forwarded-For` header is ignored). Turning on your own Cloudflare proxy adds a relay: check again (it may need 3), and a higher number is safe only while the `onrender.com` address is closed or unused, because a request sent straight to it with a made-up header would dodge the per-address limits. Everyone behind one shared address (a school, an office, a phone network) shares the heavy limit of 20 a minute.

**Monthly routine (first of the month).** Read Render's outbound-bandwidth figure and Cloudflare's cached-bandwidth percentage, write both (and the invoice total) in `docs/PROJECT_STATE.md`, and if cached bandwidth is under about 70% look at which paths the Cache Rule misses. If the budget tripped on an ordinary day, raise it rather than turning it off.

**Also monthly: check Google still reads the sitemap.** In your web browser, open <https://search.google.com/search-console>, pick `veganplaylist.org` at the top left, and click **Sitemaps** in the left menu. The status should read "Success", and the number of pages found should grow as you publish songs (the sitemap listed 2,057 on 2026-12-26). The site builds the sitemap itself, so you never need to submit it again. If the status reads anything else for more than a day or two, tell Claude.

## Moving to a custom domain

No code change. In Render, open the web service > Settings > Custom Domains, add the domain, and create the DNS record Render shows at the registrar (or at Cloudflare once the domain is moved there). Render issues the certificate. The Content-Security-Policy uses `'self'`, so it follows the new address. Turn the Cloudflare proxy and the `CDN_CACHE` guard on only after the domain works, and check `TRUST_PROXY` as described above.
