import { colourScale } from '../palette';
import { NOT_CODED, REST } from './worldModel.js';

// Legend entries -> Map(code -> css colour). The validated palette has seven slots, so only the coloured entries are
// handed to colourScale; "Other" gets a pale neutral and "Not coded" the palette's own neutral.
export const REST_COLOUR = '#c9c0b3';

export function buildColours(entries, label) {
  const coloured = entries.filter(e => e.code !== REST && e.code !== NOT_CODED);
  const scale = colourScale(coloured, label);
  const map = new Map();
  for (const e of entries) map.set(e.code, e.code === REST ? REST_COLOUR : scale(e.code));
  return map;
}
