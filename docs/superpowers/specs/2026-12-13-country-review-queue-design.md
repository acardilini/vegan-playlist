# Country review queue: design

Date 2026-12-13. Admin only. First of the curator's pre-freeze tasks (see `docs/PROJECT_STATE.md`, "Pre-freeze work").

## Why

The Geography lens and the World map (queued after launch, may be built ahead of the data) can only show a country the curator has **confirmed** (curator decision 2026-12-13: only `artists.country` is ever public; the analysis project's proposed countries are private and unreviewed). Today 15 of 643 artists with live songs have a confirmed country; 609 more have a proposal in `artist_enrichment_proposals`. Confirming one needs the artist's page, and each country is locked behind approving that artist's MusicBrainz match first, so about 600 page visits. The curator wants a fast screen and a quick way to check an unsure band with a web search.

## Goals

- One admin screen that lists artists with live songs and no confirmed country, in tiers the curator trusts differently, and saves many countries in one click.
- A one-click web search per artist for the bands the curator is unsure about.
- Country names come from one standard list, so the later atlas can match them.
- Fits the admin UI standard (`docs/ADMIN_UI.md`): a table, narrow control columns, one flexible name column, state shown by a checkbox, no explanatory chrome.

## Non-goals

- No identity work: saving a country does NOT approve the artist's MusicBrainz match, and never writes `artists.musicbrainz_id`, the review table or the proposals table.
- No Geography lens, World map, atlas or payload field (separate queued tasks).
- No editing of an already confirmed country here (the artist workbench Basics section does that).
- No persistent "skip" and no automatic confirmation of any tier: nothing is saved without the curator ticking a row and clicking Save.
- No change to anything public. No migration.

Anti-goal: a wrong country becoming public because a proposal was trusted on a bulk click without the curator seeing it. Only the exact-match tier is ticked by default; every other tier starts unticked.

## Approaches considered

- **A. A dedicated Countries screen in the Artists area (chosen by the curator).** Tiered table, tick and save in bulk, a search link per row. Keeps country confirmation separate from identity matching.
- B. A "next artist needing a country" flow on the existing artist page. Reuses built code but is about 600 page loads and keeps the identity lock.
- C. A CSV export and import round trip. Fast to build but bypasses the admin screens and is easy to get wrong.

## Design

### Who is listed

Artists with at least one live song (`status = 'included' AND published = true`) and no stored country (`artists.country` null or blank). Sorted by number of live songs, most first, then name. A tier shows all its rows (the largest is 266), no paging.

### Tiers (computed on the server from the proposal; the screen shows tab counts)

1. **Exact** (ticked by default): proposal source MusicBrainz or Wikidata with confidence `EXACT_ID`, unless the identity is doubtful (the analysis flagged the id as wrong, `WRONG_MBID_IDENTITY_CORRECTED`, or the same id is proposed for or stored on another artist). Doubtful ones go to Likely.
2. **Likely**: any other proposal from an allow-listed source (`SOURCE_NAMES` in `artistFacts`) that is not Gemini and not a conflict: MusicBrainz or Wikidata with HIGH or MEDIUM confidence, Bandcamp, and the doubtful exact ones.
3. **Guess**: source `Gemini Web Search`.
4. **Conflict**: confidence `CONFLICT` (any source).
5. **None**: no proposed country, or one from a source not on the allow-list.

Tab order is Exact, Likely, Guess, Conflict, None. On today's data: 235 / 103 / 266 / 3 / 19 (live artists only; approximate).

### The table

Columns (rule 1-4 of the standard): tick (narrow) · Artist (flexible; links to `/admin/artist/:id`; live song count as a quiet pill) · Country (a select, about 12rem, preselected with the proposal; a proposal that is not a standard name, such as "GBR", starts blank) · Source (pill, "MusicBrainz · exact", warning style for Conflict) · Search (a small link "Search", opens a new tab). A header row of small labels, shared `.adm-*` classes, tokens only. No Skip button: leaving a row unticked is the skip, and unticked rows simply stay in the list next time.

A row can be ticked only when it has a country. In the None tier the country starts blank and picking one ticks the row. Changing the country on a ticked row keeps it ticked.

A pinned bar at the bottom: `Save 235 countries` (disabled at zero), the count in the label. After saving, the screen reports `Saved 233 countries. 2 not saved: ...` (a row that already has a country, or a name that is not on the list), and the list reloads.

### The search link

`https://www.google.com/search?q=<artist name> band country`, URL-encoded, `target="_blank"`, `rel="noopener noreferrer"`. A plain link in the curator's browser (like "Search Bandcamp"), no key, no paid service, nothing sent from the server. Pure helper `countrySearchUrl(name)`.

### Where it lives

A new rail group **Countries** in the Artists area with one item, **Review countries**, whose count is the number of artists still to review (all tiers). Selecting it (`?queue=countries`) shows the screen in place of the artist list; the tier is `?tier=exact|likely|guess|conflict|none` (invalid falls back to exact). Same layout as the other rail items.

### Server

All code that reads `artist_enrichment_proposals` stays in `services/artistEnrichment.js` (test-enforced); routes only call it.

- `artistEnrichment.countryQueue(db, { tier })` -> `{ counts: { exact, likely, guess, conflict, none }, tier, rows: [{ id, name, live_songs, proposed, source, confidence, flagged }], countries }` where `countries` is the standard list for the select. Rows carry only those fields (no evidence, no other proposal column).
- `artistEnrichment.saveCountries(db, items)` where each item is `{ artistId, country? }`, at most 300 (`BAD_INPUT` above). For each item, best effort and independent: re-read the artist (still no country, has live songs) and its proposal; the country is the item's `country` if given, else the proposal's; it must be a name on the standard list; the source saved is the proposal's source when the country equals the proposal, else `Added by curator`; write through `artistFacts.saveFacts` (the single writer). Returns `{ saved, skipped: [{ artistId, reason }] }`, reasons `has_country`, `not_live`, `bad_name`, `no_country`. A client can never name a source.
- The standard list is the English region names from `Intl.DisplayNames` (the same source the MusicBrainz parse uses), as a small `utils/countryNames.js` (sorted names, `isCountryName`).
- Routes in `routes/admin.js`, behind the existing admin guard: `GET /api/admin/countries?tier=` and `POST /api/admin/countries/save`.

### Frontend

`components/admin/CountriesReview.jsx` (the screen), pure `utils/countryReviewModel.js` (initial ticks per tier, the save payload, the saved/skipped message, `countrySearchUrl`), a Countries group in `ArtistsArea.jsx` (the count loads with the other rail counts). Styles: reuse `.adm-*` and the existing toolbar/tab classes; add only what is missing, tokens only.

## Left to the builder

Exact SQL for the "doubtful identity" test (reuse the existing wrong-id and shared-id fragments), tab styling, the exact wording of the skipped-reasons message, how the select handles a long list on a phone (this is an admin screen; phone use is not a goal).

## Tests

Backend (`test/countryReview.test.js`, sentinel `ZZZCTR`): each tier classification, doubtful exact goes to Likely, only live artists without a country are listed, rows carry exactly the listed fields, saving writes `country` and the right source (proposal's own, or `Added by curator` for a changed value), a name off the list is skipped, an artist that already has a country is skipped, a non-live artist is skipped, more than 300 items is `BAD_INPUT`, a client-supplied source is ignored, saving writes nothing to `artists.musicbrainz_id` or to the review and proposals tables, the routes need the admin guard, the privacy scan still passes. Frontend (node): tick defaults per tier, payload, message, search URL encoding, an unlisted proposal starts blank. Browser check on the live data without saving real countries unless the curator chooses to.

## Known loose end

One stored country is the non-standard "USA" (typed by hand earlier). It is not listed here (it has a country), so it will be fixed in the artist workbench or by the atlas task.
