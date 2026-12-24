# Artist pages redesign: build plan

**Spec:** `docs/design/2026-12-24-artist-page-review/index.html`, with the curator's decisions of 2026-12-24.
**Branch:** `session-artist-pages`. Nothing is pushed to `main` without the curator's say-so.

## Decisions

- Artist page as mocked: photo beside the name, one facts line, genres as text, "Listen on" links; no stat boxes or
  followers; vegan advocacy above the songs; biography and members under "About" at the bottom.
- Songs: a release with one song is one row ("Release · Year", or "Single · Year" when the release is named after the
  song); releases with more songs keep a slim heading; no row numbers; "Add all N" only with two or more songs.
- Artists list: compact rows (option B); phones get the sideways 96px card shown in the review.
- Filters: Genre, Country and **Active years**. Active years = first to last release on the playlist; an artist matches
  when that span overlaps the chosen years. Sort: Most songs or A to Z. Min songs, Followers and Popularity go.
- Page, search, filters and sort live in the address, so Back and shared links work.
- Filter counts are totals over all listed artists, as today.

## Tasks (test first)

1. **Server** (`routes/spotify.js`, `services/genres.js`; test `test/artistSearch.test.js`, sentinel `ZZZARL`):
   `countries` filter and `country` on each row; genre match ignores case; non-year `year_from`/`year_to` ignored;
   `/artist-filter-options` adds `genre_tree` (distinct artists per family and sub-genre), `countries`, `no_country`,
   `no_genre`, `year_range`.
2. **List state** (`frontend/src/utils/artistListState.js` + test): read/write the address, API parameters, chips,
   page reset on any filter change.
3. **Page model** (`frontend/src/utils/artistPageModel.js` + test): release grouping and subtitles, facts line, links.
4. **Artist page** (`components/ArtistDetailPage.jsx`, `styles/components.css`).
5. **Artists list** (`components/ArtistSearchResults.jsx`, `useFilterDrawer.js` shared with the home page;
   `CountryFilter` / `GenreFilterTree` take a noun; delete `ArtistSearchAndFilter.jsx` and dead CSS).
6. **Check**: browser at 320, 360, 390, 600, 900, 1280px; keyboard and the filter drawer; Back; lint, tests, build.
