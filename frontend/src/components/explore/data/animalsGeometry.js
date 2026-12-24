// Layout for the Animals & Industries lens: where each bubble sits, where each song dot sits inside
// its bubble, where each label goes. Pure: no React, no DOM, no random source (same input, same picture).
import { MODES } from './animalsModel.js';
import { wrapWords } from './lensCommon.js';

export const DESIGN_W = 1080;
export const DESIGN_H = 510;
export const BASE_R = 76;
export const MIN_R = 17;
export const GAP_SAME = 14;
export const GAP_OTHER = 56;
export const ANIMALS_MIN_WIDTH = 760;
export const LABEL_CHAR_PX = 7;
export const LABEL_H = 14;
const MIN_HEIGHT = 360;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const MARGIN_SIDE = 82;
const MARGIN_TOP = 58;
const MARGIN_BOTTOM = 38;
const HEADING_Y = 24;
const LABEL_EDGE = 8;
const LABEL_TOP = 38;

export function animalsMinWidth() {
  return ANIMALS_MIN_WIDTH;
}

const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

// Spiral positions for n dots around (0, 0): entry k at c*sqrt(k + 0.5), turned k golden angles.
function spiralUnit(n) {
  const pts = [];
  for (let k = 0; k < n; k += 1) {
    const rho = Math.sqrt(k + 0.5);
    pts.push([rho * Math.cos(k * GOLDEN), rho * Math.sin(k * GOLDEN)]);
  }
  return pts;
}

function minPairDistance(pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length; i += 1) {
    for (let j = i + 1; j < pts.length; j += 1) {
      best = Math.min(best, dist(pts[i][0], pts[i][1], pts[j][0], pts[j][1]));
    }
  }
  return best;
}

// Dot radius and spacing for a bubble of n dots and ring radius r: every dot inside the ring, none touching.
function packDots(n, r) {
  const unit = spiralUnit(n);
  const dMin = n > 1 ? minPairDistance(unit) : 2;
  const k0 = 0.5 * dMin * 0.9;
  const rhoMax = Math.sqrt(n - 0.5);
  let c = r / (rhoMax + k0);
  let dr = k0 * c;
  if (dr > 6) {
    dr = 6;
    c = (r - dr) / rhoMax;
  }
  return { c, dr, unit };
}

function placeBubbles(built, width, height, scale) {
  const order = MODES[built.mode].groupOrder;
  const maxN = Math.max(...built.bubbles.map((b) => b.n));
  const top = MARGIN_TOP * scale;
  const bottom = height - MARGIN_BOTTOM * scale;
  const cy = (top + bottom) / 2;
  const side = MARGIN_SIDE * scale;
  const seenInGroup = new Map();
  const items = built.bubbles.map((b) => {
    const slot = Math.max(0, order.indexOf(b.group));
    const cx = (width * (2 * slot + 1)) / 6;
    const i = seenInGroup.get(b.group) || 0;
    seenInGroup.set(b.group, i + 1);
    const r = Math.max(MIN_R, Math.sqrt(b.n / maxN) * BASE_R) * scale;
    const reach = 40 * Math.sqrt(i) * scale;
    return { b, r, cx, cy, x: cx + reach * Math.cos(i * GOLDEN), y: cy + reach * Math.sin(i * GOLDEN) };
  });

  const clamp = (it) => {
    it.x = Math.min(Math.max(it.x, side / 2 + it.r), width - side / 2 - it.r);
    it.y = Math.min(Math.max(it.y, top + it.r), bottom - it.r);
  };
  const push = () => {
    let worst = 0;
    for (let i = 0; i < items.length; i += 1) {
      for (let j = i + 1; j < items.length; j += 1) {
        const a = items[i];
        const q = items[j];
        const gap = (a.b.group === q.b.group ? GAP_SAME : GAP_OTHER) * scale;
        const need = a.r + q.r + gap;
        let dx = q.x - a.x;
        let dy = q.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d >= need) continue;
        if (d < 1e-6) {
          dx = Math.cos((i + 1) * GOLDEN);
          dy = Math.sin((i + 1) * GOLDEN);
          d = 1;
        }
        const move = (need - d) / 2;
        a.x -= (dx / d) * move;
        a.y -= (dy / d) * move;
        q.x += (dx / d) * move;
        q.y += (dy / d) * move;
        worst = Math.max(worst, need - d);
      }
    }
    return worst;
  };

  for (let step = 0; step < 300; step += 1) {
    for (const it of items) {
      it.x += (it.cx - it.x) * 0.02;
      it.y += (it.cy - it.y) * 0.02;
    }
    push();
    items.forEach(clamp);
  }
  for (let step = 0; step < 400; step += 1) {
    const worst = push();
    items.forEach(clamp);
    if (worst < 0.01) break;
  }
  return items;
}

