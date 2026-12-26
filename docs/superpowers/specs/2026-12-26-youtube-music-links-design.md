# YouTube Music links on song pages: design

2026-12-26. Status: waiting for the curator's approval. A small change to the existing platform links (Deezer, Apple Music).

## Why

Many listeners use YouTube Music. The song page's **Listen on** row should offer it, next to Spotify, Apple Music and Deezer.

The request came from the analysis project's note, `docs/MAIN_PROJECT_YOUTUBE_MUSIC_HANDOFF.md`. This design keeps its aim and its matching rules, and changes where the information comes from.

## Goals

- A **YouTube Music** link on a song page only when it points at the official track for that song.
- Most links found without any work from the curator; the doubtful ones wait in **Check links**.
- A link never outlives a wrong video that the curator has removed.
- No cost.

## Not doing

- YouTube Music's private interface (`youtubei`).
- Making playlists on YouTube Music.
- Changing, adding or removing any song's videos.
- Running by itself on a timer. **Find links** stays click-only.
- Searching again for a song where nothing was found.

## Approaches

| Approach | For | Against |
| --- | --- | --- |
| **A. Official YouTube API (chosen)** | Permitted use, already set up in the site, free. Tested: finds an official track among the stored videos of 853 of 1,344 live songs. | Searching is limited by a daily allowance, so the rest takes about a week. |
| B. YouTube Music's private interface (the note's method) | No daily limit; its search found 68% of a sample. | Breaks YouTube's terms, undocumented, can stop without warning. |
| C. Link every stored video to YouTube Music, unchecked | No lookups at all. | Many are lyric, live or fan uploads, which are not the official track and may not play there. |

The curator chose A on 2026-12-26.

## What counts as the official track

YouTube makes an automatic channel for each artist, named `<artist> - Topic`, holding the official audio tracks. A video is a match when all three hold:

1. its channel name ends with ` - Topic`;
2. the channel's artist is one of the song's credited artists (case, punctuation and accents ignored);
3. its title matches the song's title (the same rule the Apple search uses).

The link is `https://music.youtube.com/watch?v=<video id>`.

## How links are found

**Find links** on the Dashboard does the YouTube Music part first, then Deezer and Apple as now. It looks at included songs, with or without a Spotify link.

1. **Videos the song already has**, for songs without a confirmed YouTube Music link. Looked up 50 at a time (about 28 requests for the whole catalogue).
   - A matching official track, taken in the song page's video order: saved as **confirmed**, so it appears on the song page.
   - An official-track video that fails check 2 or 3: saved as **proposed**, for the curator to judge. It may be a spelling difference, or the wrong video. Check links shows the video's title and the channel's artist.
2. **Search, for songs with no YouTube Music link of any status.** Query: first artist and title, music videos only. A match is saved as **proposed**, never confirmed automatically.
   - At most **70 searches in any 24 hours**, published songs first. That leaves about 29 **Find videos** searches a day.
   - Each song is searched once, found or not. A search that fails (no connection, allowance used up) does not count.
   - About 490 songs need searching, so the curator presses **Find links** once a day for about a week.

If no YouTube key is set, or the allowance is used up, the YouTube part stops with a short message and Deezer and Apple carry on.

## Keeping links right

- **A removed video takes its link with it.** If the video behind a link from step 1 is removed or replaced, the link is deleted by the database itself, whichever screen made the change. The next run looks again.
- **The curator's own video wins.** An official track found on the song replaces a waiting or rejected suggestion, unless the curator rejected that very video.
- A **rejected** link is otherwise never proposed again, as now.

## What changes on screen

- **Song page:** Spotify, Apple Music, **YouTube Music**, Deezer, Tidal. Text labels, confirmed links only.
- **Song workbench, Links panel:** a YouTube Music row, with Confirm and Reject for a proposed one and what YouTube called the track.
- **Dashboard card:** counts YouTube Music; "Apple Music links to check" becomes "links to check"; **Confirm these** covers exact YouTube Music matches too (same strict rule as Apple).

## Technical constraints

- Migration 037: allow `youtube_music` and the source `youtube_video` in `song_platform_links`; add `songs.youtube_music_searched_at`; add the trigger on `youtube_videos`.
- All YouTube requests stay in `services/youtubeSearch.js`, the one file that handles the key. Nothing logs a request address or an error message.
- Only public titles and artist names are sent to YouTube.
- Tests use a stand-in for the network, fixtures marked `ZZZPLK`, and runs limited to fixture songs. They must not depend on how many real searches were made today.
- Runs happen on the curator's computer. New links reach the live site with the next snapshot publish. The code can go live before that publish.

## Calls made here (check these)

- YouTube was left out of **Listen on** on purpose when platform links were built. This adds YouTube Music; plain YouTube stays out, since the page already has the video.
- The daily cap of 70 searches.
- A removed video's link is deleted outright, not kept as rejected.
- The place in the row: after Apple Music, as the note proposed.

## Left to the builder

Function names and signatures, the wording of the card's progress line, and how tests stand in for the daily count.
