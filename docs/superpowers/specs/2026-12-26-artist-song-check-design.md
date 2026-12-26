# Playlist songs and "Check songs" on the artist page (design)

2026-12-26. Small change, built on branch `session-artist-links` after the links table.

## Why

While checking an artist's links the curator needs to know which of its songs and albums are on the playlist, to
confirm a page really is that band.

## Goals

- The playlist songs are on screen where the links are checked.
- One click says whether a Bandcamp page has them.
- A wrong or unhelpful result is visible as such: the curator still decides.

## Not included

- No automatic checking when an artist page opens. No check of MusicBrainz, Spotify, websites, Wikipedia or
  Metal Archives (MusicBrainz could take the same button later).
- No check of a pasted or searched address before it is saved (save it, then check).
- Nothing is saved, accepted or skipped by a check. No bulk confirm list.

## Approaches

- **A. Song list only.** Small, helps with every link, but the curator compares by eye.
- **B. Check button only.** Quick answer for Bandcamp, but nothing to compare when the answer is "not found".
- **C. Both (picked).** The list is useful on its own, and the check marks it.

## Design

### Song list

At the top of "Identity and links", above the table: **On the playlist · N songs**, one row per published song
(`included` and `published`) with title, release name and year, oldest first. Up to five are shown; more sit behind
**Show all N** / **Show fewer**. No published songs: "No published songs yet", and no check button anywhere.

After a check each row says whether it was found on that page, naming the page, and whether it was on a release of the
same name ("same release"), which is much stronger evidence than a matching title alone.

### Check songs button

On the saved Bandcamp page and on every suggested Bandcamp page, on its own line so Open, Clear, Change, Accept and
Skip stay in their columns. While running: "Checking…". Then one of:

- "Found 2 of 2 songs"
- "Found 1 of 2. Not found: Like Animals"
- "Found none of your 2 songs. That doesn't rule the page out."
- "A label page with nothing credited to <artist>."
- "Couldn't read this page. Try again."

When only part of a large catalogue was read (40 releases at most), the result says so. Results are kept until the
artist is left.

### How the server checks

- `POST /api/admin/artists/:id/check-songs {url}`, admin only, read-only.
- It reads only an address it already holds or suggests for that artist (the same rule as Accept), so it can never be
  pointed at another site.
- It reuses the Catalogue tab's Bandcamp reader, label-page rule and title matching. A catalogue the Catalogue tab read
  in the last five minutes is used as it is. Otherwise releases named like a playlist album are read first and reading
  stops once every song is found, on its own release where that counts, so a normal check takes a few seconds; a large
  catalogue can take about 25.
- "Same release" is never claimed when the release is only named after the song (a single).
- A missing song says how many releases could not be read.
- Errors are fixed wording; nothing logs a URL or a fetch error's message.

### Limits, stated plainly

A title match can be wrong for common titles ("Intro"), and a song can be missed when it is on a compilation, a split
credited to someone else, another label's page, or under a changed title.

## Left to the builder

Component and file names, exact wording of small labels, and whether the songs come with the artist read or their own
route.