const OFFSETS = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8].map((k) => (k * Math.PI) / 8);
const REACH = [14, 28, 44, 62, 84, 110, 140, 175, 215];

function boxAround(point, dir, w, h) {
  let anchor = 'middle';
  let left = point.x - w / 2;
  if (dir.x > 0.35) { anchor = 'start'; left = point.x; } else if (dir.x < -0.35) { anchor = 'end'; left = point.x - w; }
  let topY = point.y - h / 2;
  if (dir.y < -0.5) topY = point.y - h; else if (dir.y > 0.5) topY = point.y;
  return { anchor, box: { x: left, y: topY, w, h } };
}

function boxHitsCircle(box, cx, cy, r) {
  const nx = Math.min(Math.max(cx, box.x), box.x + box.w);
  const ny = Math.min(Math.max(cy, box.y), box.y + box.h);
  return Math.hypot(cx - nx, cy - ny) < r;
}

function boxesOverlap(a, b, padX, padY) {
  return a.x < b.x + b.w + padX && b.x < a.x + a.w + padX && a.y < b.y + b.h + padY && b.y < a.y + a.h + padY;
}

// A leader is a short straight segment; these three tests keep it from running through anything else.
function segmentHitsBox(l, b, pad) {
  const steps = Math.max(2, Math.ceil(Math.hypot(l.x2 - l.x1, l.y2 - l.y1) / 2));
  for (let k = 0; k <= steps; k += 1) {
    const x = l.x1 + ((l.x2 - l.x1) * k) / steps;
    const y = l.y1 + ((l.y2 - l.y1) * k) / steps;
    if (x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad) return true;
  }
  return false;
}

function segmentHitsCircle(l, cx, cy, r) {
  const dx = l.x2 - l.x1;
  const dy = l.y2 - l.y1;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((cx - l.x1) * dx + (cy - l.y1) * dy) / len2));
  return Math.hypot(l.x1 + t * dx - cx, l.y1 + t * dy - cy) < r;
}

function segmentsCross(a, b) {
  const d = (a.x2 - a.x1) * (b.y2 - b.y1) - (a.y2 - a.y1) * (b.x2 - b.x1);
  if (Math.abs(d) < 1e-9) return false;
  const t = ((b.x1 - a.x1) * (b.y2 - b.y1) - (b.y1 - a.y1) * (b.x2 - b.x1)) / d;
  const u = ((b.x1 - a.x1) * (a.y2 - a.y1) - (b.y1 - a.y1) * (a.x2 - a.x1)) / d;
  return t > 0 && t < 1 && u > 0 && u < 1;
}

