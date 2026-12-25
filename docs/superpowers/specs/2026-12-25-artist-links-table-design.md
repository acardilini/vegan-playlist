# Artist page: one links table

Date: 2026-12-25. Status: approved by the curator 2026-12-25.

## Why

When the curator works through an artist, the first thing they do is open pages about the act (Bandcamp, its
website and so on) to check and read up on details such as the country. Today the suggested Bandcamp page sits
far down, in the Basics table, because it is treated as one more fact. Suggested websites and Wikipedia pages
are not shown at all.

## Goals

- Every page about an artist is in one table at the top of the artist page, openable straight away, saved or not.
- The same pages can be opened from the pinned top bar while the curator is further down.
- A suggestion can be opened first and accepted second, on the row it belongs to.

## Not in this change

- The bulk confirm list and the "Missing links" queue. Next, designed separately, using the same suggestions.
  It must not pre-tick a page that only the song links suggest.
- SoundCloud. The analysis project is holding it until the curator decides whether to add the field.
- Remembering a rejected link suggestion. Skip hides it for now and stores nothing, as today. It matters for the
  bulk list, so it is decided there.
- No new database fields. Metal Archives and Wikipedia addresses are never saved.
- The server fetches nothing new. Links only open in the curator's browser.
- The public artist page is unchanged.

## What the curator sees

Section "1 · Identity and links" becomes one table:

| Page | Address | State | Actions |
|---|---|---|---|
| Bandcamp | name.bandcamp.com | suggested | Open, Accept, Skip |
| Website | none found | | Search, Add |
| Wikipedia | en.wikipedia.org/… | to read | Open |
| MusicBrainz | artist page | suggested | Open (match box below) |
| Spotify | artist page | saved | Open, Change |
| Metal Archives | search | | Search |

A row is in one of these states:

- **Saved:** Open, Change, and Clear where Clear exists today (not Spotify). A website can be cleared too.
- **Suggested:** the address, where it came from (analysis, or your own song links), Open, Accept, Skip.
  Find / paste stays available.
- **Saved, and the analysis suggests a different one:** the saved address, with the suggestion on a second line
  and a Replace button.
- **None:** Search (opens a search in a new tab) and Find / paste.
- **Read only** (Wikipedia): Open when the analysis has a page, otherwise Search.

The existing MusicBrainz match box (proposal, the artist's albums to compare, Approve / Reject / Undo) stays
under the MusicBrainz row. The row itself only opens the page. A match the curator rejected is not offered as a
suggestion. The existing notes about label pages on a saved Bandcamp page stay.

The Website row replaces the separate Website text field.

**Where suggestions come from**

- Bandcamp: the analysis, and the Bandcamp links on the artist's own songs (rejected songs left out). If both
  give the same page it is one line. If they differ, or the songs point to several pages, each is its own line.
  A page that other artists' songs or records also use says "also used by n other artists (may be a label or a
  split)". Song-link suggestions are only shown while no Bandcamp page is saved.
  A page that only the song links suggest, and that no other artist uses, says "may be a label or compilation
  page": the analysis has checked the song links and already takes the ones that proved to be the band's own
  page (see `docs/MAIN_PROJECT_ARTIST_LINKS_HANDOFF.md`).
- Website and Wikipedia: the analysis.
- A suggestion that only differs from the saved address by http/https, "www." or a closing slash is not shown.
- If the analysis was not sure it had the right act (the match is not exact, it was flagged as another act, or
  the curator rejected the match), its suggestions say "may be a different band". The Bandcamp location is not
  marked this way when its page is the saved one or the song links confirm it.

**Pinned top bar.** One small line of links, in the table's order, in both the Details and Catalogue tabs. Each
uses the saved address, else the first suggestion, else a search, and says which of the three it is.

**Basics section.** The Bandcamp row leaves the facts table. Under Country, a quiet line shows the location from
the suggested Bandcamp page when the analysis has one ("Bandcamp says: Berlin, Germany").

## One change to existing behaviour

"Accept all shown" and the batch "Fill safe facts" both stop filling Bandcamp. A saved link appears on the
public artist page, so no link is saved unless the curator had it in front of them.

## Constraints

- `artist_enrichment_proposals` stays read-only and only `services/artistEnrichment.js` reads it. It starts
  reading `proposed_website_url`, `wikipedia_url` and `bandcamp_location_raw`, which the app was deliberately set
  never to read. The test and `CLAUDE.md` that record that rule change with it. The other excluded columns stay
  excluded.
- Accept re-reads the suggested address on the server; an accept cannot save an address the server did not
  suggest (typing or pasting goes through the existing paste paths).
- Bandcamp is saved only through `bandCheck.saveIdentity`, the website only through `artists.update`.
- Only http(s) links are shown as links, opened with `rel="noopener noreferrer"`. Staged text is plain text.
- Admin lists follow `docs/ADMIN_UI.md`.
- The Catalogue tab and the "Needs you" banner can still jump to and open a source row.

## Approaches considered

- **A. Move the suggestions under their rows.** Smallest change. Adds no new pages to read, and the links are
  still out of reach further down the page.
- **B. One links table, with the links repeated in the pinned bar (chosen, plus Metal Archives).** One place for
  every page. Rebuilds section 1.

## Left to the builder

Where the song-link suggestions are computed (an artist with no analysis row still gets them), the response
shape, component split and styling. Search addresses, to be checked in a real browser at build time: Bandcamp's
own search (as today), a web search for the official website, Wikipedia, MusicBrainz and Spotify searches, and
`https://www.metal-archives.com/search?searchString=<name>&type=band_name`.

## How it is checked

Tests for the suggestions (both sources, shared pages, the "different band" warning, near-identical
addresses), for Accept (server re-reads; unknown address refused), for Accept all and Fill safe facts leaving
Bandcamp alone, and for the row states. Then the page is looked at in a browser with sample data, and the
curator tries it on a real artist.
