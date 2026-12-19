// Pure view models for the four Story 2 charts ("Who gets named?"). The server has already decided every figure and
// withheld any value built on fewer than 10 songs (null); nothing here recomputes a claim, it turns the payload into
// rows, positions and words. No React, no DOM.
import { valueText } from './storyChartModels.js';

const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// ---- focus shift (slopegraph) -------------------------------------------------------------------------------
const FILTER_CATS = new Map([['care', 'care'], ['outrage', 'outrage'], ['sound', 'sound']]);

export function slopeRows(chart) {
  const metrics = Array.isArray(chart && chart.metrics) ? chart.metrics : [];
  return metrics.map((m) => {
    const raw = Array.isArray(m.values) ? m.values : [];
    const values = [0, 1, 2].map((i) => (isNum(raw[i]) ? raw[i] : null));
    return {
      key: m.key, label: m.label, cat: m.cat, dir: m.dir,
      values, texts: values.map((v) => valueText(v, '%')),
    };
  });
}

// Spread end labels so none overlap: keep the order of their true positions, push each down to clear the one above,
// and if the last then falls below the box pull the stack back up. A box too small for the labels is clamped at the top.
function spread(items, top, bottom, minGap) {
  const sorted = items.slice().sort((a, b) => a.raw - b.raw);
  const placed = [];
  for (const it of sorted) {
    const prev = placed.length ? placed[placed.length - 1].y + minGap : -Infinity;
    placed.push({ key: it.key, y: Math.max(it.raw, prev) });
  }
  if (placed.length && placed[placed.length - 1].y > bottom) {
    placed[placed.length - 1].y = bottom;
    for (let i = placed.length - 2; i >= 0; i -= 1) placed[i].y = Math.min(placed[i].y, placed[i + 1].y - minGap);
  }
  for (const p of placed) p.y = clamp(p.y, top, bottom);
  return new Map(placed.map((p) => [p.key, p.y]));
}

// y positions for each drawable line on a 0..max percent scale, and de-overlapped end labels for columns 0 and 2.
// A line with any missing value is not drawn (it stays in the Table).
export function slopeLayout(rows, { top, bottom, max = 85, minGap = 14 }) {
  const drawn = (rows || []).filter((r) => r.values.every(isNum));
  const toY = (pct) => bottom - (clamp(pct, 0, max) / max) * (bottom - top);
  const y = {};
  for (const r of drawn) y[r.key] = r.values.map(toY);
  const left = spread(drawn.map((r) => ({ key: r.key, raw: y[r.key][0] })), top, bottom, minGap);
  const right = spread(drawn.map((r) => ({ key: r.key, raw: y[r.key][2] })), top, bottom, minGap);
  const labelY = {};
  for (const r of drawn) labelY[r.key] = [left.get(r.key), right.get(r.key)];
  return { y, labelY };
}

export function filterRows(rows, filterId) {
  const cat = FILTER_CATS.get(filterId);
  return cat ? rows.filter((r) => r.cat === cat) : rows;
}

export function slopeTable(chart) {
  const groups = Array.isArray(chart && chart.groups) ? chart.groups : [];
  return {
    head: ['Measure', ...groups.map((g) => `${g.label} (${g.n} songs)`)],
    rows: slopeRows(chart).map((r) => [r.label, ...r.texts]),
  };
}

// "down from 46% to 20%": the first and last values as the page shows them; null when either end is missing.
export function trendWords(row) {
  const a = row.values[0];
  const b = row.values[2];
  if (!isNum(a) || !isNum(b)) return null;
  const from = Math.round(a);
  const to = Math.round(b);
  if (from === to) return `level at ${from}%`;
  return `${to < from ? 'down' : 'up'} from ${from}% to ${to}%`;
}

// "26 percentage points higher in animal-focused songs": the gap between the two ends as displayed.
export function gapWords(row, groups) {
  const a = row.values[0];
  const b = row.values[2];
  if (!isNum(a) || !isNum(b) || !Array.isArray(groups) || groups.length < 3) return null;
  const diff = Math.round(a) - Math.round(b);
  if (diff === 0) return null;
  const higher = String((diff > 0 ? groups[0] : groups[2]).label).toLowerCase();
  return `${Math.abs(diff)} percentage points higher in ${higher} songs`;
}

// ---- genre signature ------------------------------------------------------------------------------------------
const MIN_BAR = 4; // percent of the track: a real but small share never draws as nothing

// The bars for one genre. 'lift' = most distinctive (subjects with a lift, highest first); 'freq' = most frequent.
export function signatureRows(genre, mode, limit = 8) {
  const subjects = Array.isArray(genre && genre.subjects) ? genre.subjects : [];
  const lift = mode === 'lift';
  const ranked = subjects
    .filter((s) => (lift ? isNum(s.lift) : s.count > 0))
    .sort((a, b) => (lift ? b.lift - a.lift || b.count - a.count : b.count - a.count) || (a.code < b.code ? -1 : 1))
    .slice(0, limit);
  const value = (s) => (lift ? s.lift : s.pct);
  const top = Math.max(...ranked.map(value), 0);
  return ranked.map((s) => ({
    code: s.code, label: s.label, kind: s.kind, count: s.count, pct: s.pct, lift: s.lift,
    liftText: isNum(s.lift) ? `${s.lift.toFixed(1)}x the catalogue rate` : null,
    widthPct: top > 0 ? Math.round(Math.max(MIN_BAR, (value(s) / top) * 100) * 10) / 10 : MIN_BAR,
    examples: Array.isArray(s.examples) ? s.examples : [],
  }));
}

export function signatureTable(chart, genreCode) {
  const genres = Array.isArray(chart && chart.genres) ? chart.genres : [];
  const genre = genres.find((g) => g.code === genreCode);
  const subjects = genre && Array.isArray(genre.subjects) ? genre.subjects.slice() : [];
  subjects.sort((a, b) => b.count - a.count || (a.code < b.code ? -1 : 1));
  return {
    head: ['Animal or industry', 'Kind', 'Songs', 'Share of genre', 'Versus catalogue'],
    rows: subjects.map((s) => [s.label, s.kind === 'animal' ? 'Animal' : 'Industry', String(s.count), valueText(s.pct, '%'), isNum(s.lift) ? `${s.lift.toFixed(1)}x` : 'too few songs']),
  };
}
