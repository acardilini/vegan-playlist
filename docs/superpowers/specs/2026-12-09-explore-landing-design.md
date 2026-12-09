# Explore landing page (cards) - design

Status: short design, for the curator's approval (2026-12-09). Mockups shown and chosen in chat (`.superpowers/brainstorm/`, not committed).

## Intent

Explore has grown from two views to four (Map, Stories, Data, Words), and a row of tabs tells a visitor nothing about what is behind each one. The curator wants `/explore` to be a **landing page of cards**, one per option, each hinting at what is inside, and wants a **fifth option, a world map of where artists come from**, shown now as "coming soon" until artists' countries are confirmed (today 15 of 643 live artists have one; about 360 more are staged for the curator's review).

## Decided by the curator

1. Layout **B**: a card grid where each card carries a picture, a title and a one-to-two-line hint. **Changed after the curator's smoke (2026-12-09):** the picture is a large cropped **screenshot of the real page** (2:1, edge to edge across the top of the card), not a small drawing; the coming-soon card has an empty dashed panel with the tag in it and no picture.
2. Inside an option, the header is **option 1**: a "← Explore" link beside the option's title, then the page. No tab row and no sibling switcher. **Changed after the smoke:** Data uses the smaller **breadcrumb** version ("Explore › Data" on one line, the `h1` kept but small) because it already has its own Over time / Arguments tab row.
3. The **World map card is non-clickable**: dashed border, "Coming soon" tag, no page behind it.

## Goals

- `/explore` shows the landing page: title "Explore", a one-line lead, five cards in a 3 + 2 grid (one column on a phone).
- Cards, in order: **Map** (`/explore/map`), **Stories** (`/explore/stories`), **Data** (`/explore/data`), **Words** (`/explore/words`), **World map** (coming soon).
- Each live card is one link (the whole card) with the title as its heading and the hint as its text; the preview is decorative (`aria-hidden`).
- The Map moves from the `/explore` index to **`/explore/map`**. A visitor arriving at `/explore` **with a query string** (every shared map link carries one: `?space=...&colour=...`) is redirected to `/explore/map` with the same query, so existing links keep working. `/explore` with no query is the landing page.
- Every other Explore page gets the slim header: "← Explore" and the option's name as the page's `h1`. Data keeps its own Over time / Arguments sub-tabs beneath it. The story page keeps its own "All stories" link.
- The site nav's "Explore" item still goes to `/explore` (the landing page) and stays highlighted on every Explore page.
- One list defines the options (route, title, hint, preview, soon flag) and feeds both the landing page and the header title, so adding the World map later is flipping one entry and adding its route.

## Non-goals

- No world map yet (no page, no route, no data work), and no placeholder page behind the coming-soon card.
- No change to what the Map, Stories, Data or Words pages do, and no backend or database change.
- No live data in the card pictures (they are static screenshots), no animation, no new library.

## Anti-goals

- A shared map link that lands on the landing page instead of the map.
- A card that looks clickable but does nothing (the coming-soon card must read clearly as not available).
- Previews that mislead (they should look like what the page really draws, in the site's colours) or that a screen reader announces as content.

## Approaches considered

- **A. Text cards:** quietest, but gives only words as the hint.
- **B. Cards with a small preview picture (chosen):** the picture says what is inside faster than words, and reuses shapes the site already draws (map dots, stacked bars, words).
- **C. Map as a wide lead card:** gives the Map more weight, but the curator did not want one option favoured.
- Header: **1 back link + title (chosen)**, 2 back link + title + switcher (rebuilds the tab row), 3 breadcrumb only (no page title).

## Constraints

- Tokens only (`--bg-*`, `--text-*`, `--border-*`, `--accent-*`, `--explore-cat-*`); no raw colours. The previews use the `--explore-cat-*` hues so they match the map.
- The Map's URL state is written through `useSearchParams`, so it works unchanged at `/explore/map`; the song page's Back uses history, so it returns to whichever URL the map was on.
- Keyboard and screen readers: cards are real links in a list; the coming-soon card is plain text with its tag (not a link, not focusable); visible focus ring on cards.
- Frontend only. Pure logic (the options list, "does this `/explore` URL carry map state") is node-tested; there is no component test harness, so the page is checked in the browser.

## Left to the builder

Exact card sizes, spacing and the preview drawings (within the tokens); the wording of the hints beyond the mockup text; how the header and landing share the shell (`ExplorePage`).

## Hint wording (from the mockup; the curator may edit)

- **Map:** Every song as a dot, placed by how alike they sound or what they say. Zoom in, take a guided walk, or view it in 3D.
- **Stories:** Short guided reads, one question each, answered with charts and songs.
- **Data:** Charts of the whole catalogue by decade and genre: who sings what, and how it changed.
- **Words:** The words songs actually use, in islands. Click words to narrow to the songs that use them.
- **World map (coming soon):** Where the artists come from, once their home countries are confirmed.

## The author's calls (for the curator to check)

The list-driven options module; the "has a query string" rule for the old map links; keeping the nav item highlighted on all Explore pages; the header's `h1` being the option name; the story page keeping its own "All stories" link; the hint wording.
