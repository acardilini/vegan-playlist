// Pure model behind the landing card's miniature: the Over Time lens's Flowing stream for the Genres track, reduced to
// filled path strings in a w x h box. No React, no DOM.
import { buildOverTime, streamLayout } from './overTimeModel.js';
import { areaPath, spreadX } from './overTimeGeometry.js';
import { buildLanes, layoutSound } from './beeswarmModel.js';
import { DEFAULT_PRESET, buildPunchcard, comparisonFor } from './punchcardModel.js';
import { buildAnimals } from './animalsModel.js';
import { buildMic, micDotRadius } from './micModel.js';
import { buildArcs } from './themesModel.js';

const SOUND_LANES = 4;
const round1 = n => Math.round(n * 10) / 10;

const PAD = 6;

// One closed band per series, bottom to top, in the lens's own stacking order (so the card shows the same shape the
// lens opens with). Fewer than two eras, or no coded songs, draws nothing. A series with no thickness is left out.
export function overTimePreview(songs, years, { w = 320, h = 150 } = {}) {
  const model = buildOverTime(songs || [], { track: 'genre', years: Array.isArray(years) ? years : [null, null] });
  if (model.codes.length === 0) return { layers: [] };
  const layout = streamLayout(model, 'stream');
  if (layout.eraIdx.length < 2) return { layers: [] };

  const count = layout.eraIdx.length;
  const xs = layout.eraIdx.map((_, i) => spreadX(i, count, 0, w));
  const inner = h - 2 * PAD;
  const y = frac => h - PAD - frac * inner;

  const layers = [];
  for (const layer of layout.layers) {
    if (!layer.hi.some((hi, i) => hi > layer.lo[i])) continue;
    const d = areaPath(xs, layer.hi.map(y), layer.lo.map(y));
    if (d) layers.push({ key: layer.key, d, colourIndex: model.codes.indexOf(layer.key) });
  }
  return { layers };
}

// The Sound Shape lens in miniature: its first four genre lanes (tempo), one dot per song. Each lane is ONE path of
// zero-length segments ("M x y h0 ...") drawn with a round linecap, so a card holds ~4 elements, not ~1,000. No
// analysed audio draws nothing.
export function soundPreview(songs, { w = 320, h = 150 } = {}) {
  const built = buildLanes(songs || [], { metric: 'bpm', group: 'genre' });
  const lanes = built.lanes.slice(0, SOUND_LANES);
  if (lanes.length === 0) return { lanes: [] };
  const laneH = (h - 12) / lanes.length;
  const layout = layoutSound({ ...built, lanes }, w, { gutter: 6, rightPad: 6, padT: 6, padB: 6, laneH, r: 1.3 });
  return {
    lanes: lanes.map(lane => ({
      key: lane.key,
      colourIndex: lane.colourIndex,
      d: layout.dots.filter(dot => dot.laneKey === lane.key).map(dot => `M${round1(dot.x)} ${round1(dot.y)}h0`).join(''),
    })),
  };
}

// The Punchcard card's miniature: the default comparison's grid as dots (size = share of the row, standouts flagged),
// evenly spread over the picture. Decorative, so no labels. Empty when too few songs carry both traits.
export function punchcardPreview(songs, { w = 320, h = 150 } = {}) {
  const built = buildPunchcard(songs || [], comparisonFor({ preset: DEFAULT_PRESET }));
  if (built.rows.length === 0 || built.cols.length === 0) return { dots: [] };
  const pad = 10;
  const cellW = (w - 2 * pad) / built.cols.length;
  const cellH = (h - 2 * pad) / built.rows.length;
  const maxR = Math.max(1.2, Math.min(cellW, cellH) / 2 - 1);
  return {
    dots: built.cells.map(c => ({
      x: round1(pad + (c.c + 0.5) * cellW),
      y: round1(pad + (c.r + 0.5) * cellH),
      r: round1(Math.max(1.2, Math.sqrt(built.maxPct > 0 ? c.pct / built.maxPct : 0) * maxR)),
      standout: c.standout,
    })),
  };
}

