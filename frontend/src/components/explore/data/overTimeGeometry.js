// Pure geometry behind the Over Time lens: the flat numeric targets the tween glides between, the readers that turn
// those arrays back into per-series values, and the SVG path builders. Fractions only; components scale to pixels.
// No React, no DOM.

export const BUMP_SLOTS = 6;
export const STREAM_SLOTS = 7;
export const OTHER = '_other';

const ON_LINE = 0.95;
const DIM_LINE = 0.2;
const ON_LAYER = 0.86;
const DIM_LAYER = 0.16;

// Every series the lens draws, in stacking order: the top codes, then Other for a single-valued track.
export function seriesKeys(model) {
  if (!model) return [];
  return model.hasOther ? [...model.codes, OTHER] : [...model.codes];
}

// A fixed colour per code slot (by code order); Other is the neutral grey. Tokens only.
export function colourFor(model, key) {
  const i = model && key !== OTHER ? model.codes.indexOf(key) : -1;
  return i >= 0 ? `var(--explore-cat-${i + 1})` : 'var(--explore-not-coded)';
}

// The focus that applies: only a key in the current series, otherwise none.
export function activeFocus(model, focus) {
  return focus && seriesKeys(model).includes(focus) ? focus : null;
}

const lit = (focus, key) => !focus || focus === key;

// [opacity per slot ..., y fraction per slot per decade (rank 1 = 0, last rank = 1) ...]. Unused slots sit at 1,
// opacity 0. The opacities come first so their indices stay fixed when the decade count changes between tracks.
export function bumpTarget(model, focus) {
  const decades = model ? model.decades : [];
  const codes = model ? model.codes : [];
  const span = Math.max(1, codes.length - 1);
  const f = activeFocus(model, focus);
  const ys = [];
  const ops = [];
  for (let s = 0; s < BUMP_SLOTS; s += 1) {
    const code = codes[s];
    for (const d of decades) ys.push(code === undefined ? 1 : ((d.ranks[code] || codes.length) - 1) / span);
    ops.push(code === undefined ? 0 : lit(f, code) ? ON_LINE : DIM_LINE);
  }
  return [...ops, ...ys];
}

export function readBump(values, decadeCount) {
  const ys = [];
  const op = [];
  for (let s = 0; s < BUMP_SLOTS; s += 1) {
    op.push(values[s]);
    ys.push(values.slice(BUMP_SLOTS + s * decadeCount, BUMP_SLOTS + (s + 1) * decadeCount));
  }
  return { ys, op };
}

// [lo per slot per era ..., hi per slot per era ..., opacity per slot], over ALL eras so x stays the era index.
// An era the layout leaves out (100% view under 10 songs) is NaN; an unused slot collapses onto the top of the stack.
export function streamTarget(model, layout, focus) {
  const E = model ? model.eras.length : 0;
  const layers = layout ? layout.layers : [];
  const eraIdx = layout ? layout.eraIdx : [];
  const f = activeFocus(model, focus);
  const lo = [];
  const hi = [];
  const ops = [];
  const top = layers[layers.length - 1];
  for (let s = 0; s < STREAM_SLOTS; s += 1) {
    const layer = layers[s];
    for (let e = 0; e < E; e += 1) {
      const pos = eraIdx.indexOf(e);
      if (pos < 0) { lo.push(NaN); hi.push(NaN); continue; }
      const src = layer || top;
      const l = layer ? src.lo[pos] : top ? top.hi[pos] : 0.5;
      const h = layer ? src.hi[pos] : l;
      lo.push(l);
      hi.push(h);
    }
    ops.push(layer ? (lit(f, layer.key) ? ON_LAYER : DIM_LAYER) : 0);
  }
  return [...lo, ...hi, ...ops];
}

export function readStream(values, eraCount) {
  const lo = [];
  const hi = [];
  const op = [];
  const block = STREAM_SLOTS * eraCount;
  for (let s = 0; s < STREAM_SLOTS; s += 1) {
    lo.push(values.slice(s * eraCount, (s + 1) * eraCount));
    hi.push(values.slice(block + s * eraCount, block + (s + 1) * eraCount));
    op.push(values[2 * block + s]);
  }
  return { lo, hi, op };
}

const n1 = v => v.toFixed(1);

// A smooth line through (xs[i], ys[i]); non-finite points are skipped. Fewer than two points draw nothing.
export function linePath(xs, ys) {
  const pts = xs.map((x, i) => [x, ys[i]]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
  if (pts.length < 2) return '';
  let d = `M${n1(pts[0][0])},${n1(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const mx = (x0 + x1) / 2;
    d += ` C${n1(mx)},${n1(y0)} ${n1(mx)},${n1(y1)} ${n1(x1)},${n1(y1)}`;
  }
  return d;
}

// A closed smooth band between `top` and `bot`, over the points where both are finite.
export function areaPath(xs, top, bot) {
  const idx = xs.map((_, i) => i).filter(i => Number.isFinite(xs[i]) && Number.isFinite(top[i]) && Number.isFinite(bot[i]));
  if (idx.length < 2) return '';
  const upper = linePath(idx.map(i => xs[i]), idx.map(i => top[i]));
  const rx = [...idx].reverse();
  const lower = linePath(rx.map(i => xs[i]), rx.map(i => bot[i]));
  return `${upper} L${lower.slice(1)} Z`;
}

// The layer under a height fraction (0 = bottom) in era `eraIndex`, or null.
export function layerAt(layout, eraIndex, frac) {
  if (!layout) return null;
  const pos = layout.eraIdx.indexOf(eraIndex);
  if (pos < 0) return null;
  const hit = layout.layers.find(l => l.hi[pos] > l.lo[pos] && frac >= l.lo[pos] && frac <= l.hi[pos]);
  return hit ? hit.key : null;
}

// The plotted decade an era falls in (by its first year, or its last for the open pre-1980 era), or -1.
export function decadeIndexForEra(decades, era) {
  if (!era || !Array.isArray(decades)) return -1;
  const year = era.from ?? era.to;
  const decade = Math.floor(year / 10) * 10;
  return decades.findIndex(d => d.decade === decade);
}

// The selected era: the requested index when it exists, else the third era from the end (or the first).
export function pickEra(count, requested) {
  if (count <= 0) return -1;
  if (Number.isInteger(requested) && requested >= 0 && requested < count) return requested;
  return Math.max(0, count - 3);
}

// x for item i of `count` spread across [left, left + width]; a lone item sits in the middle.
export function spreadX(i, count, left, width) {
  return count <= 1 ? left + width / 2 : left + (i / (count - 1)) * width;
}

// Nearest item index for a pointer x, given the same spread.
export function indexAtX(px, count, left, width) {
  if (count <= 1) return 0;
  const i = Math.round(((px - left) / width) * (count - 1));
  return Math.min(count - 1, Math.max(0, i));
}
