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

// Which indices of an evenly spaced axis to label so that no two sit closer than `minGap` px. `must` lists the ones
// that matter most (in that order); the rest fill in from the start.
export function tickIndices(count, innerWidth, minGap, must = []) {
  const all = Array.from({ length: Math.max(0, count) }, (_, i) => i);
  const spacing = count > 1 ? innerWidth / (count - 1) : minGap;
  const shown = [];
  for (const i of [...must.filter(m => m >= 0 && m < count), ...all]) {
    if (shown.every(j => Math.abs(i - j) * spacing >= minGap)) shown.push(i);
  }
  return shown.sort((a, b) => a - b);
}
