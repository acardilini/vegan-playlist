// Which card of a swipe row is showing, for its position dots. `step` is the distance from one card to the next.
export function activeSlide({ scrollLeft, maxScroll, step, count }) {
  if (!(count > 1) || !(step > 0) || !(maxScroll > 0)) return 0;
  // The last card stops short of the snap start, so the end of the row has to be named.
  if (scrollLeft >= maxScroll - 2) return count - 1;
  return Math.min(count - 1, Math.max(0, Math.round(scrollLeft / step)));
}
