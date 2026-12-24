// Theme Arcs geometry: dots on a baseline, arcs over the top. Pure and deterministic.

export const ARCS_MIN_WIDTH = 720;
export const BASE_Y = 295;
export const HEIGHT = 445;
export const PAD = 55;

const MIN_R = 5.5;
const MAX_R = 14;
const MAX_RY = 260;
const MIN_RY = 26;
const STANDOUT_MAX_SW = 6.5;
const STANDOUT_MIN_SW = 1.4;
const PARTNER_SW = 1.6;
const LABEL_GAP = 20;
const SAMPLES = 24;
// Dot labels are drawn in full, rotated 70 degrees (the chart draws them at 11px); the box grows to hold the longest.
const LABEL_PX = 6.3;
const LABEL_SIN = Math.sin((70 * Math.PI) / 180);
const LABEL_COS = Math.cos((70 * Math.PI) / 180);

export function arcsMinWidth() { return ARCS_MIN_WIDTH; }

export function layoutArcs(model, width) {
  const w = Number.isFinite(width) && width > 0 ? width : ARCS_MIN_WIDTH;
  const nodesIn = (model && model.nodes) || [];
  const arcsIn = (model && model.arcs) || [];
  const maxN = nodesIn.reduce((m, n) => Math.max(m, n.n), 1);
  const count = nodesIn.length;

  const textPx = nodesIn.map(n => (n.label.length + String(n.n).length + 3) * LABEL_PX);
  const xAt = (i, padL) => (count === 1 ? w / 2 : padL + ((w - padL - PAD) * i) / (count - 1));
  // Widen the left margin when a rotated label would otherwise run off the left edge of the box.
  let padL = PAD;
  for (let pass = 0; pass < 3; pass += 1) {
    const need = Math.max(0, ...textPx.map((t, i) => t * LABEL_COS - xAt(i, padL) + 2));
    if (need <= 0 || padL >= w / 3) break;
    padL = Math.min(w / 3, padL + Math.ceil(need));
  }
  const nodes = nodesIn.map((n, i) => ({
    code: n.code,
    x: xAt(i, padL),
    y: BASE_Y,
    r: Math.max(MIN_R, Math.sqrt(n.n / maxN) * MAX_R),
  }));
  const at = new Map(nodes.map(n => [n.code, n]));

  const maxLift = arcsIn.reduce((m, a) => (a.stands ? Math.max(m, a.lift) : m), 0) || 1;
  const arcs = [];
  for (const a of arcsIn) {
    const na = at.get(a.a);
    const nb = at.get(a.b);
    if (!na || !nb) continue;
    const x1 = Math.min(na.x, nb.x);
    const x2 = Math.max(na.x, nb.x);
    const width2 = x2 - x1;
    const rx = width2 / 2;
    const ry = Math.min(MAX_RY, Math.max(MIN_RY, width2 * 0.42));
    const sw = a.stands
      ? Math.min(STANDOUT_MAX_SW, STANDOUT_MIN_SW + (a.lift / maxLift) * 4.5)
      : PARTNER_SW;
    arcs.push({
      key: a.key, a: a.a, b: a.b, x1, x2, rx, ry, sw, stands: !!a.stands,
      d: `M ${x1},${BASE_Y} A ${rx},${ry} 0 0,1 ${x2},${BASE_Y}`,
    });
  }

  const labels = nodes.map(n => ({ code: n.code, x: n.x, y: BASE_Y + LABEL_GAP + n.r }));
  const longest = Math.max(0, ...textPx);
  const h = Math.max(HEIGHT, Math.ceil(BASE_Y + LABEL_GAP + MAX_R + longest * LABEL_SIN + 8));
  return { w, h, baseY: BASE_Y, nodes, arcs, labels };
}

function arcDistance(arc, x, y) {
  const cx = (arc.x1 + arc.x2) / 2;
  // About one sample per 2 px of the curve (a half-ellipse is at most pi * the larger radius long), so a wide arc is
  // as easy to point at as a short one.
  const samples = Math.max(SAMPLES, Math.ceil((Math.PI * Math.max(arc.rx, arc.ry)) / 2));
  let best = Infinity;
  for (let i = 0; i <= samples; i += 1) {
    const t = (Math.PI * i) / samples;
    const px = cx - arc.rx * Math.cos(t);
    const py = BASE_Y - arc.ry * Math.sin(t);
    const d = Math.hypot(px - x, py - y);
    if (d < best) best = d;
  }
  return best;
}

