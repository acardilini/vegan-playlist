# Last items before Render hosting: design

Date: 2026-12-20. Status: approved by the curator in chat the same day ("Approved, write the design doc and plan").
Plan: `docs/superpowers/plans/2026-12-20-last-items.md`.

## Intent and why

The site's features are built and the public freeze is 23 December 2026. Before the site is hosted (Phase 5.2) and launched
(Session 5.3), the curator wants three things in better shape: the **data** a visitor meets (countries, languages, artist
pages, listen links, lyrics), the **words** on the site (a human read of all general copy), and a handful of **small
changes and tidy-ups**. The aim is that the first public snapshot of the database and the first public read of the site
are both ones the curator is happy to stand behind.

## Facts that shaped the design (live database, 2026-12-20)

- 1,347 live songs, 643 artists with a live song.
- **Countries:** 378 artists with live songs have none (92 "likely" covering 140 songs, 265 "guess" covering 489 songs,
  3 conflicts, 18 with no proposal). Placed on the World today: 759 songs, 265 artists. The Review countries queue exists.
- **Language:** 855 live songs have no language (63%). 552 of them already carry an analysis-detected language with HIGH
  confidence (525 are plain English); 80 have no suggestion at all. Choosing one is a per-song action in the workbench.
- **Genre:** only 136 live songs show no genre at all (the card shows the artist's genre when the song has none), and 99
  of those have an audio-inferred genre waiting in the existing Genre from audio rail. (An earlier chat figure of 546 was
  songs with no genre of their *own*; it overstated the visible gap.)
- **Artist pages:** 2 of 643 have a bio. 777 artists have staged analysis proposals. In a sample of 200, 191 have at
  least one fill-only fact available and 27 have a pre-trusted match.
- **Listen links:** 944 Apple Music links are proposed on live songs; 929 match the song's own title and first artist
  exactly, 15 differ.
- **Lyrics:** 1,014 of 1,347 (75%) live songs have real lyrics; 342 do not, and 296 of those have an AI draft transcript
  waiting. Lyrics are never public; the effect is on analysis coverage (Words, Stories), so this is curator background work.

## Goals

1. Fix the small things: Explore card order and the **Song map** name; **Suggest** links beyond the song and artist pages.
2. Give the curator a way to read every piece of public copy in one place and have the edits applied (text audit).
3. Give the curator tools to move the biggest data gaps quickly, and a way to see progress: bulk language review, bulk
   confirmation of exact Apple Music matches, a fill-safe bulk run of the artist enrichment, and a progress report.
4. Sweep the "deferred minors" once, decide each, and stop carrying them.
5. Agree a **data lock** date so the first snapshot is taken from data the curator has finished with.

## Non-goals and anti-goals

- No new public features (the freeze stands). The only public changes are the card order and name, and the Suggest links.
- **No new suggestion kind** (site feedback). It would touch the hosted table, its CHECK constraint, the validators and the
  pull; not safe this close to hosting. The Suggest links go to the existing `/suggest` page.
- **No bulk genre screen.** 99 songs is about fifteen minutes in the existing rail; a screen would be over-built.
  Genre conflicts (304) stay a per-pair human decision.
- **No bulk bios, notes or stance.** AI-written story text remains the curator's decision, one artist at a time.
- Nothing may risk the 650-song curated dataset: every bulk writer is fill-only, re-reads server-side, never overwrites a
  value the curator set, never touches a non-live song, and is single-purpose.
- No automatic lyric work. Lyrics stay in the existing draft-transcript flow.

## Approaches considered

**Data infill.** (a) Per-field scripts run by me against the database. Fast but invisible to the curator and unreviewable.
(b) One generic "bulk review" screen for every field. Over-general; each field's rules differ (languages are a choice of
source, countries a choice of name, links a confirmation). (c) **Chosen:** small purpose-built, reviewable admin tools in
the established Review countries pattern (tick rows, pinned save bar, server re-reads everything, the client names only
a choice) for languages; one-click-with-preview actions for the two near-mechanical gaps (exact Apple matches, fill-safe
enrichment). The curator keeps the decision, and each tool can be undone by the existing per-song or per-artist screens.

**Text audit.** (a) Read the JSX and Markdown sources and list strings. Misses data-driven copy and numbers. (b) **Chosen:**
read the *rendered* pages in the browser plus the Markdown/Stories files, and write one numbered audit document
(`docs/TEXT_AUDIT.md`) the curator marks by block number. I then apply the edits to the sources. (c) A CMS. Over-built.

**Suggest links.** (a) A footer link only (cheap, but quiet). (b) **Chosen:** a footer link on every page plus one contextual
line on the Explore shell, About, and Stories index. Both show only while suggestions are open, like the existing
correction links. (c) New "site feedback" kind: rejected above.

**Deferred minors.** (a) Fix all. (b) Ignore all. (c) **Chosen:** one timeboxed sweep with a verdict per item: fix if it
is visitor-visible, an accessibility or data-risk issue, or under about fifteen minutes; otherwise drop it from the docs.

## Design

### A. Quick fixes
- `utils/exploreOptions.js`: order World map, Song map, Data, Words, Stories; the `map` option's title becomes "Song map"
  (key and route unchanged, so the card image and URLs stay). The title feeds the card and the "Explore › Name" header.
  `utils/pageTitles.js`: `/explore/map` becomes "Explore: Song map".
- `utils/suggestNudge.js` (pure): `nudgeFor(context)` returns `{ lead, link }` for `footer`, `explore`, `about`, `stories`
  (own-keys only, anything else null). `components/SuggestNudge.jsx` renders it only when `useSuggestionsStatus()` says
  suggestions are enabled; the link is `/suggest` (footer: `/suggest?kind=new_song`). The footer carries the existing
  Accessibility link plus the footer nudge; `ExplorePage`, `AboutPage` and `StoriesIndex` carry their contextual line.
  Locally the nudge is invisible unless suggestions are enabled in `backend/.env` (as for the correction links).

