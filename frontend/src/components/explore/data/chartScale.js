// Tiny pure helpers shared by the SVG charts.

// Every `step`-th index so labels sit at least `minGap` px apart.
export function labelStep(count, innerWidth, minGap = 56) {
  if (count <= 1) return 1;
  return Math.max(1, Math.ceil(minGap / (innerWidth / (count - 1))));
}

// Index of the nearest point for a pointer x inside the plot.
export function nearestIndex(px, left, innerWidth, count) {
  if (count <= 1) return 0;
  const i = Math.round(((px - left) / innerWidth) * (count - 1));
  return Math.min(count - 1, Math.max(0, i));
}
