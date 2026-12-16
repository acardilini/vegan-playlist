# Public suggestions: design

Date 2026-12-16. Pre-freeze item (ii) (see `docs/PROJECT_STATE.md`, "Pre-freeze work"). Builds on the 2026-12-06 decisions (Decision Log: "Live-site model and submissions"): the hosted site is a read-only snapshot, and visitor suggestions come later as one general system with an insert-only hosted role and a local pull as the screening step.

## Why

Visitors will notice what the curator cannot: a missing song, a dead link, a wrong detail, a band whose vegan stance is described wrongly. The curator wants those arriving in the local Inbox, without opening the live site to abuse. **Security and spam resistance come first**: every byte a visitor sends is hostile until proven otherwise, and the site must stay usable by one curator who reviews suggestions by hand.

## Goals

- A public **Suggest** page and a "Suggest a correction" link on every song and artist page, in five kinds: **New song, Broken link, Song details are wrong, Artist details are wrong, Artist's vegan stance** (curator: new songs, broken links and incorrect details such as "band is vegan or not" matter most; the full set in the first version).
- Suggestions reach the curator's local **Inbox** only through a **pull** the curator runs on their PC; the hosted site can add rows and nothing else.
- Bot and spam resistance in layers (below), with Cloudflare Turnstile as the bot check (curator's choice).
- **The curator cannot publish a snapshot without first pulling** the waiting suggestions (two locks, below).
- Nothing personal is stored.

## Non-goals

- No Apply buttons: a suggestion never changes the catalogue by a click. The Inbox shows it beside what the site says now and **links into the song or artist page**, where the curator edits through the existing writers (curator decision 2026-12-16).
- No accounts, no replying to a submitter, no voting, no public list of suggestions, no email or name collected.
- No automatic acceptance or rejection, no model reading a suggestion.
- Not built here: Render hosting itself (Phase 5.2), the artist/geography lenses.

## Anti-goals (a failure even if it technically works)

- Any path where visitor text changes the catalogue, reaches a model, is rendered as HTML, or is fetched by a server.
- A suggestion lost because a snapshot was restored over it.
- The curator's Inbox flooded by bot rows.
- A hosted credential that can read, change or delete suggestions, or touch anything but add one row.

## Approaches considered

For how a suggestion travels from the live site to the curator's PC (the curator chose 1):

1. **Same hosted database, a table the snapshot never touches (chosen).** The dump excludes the table entirely, so a restore cannot wipe it; the live role may only insert (and count); a local script pulls and clears. Cheapest, one database.
2. A separate suggestions database on the host. Strongest isolation, about a second paid database and a second set of credentials. The code reads its connection from a setting, so moving to this later is a hosting change, not a rewrite.
3. A free form service (Google Forms and similar). Smallest attack surface but loses our bot controls, the live "already in the catalogue" feedback and the site's look, puts submitter data with a third party, and needs a manual import. Rejected.

For the bot check: **Cloudflare Turnstile (chosen)** over a self-hosted proof-of-work check (Altcha): stronger against a determined bot and free; it costs a free Cloudflare account and one Cloudflare script on the Suggest page only. The other layers do not depend on it.

## Design

### Storage

- **Hosted table `visitor_suggestions`** (created once on the hosted database by the curator running a SQL file; also present locally so the code and tests run): `id`, `kind` (CHECK one of the five), `song_id` and `artist_id` (plain integers, **no foreign keys**: the snapshot restore drops and recreates `songs` and `artists`, and an FK would fail it), `title`, `artist_name`, `album`, `release_year`, `field` (an allow-listed choice per kind), `link` and `evidence_url` (http(s) only), `note` (at most 500 characters), `created_at`. No IP address, no email, no name, no user agent.
- **Boundary:** the table is added to `dataBoundary.js` `INSERT_ONLY` (and PRIVATE, so `test/dataBoundary.test.js` keeps passing). `scripts/webRoleSql.js` gives the live role `INSERT` on it and `SELECT (id)` only (enough to count rows for the caps, not to read one). It gets nothing else.
- **A second hosted role `vegan_playlist_pull`** (curator creates it and chooses its password; never typed to the assistant): `SELECT` and `DELETE` on this one table, nothing else. Its credentials live only in the curator's `backend/.env` (`SUGGESTIONS_PULL_DB_*`), never on the host.
- **Local tables:** a new-song suggestion lands in the existing **`song_submissions`** (so the Inbox and its Add to pending bridge work unchanged); the other four kinds land in a new private local table `suggestion_reports` (`hosted_id` unique, `kind`, target ids, `field`, `note`, `link`, `evidence_url`, `status` pending|done|dismissed, `created_at`, `pulled_at`). `suggestion_reports` is in `PRIVATE_TABLES` (structure only in a snapshot).

### The public route and its defences

`POST /api/suggestions` (new router, mounted only when the host sets `SUGGESTIONS_ENABLED` to exactly `true`; the existing local-only `/api/submissions/submit`, its form and limiter are replaced by this and removed), `GET /api/suggestions/status` (`{enabled, siteKey}`; the Turnstile site key is public) and `GET /api/suggestions/start` (issues a form token). Layers, in the order they run, each failing closed:

1. **Body and shape:** 100 KB cap (already global), a strict per-kind validator in `utils/suggestionInput.js`: unknown fields ignored, every value a string of bounded length, control characters stripped, `kind`, `field` and any choice checked against allow-lists, `song_id` / `artist_id` digits only and checked to exist and be live (through `liveSongs`-style reads), links `isSafeHttpUrl` (http(s), at most 300 characters), a vegan-stance suggestion **requires** an evidence link.
2. **Honeypot:** a hidden field a person never fills. A filled one gets a normal-looking success reply and **no row** (so the bot learns nothing).
3. **Minimum fill time:** `GET /start` returns a signed token (HMAC with `SUGGESTIONS_SIGNING_SECRET`, stateless, like the admin cookie); a submit older than 2 hours, younger than 4 seconds or with a bad signature is refused.
4. **Turnstile:** the token is verified server-side with Cloudflare's siteverify (`fetch` injected so tests never touch the network; a 5-second timeout; **if Cloudflare cannot be reached the suggestion is refused with a try-again message**, never let through; the secret key is never logged or echoed).
5. **Limits:** per-address `express-rate-limit` (5 per hour, the existing `submit` limiter), a **daily cap for everyone** (200 a day) and a **cap on waiting rows** (500, counted with the `SELECT (id)` grant); over a cap the route answers 503 "Suggestions are paused, please try again later" and stores nothing. The numbers are constants the curator can change.
6. **Insert only:** one parameterised `INSERT` and nothing else. The reply is a fixed `{ok: true}`: no id, no echo of the input, no hint whether anything was filtered.

Errors go through the shared `errorHandler` (no message, stack or SQL leaves the server); the route never returns `error.message`.

### Handling a suggestion as data, everywhere

Visitor text is **plain text only**: shown as React text (never HTML), a link is shown only if `isSafeHttpUrl` passes and opens with `rel="noopener noreferrer nofollow"`; **no server ever fetches a visitor's link**; none of it reaches a model (carries the 2026-12-06 prompt-injection rule). The pull script and the Inbox re-validate every row with the same validators, and a malformed row is dropped and counted, not imported.

### The pull and the two publish locks

- **`scripts/pullSuggestions.js`** (run on the curator's PC): connects with the pull role over verified TLS, reads the waiting rows in one transaction, **imports them locally first** (new songs into `song_submissions`, the rest into `suggestion_reports`, skipping any `hosted_id` already imported, so a crash or a second run never duplicates), commits, **only then deletes those hosted rows by id**. Prints counts by kind and how many were dropped as malformed. `--dry-run` reads and reports without writing.
- **Lock 1: the dump excludes the table entirely.** `scripts/snapshotCommand.js` adds `--exclude-table=visitor_suggestions` (not `--exclude-table-data`, which still dumps the structure and a restore with `--clean` would then drop and recreate the table, wiping its rows). A restore replaces only what is in the dump, so it cannot touch the waiting suggestions.
- **Lock 2: a publish gate.** `scripts/publishGate.js` runs the pull, then checks the hosted table holds **zero** rows; if the host is unreachable, a credential is missing or any row remains, it **fails with the reason** (fail closed). Only on success does it write a short-lived stamp (`backend/.publish-clear.json`, gitignored, valid 60 minutes). **`snapshotCommand.js` refuses to print the dump command without a fresh stamp**, and says to run the gate. After a restore `verifySnapshot.js` also checks that the table still exists, that the live role can insert and count and **cannot read, update or delete** a row, and that the pull role can reach only this table.
- Code-only deploys (git push) do not touch the database, so they are not gated (the curator may ask for a reminder later). Deleting the whole hosted database by hand is the one thing neither lock can prevent; `docs/PUBLISH_SNAPSHOT.md` says so in one line and the routine starts with the gate.

### The curator's Inbox

The existing Inbox keeps new songs unchanged. A new **Reports** view (a second tab in the Inbox, with its count on the rail and the Dashboard) lists the other four kinds oldest first. A row shows: a kind pill, the target as a **link into the song or artist page** (`/admin/song/:id`, `/admin/artist/:id`), **what the site says now** for the named field (read server-side from an allow-listed column, never free text from the visitor), the visitor's note and evidence link as plain text, and two buttons: **Done** and **Dismiss**. Done and Dismiss change only the row's `status`. Nothing writes to `songs` or `artists` from here. Back from the song or artist page returns to the Reports tab (the `backTo` state added in the country review work).

### The visitor's pages (phone-first)

- `/suggest`: a kind picker, then only the fields that kind needs (a song or artist the visitor came from is shown by name, not as an id they can edit), the Turnstile widget, **Send**. One quiet confirmation: "Thanks, we'll take a look." (the page never says whether anything was accepted). The Turnstile script (`challenges.cloudflare.com`) loads **only on this page**.
- A small "Suggest a correction" link on the song page and the artist page opens `/suggest` with the kind and target pre-filled (Broken link and Song details from a song page; Artist details and Vegan stance from an artist page).
- When `SUGGESTIONS_ENABLED` is not on (any local run, any host that has not switched it on) the nav link and links are hidden and `/suggest` says it is not open yet, as `/submit` does today.
- Phone-first: single column below 560 px, large tap targets, no sideways scroll; every control has a label; the widget has an accessible fallback message.

### Hosted settings and curator-only steps (for `docs/PUBLISH_SNAPSHOT.md`, done at hosting time)

Env on the host: `SUGGESTIONS_ENABLED=true`, `TURNSTILE_SECRET`, `TURNSTILE_SITE_KEY`, `SUGGESTIONS_SIGNING_SECRET`; the CSP (hosting plan Task 3) gains `https://challenges.cloudflare.com` for scripts and frames. The curator: (1) creates a free Cloudflare account and a Turnstile widget for the site address (a site key and a secret key), (2) runs the table SQL and creates the pull role on the hosted database, choosing its password, (3) re-runs the live-role SQL, (4) puts `SUGGESTIONS_PULL_DB_*` in their own `backend/.env`, (5) sets the host variables. Detailed numbered steps are written in the plan, per the curator's standing preference.

## Tests (named, not exhaustive)

Validator (every kind, every field, forged ids, control characters, overlong text, non-strings, unknown kind, evidence required for stance); route (honeypot gives success and no row, bad or old or young token refused, Turnstile failure and Turnstile unreachable both refused with no row, caps answer 503, reply carries nothing but `ok`, no `error.message` leak: the existing scan); boundary (table in `INSERT_ONLY` and PRIVATE, role SQL grants INSERT and `SELECT (id)` only); pull (idempotent, imports before it deletes, crash between the two leaves no loss and no duplicate, malformed row dropped and counted, dry run writes nothing); publish gate and `snapshotCommand` (refuses without a fresh stamp, refuses an expired one, fails closed on an unreachable host or a leftover row; the printed command contains `--exclude-table=visitor_suggestions`); verifySnapshot (flags a role that can read or delete); Inbox (Reports rows carry only allow-listed fields and a server-read current value, Done and Dismiss touch only `status`); public smoke (`npm run smoke:public`: the live role can insert and count but not read, update or delete). Frontend (node): form model per kind, pre-fill from a song or artist page, link safety. Browser check in the mock harness, phone width.

## Left to the builder

Exact column types and the allow-listed `field` choices per kind, the wording of the form and the thank-you, the Reports row layout inside the `.adm-*` standard, the cap constants, how the daily count is kept, where the form token is held in the page, and the Turnstile widget's loading and error states. Also the builder's: the sequence grant the insert needs, replacing the old `SUBMISSIONS_ENABLED` switch and its tests (`submissions*.test.js`, `useSubmissionsStatus`, the launcher) with the new `SUGGESTIONS_ENABLED` one, and updating `CLAUDE.md`.

## Delivery and size

This is a project, not a small change: a table and role, a hardened route with six layers, the pull and publish gate, an Inbox view, the public form and links, and the hosting-day documentation. The freeze is 23 December; the curator's later items (smaller backlog, Data stories, accessibility review) come after this one in their stated order. Build order if time presses: the route and storage with the layers and the pull and gate first (nothing is public without them), then the Inbox Reports view, then the public page and links.