### B. Text audit
`docs/TEXT_AUDIT.md`: one section per page in reading order (Home, About, How the analysis works, Reference intro,
Accessibility, Explore landing and each Explore page's static copy and captions, Stories index and each story, Suggest,
My playlist, Browse, Artists, a song page and an artist page's fixed labels, nav and footer). Every block gets an id
(`HOME-3`) and its source file. The curator marks edits against ids; a second task applies them. Numbers that come from
data (counts, percentages) are shown as they render today and flagged `[live number]` so the curator edits the wording
around them, never the number. Stories are read from `backend/data/stories/*.md`; their typed-number rules still apply.

### C. Data tools
1. **Review languages** (admin, Songs rail group **Language**, `?queue=languages&tier=`).
   - Backend lives in `services/curation.js` because only that file may reference `song_audio_transcripts` (lyrics privacy
     test). A pure `services/languageTiers.js` classifies: `english` (suggestion is exactly `["English"]`, confidence HIGH),
     `other` (HIGH, anything else), `low` (confidence not HIGH, or a transcript-only suggestion), and rows with no
     suggestion are counted as `none` and not listed (they stay in Needs language).
   - Live songs only (`status='included' AND published`), `language` empty. Rows carry id, title, first artist,
     suggested languages, source (`analysis` | `transcript`), confidence, tier. No lyric or transcript text.
   - `saveLanguageChoices(db, items)` takes at most 300 `{songId}`; per item, in its own transaction with
     `SELECT ... FOR UPDATE`: re-checks the song is live and its language still empty (else skipped `has_language`),
     re-reads the suggestion server-side (the client never names a language), writes through the same `normLanguages` as
     `chooseLanguage`. Returns `{saved, skipped:[{songId, reason}]}`; reasons `not_found | not_live | has_language |
     no_suggestion`.
   - Routes `GET /api/admin/language-review/counts`, `GET /api/admin/language-review?tier=`,
     `POST /api/admin/language-review/save`. Frontend `LanguagesReview.jsx` over pure `utils/languageReviewModel.js`:
     tier tabs with counts; **English** and **Other** rows start ticked, **Low** rows unticked; a pinned `Save N songs`
     bar; each title links to the workbench with a Back label.
2. **Confirm exact Apple Music matches** (Dashboard Platform links card): `platformLinks.confirmExact(db)` confirms every
   `proposed` link on a live song whose normalised title equals the song's and whose normalised artist equals the song's
   first artist (`normTitle`, `staging.normalizeName` for names); the 15 that differ stay proposed for the Check links
   rail. `counts` gains `exactProposed`. Route `POST /api/admin/platform-links/confirm-exact`.
3. **Fill safe artist facts** (Artists rail > Enrichment): `artistEnrichment.fillSafe(db, {dryRun, limit})` runs the
   existing fill-only `acceptAll` for artists in the `enr-review` queue that have something fillable, at most `limit`
   (default and cap 100) per call. `dryRun: true` is read-only and returns the counts it would apply (artists, fields by
   name, new members). It writes only through `acceptAll`, so it never replaces a stored value, never approves a shared-id
   or wrong-id match, never touches Story fields. Route `POST /api/admin/enrichment/fill-safe {dryRun, limit}`; the UI
   always shows the preview and asks before applying; "Run again" continues until nothing is left.
4. **Progress report**: `backend/scripts/dataProgress.js` (read-only, prints numbers, exit 0): countries placed, language
   filled, lyrics present, drafts waiting, Apple links confirmed, artist bios and facts, genre gaps. The curator runs it
   to watch the figures move. `docs/CURATOR_DATA_WORK.md` lists the curator's own work in order with the screen, the
   count to expect, and the stop rule for each.

### D. Deferred minors
`docs/DEFERRED_MINORS.md`: a table (item, where, verdict fix/drop/ask-curator, outcome), built from the Deferred minors
and rulings recorded in `PROJECT_STATE.md`, `CLAUDE.md` and the recent item notes. Verdict "fix" items are fixed (test
first where behaviour changes); "drop" items are deleted from the Next Tasks lists; "ask-curator" items are put to the
curator in the hand-over. Timebox about two hours; anything larger is moved to the post-launch backlog.

### E. Data lock
The curator names a lock date (proposal: after the audit edits and the countries and languages passes, before the
Render account steps). After it, data changes are made only through the publish routine (`docs/PUBLISH_SNAPSHOT.md`).
`PROJECT_STATE.md` records the date and the progress report's numbers at lock.

## Constraints

- Admin tools sit behind the admin guard and follow `docs/ADMIN_UI.md` (`.adm-*` classes, header row, pinned bar).
- No bulk writer may name a table or column it does not own: languages write `songs.language` only; links write
  `song_platform_links.status` only; enrichment writes only via `artistFacts` / `bandCheck.saveIdentity` through
  `acceptAll`.
- Every bulk route returns fixed error text (never `error.message`), caps its batch, and re-reads server-side.
- `dataBoundary.js` needs no change (no new tables). `lyrics_privacy.test.js` stays green: no new file may name a lyric or
  transcript table except `curation.js`.
- Phone-first for the public parts (the nudge lines wrap, no sideways scroll). Admin screens are desktop.

## Left to the builder

Row wording on the Languages screen and the preview text of the two one-click actions (keep them plain); where on the
Dashboard the two buttons sit; which pages beyond the listed ones also get the contextual Suggest line, if any are
found during the audit (record it, do not expand scope silently).
