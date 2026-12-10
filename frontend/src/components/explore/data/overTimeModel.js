// Pure model behind the Over Time lens. No React, no DOM.
import { MIN_N, countSongsBy, rankKeys, topCodes } from './lensCommon.js';

export const GENRE_BROWSE_NOTE = 'Browse lists catalogue genres only, so it can show fewer songs than this chart.';

const MAX_CODES = 6;
const OTHER = '_other';
const PRE_END = 1979;

export const TRACKS = {
  genre: { id: 'genre', label: 'Genres', labelKey: 'genres', multi: false, valuesOf: s => (s.g ? [s.g] : []) },
  voice: { id: 'voice', label: 'Voices', labelKey: 'avoc', multi: true, valuesOf: s => (s.ha ? (s.avoc || []) : []) },
  tone: { id: 'tone', label: 'Attitudes', labelKey: 'tone', multi: false, valuesOf: s => (s.hl && s.tone ? [s.tone] : []) },
};

const BROWSE_KEY = { genre: 'parent_genres', voice: 'vocal_style', tone: 'lyrical_tone' };

const trackOf = id => (Object.hasOwn(TRACKS, id) ? TRACKS[id] : TRACKS.genre);

const twoDigits = n => String(n).slice(-2);

export function eraBins(years) {
  const [min, max] = years || [];
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [];
  const bins = [];
  let start;
  if (min <= PRE_END) {
    bins.push({ key: 'pre', label: `≤${PRE_END}`, from: null, to: PRE_END });
    start = PRE_END + 1;
  } else {
    start = Math.floor(min / 5) * 5;
  }
  for (let from = start; from <= max; from += 5) {
    const to = Math.min(from + 4, max);
    bins.push({ key: String(from), label: from === to ? String(from) : `${from}–${twoDigits(to)}`, from, to });
  }
  return bins;
}

// The counts, the ranking and the totals for one group of songs (an era or a decade).
function summarise(songs, track, codes, hasOther) {
  const inGroup = songs.filter(s => track.valuesOf(s).length > 0);
  const counts = {};
  for (const code of codes) counts[code] = 0;
  if (hasOther) counts[OTHER] = 0;
  for (const song of inGroup) {
    const values = [...new Set(track.valuesOf(song))];
    if (track.multi) {
      for (const v of values) if (codes.includes(v)) counts[v] += 1;
    } else {
      const first = values[0];
      counts[codes.includes(first) ? first : OTHER] += 1;
    }
  }
  const n = inGroup.length;
  const tot = Object.values(counts).reduce((a, b) => a + b, 0);
  const ranked = rankKeys(countSongsBy(inGroup, track.valuesOf), codes)
    .map(r => ({ key: r.key, count: r.count, share: n > 0 ? r.count / n : 0, rank: r.rank }));
  return { songs: inGroup, n, counts, tot, ranked };
}

export function buildOverTime(songs, { track: trackId, years } = {}) {
  const track = trackOf(trackId);
  const dated = (songs || []).filter(s => Number.isFinite(s.y));
  const codes = topCodes(countSongsBy(dated, track.valuesOf), MAX_CODES);
  const hasOther = !track.multi;

  const eras = eraBins(years).map(bin => {
    const inBin = dated.filter(s => (bin.from === null ? s.y <= bin.to : s.y >= bin.from && s.y <= bin.to));
    return { ...bin, ...summarise(inBin, track, codes, hasOther) };
  });

  const byDecade = new Map();
  for (const s of dated) {
    const decade = Math.floor(s.y / 10) * 10;
    if (!byDecade.has(decade)) byDecade.set(decade, []);
    byDecade.get(decade).push(s);
  }
  const decades = [...byDecade.keys()].sort((a, b) => a - b)
    .map(decade => {
      const summary = summarise(byDecade.get(decade), track, codes, hasOther);
      const ranks = {};
      for (const r of summary.ranked) ranks[r.key] = r.rank;
      return { decade, label: `${decade}s`, ...summary, ranks };
    })
    .filter(d => d.n >= MIN_N);

  return { track: track.id, codes, hasOther, eras, decades };
}

// Stacked layers as fractions of the chart height from the bottom. With no era to draw the layers are empty.
export function streamLayout(model, mode) {
  const { codes, hasOther, eras } = model;
  const eraIdx = eras.map((_, i) => i).filter(i => mode !== 'share' || eras[i].n >= MIN_N);
  if (eraIdx.length === 0) return { eraIdx: [], layers: [] };
  const keys = hasOther ? [...codes, OTHER] : codes;
  const maxTot = Math.max(1, ...eras.map(e => e.tot));
  const lo = keys.map(() => []);
  const hi = keys.map(() => []);
  for (const i of eraIdx) {
    const { tot, counts } = eras[i];
    const scale = mode === 'share' ? Math.max(tot, 1) : maxTot;
    let cum = mode === 'share' ? 0 : (maxTot - tot) / 2;
    keys.forEach((key, k) => {
      lo[k].push(cum / scale);
      cum += counts[key] || 0;
      hi[k].push(cum / scale);
    });
  }
  return { eraIdx, layers: keys.map((key, k) => ({ key, lo: lo[k], hi: hi[k] })) };
}

export function eraReadout(era, k = 3) {
  return era.ranked.filter(r => r.count > 0).slice(0, k).map(r => ({ key: r.key, share: r.share }));
}

export function songsFor(model, { eraIndex, decadeIndex, code } = {}) {
  const group = eraIndex !== undefined ? model.eras[eraIndex] : decadeIndex !== undefined ? model.decades[decadeIndex] : null;
  if (!group) return [];
  if (code === undefined || code === null) return group.songs;
  const track = trackOf(model.track);
  if (code === OTHER) {
    if (!model.hasOther) return [];
    return group.songs.filter(s => !model.codes.includes(track.valuesOf(s)[0]));
  }
  return group.songs.filter(s => track.valuesOf(s).includes(code));
}

export function browseFilters(trackId, code, group) {
  const filters = {};
  if (group.from !== null && group.from !== undefined) filters.year_from = String(group.from);
  filters.year_to = String(group.to);
  if (code && code !== OTHER && Object.hasOwn(BROWSE_KEY, trackId)) filters[BROWSE_KEY[trackId]] = [code];
  return filters;
}
