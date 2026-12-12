// Pure model behind the landing card's miniature: the Over Time lens's Flowing stream for the Genres track, reduced to
// filled path strings in a w x h box. No React, no DOM.
import { buildOverTime, streamLayout } from './overTimeModel.js';
import { areaPath, spreadX } from './overTimeGeometry.js';
import { buildLanes, layoutSound } from './beeswarmModel.js';
import { DEFAULT_PRESET, buildPunchcard, comparisonFor } from './punchcardModel.js';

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
