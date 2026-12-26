# Being found on search engines: design (2026-12-26)

## Why

Searching Google does not show the site. The curator wants people to find it by what is in it
(a song, a band, "vegan punk songs", "songs about cows"), not only by its name.

## Where things stand (checked on the live site, 2026-12-26)

- The domain went live around 24 December. Google Search Console is now verified and indexing of the
  home page has been requested.
- Every address sends the same HTML: title "The Vegan Playlist", one description, an empty body until
  the scripts run.
- No `sitemap.xml` and no `robots.txt`.
- Made-up addresses and unlisted songs answer "OK" (200), and the app has no "page not found" page.
- The app sets its own title once it has loaded: the home page is "Home - The Vegan Playlist" and a
  song page is the song name only. Google reads the finished page, so these matter as much as what the
  server sends.
- Size: 1,345 listed songs, 643 artists.

## Goals

- Every song, artist, chosen genre and chosen subject page has its own title, description and short
  readable text in the HTML the server sends.
- Search engines get a list of every page.
- Addresses that do not exist say "not found".
- A shared link shows the song or artist name (comes free with the same tags).

## Not goals

- Building the React app on the server.
- New address shapes (such as `/songs/punk`).
- Editing these titles from the admin area.
- A share picture per song.
- Getting links from other sites (the curator's part).
- Any promised position in search results.

## Must never happen

- A visitor sees an error or a missing page because of this work.
- An unlisted song, a private column, lyrics, highlighted lyrics, lyric quotes or a transcript appear.
- Pages that read as keyword stuffing.

## Approaches considered

1. **Title and description only.** Smallest. The page stays empty until scripts run.
2. **Title, description and a short text version of the page (chosen).** Gives search engines real words
   and links without rebuilding the site. Costs a second, plain version of some pages.
3. **Build the whole page on the server.** Most complete, but a rework of much of the site and more load
   on a small hosting plan.

## Design

### What each page gets

`{artists}` is the song's credited artists in their listed order, joined with commas.

| Page | Title | Description | Text in the page |
|---|---|---|---|
| Home `/` | The Vegan Playlist - songs about animals, veganism and animal liberation | A searchable database of {songs} songs about animals, veganism and animal liberation by {artist count} artists. | Heading, that line, links to every genre and subject page, Artists, Explore, About |
| Song `/song/:id` | {title} - {artists} - The Vegan Playlist | The song's lyric "In short" (the curator's wording where edited). Without one: "{title} by {artists}, {genre}. A song on The Vegan Playlist." | Title; artists (linked); year, genre, album; "In short"; species and industries named (linked where they have a page); "More by {artist}"; "More {parent genre} songs" where that genre has a page |
| Artist `/artist/:id` | {name} - songs about animals - The Vegan Playlist | {n} songs by {name} on The Vegan Playlist. {country}, {genres}. | Name; the facts line; biography and vegan advocacy notes as the page shows them; every listed song, linked |
| Genre `/?parent_genres=punk` | Vegan and animal rights punk songs - The Vegan Playlist | {n} punk songs about animals, veganism and animal liberation. | Heading, that line, up to 100 songs, linked |
| Subject `/?targets=cows` | Songs about cows - The Vegan Playlist | {n} songs that mention cows, on The Vegan Playlist. | As for a genre |
| Every other public page | {page name, as now} - The Vegan Playlist | One fixed line per page | None |

A missing value (no genre, no country) is left out, not printed as blank.

Also set by the server: a canonical address, the share-preview title and description, and a small
machine-readable record (schema.org `WebSite` on the home page, `MusicRecording` on a song,
`MusicGroup` on an artist).

### Which genre and subject pages

Worked out from the data, so a page appears when a subject reaches 10 listed songs.

- **Genres:** each parent genre with 10 or more songs, except "other". Eleven today.
- **Subjects:** species, and the industry groups for farming, testing, entertainment, fashion and the
  environment, plus speciesism; 10 or more songs each. About 36 today.
- **Left out:** the groups about people and attitudes (scientists, apathy, consumer demand and so on),
  which read oddly as pages.
- "The fur trade" and "the leather trade" take "the".

An address is one of these pages only when its query is exactly that one item. Any other filter
combination on `/` names `/` as its canonical address. On every other page the canonical address is the
path without its query.

### The text in the page

The server writes it inside the element the app draws into, so the app replaces it when it starts.
Visitors on a slow connection may see it briefly; it uses the site's ordinary styles.

All database text is escaped, including inside the machine-readable record. It reads through the same
live-song rules as the public API (`status = 'included'` and `published`), and only public columns. The
public smoke check, which runs as the restricted database role, covers these pages too.

### Changes to the app

- It sets the same titles as the server (song pages include artists; home, genre and subject views get
  theirs). The wording lives in one place, or a test pins the two copies together.
- A "Page not found" page, with a link home, for unknown addresses.
- The app updates only the title. The other tags belong to the address first loaded.

### Not found

Answer 404 (same page, so the app can show its message) for: an unknown path; a song that is not listed
or a bad id; an artist with no listed song; an unknown story; `/admin` on the hosted site. The server's
list of real paths is checked against the app's by a test, so a new page cannot be forgotten. Old
addresses the app forwards (`/playlists`, `/submit`, `/dashboard`, the old Data story and Arguments links)
keep answering as they do now.

"Do not list this" (`noindex`) goes on: not-found answers, `/my-playlist` and `/search`.

### Sitemap and robots

- `/sitemap.xml`, made by the server from live data: home, public pages, stories, every listed song,
  every artist with one, genre and subject pages (about 2,050 addresses). Kept for an hour; the last good
  copy is served if the database fails.
- `/robots.txt` allows everything and names the sitemap. It must not block `/api`, which Google needs in
  order to draw the pages.
- Canonical addresses always use `https://veganplaylist.org`, which also settles the duplicate copy at
  the `onrender.com` address. The share-preview address stays the address as requested, as today.

### When things go wrong

- The database fails or takes over 2 seconds: send today's plain page with 200. Never 404 or 500, never
  "do not list".
- A visitor passes the same per-minute limit as the public API: send the plain page, not an error.
- The bandwidth "resting" page is unchanged.
- No per-page cache to begin with.

## Checking it works

Automated: titles and descriptions for each kind of page; hostile text is escaped; an unlisted song
answers 404 and its title is absent; a database failure gives the plain page; the sitemap has listed
songs and no others; server and app titles match.

After release, by the curator: in Search Console, "URL inspection" then "Test live URL" on a song page to
see what Google draws; submit `sitemap.xml` under "Sitemaps"; watch the "Pages" report over the following
weeks.

## Left to the builder

How the server code is split into modules, how the title wording is shared with the app, and the plain
styling of the text.
