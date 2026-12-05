// Explore > Words geometry: the approved Spatial Islands layout, ported from docs/explore_words_islands_template.html
// (sectors lines 475-537, fence 539-567, placer 569-671, targets 683-768). Pure: text measurement is injected, there
// is no DOM, and nothing reads window. Islands are generic over the number of types, so a lexicon with 5 or 9 types
// lays out too; the left/right outer-flank headings are chosen by angle, not by index.

const finite = (n, fallback = 0) => (Number.isFinite(n) ? n : fallback);

// The desktop drawer width; below 820 the drawer is a full-screen sheet and does not shift the cloud.
export function drawerWidthFor(stageW) {
  const w = finite(stageW);
  return w < 820 ? 0 : Math.min(375, Math.max(300, Math.round(w * 0.26)));
}

export function cloudWidthFor(stageW, drawerOpen) {
  const w = Math.max(0, finite(stageW));
  return Math.max(320, w - (drawerOpen ? drawerWidthFor(w) : 0));
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// One wedge per type, clockwise from the top, fanning out from an open centre ellipse.
export function computeSectors({ cloudW, stageH, types }) {
  const safeTop = 44;
  const safeBottom = stageH - 68;
  const cx = cloudW * 0.5;
  const cy = (safeTop + safeBottom) * 0.5;
  const rMaxX = Math.max(210, cloudW * 0.44);
  const rMaxY = Math.max(180, (safeBottom - safeTop) * 0.455);

  const sectorStep = (Math.PI * 2) / Math.max(1, types.length);
  const sectorHalf = sectorStep * 0.5;
  const halfAngle = sectorHalf * 0.88;

  return types.map((td, idx) => {
    const ang = idx * sectorStep - Math.PI * 0.5;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const bellyU = 0.60;

    let headX = Math.max(94, Math.min(cloudW - 94, cx + cosA * rMaxX * 1.04));
    let headY = Math.max(safeTop - 2, Math.min(safeBottom - 2, cy + sinA * rMaxY * 1.04));
    let headAlign = 'center';
    let headBoxCx = headX;
    // Left/right islands: headings sit in the outer flank margins so horizontal words never touch them.
    if (cosA < -0.9) {
      headX = 18; headY = cy - rMaxY * 0.34; headAlign = 'left'; headBoxCx = 100;
    } else if (cosA > 0.9) {
      headX = cloudW - 18; headY = cy - rMaxY * 0.34; headAlign = 'right'; headBoxCx = cloudW - 100;
    }

    return {
      idx, key: td.key, label: td.label, color: td.color,
      ang, sectorHalf, halfAngle, cx, cy, rMaxX, rMaxY,
      eyeRx: rMaxX * 0.21, eyeRy: rMaxY * 0.22,
      bellyX: cx + cosA * rMaxX * bellyU, bellyY: cy + sinA * rMaxY * bellyU,
      headX, headY, headAlign, headBoxCx,
      activeWordsCount: 0,
    };
  });
}

// True when the word's box touches none of the islands' heading boxes.
function clearOfHeadings(x, y, w, h, sectors) {
  for (const s of sectors) {
    if (Math.abs(x - s.headBoxCx) < (w * 0.5 + 95) && Math.abs(y - s.headY) < (h * 0.5 + 20)) return false;
  }
  return true;
}

export function isValidInSector(x, y, w, h, sector, { cloudW, stageH, sectors }, fenceRatio = 0.95) {
  const safeTop = 48;
  const safeBottom = stageH - 72;
  if (x - w * 0.5 < 18 || x + w * 0.5 > cloudW - 18) return false;
  if (y - h * 0.5 < safeTop || y + h * 0.5 > safeBottom) return false;

  // 1. the open centre
  const ex = (x - sector.cx) / sector.eyeRx;
  const ey = (y - sector.cy) / sector.eyeRy;
  if (Math.hypot(ex, ey) < 1.0) return false;

  // 2. the angular fence that keeps a word inside its own wedge (diagonal corners allowed to nr <= 1.24)
  const nx = (x - sector.cx) / Math.max(1, sector.rMaxX);
  const ny = (y - sector.cy) / Math.max(1, sector.rMaxY);
  if (Math.hypot(nx, ny) > 1.24) return false;
  const dTheta = wrapAngle(Math.atan2(ny, nx) - sector.ang);
  if (Math.abs(dTheta) > sector.sectorHalf * fenceRatio) return false;

  // 3. clear of every group heading label box (on a narrow stage a neighbour's flank heading reaches into this wedge)
  if (!clearOfHeadings(x, y, w, h, sectors || [sector])) return false;
  return true;
}

// Three phases so every word finds a spot: a tight spiral around its synonym-clustered ideal point, a polar scan
// of the whole wedge, then a wide outward spiral from the wedge belly. Words that fall through all three keep their
// ideal point (they may overlap) and are counted in `unplaced`.
// candidates: { word, tIdx, x, y, w, h, activeCount }
// failFast: stop at the first word that does not fit (the caller only needs to know this attempt failed).
export function placeWords(candidates, sectors, dims, intraPad = 3.5, crossPad = 2, { failFast = false } = {}) {
  const { cloudW, stageH } = dims;
  const placed = [];
  let unplaced = 0;
  // A coarse grid of the placed boxes so an overlap test looks at a handful of neighbours, not every word.
  // Each box is stored in every cell it touches, widened by PAD_MAX (the largest padding used below).
  const CELL = 48;
  const PAD_MAX = 8;
  const grid = new Map();
  const cellKey = (cx, cy) => cx * 4096 + cy;
  const addToGrid = (o) => {
    const x0 = Math.floor((o.x - o.w / 2 - PAD_MAX) / CELL); const x1 = Math.floor((o.x + o.w / 2 + PAD_MAX) / CELL);
    const y0 = Math.floor((o.y - o.h / 2 - PAD_MAX) / CELL); const y1 = Math.floor((o.y + o.h / 2 + PAD_MAX) / CELL);
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
      const k = cellKey(cx, cy);
      const list = grid.get(k);
      if (list) list.push(o); else grid.set(k, [o]);
    }
  };
  candidates.sort((a, b) => (b.activeCount - a.activeCount) || (b.w - a.w));

  function collides(px, py, w, h, tIdx, iPad, cPad) {
    const x0 = Math.floor((px - w / 2) / CELL); const x1 = Math.floor((px + w / 2) / CELL);
    const y0 = Math.floor((py - h / 2) / CELL); const y1 = Math.floor((py + h / 2) / CELL);
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
      const list = grid.get(cellKey(cx, cy));
      if (!list) continue;
      for (let k = 0; k < list.length; k++) {
        const o = list[k];
        const pad = o.tIdx === tIdx ? iPad : cPad;
        if (Math.abs(px - o.x) < (w + o.w) * 0.5 + pad && Math.abs(py - o.y) < (h + o.h) * 0.5 + pad) return true;
      }
    }
    return false;
  }

  for (const cand of candidates) {
    const sector = sectors[cand.tIdx];
    let chosenX = cand.x;
    let chosenY = cand.y;
    let found = false;

    // Phase 1
    for (const [iPad, cPad, fenceR] of [[intraPad, crossPad, 0.94], [1.5, 1, 0.97]]) {
      for (let step = 0; step < 1200; step++) {
        const a = step * 0.45;
        const rad = step === 0 ? 0 : 3.8 * Math.sqrt(step);
        const px = cand.x + Math.cos(a) * rad;
        const py = cand.y + Math.sin(a) * rad;
        // the grid lookup is cheaper than the wedge maths, and a crowded spot fails it most often
        if (collides(px, py, cand.w, cand.h, cand.tIdx, iPad, cPad)) continue;
        if (isValidInSector(px, py, cand.w, cand.h, sector, dims, fenceR)) {
          chosenX = px; chosenY = py; found = true;
          break;
        }
      }
      if (found) break;
    }

    // Phase 2
    if (!found) {
      const slots = [];
      for (let r = 0.23; r <= 1.24; r += 0.022) {
        const arcSteps = Math.max(7, Math.round(r * 22));
        for (let s = -arcSteps; s <= arcSteps; s++) {
          const dt = (s / arcSteps) * sector.sectorHalf * 0.98;
          const px = sector.cx + Math.cos(sector.ang + dt) * sector.rMaxX * r;
          const py = sector.cy + Math.sin(sector.ang + dt) * sector.rMaxY * r;
          if (!isValidInSector(px, py, cand.w, cand.h, sector, dims, 0.99)) continue;
          slots.push({ x: px, y: py, d2: (px - cand.x) ** 2 + (py - cand.y) ** 2 });
        }
      }
      slots.sort((a, b) => a.d2 - b.d2);
      for (const [iPad, cPad] of [[1.5, 1], [0, 0]]) {
        for (const sl of slots) {
          if (!collides(sl.x, sl.y, cand.w, cand.h, cand.tIdx, iPad, cPad)) {
            chosenX = sl.x; chosenY = sl.y; found = true;
            break;
          }
        }
        if (found) break;
      }
    }

    // Phase 3
    if (!found) {
      const bx = sector.bellyX;
      const by = sector.bellyY;
      for (let step = 0; step < 5000; step++) {
        const a = step * 0.38;
        const rad = 3.8 * Math.sqrt(step);
        const px = bx + Math.cos(a) * rad;
        const py = by + Math.sin(a) * rad;
        if (px - cand.w * 0.5 < 16 || px + cand.w * 0.5 > cloudW - 16) continue;
        if (py - cand.h * 0.5 < 46 || py + cand.h * 0.5 > stageH - 70) continue;
        const ex = (px - sector.cx) / sector.eyeRx;
        const ey = (py - sector.cy) / sector.eyeRy;
        if (Math.hypot(ex, ey) < 1.0) continue;
        if (!clearOfHeadings(px, py, cand.w, cand.h, sectors)) continue;
        const nx = (px - sector.cx) / Math.max(1, sector.rMaxX);
        const ny = (py - sector.cy) / Math.max(1, sector.rMaxY);
        if (Math.abs(wrapAngle(Math.atan2(ny, nx) - sector.ang)) > sector.sectorHalf * 1.04) continue;
        if (!collides(px, py, cand.w, cand.h, cand.tIdx, 1, 1)) {
          chosenX = px; chosenY = py; found = true;
          break;
        }
      }
    }

    if (!found) { unplaced++; cand.fellThrough = true; }
    cand.x = chosenX;
    cand.y = chosenY;
    placed.push(cand);
    addToGrid(cand);
    if (failFast && unplaced > 0) break;
  }
  return { placed, unplaced };
}