function placeLabels(items, width, height, centres) {
  const result = new Array(items.length);
  const taken = [];
  const leaders = [];
  const inside = (box) => box.x >= LABEL_EDGE && box.x + box.w <= width - LABEL_EDGE && box.y >= LABEL_TOP && box.y + box.h <= height - LABEL_EDGE;
  // A box must clear every ring, label and earlier leader; a leader must clear every other ring, label and leader.
  const clear = (box, self, leader) => inside(box)
    && !items.some((o, i) => boxHitsCircle(box, o.x, o.y, o.r + (i === self ? 4 : 6)))
    && !taken.some((t) => boxesOverlap(box, t, 4, 3))
    && !leaders.some((l) => segmentHitsBox(l, box, 2))
    && (!leader || (
      !items.some((o, i) => i !== self && segmentHitsCircle(leader, o.x, o.y, o.r + 2))
      && !taken.some((t) => segmentHitsBox(leader, t, 2))
      && !leaders.some((l) => segmentsCross(leader, l))
    ));
  const order = items.map((_, i) => i).sort((a, b) => items[b].b.n - items[a].b.n || a - b);

  for (const i of order) {
    const it = items[i];
    const text = it.b.short || it.b.label;
    const w = text.length * LABEL_CHAR_PX;
    const h = LABEL_H;
    const make = (anchor, box, leader) => ({
      code: it.b.code, text, anchor, leader, placed: true, box,
      x: anchor === 'start' ? box.x : anchor === 'end' ? box.x + box.w : box.x + box.w / 2,
      y: box.y + box.h - 3,
    });
    let found = null;

    const gap = 6;
    const beside = [
      ['start', { x: it.x + it.r + gap, y: it.y - h / 2, w, h }],
      ['end', { x: it.x - it.r - gap - w, y: it.y - h / 2, w, h }],
      ['middle', { x: it.x - w / 2, y: it.y - it.r - gap - h, w, h }],
      ['middle', { x: it.x - w / 2, y: it.y + it.r + gap, w, h }],
    ];
    for (const [anchor, box] of beside) {
      if (clear(box, i)) { found = make(anchor, box, null); break; }
    }

    if (!found) {
      const c = centres.get(it.b.group);
      let vx = it.x - c.x;
      let vy = it.y - c.y;
      if (Math.hypot(vx, vy) < 1) { vx = 0; vy = -1; }
      const base = Math.atan2(vy, vx);
      search: for (const reach of REACH) {
        for (const off of OFFSETS) {
          const a = base + off;
          const dir = { x: Math.cos(a), y: Math.sin(a) };
          const end = { x: it.x + dir.x * (it.r + reach), y: it.y + dir.y * (it.r + reach) };
          const { anchor, box } = boxAround(end, dir, w, h);
          const start = { x: it.x + dir.x * it.r, y: it.y + dir.y * it.r };
          const leader = { x1: start.x, y1: start.y, x2: end.x, y2: end.y };
          if (!clear(box, i, leader)) continue;
          found = make(anchor, box, leader);
          break search;
        }
      }
    }

    if (found) {
      taken.push(found.box);
      if (found.leader) leaders.push(found.leader);
      result[i] = found;
    } else {
      result[i] = { code: it.b.code, text, anchor: 'middle', leader: null, placed: false, box: null, x: it.x, y: it.y };
    }
  }
  return result;
}

export function layoutAnimals(built, width) {
  const w = Number.isFinite(width) && width > 0 ? width : DESIGN_W;
  const scale = Math.min(1, w / DESIGN_W);
  if (!built || !Array.isArray(built.bubbles) || built.bubbles.length === 0) {
    return { width: w, height: MIN_HEIGHT, scale, groups: [], bubbles: [], dots: [], labels: [] };
  }
  const height = Math.max(MIN_HEIGHT, Math.round(DESIGN_H * scale));
  const items = placeBubbles(built, w, height, scale);

  const bubbles = items.map((it) => ({
    code: it.b.code, group: it.b.group, colourIndex: it.b.colourIndex, x: it.x, y: it.y, r: it.r, n: it.b.n, matched: it.b.matched,
  }));

  const dots = [];
  items.forEach((it) => {
    const { c, dr, unit } = packDots(it.b.entries.length, it.r);
    it.b.entries.forEach((e, k) => {
      dots.push({
        key: e.key, id: e.song.id, laneKey: it.b.code, colourIndex: it.b.colourIndex,
        x: it.x + unit[k][0] * c, y: it.y + unit[k][1] * c, r: dr, highlighted: e.highlighted,
      });
    });
  });

  const centres = new Map();
  const groups = built.groups.map((g) => {
    const mine = items.filter((it) => it.b.group === g.id);
    const x = mine.reduce((s, it) => s + it.x, 0) / mine.length;
    const y = mine.reduce((s, it) => s + it.y, 0) / mine.length;
    centres.set(g.id, { x, y });
    return { id: g.id, name: g.name, colourIndex: g.colourIndex, x, y: HEADING_Y };
  });

  return { width: w, height, scale, groups, bubbles, dots, labels: placeLabels(items, w, height, centres) };
}

