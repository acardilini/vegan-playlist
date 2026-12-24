// Pure model behind the Sound Shape lens (a lane of dots per group, one dot per song). No React, no DOM.
import { MIN_N, countSongsBy, rankKeys } from './lensCommon.js';

export const METRICS = {
  bpm: { id: 'bpm', label: 'Speed', unit: 'BPM', field: 'bpm', digits: 0 },
  lufs: { id: 'lufs', label: 'Loudness', unit: 'LUFS', field: 'lufs', digits: 1 },
};

export const GROUPS = {
  genre: { id: 'genre', label: 'Genre', labelKey: 'genres', max: 7, valuesOf: s => (s.g ? [s.g] : []) },
  voice: { id: 'voice', label: 'Vocal style', labelKey: 'avoc', max: 6, valuesOf: s => s.avoc || [] },
};

const metricOf = id => (Object.hasOwn(METRICS, id) ? METRICS[id] : METRICS.bpm);
const groupOf = id => (Object.hasOwn(GROUPS, id) ? GROUPS[id] : GROUPS.genre);

const isMeasure = v => typeof v === 'number' && Number.isFinite(v);

// Linear interpolation between the two nearest ranks. sortedAscending must be sorted.
export function quantile(sortedAscending, p) {
  const n = sortedAscending.length;
  if (n === 0) return null;
  const pos = (n - 1) * p;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sortedAscending[lo] + (sortedAscending[hi] - sortedAscending[lo]) * (pos - lo);
}

// A song counts only when its audio was analysed and the measure is a real number.
// Lanes are the top `max` codes by measured-song count; the floor cuts the tail after ranking.
export function buildLanes(songs, { metric, group } = {}) {
  const m = metricOf(metric);
  const g = groupOf(group);
  const audio = (songs || []).filter(s => s.ha);
  const measured = audio.filter(s => isMeasure(s[m.field]));

  const counts = countSongsBy(measured, g.valuesOf);
  const ranked = rankKeys(counts, [...counts.keys()]).slice(0, g.max).filter(r => r.count >= MIN_N);

  const lanes = ranked.map((row, colourIndex) => {
    const inLane = measured
      .filter(s => new Set(g.valuesOf(s)).has(row.key))
      .sort((a, b) => b[m.field] - a[m.field] || a.id - b.id);
    const values = inLane.map(s => s[m.field]).sort((a, b) => a - b);
    return {
      key: row.key,
      colourIndex,
      n: inLane.length,
      median: quantile(values, 0.5),
      q1: quantile(values, 0.25),
      q3: quantile(values, 0.75),
      songs: inLane,
    };
  });

  const ids = new Set();
  for (const lane of lanes) for (const s of lane.songs) ids.add(s.id);

  return {
    metric: m.id,
    group: g.id,
    audio: audio.length,
    measured: measured.length,
    placements: lanes.reduce((sum, l) => sum + l.n, 0),
    distinct: ids.size,
    lanes,
  };
}

const STEPS = [0.5, 1, 2, 2.5, 5, 10, 20, 25, 30, 50, 100, 200];
const PAD = 0.03;
const MAX_TICKS = 8;

// One axis for every lane. Never clamped: lo and hi sit just outside the data.
export function axisFor(values) {
  const vs = (values || []).filter(isMeasure);
  if (vs.length === 0) return { lo: 0, hi: 1, step: 1, ticks: [] };
  let min = vs[0];
  let max = vs[0];
  for (const v of vs) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const pad = max > min ? (max - min) * PAD : 1;
  const lo = min - pad;
  const hi = max + pad;
  const span = hi - lo;
  const step = STEPS.find(s => span / s <= MAX_TICKS) ?? STEPS[STEPS.length - 1];
  const ticks = [];
  for (let k = Math.ceil(lo / step); k * step <= hi; k += 1) {
    const v = k * step;
    ticks.push(v === 0 ? 0 : v);
  }
  return { lo, hi, step, ticks };
}

// Beeswarm y per point (input order). Greedy: x ascending then id, nearest free offset to the lane's centre line.
export function placeLane(xs, { cy, r, laneH }) {
  const minDist = 2.15 * r;
  const stepY = 0.85 * minDist;
  const maxDy = 0.41 * laneH;
  const order = xs.map((p, i) => ({ ...p, i })).sort((a, b) => a.x - b.x || a.id - b.id);

  const offsets = [0];
  for (let k = 1; k * stepY <= maxDy; k += 1) offsets.push(k * stepY, -k * stepY);

  const ys = new Array(xs.length);
  const placed = [];
  let from = 0; // first placed dot still within minDist of x (placed is x ascending)
  for (const p of order) {
    while (from < placed.length && p.x - placed[from].x >= minDist) from += 1;
    const near = placed.slice(from);
    let y = null;
    for (const off of offsets) {
      const cand = cy + off;
      if (near.every(q => Math.hypot(q.x - p.x, q.y - cand) >= minDist - 1e-9)) {
        y = cand;
        break;
      }
    }
    if (y === null) {
      const jitter = (((p.id * 37) % 17) / 16) * 2 - 1;
      y = cy + jitter * 0.82 * maxDy;
    }
    placed.push({ x: p.x, y });
    ys[p.i] = y;
  }
  return ys;
}

const EDGE_NEAR = 64;

export function layoutSound(built, width, {
  gutter = 120, rightPad = 24, laneH = 64, r = 3, padT = 8, padB = 34, head = 0,
} = {}) {
  const field = metricOf(built.metric).field;
  const lanes = built.lanes;
  const axis = axisFor(lanes.flatMap(l => l.songs.map(s => s[field])));
  const plotW = width - gutter - rightPad;
  const xOf = v => gutter + ((v - axis.lo) / (axis.hi - axis.lo)) * plotW;

  const seen = new Map(); // song id -> lanes that already placed it
  const dots = [];
  const laneRows = [];
  const medians = [];
  lanes.forEach((lane, i) => {
    const top = padT + i * (head + laneH);
    const cy = top + head + laneH / 2;
    laneRows.push({ key: lane.key, cy, top, bottom: top + head + laneH });
    const pts = lane.songs.map(s => ({ id: s.id, x: xOf(s[field]) }));
    const ys = placeLane(pts, { cy, r, laneH });
    lane.songs.forEach((s, j) => {
      const occurrence = seen.get(s.id) || 0;
      seen.set(s.id, occurrence + 1);
      dots.push({
        key: `${s.id}:${occurrence}`, id: s.id, laneKey: lane.key, x: pts[j].x, y: ys[j], r, colourIndex: lane.colourIndex,
      });
    });
    const mx = xOf(lane.median);
    medians.push({ laneKey: lane.key, x: mx, value: lane.median, anchor: width - mx <= EDGE_NEAR ? 'end' : 'start' });
  });

  return {
    width,
    height: padT + lanes.length * (head + laneH) + padB,
    axis,
    ticks: axis.ticks.map(value => ({ value, x: xOf(value) })),
    lanes: laneRows,
    dots,
    medians,
  };
}
