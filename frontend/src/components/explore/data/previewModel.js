// Pure model behind the landing card's miniature: the Over Time lens's Flowing stream for the Genres track, reduced to
// filled path strings in a w x h box. No React, no DOM.
import { buildOverTime, streamLayout } from './overTimeModel.js';
import { areaPath, spreadX } from './overTimeGeometry.js';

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
