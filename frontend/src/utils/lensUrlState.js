// Over Time lens state in the URL. Pure (no React). Every value is validated against an
// allow-list; an invalid value falls back to its default.

export const OVER_TIME_TRACKS = ['genre', 'voice', 'tone'];
export const OVER_TIME_STYLES = ['stream', 'share'];

const DEFAULT_TRACK = OVER_TIME_TRACKS[0];
const DEFAULT_STYLE = OVER_TIME_STYLES[0];
const FOCUS_RE = /^[A-Za-z0-9_-]{1,40}$/;
const ERA_RE = /^\d{1,2}$/;
// An open song drawer: e:<era> or d:<decade>, optionally :<code> (e.g. e:3, d:2:_other).
const DRAWER_RE = /^([ed]):(\d{1,2})(?::([A-Za-z0-9_-]{1,40}))?$/;
const OWNED = ['trk', 'sty', 'era', 'foc', 'drw'];

function parseDrawer(raw) {
  const m = raw === null ? null : DRAWER_RE.exec(raw);
  if (!m) return null;
  return { kind: m[1] === 'e' ? 'era' : 'decade', index: Number(m[2]), code: m[3] ?? null };
}

function drawerParam(d) {
  if (!d || (d.kind !== 'era' && d.kind !== 'decade') || !Number.isInteger(d.index)) return null;
  const raw = `${d.kind === 'era' ? 'e' : 'd'}:${d.index}${d.code ? `:${d.code}` : ''}`;
  return DRAWER_RE.test(raw) ? raw : null;
}

export function deriveOverTime(params) {
  const trk = params.get('trk');
  const sty = params.get('sty');
  const era = params.get('era');
  const foc = params.get('foc');
  return {
    track: OVER_TIME_TRACKS.includes(trk) ? trk : DEFAULT_TRACK,
    style: OVER_TIME_STYLES.includes(sty) ? sty : DEFAULT_STYLE,
    era: era !== null && ERA_RE.test(era) ? Number(era) : null,
    focus: foc !== null && FOCUS_RE.test(foc) ? foc : null,
    drawer: parseDrawer(params.get('drw')),
  };
}

// state -> URLSearchParams, cloned from prev so params this lens does not own are kept.
// Defaults are omitted.
export function formatOverTime(state, prev = new URLSearchParams()) {
  const p = new URLSearchParams(prev);
  for (const k of OWNED) p.delete(k);
  if (state.track && state.track !== DEFAULT_TRACK) p.set('trk', state.track);
  if (state.style && state.style !== DEFAULT_STYLE) p.set('sty', state.style);
  if (Number.isInteger(state.era)) p.set('era', String(state.era));
  if (state.focus) p.set('foc', state.focus);
  const drw = drawerParam(state.drawer);
  if (drw) p.set('drw', drw);
  return p;
}
