# Simpler browse filters and a snapshot admin dashboard

Date: 2026-12-09. Size: small-to-medium (two screens, one small backend addition). Mockups the curator approved: `.superpowers/brainstorm/1465-1796808542/content/filters-and-dashboard.html` (gitignored).

## Intent

The song page and admin pages were recently simplified. Two screens are still busy:

1. **The public browse filter sidebar.** About 27 collapse toggles, explanatory paragraphs under section headings, two group labels ("Lyrics & sound", "Availability") that add a level without adding meaning, and lyric headings that can be mistaken for sound ones ("Tone" next to "Mood").
2. **The admin dashboard.** A flat grid of 20 queue tiles, health as a single sentence in the middle, and two tool cards written as prose. The curator skips it, except to read the Spotify check. They want a meaningful snapshot of every area of the database, then one click into the tool they use next (for example checking lyrics).

## Goals

- Sidebar reads at a glance: fewer levels, no always-on prose, meaning available on hover.
- Lyric and sound filters are distinguishable by name alone.
- Dashboard answers "how is the database doing?" per area (songs, artists, leads, playlists, data quality) and puts the Spotify check first.

## Non-goals / anti-goals

- No new filters, no change to filter logic, URL params or chip behaviour.
- No new admin features. The dashboard only reads numbers that already exist, plus links.
- No "i" icons and no always-on definition text (the curator rejected both before). Hover only.
- Do not make the dashboard slower to open than it is now. Anything expensive stays off it.

## Constraints

- Follow `docs/ADMIN_UI.md` (tables and dense rows, tokens only, no raw colours) and the YAGNI rule in `CLAUDE.md`.
- Hover text is codebook wording, never lyric text. `lyrics_privacy.test.js` and `publicInput.test.js` must still pass.
- The public facet endpoint is public: only codebook definitions are added to it.
- `FilterSection`/`ScalarFacetGroups`/`InfoTip` are shared (About > Reference also uses `FilterSection`); keep them generic.

## Approaches

**Hover text for individual terms.**
- (a) Fetch the About codebook in the sidebar. Rejected: a second request and a second source for the same words.
- (b) **Add `definition` to each option in `browse-facets`.** Picked. The server already has it (`codebook.codeDefinition`, taxonomy definitions, the acoustic listener description), one source, one request. Group headings already carry `description`.
- (c) Group headings only. Rejected: the curator wants hover on all filter options.

**Dashboard data.**
- (a) Keep the dashboard's current pattern of several `adminFetch` calls. Fine for the existing ones, but artists, enrichment, playlists and data-quality add more.
- (b) **One new read-only route, `GET /api/admin/curation/overview`, that gathers the dashboard's counts in one round trip.** Picked, reusing the existing count functions (`curation.counts`, `artists.counts`, `artistEnrichment.counts`, `leads` counts, `platformLinks.counts`) and one cheap playlist count. The Spotify check keeps using `/api/admin/spotify/compare` (it is slow and cached separately), so the rest of the page renders without waiting for it.
- (c) Compute everything in the browser from the existing routes. Rejected: more calls, and the logic of "which queue counts matter" would sit in the frontend.

## Design

### Browse filters (frontend, plus the facet payload and one constant)

- Remove all four `note` props in `SearchAndFilter.jsx`; their content moves to hover (parent genre: "Selects everything inside it"; Length buckets: the under-2-minutes / over-4 explanation on the pills).
- Delete the two `sidebar-group-label` paragraphs.
- Year and Length render always open, with no collapse header and no note.
- Order: Genre · Year/Length · Themes · The lyrics · Sound · Show only · Language.
- "Available on" and "Analysis" merge into one **Show only** section with three checkboxes (On Spotify, Has YouTube, Has song analysis). Language stays its own section. Filter keys and URL params are unchanged.
- Rename at the single source `metadataCodebook.js` / `acousticCodebook.js` `HEADINGS`: Lyric metadata → **The lyrics** (section title in the sidebar and on the Reference page), Tone → **Attitude**, Clarity → **How direct**, Focus → **How central**, Mood → **Musical mood**. Because the song page, Reference page and sidebar all read this one `heading`, the rename is consistent everywhere. Point of view, Speaking to, Emotions are unchanged.
- `ScalarFacetGroups`, `ThemeFacetTree` and the genre tree wrap each group heading and each option label in `InfoTip` (existing component, no icon). Options get `definition` from the facets payload; headings use `description`.
- Mobile drawer has no hover, so it shows no descriptions; the About pages still do.

### Admin dashboard

- Replace the flat tile grid with, top to bottom: title + **+ Add a song**; **Spotify check** bar (connected state, counts that need action, Refresh, Pull, Push, keeping the existing confirm-before-push list); a row of five area cards; "Jump back in"; recent activity.
- **Area cards** (each: a headline figure, three or four rows that link to the matching queue, and an Open link):
  - Songs: total and live; To be processed, Needs lyrics, To finalise, Inbox.
  - Artists: total; Needs identity, Needs catalogue check, Enrichment to review, Needs bio.
  - Leads: to look into; checked, dismissed.
  - Playlists: count; featured songs, empty playlists.
  - Data quality: OK or needs-work indicator; duplicate groups, Spotify issues, junk lyrics, broken video.
- Zero-count rows are hidden and folded into a muted "n clear" line so work stands out.
- **Jump back in**: shortcut tiles into the tools used after a check (lyrics, enrichment review, videos), and the Platform links card reduced to one line with Find links.
- `SpotifySyncCard` and `PlatformLinksCard` are shortened to match, keeping their behaviour (busy lock, push confirm, run polling).
- New rules go through `admin.css` using the shared `.adm-*` classes and tokens; the old `.dash-tile*` classes are removed when unused.

## Calls I made (change any of them)

1. Rename the headings at the source, so the song page and Reference page change too, rather than only the sidebar. One field, one name.
2. Merge "Available on" + "Analysis" into "Show only"; keep Language separate.
3. Dashboard area cards' contents (listed above) are my guess at what is useful. The Playlists card is the thinnest.
4. Data quality card shows only counts the server can get cheaply. If duplicate groups or Spotify issues turn out to need the full duplicate scan or a Spotify call, that row is dropped from the dashboard and stays one click away in Data quality rather than slowing the page.
5. New route `curation/overview` rather than more client-side calls.

## Left to the builder

Exact copy of hover text for Length and parent genres; CSS details; whether the overview route lives in `routes/admin.js` or a small `services/overview.js` (prefer the service, per the existing pattern); tests: a node:test for the overview shape and a check that facet options carry `definition` and that hidden codes still do not appear.

## Smoke test

Backend + frontend running: open Browse and confirm the sidebar matches the mockup, hover a term and a heading, apply a filter and check the URL and chip are unchanged; open `/about/reference` for the renamed headings; open `/admin`, confirm the Spotify check, each area card's links land on the right queue, and the page loads without waiting on the Spotify read.
