// Pure view models for the four Story 2 charts ("Who gets named?"). The server has already decided every figure and
// withheld any value built on fewer than 10 songs (null); nothing here recomputes a claim, it turns the payload into
// rows, positions and words. No React, no DOM.
import { wrapWords } from '../lensCommon.js';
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

// ---- bipartite flow -------------------------------------------------------------------------------------------
export const FLOW_MIN_WIDTH = 560;
const ROW_GAP = 34;
// On a phone each name wraps onto two lines with its count below, so rows are taller and the side columns narrower.
const NARROW_ROW_GAP = 44;
const NARROW_CHAR_PX = 6;
const isPhoneFlow = (width) => isNum(width) && width > 0 && width < FLOW_MIN_WIDTH;
const FLOW_PAD = 20;
const MIN_RIBBON = 1.6;
const MAX_RIBBON = 10.1;

const list = (x) => (Array.isArray(x) ? x : []);

// Two columns of dots (animals left, industries right) joined by a Bezier ribbon per pair named together. The height
// the layout needs is flowHeight(chart); `height` here is only the box nodes must stay inside.
export function flowHeight(chart, width) {
  const rows = Math.max(list(chart && chart.animals).length, list(chart && chart.industries).length, 1);
  return FLOW_PAD * 2 + (rows - 1) * (isPhoneFlow(width) ? NARROW_ROW_GAP : ROW_GAP);
}

export function flowLayout(chart, { width, height }) {
  const animals = list(chart && chart.animals);
  const industries = list(chart && chart.industries);
  const edges = list(chart && chart.edges);
  const narrow = isPhoneFlow(width);
  const rowGap = narrow ? NARROW_ROW_GAP : ROW_GAP;
  const labelW = narrow ? Math.round(clamp(width * 0.36, 84, 112)) : clamp(width * 0.28, 110, 200);
  const chars = Math.floor((labelW - 14) / NARROW_CHAR_PX);
  const x1 = labelW;
  const x2 = width - labelW;
  const place = (items) => {
    const span = Math.max(0, height - FLOW_PAD * 2);
    const gap = items.length > 1 ? Math.min(rowGap, span / (items.length - 1)) : 0;
    return items.map((n, i) => ({ code: n.code, label: n.label, count: n.count, y: FLOW_PAD + i * gap, ...(narrow ? { lines: wrapWords(n.label, chars) } : {}) }));
  };
  const A = place(animals);
  const I = place(industries);
  const ay = new Map(A.map((n) => [n.code, n.y]));
  const iy = new Map(I.map((n) => [n.code, n.y]));
  const max = Math.max(1, ...edges.map((e) => e.count));
  const k = (x2 - x1) * 0.35;
  const ribbons = edges
    .filter((e) => ay.has(e.a) && iy.has(e.i))
    .map((e) => ({
      a: e.a, i: e.i, count: e.count,
      d: `M ${x1} ${ay.get(e.a)} C ${x1 + k} ${ay.get(e.a)}, ${x2 - k} ${iy.get(e.i)}, ${x2} ${iy.get(e.i)}`,
      w: Math.round((MIN_RIBBON + (e.count / max) * (MAX_RIBBON - MIN_RIBBON)) * 100) / 100,
    }));
  return { animals: A, industries: I, ribbons, x1, x2, narrow };
}

// Which ribbons and dots stay lit when one animal or industry is picked (null = everything).
export function isolate(chart, focus) {
  const edges = list(chart && chart.edges);
  const nodes = [...list(chart && chart.animals), ...list(chart && chart.industries)].map((n) => n.code);
  if (!focus) return { activeEdges: new Set(edges.map((e) => `${e.a}|${e.i}`)), activeNodes: new Set(nodes) };
  const mine = edges.filter((e) => (focus.kind === 'animal' ? e.a : e.i) === focus.code);
  const activeNodes = new Set(mine.length ? [focus.code] : []);
  for (const e of mine) { activeNodes.add(e.a); activeNodes.add(e.i); }
  return { activeEdges: new Set(mine.map((e) => `${e.a}|${e.i}`)), activeNodes };
}

export function flowTable(chart) {
  const name = new Map([...list(chart && chart.animals), ...list(chart && chart.industries)].map((n) => [n.code, n.label]));
  const rows = list(chart && chart.edges)
    .filter((e) => name.has(e.a) && name.has(e.i))
    .sort((a, b) => b.count - a.count || (name.get(a.a) < name.get(b.a) ? -1 : 1))
    .map((e) => [name.get(e.a), name.get(e.i), String(e.count)]);
  return { head: ['Animal', 'Industry', 'Songs'], rows };
}

// ---- world treemap --------------------------------------------------------------------------------------------
// The phone form of the treemap: every group as a bar, under its world, all on one scale.
const MIN_WORLD_BAR = 2; // percent of the track

export function worldBars(kindData) {
  const worlds = list(kindData && kindData.worlds)
    .map((w) => ({ w, rows: list(w.children).filter((c) => isNum(c.count) && c.count > 0).slice().sort((a, b) => b.count - a.count) }))
    .filter((x) => x.rows.length > 0);
  const max = Math.max(1, ...worlds.flatMap((x) => x.rows.map((c) => c.count)));
  return worlds.map(({ w, rows }) => ({
    key: w.key,
    title: w.title,
    songs: w.songs,
    rows: rows.map((c) => ({ code: c.code, label: c.label, count: c.count, widthPct: Math.round(Math.max(MIN_WORLD_BAR, (c.count / max) * 100) * 10) / 10 })),
  }));
}
export const TREEMAP_MIN_WIDTH = 560;
const WORLD_PAD = 2;
const WORLD_HEADER = 18;
const LABEL_MIN_W = 56;
const LABEL_MIN_H = 26;
const CHAR_W = 7; // generous width of a bold 12px label character, so a label never overruns its block