// words: { w, type, tx, ty, activeCount }[]; selected: Set<string>; measure(text, size, weight) -> { w, h }.
// Only words with activeCount > 0 get a target: { x, y, size, alpha, w, h, tIdx, fellThrough }.
// When some words do not fit, the whole font scale steps down (1, 0.94, 0.88) and the best attempt wins, so a
// growing vocabulary or a smaller stage degrades gracefully; `fontScale` reports which one was used.
// Below NARROW_STAGE px (phones) the cloud cannot hold the whole vocabulary, so if words still do not fit each
// island keeps only its most-used words (selected words always stay), the largest cap that fits with nothing
// overlapping; `capPerIsland` reports it (null when every active word is shown).
const FONT_SCALES = [1, 0.94, 0.88];
const NARROW_STAGE = 820;
const CAPS = [Infinity, 60, 48, 40, 32, 24, 20, 16, 12, 10, 8, 6, 5, 4, 3]; // largest first; Infinity = no cap

function capGroup(sub, n, selected) {
  const ranked = [...sub].sort((a, b) => (b.activeCount - a.activeCount) || (a.w < b.w ? -1 : a.w > b.w ? 1 : 0));
  const keep = new Set(ranked.slice(0, n).map(w => w.w));
  return sub.filter(w => keep.has(w.w) || selected.has(w.w));
}

