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

// Sound Shape lens state: met (measure), grp (grouping), drw (the open lane's key). It owns only these three, so
// switching them never deletes another lens's params.
export const SOUND_METRICS = ['bpm', 'lufs'];
export const SOUND_GROUPS = ['genre', 'voice'];

const SOUND_OWNED = ['met', 'grp', 'drw'];

export function deriveSound(params) {
  const met = params.get('met');
  const grp = params.get('grp');
  const drw = params.get('drw');
  return {
    metric: SOUND_METRICS.includes(met) ? met : SOUND_METRICS[0],
    group: SOUND_GROUPS.includes(grp) ? grp : SOUND_GROUPS[0],
    drawer: drw !== null && FOCUS_RE.test(drw) ? drw : null,
  };
}

export function formatSound(state, prev = new URLSearchParams()) {
  const p = new URLSearchParams(prev);
  for (const k of SOUND_OWNED) p.delete(k);
  if (state.metric && SOUND_METRICS.includes(state.metric) && state.metric !== SOUND_METRICS[0]) p.set('met', state.metric);
  if (state.group && SOUND_GROUPS.includes(state.group) && state.group !== SOUND_GROUPS[0]) p.set('grp', state.group);
  if (typeof state.drawer === 'string' && FOCUS_RE.test(state.drawer)) p.set('drw', state.drawer);
  return p;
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
