// Pure camera maths for the World page: the globe <-> flat unfurl, fly-to targets and drag limits. No canvas, no DOM.
import { smootherstep, EE_MAX_X, EE_MAX_Y } from './worldGeo.js';

export const MORPH_MS = 1550;
export const FLY_MS = 700;
export const GLOBE_HOME = { rotLon: 12, rotLat: 20 };

export function initialCamera() {
  return {
    rotLon: GLOBE_HOME.rotLon, rotLat: GLOBE_HOME.rotLat, zoomG: 1,
    zoomE: 1, panX: 0, panY: 0,
    zoomC: 1, panCX: 0, panCY: 0,
    morphT: 0,
  };
}

// A new morph toward 'flat' or 'globe' from the camera as it is now.
export function startMorph(cam, target, t0) {
  const toFlat = target === 'flat';
  return {
    t0, dur: MORPH_MS, dir: toFlat ? 'toFlat' : 'toGlobe',
    m0: cam.morphT, m1: toFlat ? 1 : 0,
    lon0: cam.rotLon, lon1: toFlat ? 0 : GLOBE_HOME.rotLon,
    lat0: cam.rotLat, lat1: toFlat ? 0 : GLOBE_HOME.rotLat,
    zg0: cam.zoomG, zg1: 1, ze0: cam.zoomE, ze1: 1,
    px0: cam.panX, px1: 0, py0: cam.panY, py1: 0,
  };
}

// The camera at time `ts` of a morph; `done` once it has landed. Longitude takes the short way round.
export function morphFrame(m, ts) {
  const p = Math.max(0, Math.min(1, (ts - m.t0) / m.dur));
  let eMorph, eRot, ePan;
  if (m.dir === 'toFlat') {
    eRot = smootherstep(p / 0.72);
    eMorph = smootherstep((p - 0.08) / 0.92);
    ePan = smootherstep(p);
  } else {
    ePan = smootherstep(p / 0.55);
    eMorph = smootherstep((p - 0.06) / 0.94);
    eRot = smootherstep((p - 0.15) / 0.85);
  }
  return {
    morphT: p >= 1 ? m.m1 : m.m0 + (m.m1 - m.m0) * eMorph,
    rotLon: p >= 1 ? m.lon1 : m.lon0 + (((m.lon1 - m.lon0 + 540) % 360) - 180) * eRot,
    rotLat: m.lat0 + (m.lat1 - m.lat0) * eRot,
    zoomG: m.zg0 + (m.zg1 - m.zg0) * eRot,
    zoomE: m.ze0 + (m.ze1 - m.ze0) * ePan,
    panX: m.px0 + (m.px1 - m.px0) * ePan,
    panY: m.py0 + (m.py1 - m.py0) * ePan,
    done: p >= 1,
  };
}

// A fly-to animation toward any of the camera's fields.
export function startFly(cam, target, t0) {
  const pick = (k, fallback) => (target[k] == null ? fallback : target[k]);
  return {
    t0, dur: FLY_MS,
    from: { rotLon: cam.rotLon, rotLat: cam.rotLat, zoomG: cam.zoomG, zoomE: cam.zoomE, panX: cam.panX, panY: cam.panY, zoomC: cam.zoomC, panCX: cam.panCX, panCY: cam.panCY },
    to: {
      rotLon: pick('rotLon', cam.rotLon), rotLat: pick('rotLat', cam.rotLat), zoomG: pick('zoomG', cam.zoomG),
      zoomE: pick('zoomE', cam.zoomE), panX: pick('panX', cam.panX), panY: pick('panY', cam.panY),
      zoomC: pick('zoomC', cam.zoomC), panCX: pick('panCX', cam.panCX), panCY: pick('panCY', cam.panCY),
    },
  };
}

export function flyFrame(f, ts) {
  const p = Math.max(0, Math.min(1, (ts - f.t0) / f.dur));
  const e = 1 - Math.pow(1 - p, 3);
  const out = { done: p >= 1 };
  for (const k of Object.keys(f.from)) {
    out[k] = k === 'rotLon' ? f.from.rotLon + (((f.to.rotLon - f.from.rotLon + 540) % 360) - 180) * e : f.from[k] + (f.to[k] - f.from[k]) * e;
  }
  return out;
}

// Pan values (as the drawing code scales them) that put a point of the flat map in the middle of the stage.
// `exNorm`/`eyDown` are Equal Earth units (y down), `zoom` the current zoom.
export function panForEE(exNorm, eyDown, zoom, availW, availH, pad = 1.04) {
  const baseScale = Math.min(availW / (2 * EE_MAX_X * pad), availH / (2 * EE_MAX_Y * 1.12));
  const scale = baseScale * zoom;
  return { panX: -(exNorm * scale) / (availW * 0.45), panY: -(eyDown * scale + 14) / (availH * 0.45) };
}

export function clampLat(lat) {
  return Math.max(-85, Math.min(85, lat));
}

export function wrapLon(lon) {
  return ((lon + 180) % 360 + 360) % 360 - 180;
}

// Drag limits, as in the prototype.
export function limitPan(cam, view) {
  if (view === 'hex') {
    const m = Math.max(1.4, 0.9 * cam.zoomC);
    cam.panCX = Math.max(-m, Math.min(m, cam.panCX));
    cam.panCY = Math.max(-m, Math.min(m, cam.panCY));
  } else {
    cam.panX = Math.max(-Math.max(1.2, 0.85 * cam.zoomE), Math.min(Math.max(1.2, 0.85 * cam.zoomE), cam.panX));
    cam.panY = Math.max(-Math.max(1.0, 0.85 * cam.zoomE), Math.min(Math.max(1.0, 0.85 * cam.zoomE), cam.panY));
  }
}

export const ZOOM_LIMITS = { globe: [0.75, 4.5], flat: [0.85, 6], hex: [0.65, 5] };
