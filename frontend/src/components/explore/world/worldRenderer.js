// The canvas drawing for Explore > World: the globe, the flat Equal Earth map, the unfurl between them, and the World
// Hex map. Imperative, like useWordsCanvas: it owns one canvas, draws only when something moved (or is animating) and
// has no DOM outside that canvas. Ported from the analysis project's prototype (docs/explore_world_template.html),
// dark theme only. Colours of the scene itself are fixed canvas values (a canvas cannot read the design tokens);
// category colours arrive from the page, which takes them from the site's validated --explore-cat-* palette.
import {
  EE_MAX_X, EE_MAX_Y, projectEqualEarth, projectGlobe, splitRingDateline, pointInRing,
  hexTables, hexCenter, pixelToAxial, eeNorm,
} from './worldGeo.js';
import { heatValue } from './worldModel.js';
import {
  initialCamera, startMorph, morphFrame, startFly, flyFrame, panForEE, clampLat, wrapLon, limitPan, ZOOM_LIMITS,
} from './worldCamera.js';

const DEG = Math.PI / 180;

const PAL = {
  oceanTop: '#1d252e', oceanMid: '#131920', oceanRim: '#0b0e12',
  atmo: 'rgba(232, 140, 90, 0.19)',
  grat: 'rgba(245, 240, 232, 0.068)',
  landBase: '#27221d', landInactive: '#1d1a16', landHover: '#342e27', landStroke: 'rgba(245, 240, 232, 0.16)',
  ringCore: '#15120f',
  hexGhost: 'rgba(245, 240, 232, 0.055)', hexGhostBorder: 'rgba(245, 240, 232, 0.11)',
  hexWorldGhost: 'rgba(245, 240, 232, 0.095)', hexWorldGhostBorder: 'rgba(245, 240, 232, 0.085)',
  hexGhostCountryEdge: 'rgba(245, 240, 232, 0.36)', hexCountryEdge: 'rgba(245, 240, 232, 0.78)',
  labelFill: 'rgba(245, 240, 232, 0.93)', labelHalo: 'rgba(13, 11, 9, 0.92)',
  select: '#f4c06a',
  heatStops: {
    bpm: ['#2c5282', '#319795', '#ecc94b', '#dd6b20', '#e53e3e'],
    lufs: ['#2b4c7e', '#4a6fa5', '#a07c5b', '#dd6b20', '#f56565'],
    count: ['#2f2924', '#6e4730', '#b86239', '#e88c5a', '#f6c177'],
  },
};
const FONT = 'Manrope, sans-serif';
const EDGE_CORNERS = [[5, 0], [4, 5], [3, 4], [2, 3], [1, 2], [0, 1]];
const HEX_UNIT_CORNERS = Array.from({ length: 6 }, (_, k) => {
  const a = (60 * k + 30) * DEG;
  return [Math.cos(a), Math.sin(a)];
});

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function lerpStops(stops, t) {
  const x = Math.max(0, Math.min(1, t)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  const f = x - i;
  const a = hexToRgb(stops[i]), b = hexToRgb(stops[i + 1]);
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * f)}, ${Math.round(a[1] + (b[1] - a[1]) * f)}, ${Math.round(a[2] + (b[2] - a[2]) * f)})`;
}

export function createRenderer({ canvas, data, idx, reducedMotion = false }) {
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, DPR = 1;
  const cam = initialCamera();
  let morph = null;
  let fly = null;
  let autoSpin = !reducedMotion;
  let vel = { lon: 0, lat: 0 };
  let dirty = true;
  let raf = 0;
  let lastTs = 0;

  const v = { view: 'geo', proj: 'globe', metric: 'songs', heat: 'off', selected: null, focusCat: null, hover: null };
  let model = { agg: { countries: new Map() }, colours: new Map(), hexItems: new Map(), heatRange: null, maxVal: 1 };
  const hits = { rings: [], polys: [] };
  let axial = { cx: 0, cy: 0, R: 8, metric: 'songs' };

  // Geometry prepared once: the flat map's rings cut at the dateline, and the hex tables of each pack.
  const eePolys = new Map();
  for (const c of data.geo.countries) eePolys.set(c.id, c.polys.flatMap(splitRingDateline));
  const hexCache = {};
  for (const mode of ['songs', 'artists']) {
    const pack = data.cartograms && data.cartograms[mode];
    if (pack) hexCache[mode] = { pack, tables: hexTables(pack) };
  }

  const colourOf = code => model.colours.get(code) || '#8a8a8a';
  const valueOf = rec => (v.metric === 'artists' ? rec.artists : rec.songs);

  function recomputeMax() {
    let max = 1;
    for (const rec of model.agg.countries.values()) max = Math.max(max, valueOf(rec));
    model.maxVal = max;
  }

  function invalidate() { dirty = true; }

  // ---- state in -------------------------------------------------------------------------------------------------
  function setModel(m) {
    model = { ...model, ...m };
    recomputeMax();
    invalidate();
  }

  function setView(partial) {
    const protoChanged = partial.proj && partial.proj !== v.proj;
    Object.assign(v, partial);
    if (partial.metric || partial.view) recomputeMax();
    if (protoChanged) {
      fly = null;
      if (partial.proj === 'flat') autoSpin = false;
      if (reducedMotion) {
        cam.morphT = partial.proj === 'flat' ? 1 : 0;
        if (partial.proj === 'flat') { cam.rotLon = 0; cam.rotLat = 0; cam.zoomG = 1; cam.zoomE = 1; cam.panX = 0; cam.panY = 0; }
        else { cam.rotLon = 12; cam.rotLat = 20; cam.zoomG = 1; }
        morph = null;
      } else {
        morph = startMorph(cam, partial.proj, performance.now());
      }
    }
    invalidate();
  }

  // The renderer starts in the view the URL asks for, with no animation.
  function snapTo(proj) {
    v.proj = proj;
    cam.morphT = proj === 'flat' ? 1 : 0;
    if (proj === 'flat') { cam.rotLon = 0; cam.rotLat = 0; autoSpin = false; }
    invalidate();
  }

  function resize(w, h, dpr) {
    W = Math.max(1, Math.round(w)); H = Math.max(1, Math.round(h));
    DPR = Math.min(2, dpr || 1);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    invalidate();
  }

  // ---- layout ---------------------------------------------------------------------------------------------------
  const stage = () => ({ cx: W / 2, cy: (H - 6) * 0.5, availW: W, availH: H - 12 });

  function eeLayout(zoom, panX, panY, pad = 1.04) {
    const { cx, cy, availW, availH } = stage();
    const baseScale = Math.min(availW / (2 * EE_MAX_X * pad), availH / (2 * EE_MAX_Y * 1.12));
    const scale = baseScale * zoom;
    return { scale, mapCx: cx + panX * availW * 0.45, mapCy: cy + panY * availH * 0.45 + 14 };
  }

  // ---- drawing helpers ------------------------------------------------------------------------------------------
  function polyPath(pts) {
    if (!pts || pts.length < 3) return false;
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    return true;
  }

  function ovalPath(projFn) {
    ctx.beginPath();
    for (let lat = -90; lat <= 90; lat += 3) {
      const [x, y] = projFn(-180, lat);
      if (lat === -90) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let lat = 90; lat >= -90; lat -= 3) {
      const [x, y] = projFn(180, lat);
      ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function surfaceColour(rec, hov, sel) {
    if (v.heat !== 'off' && rec && model.heatRange) {
      const val = heatValue(rec, v.heat, v.metric);
      if (val != null) {
        const [lo, hi] = model.heatRange;
        return lerpStops(PAL.heatStops[v.heat], hi === lo ? 0.5 : (val - lo) / (hi - lo));
      }
    }
    if (hov || sel) return PAL.landHover;
    return PAL.landBase;
  }

  function segments(rec) {
    if (!rec || !rec.cats.size) return [];
    const total = [...rec.cats.values()].reduce((a, b) => a + b, 0);
    if (!total) return [];
    const order = model.order || [];
    const items = [];
    for (const k of order) {
      const n = rec.cats.get(k) || 0;
      if (n > 0) items.push({ key: k, count: n, share: n / total });
    }
    for (const [k, n] of rec.cats) if (n > 0 && !order.includes(k)) items.push({ key: k, count: n, share: n / total });
    return items.sort((a, b) => b.count - a.count);
  }

  function drawDonut(c, rec, bx, by, fade, zoomFactor) {
    const val = valueOf(rec);
    if (val <= 0) return;
    const isHov = v.hover && v.hover.cid === c.id;
    const isSel = v.selected === c.id;
    const focus = v.focusCat;
    const outerR = Math.max(5.5, 4.5 + Math.sqrt(val / Math.max(1, model.maxVal)) * 32 * (0.86 + 0.16 * Math.min(2.2, zoomFactor)));
    const innerR = outerR * 0.48;
    const segs = segments(rec);
    const hasMatch = !focus || (rec.cats.get(focus) || 0) > 0;
    ctx.save();
    ctx.globalAlpha = fade * (hasMatch ? 1 : 0.22);
    if (isSel) {
      ctx.strokeStyle = PAL.select; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(bx, by, outerR + 4.5, 0, Math.PI * 2); ctx.stroke();
    }
    let ang = -Math.PI / 2;
    const slices = [];
    const gap = segs.length > 1 && outerR > 9 ? 0.035 : 0;
    for (const s of segs) {
      const span = s.share * Math.PI * 2;
      const a0 = ang + gap * 0.5, a1 = ang + span - gap * 0.5;
      ang += span;
      if (a1 <= a0) continue;
      const sliceHov = isHov && v.hover.slice === s.key;
      const spot = Boolean(focus && s.key === focus);
      const rOut = sliceHov || spot ? outerR + 3 : outerR;
      ctx.globalAlpha = fade * (hasMatch ? 1 : 0.22) * (!focus || s.key === focus ? 1 : 0.16);
      ctx.fillStyle = colourOf(s.key);
      ctx.beginPath();
      ctx.arc(bx, by, rOut, a0, a1);
      ctx.arc(bx, by, innerR, a1, a0, true);
      ctx.closePath();
      ctx.fill();
      if (sliceHov || spot) { ctx.strokeStyle = PAL.labelFill; ctx.lineWidth = 1.4; ctx.stroke(); }
      slices.push({ key: s.key, a0, a1 });
    }
    ctx.globalAlpha = fade * (hasMatch ? 1 : 0.22);
    ctx.fillStyle = PAL.ringCore;
    ctx.beginPath(); ctx.arc(bx, by, innerR, 0, Math.PI * 2); ctx.fill();
    if (outerR >= 13) {
      ctx.fillStyle = PAL.labelFill;
      ctx.font = `700 ${outerR >= 22 ? 11 : 9.5}px ${FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(val), bx, by + 0.5);
    }
    if (isHov || isSel || (outerR < 13 && val >= 20)) {
      ctx.font = isHov || isSel ? `700 12px ${FONT}` : `600 10px ${FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = PAL.labelHalo;
      const name = c.iso3 || c.name;
      const txt = outerR >= 13 ? name : `${name} · ${val}`;
      ctx.strokeText(txt, bx, by - outerR - 9);
      ctx.fillStyle = PAL.labelFill;
      ctx.fillText(txt, bx, by - outerR - 9);
    }
    ctx.restore();
    hits.rings.push({ id: c.id, bx, by, innerR, outerR: outerR + 4, slices });
  }

  const isPlaced = id => idx.placed.has(id);

  // ---- globe ----------------------------------------------------------------------------------------------------
  function drawGlobe(cx, cy, availW, availH) {
    const R = Math.min(availW, availH) * 0.44 * cam.zoomG;
    const halo = ctx.createRadialGradient(cx, cy, R * 0.91, cx, cy, R * 1.19);
    halo.addColorStop(0, PAL.atmo); halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.19, 0, Math.PI * 2); ctx.fill();
    const ocean = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.32, R * 0.08, cx, cy, R);
    ocean.addColorStop(0, PAL.oceanTop); ocean.addColorStop(0.68, PAL.oceanMid); ocean.addColorStop(1, PAL.oceanRim);
    ctx.fillStyle = ocean;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    ctx.strokeStyle = PAL.grat; ctx.lineWidth = 0.85;
    const line = (pts) => {
      ctx.beginPath();
      let started = false;
      for (const [lon, lat] of pts) {
        const p = projectGlobe(lon, lat, cam.rotLon, cam.rotLat);
        if (p.z >= 0) {
          const sx = cx + p.x * R, sy = cy - p.y * R;
          if (!started) { ctx.moveTo(sx, sy); started = true; } else ctx.lineTo(sx, sy);
        } else started = false;
      }
      ctx.stroke();
    };
    for (let lon = -150; lon <= 180; lon += 30) { const pts = []; for (let lat = -85; lat <= 85; lat += 4) pts.push([lon, lat]); line(pts); }
    for (let lat = -60; lat <= 60; lat += 30) { const pts = []; for (let lon = -180; lon <= 180; lon += 4) pts.push([lon, lat]); line(pts); }

    const ring = (r) => {
      let maxZ = -1;
      const vecs = r.map(([lon, lat]) => { const p = projectGlobe(lon, lat, cam.rotLon, cam.rotLat); if (p.z > maxZ) maxZ = p.z; return p; });
      if (maxZ < -0.02) return null;
      return vecs.map(p => {
        if (p.z < 0) { const h = Math.hypot(p.x, p.y) || 1; return [cx + (p.x / h) * R, cy - (p.y / h) * R]; }
        return [cx + p.x * R, cy - p.y * R];
      });
    };
    ctx.fillStyle = PAL.landInactive; ctx.strokeStyle = PAL.landStroke; ctx.lineWidth = 0.7;
    for (const c of data.geo.countries) {
      if (isPlaced(c.id)) continue;
      ctx.beginPath();
      let any = false;
      for (const poly of c.polys) { const pts = ring(poly); if (pts && polyPath(pts)) any = true; }
      if (!any) continue;
      if (c.id === '010') { ctx.save(); ctx.globalAlpha = 0.3; ctx.fill(); ctx.restore(); } else { ctx.fill(); ctx.stroke(); }
    }
    hits.polys = [];
    const visible = [];
    for (const c of data.geo.countries) {
      if (!isPlaced(c.id)) continue;
      const rec = model.agg.countries.get(c.id);
      const hov = v.hover && v.hover.cid === c.id;
      const sel = v.selected === c.id;
      const rings = [];
      for (const poly of c.polys) { const pts = ring(poly); if (pts) rings.push(pts); }
      if (!rings.length) continue;
      ctx.beginPath();
      for (const r of rings) polyPath(r);
      ctx.fillStyle = surfaceColour(rec, hov, sel); ctx.fill();
      ctx.strokeStyle = sel ? PAL.select : hov ? PAL.labelFill : PAL.landStroke;
      ctx.lineWidth = sel ? 1.9 : hov ? 1.4 : 0.85; ctx.stroke();
      const p = projectGlobe(c.lon, c.lat, cam.rotLon, cam.rotLat);
      if (p.z > -0.05) hits.polys.push({ id: c.id, rings });
      visible.push({ c, p });
    }
    ctx.restore();
    ctx.strokeStyle = PAL.landStroke; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();

    hits.rings = [];
    visible.sort((a, b) => a.p.z - b.p.z);
    for (const { c, p } of visible) {
      if (p.z < 0.03) continue;
      const rec = model.agg.countries.get(c.id);
      if (!rec) continue;
      drawDonut(c, rec, cx + p.x * R, cy - p.y * R, Math.min(1, (p.z - 0.03) / 0.14), cam.zoomG);
    }
  }

  // ---- flat map -------------------------------------------------------------------------------------------------
  function graticule(projFn, lonStep = 6) {
    ctx.strokeStyle = PAL.grat; ctx.lineWidth = 0.85;
    for (let lon = -150; lon <= 150; lon += 30) {
      ctx.beginPath();
      for (let lat = -90; lat <= 90; lat += 4) { const [x, y] = projFn(lon, lat); if (lat === -90) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke();
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      ctx.beginPath();
      for (let lon = -180; lon <= 180; lon += lonStep) { const [x, y] = projFn(lon, lat); if (lon === -180) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke();
    }
  }

  function oceanFill(mapCx, mapCy, scale, k = 3.1) {
    const ocean = ctx.createRadialGradient(mapCx, mapCy - scale * 0.35, scale * 0.2, mapCx, mapCy, scale * k);
    ocean.addColorStop(0, PAL.oceanTop); ocean.addColorStop(0.7, PAL.oceanMid); ocean.addColorStop(1, PAL.oceanRim);
    return ocean;
  }

  function drawFlat() {
    const { scale, mapCx, mapCy } = eeLayout(cam.zoomE, cam.panX, cam.panY);
    const projFn = (lon, lat) => projectEqualEarth(lon, lat, mapCx, mapCy, scale);
    ovalPath(projFn);
    ctx.fillStyle = oceanFill(mapCx, mapCy, scale); ctx.fill();
    ctx.save();
    ovalPath(projFn); ctx.clip();
    graticule(projFn);
    ctx.fillStyle = PAL.landInactive; ctx.strokeStyle = PAL.landStroke; ctx.lineWidth = 0.7;
    for (const c of data.geo.countries) {
      if (c.id === '010' || isPlaced(c.id)) continue;
      ctx.beginPath();
      let any = false;
      for (const poly of eePolys.get(c.id)) if (polyPath(poly.map(([lon, lat]) => projFn(lon, lat)))) any = true;
      if (any) { ctx.fill(); ctx.stroke(); }
    }
    hits.polys = [];
    const list = data.geo.countries.filter(c => isPlaced(c.id) && c.id !== '010').sort((a, b) => b.lat - a.lat);
    for (const c of list) {
      const rec = model.agg.countries.get(c.id);
      const hov = v.hover && v.hover.cid === c.id;
      const sel = v.selected === c.id;
      const rings = eePolys.get(c.id).map(poly => poly.map(([lon, lat]) => projFn(lon, lat)));
      ctx.beginPath();
      for (const r of rings) polyPath(r);
      ctx.fillStyle = surfaceColour(rec, hov, sel); ctx.fill();
      ctx.strokeStyle = sel ? PAL.select : hov ? PAL.labelFill : PAL.landStroke;
      ctx.lineWidth = sel ? 1.9 : hov ? 1.4 : 0.85; ctx.stroke();
      hits.polys.push({ id: c.id, rings });
    }
    hits.rings = [];
    for (const c of list) {
      const rec = model.agg.countries.get(c.id);
      if (!rec) continue;
      const [bx, by] = projFn(c.lon, c.lat);
      drawDonut(c, rec, bx, by, 1, cam.zoomE);
    }
    ctx.restore();
    ovalPath(projFn);
    ctx.strokeStyle = PAL.landStroke; ctx.lineWidth = 1.1; ctx.stroke();
  }

  // ---- the unfurl -----------------------------------------------------------------------------------------------
  function drawMorph(cx, cy, availW, availH, m) {
    const gR = Math.min(availW, availH) * 0.44 * cam.zoomG;
    const ee = eeLayout(cam.zoomE, cam.panX, cam.panY);
    const { scale: eeScale, mapCx: eeCx, mapCy: eeCy } = ee;

    const boundary = () => {
      const b = [];
      for (let lat = 90; lat >= -90; lat -= 3) b.push(projectEqualEarth(180, lat, eeCx, eeCy, eeScale));
      for (let lat = -90; lat <= 90; lat += 3) b.push(projectEqualEarth(-180, lat, eeCx, eeCy, eeScale));
      ctx.beginPath();
      b.forEach(([ex, ey], i) => {
        const ang = Math.atan2(ey - eeCy, ex - eeCx);
        const gx = cx + Math.cos(ang) * gR, gy = cy + Math.sin(ang) * gR;
        const px = gx + (ex - gx) * m, py = gy + (ey - gy) * m;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.closePath();
    };
    if (m < 0.85) {
      ctx.save(); ctx.globalAlpha = 1 - m;
      const halo = ctx.createRadialGradient(cx, cy, gR * 0.91, cx, cy, gR * 1.19);
      halo.addColorStop(0, PAL.atmo); halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, gR * 1.19, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    boundary();
    const ocean = ctx.createRadialGradient(cx - gR * 0.25, cy - gR * 0.28, gR * 0.1, cx, cy, Math.max(gR, eeScale * 3.1));
    ocean.addColorStop(0, PAL.oceanTop); ocean.addColorStop(0.7, PAL.oceanMid); ocean.addColorStop(1, PAL.oceanRim);
    ctx.fillStyle = ocean; ctx.fill();
    ctx.save();
    boundary(); ctx.clip();

    const morphPt = (lon, lat) => {
      const p = projectGlobe(lon, lat, cam.rotLon, cam.rotLat);
      let gx, gy;
      if (p.z < 0) { const h = Math.hypot(p.x, p.y) || 1; gx = cx + (p.x / h) * gR; gy = cy - (p.y / h) * gR; }
      else { gx = cx + p.x * gR; gy = cy - p.y * gR; }
      const [ex, ey] = projectEqualEarth(lon, lat, eeCx, eeCy, eeScale);
      return [gx + (ex - gx) * m, gy + (ey - gy) * m, p.z];
    };
    ctx.strokeStyle = PAL.grat; ctx.lineWidth = 0.8;
    for (let lon = -150; lon <= 150; lon += 30) {
      ctx.beginPath();
      for (let lat = -84; lat <= 84; lat += 4) { const [x, y] = morphPt(lon, lat); if (lat === -84) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke();
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      ctx.beginPath();
      for (let lon = -180; lon <= 180; lon += 4) { const [x, y] = morphPt(lon, lat); if (lon === -180) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke();
    }
    const backFade = Math.max(0, Math.min(1, (m - 0.18) / 0.5));
    const drawCountry = (c, placed) => {
      const rec = placed ? model.agg.countries.get(c.id) : null;
      let maxZ = -1;
      const rings = eePolys.get(c.id).map(poly => poly.map(([lon, lat]) => { const p = morphPt(lon, lat); if (p[2] > maxZ) maxZ = p[2]; return [p[0], p[1]]; }));
      const alpha = maxZ >= -0.02 ? 1 : backFade;
      if (alpha <= 0.02) return;
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.beginPath();
      for (const r of rings) polyPath(r);
      ctx.fillStyle = placed ? surfaceColour(rec, v.hover && v.hover.cid === c.id, v.selected === c.id) : PAL.landInactive;
      ctx.fill(); ctx.strokeStyle = PAL.landStroke; ctx.lineWidth = placed ? 0.85 : 0.7; ctx.stroke();
      ctx.restore();
    };
    hits.polys = [];
    for (const c of data.geo.countries) if (c.id !== '010' && !isPlaced(c.id)) drawCountry(c, false);
    for (const c of data.geo.countries) if (c.id !== '010' && isPlaced(c.id)) drawCountry(c, true);
    hits.rings = [];
    const ringBack = Math.max(0, Math.min(1, (m - 0.24) / 0.48));
    for (const c of data.geo.countries) {
      if (!isPlaced(c.id) || c.id === '010') continue;
      const rec = model.agg.countries.get(c.id);
      if (!rec) continue;
      const [bx, by, vz] = morphPt(c.lon, c.lat);
      const fade = vz >= 0.03 ? 1 : ringBack;
      if (fade <= 0.02) continue;
      drawDonut(c, rec, bx, by, fade, cam.zoomG + (cam.zoomE - cam.zoomG) * m);
    }
    ctx.restore();
    boundary(); ctx.strokeStyle = PAL.landStroke; ctx.lineWidth = 1.1; ctx.stroke();
  }

  // ---- World Hex ------------------------------------------------------------------------------------------------
  function hexPath(px, py, rad) {
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const x = px + HEX_UNIT_CORNERS[k][0] * rad, y = py + HEX_UNIT_CORNERS[k][1] * rad;
      if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function edgePath(px, py, R, mask) {
    for (let d = 0; d < 6; d++) {
      if (!(mask & (1 << d))) continue;
      const [c0, c1] = EDGE_CORNERS[d];
      ctx.moveTo(px + HEX_UNIT_CORNERS[c0][0] * R, py + HEX_UNIT_CORNERS[c0][1] * R);
      ctx.lineTo(px + HEX_UNIT_CORNERS[c1][0] * R, py + HEX_UNIT_CORNERS[c1][1] * R);
    }
  }

  function drawHex() {
    const { scale, mapCx, mapCy } = eeLayout(cam.zoomC, cam.panCX, cam.panCY, 1.05);
    const projFn = (lon, lat) => projectEqualEarth(lon, lat, mapCx, mapCy, scale);
    ovalPath(projFn);
    ctx.fillStyle = oceanFill(mapCx, mapCy, scale, 3.15); ctx.fill();
    ctx.save();
    ovalPath(projFn); ctx.clip();
    graticule(projFn);

    const entry = hexCache[v.metric];
    hits.polys = []; hits.rings = [];
    if (!entry) { ctx.restore(); return; }
    const { pack, tables } = entry;
    const R = scale / pack.scale;
    const gapR = Math.max(1.4, R * 0.89);
    axial = { cx: mapCx, cy: mapCy, R, metric: v.metric };
    const hovCid = v.hover && v.hover.cid;
    const focus = v.focusCat;
    const off = (px, py) => px < -R * 2 || px > W + R * 2 || py < -R * 2 || py > H + R * 2;

    for (const g of tables.ghostTiles) {
      const px = mapCx + g.x * R, py = mapCy + g.y * R;
      if (off(px, py)) continue;
      hexPath(px, py, gapR);
      ctx.fillStyle = hovCid === g.cid ? 'rgba(151, 144, 135, 0.28)' : PAL.hexWorldGhost; ctx.fill();
      ctx.strokeStyle = PAL.hexWorldGhostBorder; ctx.lineWidth = 0.45; ctx.stroke();
    }
    ctx.lineCap = 'round'; ctx.strokeStyle = PAL.hexGhostCountryEdge; ctx.lineWidth = 1.15;
    ctx.beginPath();
    for (const g of tables.ghostTiles) {
      if (!g.borderMask) continue;
      const px = mapCx + g.x * R, py = mapCy + g.y * R;
      if (off(px, py)) continue;
      edgePath(px, py, R, g.borderMask);
    }
    ctx.stroke();

    for (const [cid, info] of Object.entries(pack.active)) {
      const items = model.hexItems.get(cid) || [];
      const masks = tables.activeBorders[cid];
      const hov = hovCid === cid;
      const sel = v.selected === cid;
      for (let i = 0; i < info.hexes.length; i++) {
        const [q, r] = info.hexes[i];
        const [hx, hy] = hexCenter(q, r);
        const px = mapCx + hx * R, py = mapCy + hy * R;
        if (off(px, py)) continue;
        const it = items[i];
        const isHovHex = v.hover && v.hover.hex && v.hover.hex.q === q && v.hover.hex.r === r;
        hexPath(px, py, gapR);
        if (it && it.active) {
          const dim = focus && it.cat !== focus;
          const spot = focus && it.cat === focus;
          ctx.globalAlpha = dim ? 0.16 : (hov || isHovHex || spot ? 1 : 0.88);
          ctx.fillStyle = colourOf(it.cat); ctx.fill();
          ctx.globalAlpha = 1;
          if (isHovHex || spot) { ctx.strokeStyle = PAL.labelFill; ctx.lineWidth = spot ? 1.4 : 2; ctx.stroke(); }
        } else if (!it) {
          ctx.fillStyle = hov ? 'rgba(151, 144, 135, 0.24)' : PAL.hexWorldGhost; ctx.fill();
          ctx.strokeStyle = PAL.hexWorldGhostBorder; ctx.lineWidth = 0.45; ctx.stroke();
        } else {
          ctx.fillStyle = PAL.hexGhost; ctx.fill();
          ctx.strokeStyle = PAL.hexGhostBorder; ctx.lineWidth = 0.65; ctx.stroke();
        }
      }
      ctx.lineCap = 'round';
      ctx.strokeStyle = sel ? PAL.select : hov ? PAL.labelFill : PAL.hexCountryEdge;
      ctx.lineWidth = sel || hov ? 2.2 : 1.25;
      ctx.beginPath();
      for (let i = 0; i < info.hexes.length; i++) {
        if (!masks[i]) continue;
        const [q, r] = info.hexes[i];
        const [hx, hy] = hexCenter(q, r);
        edgePath(mapCx + hx * R, mapCy + hy * R, R, masks[i]);
      }
      ctx.stroke();
      const c = idx.countryById.get(cid);
      const rec = model.agg.countries.get(cid);
      const val = rec ? valueOf(rec) : 0;
      if (c && (info.hexes.length >= 6 || hov || sel || R >= 8)) {
        ctx.font = info.hexes.length >= 25 || hov ? `800 11.5px ${FONT}` : `650 9.5px ${FONT}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3.2; ctx.strokeStyle = PAL.labelHalo;
        const txt = `${c.iso3 || c.name} · ${val}`;
        const lx = mapCx + info.center[0] * scale, ly = mapCy + info.center[1] * scale;
        ctx.strokeText(txt, lx, ly);
        ctx.fillStyle = PAL.labelFill; ctx.fillText(txt, lx, ly);
      }
    }
    ctx.restore();
    ovalPath(projFn);
    ctx.strokeStyle = PAL.landStroke; ctx.lineWidth = 1.1; ctx.stroke();
  }

  // ---- frame loop -----------------------------------------------------------------------------------------------
  function animating() {
    return Boolean(morph || fly || (v.view === 'geo' && v.proj === 'globe' && (autoSpin || Math.abs(vel.lon) > 0.05 || Math.abs(vel.lat) > 0.05)));
  }

  function frame(ts) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0.004, (ts - (lastTs || ts)) / 1000));
    lastTs = ts;
    if (!animating() && !dirty) return;

    if (!morph && !fly && v.view === 'geo' && v.proj === 'globe') {
      if (Math.abs(vel.lon) > 0.05 || Math.abs(vel.lat) > 0.05) {
        cam.rotLon = wrapLon(cam.rotLon + vel.lon * dt);
        cam.rotLat = clampLat(cam.rotLat + vel.lat * dt);
        const decay = Math.pow(0.08, dt);
        vel.lon *= decay; vel.lat *= decay;
      } else if (autoSpin) {
        cam.rotLon = wrapLon(cam.rotLon + dt * 5);
      }
    }
    if (morph) {
      const f = morphFrame(morph, ts);
      Object.assign(cam, { morphT: f.morphT, rotLon: f.rotLon, rotLat: f.rotLat, zoomG: f.zoomG, zoomE: f.zoomE, panX: f.panX, panY: f.panY });
      if (f.done) morph = null;
    }
    if (fly) {
      const f = flyFrame(fly, ts);
      for (const k of Object.keys(fly.to)) cam[k] = f[k];
      if (f.done) fly = null;
    }

    dirty = false;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const { cx, cy, availW, availH } = stage();
    if (v.view === 'hex') drawHex();
    else if (cam.morphT <= 0.001) drawGlobe(cx, cy, availW, availH);
    else if (cam.morphT >= 0.999) drawFlat();
    else drawMorph(cx, cy, availW, availH, cam.morphT);
  }

  // ---- picking and interaction ----------------------------------------------------------------------------------
  function pick(mx, my) {
    if (v.view === 'hex') {
      const entry = hexCache[axial.metric];
      if (!entry) return null;
      const [q, r] = pixelToAxial((mx - axial.cx) / axial.R, (my - axial.cy) / axial.R);
      const cid = entry.tables.owner.get(`${q},${r}`);
      if (!cid) return null;
      const info = entry.pack.active[cid];
      if (!info) return { cid, slice: null, hex: null };
      const i = info.hexes.findIndex(([hq, hr]) => hq === q && hr === r);
      const item = i >= 0 ? (model.hexItems.get(cid) || [])[i] || null : null;
      return { cid, slice: null, hex: { q, r, item } };
    }
    for (let i = hits.rings.length - 1; i >= 0; i--) {
      const rg = hits.rings[i];
      const d = Math.hypot(mx - rg.bx, my - rg.by);
      if (d > rg.outerR) continue;
      if (d >= rg.innerR) {
        let a = Math.atan2(my - rg.by, mx - rg.bx);
        if (a < -Math.PI / 2) a += Math.PI * 2;
        const s = rg.slices.find(sl => a >= sl.a0 && a <= sl.a1);
        return { cid: rg.id, slice: s ? s.key : null, hex: null };
      }
      return { cid: rg.id, slice: null, hex: null };
    }
    for (let i = hits.polys.length - 1; i >= 0; i--) {
      for (const r of hits.polys[i].rings) if (pointInRing(mx, my, r)) return { cid: hits.polys[i].id, slice: null, hex: null };
    }
    return null;
  }

  function hover(hit) {
    const same = (!hit && !v.hover) || (hit && v.hover && hit.cid === v.hover.cid && hit.slice === v.hover.slice
      && ((hit.hex && hit.hex.q) === (v.hover.hex && v.hover.hex.q)) && ((hit.hex && hit.hex.r) === (v.hover.hex && v.hover.hex.r)));
    if (same) return;
    v.hover = hit;
    invalidate();
  }

  function dragBy(dx, dy, dtDrag = 0.016) {
    fly = null;
    vel = { lon: 0, lat: 0 };
    if (v.view === 'geo' && v.proj === 'globe') {
      autoSpin = false;
      const dLon = -dx * (0.32 / cam.zoomG), dLat = dy * (0.32 / cam.zoomG);
      cam.rotLon = wrapLon(cam.rotLon + dLon);
      cam.rotLat = clampLat(cam.rotLat + dLat);
      vel = { lon: (dLon / dtDrag) * 0.55, lat: (dLat / dtDrag) * 0.55 };
    } else if (v.view === 'geo') {
      cam.panX += dx / (W * 0.4); cam.panY += dy / (H * 0.4);
      limitPan(cam, 'geo');
    } else {
      cam.panCX += dx / (W * 0.4); cam.panCY += dy / (H * 0.4);
      limitPan(cam, 'hex');
    }
    invalidate();
  }

  function zoomBy(factor) {
    const clampTo = ([lo, hi], z) => Math.max(lo, Math.min(hi, z));
    if (v.view === 'hex') cam.zoomC = clampTo(ZOOM_LIMITS.hex, cam.zoomC * factor);
    else if (v.proj === 'globe') cam.zoomG = clampTo(ZOOM_LIMITS.globe, cam.zoomG * factor);
    else cam.zoomE = clampTo(ZOOM_LIMITS.flat, cam.zoomE * factor);
    invalidate();
  }

  function resetView() {
    fly = startFly(cam, v.view === 'hex' ? { zoomC: 1, panCX: 0, panCY: 0 } : v.proj === 'globe' ? { rotLon: 12, rotLat: 20, zoomG: 1 } : { zoomE: 1, panX: 0, panY: 0 }, performance.now());
    if (reducedMotion) { Object.assign(cam, fly.to); fly = null; }
    invalidate();
  }

  function flyToCountry(id) {
    const c = idx.countryById.get(id);
    if (!c) return;
    const { availW, availH } = stage();
    let target;
    if (v.view === 'hex') {
      const info = hexCache[v.metric] && hexCache[v.metric].pack.active[id];
      if (!info) return;
      const zoom = Math.max(cam.zoomC, 1.6);
      const baseScale = Math.min(availW / (2 * EE_MAX_X * 1.05), availH / (2 * EE_MAX_Y * 1.12));
      const s = baseScale * zoom;
      target = { zoomC: zoom, panCX: -(info.center[0] * s) / (availW * 0.45), panCY: -(info.center[1] * s + 14) / (availH * 0.45) };
    } else if (v.proj === 'globe') {
      target = { rotLon: c.lon, rotLat: Math.max(-60, Math.min(65, c.lat)), zoomG: Math.max(1.25, cam.zoomG) };
      autoSpin = false;
    } else {
      const [ex, ey] = eeNorm(c.lon, c.lat);
      const zoom = Math.max(cam.zoomE, 1.8);
      target = { zoomE: zoom, ...panForEE(ex, -ey, zoom, availW, availH) };
    }
    fly = startFly(cam, target, performance.now());
    if (reducedMotion) { Object.assign(cam, fly.to); fly = null; }
    invalidate();
  }

  function start() { if (!raf) { lastTs = 0; raf = requestAnimationFrame(frame); } }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  return { setModel, setView, snapTo, resize, pick, hover, dragBy, zoomBy, resetView, flyToCountry, start, stop, invalidate, stopSpin: () => { autoSpin = false; }, camera: cam };
}