// Squarified treemap (Bruls, Huizing and van Wijk): the cells tile the rectangle, each area proportional to its value.
// Values of zero or less are dropped; ties keep input order, so the result is deterministic.
export function squarify(items, rect) {
  const clean = (items || [])
    .map((d, i) => ({ key: d.key, value: d.value, i }))
    .filter((d) => isNum(d.value) && d.value > 0)
    .sort((a, b) => b.value - a.value || a.i - b.i);
  const total = clean.reduce((sum, d) => sum + d.value, 0);
  if (!clean.length || !(rect.w > 0) || !(rect.h > 0)) return [];
  const scale = (rect.w * rect.h) / total;
  const scaled = clean.map((d) => ({ key: d.key, area: d.value * scale }));
  const out = [];

  const worst = (row, side) => {
    if (!row.length || side <= 0) return Infinity;
    let sum = 0;
    let big = 0;
    let small = Infinity;
    for (const r of row) { sum += r.area; big = Math.max(big, r.area); small = Math.min(small, r.area); }
    return Math.max((side * side * big) / (sum * sum), (sum * sum) / (side * side * small));
  };
  const lay = (row, box) => {
    const sum = row.reduce((a, r) => a + r.area, 0);
    if (box.w >= box.h) {
      const colW = sum / box.h;
      let y = box.y;
      for (const r of row) { const h = r.area / colW; out.push({ key: r.key, x: box.x, y, w: colW, h }); y += h; }
      return { x: box.x + colW, y: box.y, w: Math.max(0, box.w - colW), h: box.h };
    }
    const rowH = sum / box.w;
    let x = box.x;
    for (const r of row) { const w = r.area / rowH; out.push({ key: r.key, x, y: box.y, w, h: rowH }); x += w; }
    return { x: box.x, y: box.y + rowH, w: box.w, h: Math.max(0, box.h - rowH) };
  };

  let box = { x: rect.x, y: rect.y, w: rect.w, h: rect.h };
  let row = [];
  for (const item of scaled) {
    const side = Math.min(box.w, box.h);
    if (!row.length || worst([...row, item], side) <= worst(row, side)) {
      row.push(item);
    } else {
      box = lay(row, box);
      row = [item];
    }
  }
  if (row.length) lay(row, box);
  return out;
}

function fitLabel(label, w, h) {
  const text = String(label || '');
  const maxChars = Math.floor((w - 12) / CHAR_W);
  if (w < LABEL_MIN_W || h < LABEL_MIN_H || maxChars < 4) return { showLabel: false, text };
  return { showLabel: true, text: text.length <= maxChars ? text : `${text.slice(0, maxChars - 1).trimEnd()}…` };
}

// Worlds are sized by how many times their groups are named (a song naming two groups counts in both), the groups
// inside by their own counts. A world with no group drawn is left out.
export function treemapLayout(kindData, { width, height }) {
  const worlds = Array.isArray(kindData && kindData.worlds) ? kindData.worlds : [];
  const sized = worlds
    .map((w) => ({ w, children: (Array.isArray(w.children) ? w.children : []).filter((c) => isNum(c.count) && c.count > 0) }))
    .map((x) => ({ ...x, value: x.children.reduce((s, c) => s + c.count, 0) }))
    .filter((x) => x.value > 0);
  const blocks = squarify(sized.map((x) => ({ key: x.w.key, value: x.value })), { x: 0, y: 0, w: width, h: height });
  const byKey = new Map(blocks.map((b) => [b.key, b]));
  return {
    worlds: sized.filter((x) => byKey.has(x.w.key)).map((x) => {
      const b = byKey.get(x.w.key);
      const headerH = b.w >= 90 && b.h >= 70 ? WORLD_HEADER : 0;
      const inner = { x: b.x + WORLD_PAD, y: b.y + WORLD_PAD + headerH, w: b.w - WORLD_PAD * 2, h: b.h - WORLD_PAD * 2 - headerH };
      const cells = squarify(x.children.map((c) => ({ key: c.code, value: c.count })), inner).map((cell) => {
        const c = x.children.find((k) => k.code === cell.key);
        return { code: c.code, label: c.label, count: c.count, x: cell.x, y: cell.y, w: cell.w, h: cell.h, ...fitLabel(c.label, cell.w, cell.h) };
      });
      return { key: x.w.key, title: x.w.title, x: b.x, y: b.y, w: b.w, h: b.h, headerH, cells };
    }),
  };
}

export function treemapTable(chart, kind) {
  const total = isNum(chart && chart.total) ? chart.total : 0;
  const data = chart && chart.kinds ? chart.kinds[kind] : null;
  const rows = [];
  for (const w of Array.isArray(data && data.worlds) ? data.worlds : []) {
    for (const c of Array.isArray(w.children) ? w.children : []) {
      rows.push([c.label, w.title, String(c.count), total >= MIN_SHARE_TOTAL ? `${Math.round((c.count / total) * 100)}%` : '–']);
    }
  }
  return { head: ['Group', 'World', 'Songs', 'Share'], rows };
}
const MIN_SHARE_TOTAL = 10; // the server's MIN_N: a share of a total under this is not quoted
