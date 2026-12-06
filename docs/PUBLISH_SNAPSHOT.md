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

1. **Finish and check locally.** Use the site on `localhost` as normal. If you changed codebooks or ran the analysis pipeline, check Explore and a few song pages.
2. **Make the snapshot file.** From the `backend` folder run `node scripts/snapshotCommand.js vegan_playlist postgres snapshot.dump`. It prints one `pg_dump` command (it does not run it, and it contains no password). Copy it into your terminal and run it; `pg_dump` will ask for your database password. The command skips the rows of every private table.
3. **Load it into the hosted database.** Using the hosting service's restore instructions, restore `snapshot.dump` into the hosted database (the exact method is chosen in Phase 5.2). **Every time, straight after the restore**, run the role SQL against the hosted database (`node scripts/webRoleSql.js`, run with `psql` and the password you chose for the live site's role; it is safe to run again). The dump carries no permissions (`--no-privileges`), so a restore leaves the role without its grants until you do.
4. **Check it.** Run `SNAPSHOT_DB_URL=<the hosted database's connection string> node scripts/verifySnapshot.js` from the `backend` folder. It prints how many songs of each status the copy holds (check that against what you expect) and must end with `clean`. It fails if a private table holds rows, if the live site's role does not exist, or if the role can touch a private table or read one of your note columns (a restore that was not followed by the role SQL, or an over-granted role).
5. **Deploy the code** if the website's code or written content changed (push to git; the host builds and deploys).
6. **Look at the live site.** Open a song page, an artist page, Explore, the Words tab, and check that the numbers match what you saw locally.

Rolling back means restoring the previous snapshot file, so keep the last few.

## Proving the live site's database role is safe (before the first deploy, and after any change)

`cd backend && npm run smoke:public` connects as the restricted role, starts the public-only app, requests every public route with real ids and attempts to read lyrics, transcripts, your note columns and visitor emails. It also checks that the submit route does not exist on the public app. Every line must say `PASS`. It needs `WEB_DB_USER` and `WEB_DB_PASSWORD` in `backend/.env` (the role is created once on your local database from `node scripts/webRoleSql.js`).

## Decided: the first launch is read-only

Decided 2026-12-06: the live site launches without visitor suggestions. Visitor suggestions are switched off on the hosted site: the server turns the submit route on only when `SUBMISSIONS_ENABLED` is exactly `true` (your launcher sets it for the local site; the host never does), the page hides the Submit Song link and shows "not open yet" on `/submit`, and the live database role has no access to the suggestions inbox at all. The live database receives nothing from visitors and there is nothing to bring back down. Suggestions (new songs, corrections, artist details) are a separate, later project with its own design; the rules already agreed are in the Decision Log in `PROJECT_STATE.md`.

## Settings for the hosted server (Phase 5.2)

These are set on the host, not in git. Nothing here needs doing yet.

- `ENABLE_ADMIN` and `SUBMISSIONS_ENABLED` are **not** set (the admin and the Submit route must stay off). `HOST=0.0.0.0` so the host can reach it.
- `DB_USER` / `DB_PASSWORD`: the restricted role (`vegan_playlist_web`) and the password you chose for it. `DB_SSL=true` and `DB_STATEMENT_TIMEOUT_MS=15000`.
- `CORS_ALLOWED_ORIGINS`: only if the website and the API are on different addresses. `TRUST_PROXY`: set to the number of proxies in front of the server so the rate limits see each visitor's real address.
- A Content-Security-Policy on the static host, allowing `i.scdn.co` (cover art), `img.youtube.com` and `www.youtube.com` (video), and the Google Fonts hosts (confirm against `frontend/index.html` when building the pipeline).
- The hosting platform, the database service and how a snapshot is loaded are Phase 5.2 decisions. With your no-paid-services rule, check each free tier's database size and sleep limits first.