// What is under the pointer: the nearest dot, else the smallest ring that contains the point.
export function hitTest(layout, x, y) {
  if (!layout) return null;
  let best = null;
  let bestD = Infinity;
  for (const dot of layout.dots || []) {
    const d = dist(x, y, dot.x, dot.y);
    if (d <= dot.r + 2 && d < bestD) { best = dot; bestD = d; }
  }
  if (best) return { kind: 'dot', dot: best };
  let ring = null;
  for (const b of layout.bubbles || []) {
    if (dist(x, y, b.x, b.y) <= b.r && (!ring || b.r < ring.r)) ring = b;
  }
  if (ring) return { kind: 'bubble', bubble: ring };
  // A label belongs to its bubble: pointing at the text is pointing at the ring.
  for (const l of layout.labels || []) {
    if (l.placed && x >= l.box.x - 2 && x <= l.box.x + l.box.w + 2 && y >= l.box.y - 2 && y <= l.box.y + l.box.h + 2) {
      const b = (layout.bubbles || []).find((o) => o.code === l.code);
      if (b) return { kind: 'bubble', bubble: b };
    }
  }
  return null;
}

// The phone layout: the groups stacked down the screen, three bubbles across, each named (with its count) below it.
// Same shape as layoutAnimals, except that a label carries `lines` and `count` and never needs a leader.
export const STACK = { cols: 3, headH: 30, minR: 12, maxR: 48, lineH: 14, gap: 14, charPx: 6 };

export function layoutAnimalsStacked(built, width) {
  const w = Number.isFinite(width) && width > 0 ? width : 320;
  const all = built && Array.isArray(built.bubbles) ? built.bubbles : [];
  if (all.length === 0) return { width: w, height: MIN_HEIGHT, scale: 1, groups: [], bubbles: [], dots: [], labels: [] };
  const colW = w / STACK.cols;
  const maxR = Math.min(STACK.maxR, colW / 2 - 6);
  const maxN = Math.max(...all.map((b) => b.n));
  const chars = Math.floor((colW - 4) / STACK.charPx);
  const groups = [];
  const bubbles = [];
  const dots = [];
  const labels = [];
  let y = 0;
  for (const g of built.groups) {
    groups.push({ id: g.id, name: g.name, colourIndex: g.colourIndex, x: w / 2, y: y + 18 });
    y += STACK.headH;
    const mine = all.filter((b) => b.group === g.id);
    for (let i = 0; i < mine.length; i += STACK.cols) {
      const row = mine.slice(i, i + STACK.cols).map((b) => ({ b, r: Math.max(STACK.minR, Math.sqrt(b.n / maxN) * maxR) }));
      const cy = y + Math.max(...row.map((it) => it.r));
      let bottom = cy;
      row.forEach(({ b, r }, c) => {
        const x = w / 2 + (c - (row.length - 1) / 2) * colW;
        const lines = wrapWords(b.short || b.label, chars);
        bubbles.push({ code: b.code, group: b.group, colourIndex: b.colourIndex, x, y: cy, r, n: b.n, matched: b.matched });
        const { c: step, dr, unit } = packDots(b.entries.length, r);
        b.entries.forEach((e, k) => {
          dots.push({ key: e.key, id: e.song.id, laneKey: b.code, colourIndex: b.colourIndex, x: x + unit[k][0] * step, y: cy + unit[k][1] * step, r: dr, highlighted: e.highlighted });
        });
        const box = { x: x - colW / 2 + 2, y: cy + r + 2, w: colW - 4, h: (lines.length + 1) * STACK.lineH + 2 };
        labels.push({ code: b.code, lines, count: b.n, anchor: 'middle', leader: null, placed: true, box, x, y: cy + r + STACK.lineH });
        bottom = Math.max(bottom, box.y + box.h);
      });
      y = bottom + STACK.gap;
    }
  }
  return { width: w, height: Math.round(y), scale: 1, groups, bubbles, dots, labels };
}
