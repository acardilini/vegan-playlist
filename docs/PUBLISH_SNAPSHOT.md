# Publishing the live site: the snapshot routine

_Written 2026-12-06 (security hardening, Part C). Plain language, for the curator. Hosting itself (which service, the deploy pipeline) is Phase 5.2 and is not decided yet; this document is the part that does not depend on that choice._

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
3. **Make the snapshot file.** From the `backend` folder run `node scripts/snapshotCommand.js vegan_playlist postgres snapshot.dump`. It prints one `pg_dump` command (it does not run it, and it contains no password). Copy it into your terminal and run it; `pg_dump` will ask for your database password. The command skips the rows of every private table, and leaves the live site's suggestions box out altogether so a restore cannot wipe suggestions that arrived since the gate.
4. **Load it into the hosted database.** Using the hosting service's restore instructions, restore `snapshot.dump` into the hosted database (the exact method is chosen in Phase 5.2). **Every time, straight after the restore**, run the role SQL against the hosted database (`node scripts/webRoleSql.js`, run with `psql` and the password you chose for the live site's role; it is safe to run again). The dump carries no permissions (`--no-privileges`), so a restore leaves the role without its grants until you do.
5. **Check it.** Run `SNAPSHOT_DB_URL=<the hosted database's connection string> node scripts/verifySnapshot.js` from the `backend` folder. It prints how many songs of each status the copy holds (check that against what you expect) and must end with `clean`. It fails if a private table holds rows, if the live site's role does not exist, or if the role can touch a private table or read one of your note columns (a restore that was not followed by the role SQL, or an over-granted role). It also checks the suggestions box is still there, that the live role can add to it but not read, change or delete from it, and that the pull role can reach only that box.
6. **Deploy the code** if the website's code or written content changed (push to git; the host builds and deploys).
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
6. **Set the host's settings** (see below): `SUGGESTIONS_ENABLED=true`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET`, `SUGGESTIONS_SIGNING_SECRET` (a long random string, 32+ characters), and add `https://challenges.cloudflare.com` to the Content-Security-Policy for both scripts and frames.
7. **Check it.** Run `SNAPSHOT_DB_URL=<hosted connection string> node scripts/verifySnapshot.js`; it must end with `clean` and not mention the suggestions box or the pull role. Then send yourself one suggestion from the live site and pull it.

## Settings for the hosted server (Phase 5.2)

These are set on the host, not in git. Nothing here needs doing yet.

- `ENABLE_ADMIN` is **not** set (the admin must stay off). `SUGGESTIONS_ENABLED=true` with `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET` and `SUGGESTIONS_SIGNING_SECRET` once suggestions are opened (the server refuses to start with it on and any of them missing). `HOST=0.0.0.0` so the host can reach it.
- `DB_USER` / `DB_PASSWORD`: the restricted role (`vegan_playlist_web`) and the password you chose for it. `DB_SSL=true` and `DB_STATEMENT_TIMEOUT_MS=15000`.
- `CORS_ALLOWED_ORIGINS`: only if the website and the API are on different addresses. `TRUST_PROXY`: set to the number of proxies in front of the server so the rate limits see each visitor's real address.
- A Content-Security-Policy on the static host, allowing `i.scdn.co` (cover art), `img.youtube.com` and `www.youtube.com` (video), and the Google Fonts hosts (confirm against `frontend/index.html` when building the pipeline).
- The hosting platform, the database service and how a snapshot is loaded are Phase 5.2 decisions. With your no-paid-services rule, check each free tier's database size and sleep limits first.
