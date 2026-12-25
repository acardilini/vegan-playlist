# Featured Swipe Row Implementation Plan

**Goal:** On phones, show the home page's featured songs as a swipeable row of 8.

**Architecture:** CSS scroll snapping on the existing `.songs-grid`; a pure index function drives the dots.

**Spec:** `docs/superpowers/specs/2026-12-25-featured-carousel-design.md`

**Execution:** native, on branch `session-featured-carousel`.

## Global Constraints
- Phone layout at `max-width: 600px`; wider screens look as before (first 4 cards).
- No new dependency. Design tokens only, no raw colours.

## Review Focus
- Fewer than two songs: no dots.
- The end of the row (last card cannot reach the snap start): the last dot lights.
- Keyboard focus on an off-screen card, and the "+" tooltip: nothing clipped.
- A narrow real viewport: the page itself never scrolls sideways.

### Task 1: the route allows 8
- Modify `backend/routes/spotify.js` (`/songs/featured`): maximum 8, default 4.
- Test `backend/test/publicInputMinors.test.js`: junk gives at most 4; `limit=8` gives 8 distinct songs; `9999` at most 8.

### Task 2: which card is showing
- Create `frontend/src/utils/carousel.js`: `activeSlide({ scrollLeft, maxScroll, step, count }) -> number`.
- Test `frontend/src/utils/carousel.test.js`.

### Task 3: the row
- Modify `frontend/src/pages/HomePage.jsx` (ask for 8; `onScroll`; dots) and
  `frontend/src/styles/components.css`; `SongCard.jsx` covers load lazily (hidden cards fetch nothing).
- Verify at 390px and 1200px on the running site; lint, tests, build.