export function layoutWords({ words, types, stageW, stageH, drawerOpen, selected, measure }) {
  const cloudW = cloudWidthFor(stageW, drawerOpen);
  const h = Math.max(300, finite(stageH));
  const sectors = computeSectors({ cloudW, stageH: h, types });
  const dims = { cloudW, stageH: h, sectors };
  const typeIdx = new Map(types.map((t, i) => [t.key, i]));
  const hasSel = selected.size > 0;
  const vpScale = Math.min(1.0, Math.sqrt((cloudW * h) / (1440 * 900)));

  const byType = types.map(() => []);
  for (const w of words) {
    const i = typeIdx.get(w.type);
    if (i !== undefined && w.activeCount > 0) byType[i].push(w);
  }

  function attempt(scale, groups, failFast) {
    const candidates = [];
    const meta = new Map();
    groups.forEach((sub, tIdx) => {
      const sector = sectors[tIdx];
      const subMax = Math.max(1, ...sub.map(w => w.activeCount));
      const densityScale = (sub.length <= 10 ? 1.25 : (sub.length <= 24 ? 1.10 : 1.0)) * Math.max(0.72, vpScale);
      const minFont = sub.length > 52 ? 9 : (sub.length > 42 ? 9.5 : 10.5);
      const maxBoost = sub.length > 52 ? 11 : (sub.length > 42 ? 12 : 13.5);
      const rMin = hasSel ? 0.25 : 0.24;
      const rMax = hasSel ? Math.max(0.55, Math.min(0.88, Math.sqrt(sub.length / 40) * 0.88)) : 0.90;

      for (const w of sub) {
        const isSel = selected.has(w.w);
        const ratio = Math.pow(w.activeCount / subMax, 0.50);
        const size = Math.round((minFont + ratio * maxBoost) * densityScale * scale);
        const alpha = isSel ? 1.0 : (0.58 + 0.38 * ratio);

        const uNorm = Math.pow(Math.min(1, Math.max(0, (finite(w.ty) + 1) * 0.5)), 0.72);
        const u = rMin + uNorm * (rMax - rMin);
        const fan = 0.52 + 0.44 * u;
        const theta = sector.ang + finite(w.tx) * sector.halfAngle * fan;
        const m = measure(w.w, size, (isSel || size >= 20) ? 700 : 600);
        candidates.push({
          word: w.w, tIdx, activeCount: w.activeCount, w: m.w, h: m.h,
          x: sector.cx + Math.cos(theta) * sector.rMaxX * u,
          y: sector.cy + Math.sin(theta) * sector.rMaxY * u,
        });
        meta.set(w.w, { size, alpha });
      }
    });
    const { placed, unplaced } = candidates.length
      ? placeWords(candidates, sectors, dims, hasSel ? 7 : 5, hasSel ? 4 : 3, { failFast })
      : { placed: [], unplaced: 0 };
    return { placed, unplaced, meta };
  }

  // The first font scale where everything fits. A scale that does not fit is abandoned at its first unplaced word
  // (that is the slow part); only when `full` is set does the smallest scale run to the end, so the caller gets a
  // complete layout with its overflowing words marked even when nothing fits.
  function bestScale(groups, full) {
    let best = null;
    let fontScale = 1;
    FONT_SCALES.forEach((scale, i) => {
      if (best && best.unplaced === 0) return;
      best = attempt(scale, groups, !(full && i === FONT_SCALES.length - 1));
      fontScale = scale;
    });
    return { best, fontScale };
  }

  const groupsFor = (n) => (n === Infinity ? byType : byType.map(sub => capGroup(sub, n, selected)));
  let groups = byType;
  let result;
  let capPerIsland = null;
  if (Math.max(0, finite(stageW)) >= NARROW_STAGE) {
    result = bestScale(groups, true);
  } else {
    // Binary search for the largest cap that fits with nothing overlapping (more words never fit better).
    let lo = 0;
    let hi = CAPS.length - 1;
    let found = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const g = groupsFor(CAPS[mid]);
      const r = bestScale(g, false);
      if (r.best.unplaced === 0) { found = mid; groups = g; result = r; hi = mid - 1; } else { lo = mid + 1; }
    }
    if (found < 0) { found = CAPS.length - 1; groups = groupsFor(CAPS[found]); result = bestScale(groups, true); }
    capPerIsland = CAPS[found] === Infinity ? null : CAPS[found];
  }
  groups.forEach((sub, i) => { sectors[i].activeWordsCount = sub.length; });

  const targets = new Map();
  for (const p of result.best.placed) {
    const { size, alpha } = result.best.meta.get(p.word);
    targets.set(p.word, { x: p.x, y: p.y, size, alpha, w: p.w, h: p.h, tIdx: p.tIdx, fellThrough: !!p.fellThrough });
  }
  return { cloudW, sectors, targets, unplaced: result.best.unplaced, fontScale: result.fontScale, capPerIsland };
}
