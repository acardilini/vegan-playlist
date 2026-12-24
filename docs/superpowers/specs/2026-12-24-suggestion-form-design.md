# Suggestion form: clearer reasons and a clearer way in

Date: 2026-12-24. Status: approved by the curator, built.

## Why

First use of the open form showed four faults:

- Send stayed off with no reason given (a link without `https://`, or an empty starred box).
- "A link doesn't work" asked only for which link, which is too little to act on.
- "Something wrong about this song" was vague, and there was no way to say a song does not fit the playlist or to share something about it.
- The "Spotted a mistake?" links on song and artist pages were hard to see and made the visitor choose a reason before reading the form.

## Built

- **Song and artist pages:** one quiet line (small muted text and a small outline button, the curator's choice after seeing a louder box), "Spotted a mistake or have something to share about this song?" (or artist), with a **Tell us** button to `/suggest?song=N` (or `?artist=N`). No reason is chosen for the visitor.
- **Reasons for a song:** A detail on this page is wrong (which detail, what it should say) · A link doesn't work (which link, what is wrong with it) · This song doesn't fit the playlist (why) · Something interesting about this song (what it is).
- **Reasons for an artist:** A detail on this page is wrong · Whether the band is vegan (which, and a link that shows it) · Something interesting about this artist.
- **About line:** "About the song “Title” by Artist" or "About the artist Name". (The artist name was never shown before: the page read the wrong part of the reply.)
- **Send:** a line beside it names what is still needed, and a link or year in the wrong shape gets a warning under its box.

## Approaches

1. **New menu entries saved as new detail values of the existing kinds** (chosen): "does not fit" and "something interesting" are `field` values of `song_details` / `artist_details`. No database change, so nothing to run on the hosted database.
2. **New kinds in the database:** tidier to read in the table, but needs the hosted table's `kind` rule altered by hand before the new page could work.
3. **Adding `https://` for the visitor** instead of warning: dropped. It guesses at what they meant; the warning says what is needed.

## Rules

- A broken-link suggestion needs a description when it is sent. The pull does not require one (`validateSuggestion(row, { stored: true })`), so suggestions already waiting are not thrown away.
- Admin > Inbox > Reports labels the new entries "Does not fit the playlist" and "Something interesting". They have no stored value to compare with.
