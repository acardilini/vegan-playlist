// Pure aggregation for the Explore > Data tabs. No DOM, no React: everything the charts draw is computed here from
// the one /api/analytics/dataset payload, so node --test can exercise it directly.

// Below these sizes a figure is withheld or hedged rather than stated confidently.
export const MIN_GROUP_FOR_SENTENCE = 30; // a "led with about N%" sentence needs this many songs
export const MIN_POINT_N = 10;            // a decade point (tone share, median) needs this many songs

export function yearBounds(songs) {
  let min = Infinity;
  let max = -Infinity;
  for (const s of songs) {
    if (s.y == null) continue;
    if (s.y < min) min = s.y;
    if (s.y > max) max = s.y;
  }
  return min === Infinity ? null : { min, max };
}

// Songs with no release year pass only while the year window is untouched (undated songs cannot be placed in a window).
export function filterSongs(songs, { pg, yf, yt }, bounds) {
  const narrowed = bounds && yf != null && yt != null && (yf > bounds.min || yt < bounds.max);
  return songs.filter(s => {
    if (pg && s.g !== pg) return false;
    if (narrowed && (s.y == null || s.y < yf || s.y > yt)) return false;
    return true;
  });
}

export function computeKpis(songs) {
  return {
    songs: songs.length,
    withGenre: songs.filter(s => s.g).length,
    audio: songs.filter(s => s.ha).length,
    lyric: songs.filter(s => s.hl).length,
  };
}

function rank(items, key) {
  const counts = new Map();
  for (const it of items) {
    const k = key(it);
    if (k) counts.set(k, (counts.get(k) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
}

export function genreRanking(songs) {
  return rank(songs, s => s.g).map(([g, n]) => ({ g, n }));
}

export function median(values) {
  const v = values.filter(x => x != null).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}