export function hitTest(layout, x, y, visibleKeys) {
  if (!layout || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  let node = null;
  let nodeD = Infinity;
  for (const n of layout.nodes) {
    const d = Math.hypot(n.x - x, n.y - y);
    if (d <= n.r + 4 && d < nodeD) { node = n; nodeD = d; }
  }
  if (node) return { kind: 'node', code: node.code };
  if (!visibleKeys || typeof visibleKeys.has !== 'function') return null;
  let hit = null;
  let hitD = Infinity;
  for (const a of layout.arcs) {
    if (!visibleKeys.has(a.key)) continue;
    const d = arcDistance(a, x, y);
    const reach = Math.max(6, a.sw / 2 + 4);
    if (d > reach) continue;
    if (d < hitD - 1e-9 || (Math.abs(d - hitD) <= 1e-9 && a.stands && !hit.stands)) { hit = a; hitD = d; }
  }
  return hit ? { kind: 'arc', key: hit.key } : null;
}

// While the pointer is on one of the hovered idea's own arcs, the idea stays hovered (so its partner arcs do not vanish).
export function keepHover(hoverCode, arc) {
  return hoverCode && arc && (arc.a === hoverCode || arc.b === hoverCode) ? hoverCode : null;
}

// The phone layout: ideas in a list down the side (under their family headings), arcs bulging to the right.
export const COLUMN = { rowH: 28, headH: 24, padT: 4, minR: 4, maxR: 10, labelGap: 14, reach: 12 };

export function layoutColumn(model, width) {
  const w = Number.isFinite(width) && width > 0 ? width : 320;
  const nodesIn = (model && model.nodes) || [];
  const arcsIn = (model && model.arcs) || [];
  const familiesIn = (model && model.families) || [];
  const maxN = nodesIn.reduce((m, n) => Math.max(m, n.n), 1);
  const nodeX = Math.round(Math.min(200, Math.max(150, w * 0.6)));
  const startsAt = new Map(familiesIn.map(f => [f.from, f]));

  const nodes = [];
  const families = [];
  let y = COLUMN.padT;
  nodesIn.forEach((n, i) => {
    const family = startsAt.get(i);
    if (family) {
      families.push({ id: family.id, name: family.name, y: y + COLUMN.headH - 8, colourIndex: n.groupIndex });
      y += COLUMN.headH;
    }
    nodes.push({ code: n.code, x: nodeX, y: y + COLUMN.rowH / 2, r: Math.max(COLUMN.minR, Math.sqrt(n.n / maxN) * COLUMN.maxR) });
    y += COLUMN.rowH;
  });

  const at = new Map(nodes.map(n => [n.code, n]));
  const room = Math.max(24, w - nodeX - 6);
  const maxLift = arcsIn.reduce((m, a) => (a.stands ? Math.max(m, a.lift) : m), 0) || 1;
  const arcs = [];
  for (const a of arcsIn) {
    const na = at.get(a.a);
    const nb = at.get(a.b);
    if (!na || !nb) continue;
    const y1 = Math.min(na.y, nb.y);
    const y2 = Math.max(na.y, nb.y);
    const rx = Math.min(room, 16 + (y2 - y1) * 0.42);
    const ry = (y2 - y1) / 2;
    const sw = a.stands ? Math.min(STANDOUT_MAX_SW, STANDOUT_MIN_SW + (a.lift / maxLift) * 4.5) : PARTNER_SW;
    arcs.push({ key: a.key, a: a.a, b: a.b, y1, y2, rx, ry, sw, stands: !!a.stands, d: `M ${nodeX},${y1} A ${rx},${ry} 0 0,1 ${nodeX},${y2}` });
  }
  return { w, h: y + 6, nodeX, nodes, arcs, families };
}

// A tap on a row (its name or dot) is that idea; to the right of the dots, a tap on a drawn arc is that pair.
export function hitColumn(layout, x, y, visibleKeys) {
  if (!layout || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  if (x <= layout.nodeX + COLUMN.reach) {
    const node = layout.nodes.find(n => Math.abs(n.y - y) <= COLUMN.rowH / 2);
    return node ? { kind: 'node', code: node.code } : null;
  }
  if (!visibleKeys || typeof visibleKeys.has !== 'function') return null;
  let hit = null;
  let hitD = Infinity;
  for (const a of layout.arcs) {
    if (!visibleKeys.has(a.key)) continue;
    const cy = (a.y1 + a.y2) / 2;
    const samples = Math.max(SAMPLES, Math.ceil((Math.PI * Math.max(a.rx, a.ry)) / 2));
    for (let i = 0; i <= samples; i += 1) {
      const t = (Math.PI * i) / samples;
      const d = Math.hypot(layout.nodeX + a.rx * Math.sin(t) - x, cy - a.ry * Math.cos(t) - y);
      if (d <= Math.max(6, a.sw / 2 + 4) && d < hitD) { hit = a; hitD = d; }
    }
  }
  return hit ? { kind: 'arc', key: hit.key } : null;
}
