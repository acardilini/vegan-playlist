// The World page's state lives in the URL (replace writes, no history spam), so a shared link restores the view.
// Pure: every param is validated against the loaded data and an invalid value falls back to its default, so a stale or
// forged link never draws an empty map. Defaults are left out of the query string.
import { availableLayers, legendEntries } from './worldModel.js';

const OWNED = ['view', 'proj', 'metric', 'layer', 'heat', 'c', 'y0', 'y1', 'solo'];
const VIEWS = ['geo', 'hex'];
const PROJS = ['globe', 'flat'];
const METRICS = ['songs', 'artists'];
const HEATS = ['off', 'bpm', 'lufs', 'count'];

function oneOf(raw, allowed, fallback) {
  return allowed.includes(raw) ? raw : fallback;
}

function year(raw, [lo, hi], fallback) {
  if (raw == null || !/^\d{4}$/.test(raw)) return fallback;
  const n = Number(raw);
  return n >= lo && n <= hi ? n : fallback;
}

export function defaultsFor(data) {
  const [lo, hi] = data.meta.yearRange;
  return { view: 'geo', proj: 'globe', metric: 'artists', layer: 'genre', heat: 'off', c: null, y0: lo, y1: hi, solo: null };
}

export function deriveWorld(search, { data, idx }) {
  const q = new URLSearchParams(String(search || '').replace(/^\?/, ''));
  const d = defaultsFor(data);
  const range = data.meta.yearRange[0] == null ? null : data.meta.yearRange;
  const layer = oneOf(q.get('layer'), availableLayers(data).map(l => l.key), d.layer);
  let y0 = range ? year(q.get('y0'), range, d.y0) : d.y0;
  let y1 = range ? year(q.get('y1'), range, d.y1) : d.y1;
  if (y0 != null && y1 != null && y0 > y1) [y0, y1] = [y1, y0];
  const c = q.get('c');
  const solo = q.get('solo');
  return {
    view: oneOf(q.get('view'), VIEWS, d.view),
    proj: oneOf(q.get('proj'), PROJS, d.proj),
    metric: oneOf(q.get('metric'), METRICS, d.metric),
    layer,
    heat: oneOf(q.get('heat'), HEATS, d.heat),
    c: c && idx.placed.has(c) ? c : null,
    y0,
    y1,
    solo: solo && legendEntries(data, idx, layer).some(e => e.code === solo) ? solo : null,
  };
}

// The query string for a state: owned params at their default are dropped, foreign params in `search` are kept.
export function formatWorld(state, search, data) {
  const q = new URLSearchParams(String(search || '').replace(/^\?/, ''));
  for (const k of OWNED) q.delete(k);
  const d = defaultsFor(data);
  for (const k of OWNED) {
    const v = state[k];
    if (v == null || v === d[k]) continue;
    q.set(k, String(v));
  }
  const out = q.toString();
  return out ? `?${out}` : '';
}
