// Pure model behind the Punchcard lens (a grid of dots: one trait down the side, another across the top). No React, no DOM.
import { MIN_N, countSongsBy, rankKeys } from './lensCommon.js';

// A cell stands out when its songs are at least LIFT_MIN times as common as the average among songs carrying both
// traits, and there are at least COUNT_MIN of them.
export const LIFT_MIN = 1.35;
export const COUNT_MIN = 5;
export const DEFAULT_PRESET = 'voice-tone';
export const CUSTOM_DEFAULTS = { row: 'g', col: 'thm' };

const distinct = list => (Array.isArray(list) ? [...new Set(list.filter(c => typeof c === 'string' && c))] : []);
const one = v => (typeof v === 'string' && v ? [v] : []);

const audio = pick => s => (s && s.ha ? pick(s) : []);
const lyric = pick => s => (s && s.hl ? pick(s) : []);

const decadeOf = s => {
  const y = s ? s.y : null;
  return typeof y === 'number' && Number.isFinite(y) ? [`${Math.floor(y / 10) * 10}s`] : [];
};

// Which songs carry each dimension and how many codes are drawn. valuesOf returns DISTINCT codes ([] = not carried).
export const DIMENSIONS = {
  avoc: { key: 'avoc', label: 'Vocal style', labelKey: 'avoc', max: 7, valuesOf: audio(s => distinct(s.avoc)) },
  g: { key: 'g', label: 'Genre', labelKey: 'genres', max: 8, valuesOf: s => (s && s.g && s.g !== 'other' ? one(s.g) : []) },
  amood: { key: 'amood', label: 'Musical mood', labelKey: 'amood', max: 9, valuesOf: audio(s => distinct(s.amood)) },
  aint: { key: 'aint', label: 'Intensity', labelKey: 'aint', max: 5, valuesOf: audio(s => one(s.aint)) },
  atex: { key: 'atex', label: 'Production', labelKey: 'atex', max: 7, valuesOf: audio(s => one(s.atex)) },
  dec: { key: 'dec', label: 'Decade', labelKey: null, max: 6, valuesOf: decadeOf },
  emo: { key: 'emo', label: 'Emotions', labelKey: 'emo', max: 6, valuesOf: lyric(s => distinct(s.emo)) }, // used by Holding the Mic; not in DIM_KEYS, so Build your own does not offer it
  tone: { key: 'tone', label: 'Attitude', labelKey: 'tone', max: 8, valuesOf: lyric(s => one(s.tone)) },
  persp: { key: 'persp', label: 'Perspective', labelKey: 'persp', max: 7, valuesOf: lyric(s => one(s.persp)) },
  thm: { key: 'thm', label: 'Themes', labelKey: 'thm', max: 9, valuesOf: lyric(s => distinct(s.thm)) },
  act: { key: 'act', label: 'Actions', labelKey: 'act', max: 8, valuesOf: lyric(s => distinct(s.act)) },
  frm: { key: 'frm', label: 'Moral frames', labelKey: 'frm', max: 9, valuesOf: lyric(s => distinct(s.frm)) },
  tgt: { key: 'tgt', label: 'Animals & industries', labelKey: 'tgt', max: 10, valuesOf: lyric(s => distinct(s.tgt)) },
};

export const DIM_KEYS = ['avoc', 'g', 'amood', 'aint', 'atex', 'dec', 'tone', 'persp', 'thm', 'act', 'frm', 'tgt'];

export const PRESETS = [
  { id: 'voice-tone', label: 'Voice × Attitude', row: 'avoc', col: 'tone' },
  { id: 'genre-tone', label: 'Genre × Attitude', row: 'g', col: 'tone' },
  { id: 'mood-tone', label: 'Mood × Attitude', row: 'amood', col: 'tone' },
  { id: 'dec-act', label: 'Decade × Actions', row: 'dec', col: 'act' },
  { id: 'custom', label: 'Build your own', row: null, col: null },
];

const isDim = k => typeof k === 'string' && Object.hasOwn(DIMENSIONS, k);

// The two dimensions a URL state asks for. An invalid or repeated custom choice falls back to the custom defaults.
export function comparisonFor(state) {
  const s = state || {};
  if (s.preset === 'custom') {
    return isDim(s.row) && isDim(s.col) && s.row !== s.col
      ? { rowDim: s.row, colDim: s.col }
      : { rowDim: CUSTOM_DEFAULTS.row, colDim: CUSTOM_DEFAULTS.col };
  }
  const p = PRESETS.find(x => x.id === s.preset && x.id !== 'custom') || PRESETS.find(x => x.id === DEFAULT_PRESET);
  return { rowDim: p.row, colDim: p.col };
}

const EMPTY = (rowDim, colDim) => ({
  rowDim, colDim, eligible: [], rows: [], cols: [], cells: [], maxPct: 0, maxCount: 0,
  omitted: { rows: 0, cols: 0 }, cut: { rows: 0, cols: 0 },
});

// Rank, apply the floor (counted as omitted), then the per-dimension maximum (counted as cut). Decades are shown
// oldest to newest after the cut.
function axis(dim, counts, cap) {
  const ranked = rankKeys(counts, [...counts.keys()]);
  const passing = ranked.filter(r => r.count >= MIN_N);
  const kept = passing.slice(0, Number.isInteger(cap) && cap > 0 ? cap : dim.max);
  const items = kept.map(r => ({ key: r.key, n: r.count }));
  if (dim.key === 'dec') items.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  return { items, omitted: ranked.length - passing.length, cut: passing.length - kept.length };
}

// rowMax / colMax (optional positive integers) cap how many rows / columns are drawn, in place of the dimension's own maximum.
export function buildPunchcard(songs, { rowDim, colDim, rowMax, colMax } = {}) {
  if (!isDim(rowDim) || !isDim(colDim) || rowDim === colDim) return EMPTY(rowDim, colDim);
  const rd = DIMENSIONS[rowDim];
  const cd = DIMENSIONS[colDim];
  const eligible = (Array.isArray(songs) ? songs : []).filter(s => rd.valuesOf(s).length > 0 && cd.valuesOf(s).length > 0);
  const N = eligible.length;
  if (N === 0) return EMPTY(rowDim, colDim);

  const r = axis(rd, countSongsBy(eligible, rd.valuesOf), rowMax);
  const c = axis(cd, countSongsBy(eligible, cd.valuesOf), colMax);

  const cells = [];
  r.items.forEach((row, ri) => {
    c.items.forEach((col, ci) => {
      const inCell = eligible.filter(s => rd.valuesOf(s).includes(row.key) && cd.valuesOf(s).includes(col.key));
      const n = inCell.length;
      cells.push({
        r: ri, c: ci, rowKey: row.key, colKey: col.key, n,
        pct: n / row.n,
        lift: (n * N) / (row.n * col.n),
        // Integer arithmetic: n/N-adjusted lift >= 1.35 without a floating-point division.
        standout: n >= COUNT_MIN && n * N * 100 >= Math.round(LIFT_MIN * 100) * row.n * col.n,
        songs: inCell,
      });
    });
  });

  return {
    rowDim, colDim, eligible, rows: r.items, cols: c.items, cells,
    maxPct: cells.reduce((m, x) => Math.max(m, x.pct), 0),
    maxCount: cells.reduce((m, x) => Math.max(m, x.n), 0),
    omitted: { rows: r.omitted, cols: c.omitted },
    cut: { rows: r.cut, cols: c.cut },
  };
}