// The Animals & Industries card's miniature: the named animals' bubbles, three columns (one per group) with up to four
// bubbles each, the biggest first, sized by song count. Decorative, so no labels. Empty when no subject has a bubble.
const ANIMALS_PER_COLUMN = 4;
export function animalsPreview(songs, labels, { w = 320, h = 150 } = {}) {
  const built = buildAnimals(songs, labels, { mode: 'animals' });
  if (built.bubbles.length === 0) return { bubbles: [] };
  const pad = 8;
  const colW = w / 3;
  const rowH = (h - 2 * pad) / ANIMALS_PER_COLUMN;
  const maxR = Math.min(colW / 2 - 12, rowH / 2 - 0.5);
  const maxN = Math.max(...built.bubbles.map(b => b.n));
  const out = [];
  built.groups.forEach((g) => {
    const slot = Math.max(0, ['farmed', 'companion', 'wildlife'].indexOf(g.id));
    const mine = built.bubbles.filter(b => b.group === g.id).sort((a, b) => b.n - a.n).slice(0, ANIMALS_PER_COLUMN);
    mine.forEach((b, i) => {
      out.push({
        x: round1(colW * (slot + 0.5) + (i % 2 === 0 ? -1 : 1) * 14),
        y: round1(pad + (i + 0.5) * rowH),
        r: round1(Math.max(3, Math.sqrt(b.n / maxN) * maxR)),
        colourIndex: b.colourIndex,
      });
    });
  });
  return { bubbles: out };
}

// The Holding the Mic card's miniature: a share bar per voice (scaled to the biggest) and its Emotions dots (size =
// share of the voice, standouts flagged). Decorative, so no labels. Empty when fewer than two voices are drawn.
const MIC_BAR_MAX = 70;
const MIC_DOT_R_MAX = 16; // micDotRadius' own ceiling, scaled down to fit a row
export function micPreview(songs, { w = 320, h = 150 } = {}) {
  const model = buildMic(songs, { cmp: 'emo' });
  if (model.voices.length < 2) return { rows: [] };
  const pad = 10;
  const rowH = (h - 2 * pad) / model.voices.length;
  const maxR = Math.max(1.2, Math.min(rowH / 2 - 1, 8));
  const dotsLeft = pad + MIC_BAR_MAX + 14;
  const colW = (w - pad - dotsLeft) / Math.max(1, model.cols.length);
  const maxShare = Math.max(...model.voices.map(v => v.share));
  return {
    rows: model.voices.map((v, i) => ({
      y: round1(pad + (i + 0.5) * rowH),
      bar: round1(Math.max(2, (v.share / maxShare) * MIC_BAR_MAX)),
      dots: model.cols.map((_, ci) => {
        const cell = v.cells.find(c => c.c === ci);
        return {
          x: round1(dotsLeft + (ci + 0.5) * colW),
          r: round1(Math.max(1.2, Math.min(micDotRadius(cell ? cell.pct : 0) * (maxR / MIC_DOT_R_MAX), maxR))),
          standout: Boolean(cell && cell.standout),
        };
      }),
    })),
  };
}

// The Theme Arcs card's picture: every drawn theme as a dot on a line, an arc over each pairing that stands out. Same
// half-ellipse shape as the lens (`layoutArcs`), scaled to fit the box. Fewer than two drawn ideas -> nothing.
export function themesPreview(songs, labels, { w = 320, h = 150 } = {}) {
  const model = buildArcs(Array.isArray(songs) ? songs : [], labels, { idea: 'thm' });
  if (model.nodes.length < 2) return { dots: [], arcs: [] };
  const pad = 12;
  const y = round1(h * 0.7);
  const step = (w - 2 * pad) / (model.nodes.length - 1);
  const maxN = Math.max(...model.nodes.map(n => n.n));
  const at = new Map();
  const dots = model.nodes.map((n, i) => {
    const dot = { x: round1(pad + i * step), y, r: round1(2 + 3 * Math.sqrt(n.n / maxN)), colourIndex: n.groupIndex };
    at.set(n.code, dot);
    return dot;
  });
  const maxLift = Math.max(1, ...model.arcs.filter(a => a.stands).map(a => a.lift));
  const arcs = model.arcs.filter(a => a.stands).map((a) => {
    const x1 = Math.min(at.get(a.a).x, at.get(a.b).x);
    const x2 = Math.max(at.get(a.a).x, at.get(a.b).x);
    const sw = round1(1 + 2 * (a.lift / maxLift));
    const ry = round1(Math.min(y - 4 - sw / 2, Math.max(8, (x2 - x1) * 0.42)));
    return { d: `M ${x1},${y} A ${round1((x2 - x1) / 2)},${ry} 0 0,1 ${x2},${y}`, sw };
  });
  return { dots, arcs };
}
