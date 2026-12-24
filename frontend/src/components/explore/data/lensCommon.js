// Pure helpers shared by the Data lenses. No React, no DOM.

// A share, rank or stream layer needs at least this many songs behind it.
export const MIN_N = 10;

// Below this container width a lens shows its table form instead of the chart.
export const MIN_CHART_WIDTH = 560;

export function share(count, n) {
  return n > 0 ? count / n : 0;
}

// Songs per code. A song counts once for each DISTINCT code it carries.
export function countSongsBy(songs, valuesOf) {
  const counts = new Map();
  for (const song of songs) {
    for (const code of new Set(valuesOf(song) || [])) {
      counts.set(code, (counts.get(code) || 0) + 1);
    }
  }
  return counts;
}

// keys ordered by count descending, then key ascending, with 1-based ranks.
export function rankKeys(counts, keys) {
  const get = counts instanceof Map ? k => counts.get(k) : k => counts[k];
  return keys
    .map(key => ({ key, count: get(key) || 0 }))
    .sort((a, b) => b.count - a.count || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .map((row, i) => ({ ...row, rank: i + 1 }));
}

export function topCodes(counts, k) {
  return rankKeys(counts, [...counts.keys()]).slice(0, k).map(r => r.key);
}

// An unmeasured chart (width 0 or not a number) is not narrow: it is not drawn yet.
export function isNarrow(width) {
  return typeof width === 'number' && width > 0 && width < MIN_CHART_WIDTH;
}

// A label broken at spaces into at most `maxLines` lines of `max` characters; what still does not fit is cut with "…".
export function wrapWords(text, max, maxLines = 2) {
  const cut = s => (s.length <= max ? s : `${s.slice(0, Math.max(1, max - 1)).trimEnd()}…`);
  const lines = [''];
  for (const word of String(text).split(' ')) {
    const line = lines[lines.length - 1];
    const joined = line ? `${line} ${word}` : word;
    if (!line || joined.length <= max) lines[lines.length - 1] = joined;
    else if (lines.length < maxLines) lines.push(word);
    else {
      lines[lines.length - 1] = `${line}…`.length <= max ? `${line}…` : cut(joined);
      break;
    }
  }
  return lines.map(l => (l.endsWith('…') ? l : cut(l)));
}
