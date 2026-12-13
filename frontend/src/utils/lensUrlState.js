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

// Punchcard lens state: pre (comparison), row / col (only for pre=custom), siz (dot size), drw (the open cell, as
// <rowCode>:<colCode>). The allow-lists repeat the model's (a test pins them) so this util imports nothing from components.
export const PUNCH_PRESETS = ['voice-tone', 'genre-tone', 'mood-tone', 'dec-act', 'custom'];
export const PUNCH_DIMS = ['avoc', 'g', 'amood', 'aint', 'atex', 'dec', 'tone', 'persp', 'thm', 'act', 'frm', 'tgt'];
export const PUNCH_SIZES = ['pct', 'count'];

const PUNCH_OWNED = ['pre', 'row', 'col', 'siz', 'drw'];
const PUNCH_CUSTOM = { row: 'g', col: 'thm' };
const CELL_RE = /^[A-Za-z0-9_-]{1,40}:[A-Za-z0-9_-]{1,40}$/;
const validPair = (row, col) => PUNCH_DIMS.includes(row) && PUNCH_DIMS.includes(col) && row !== col;

export function derivePunchcard(params) {
  const pre = params.get('pre');
  const siz = params.get('siz');
  const drw = params.get('drw');
  const preset = PUNCH_PRESETS.includes(pre) ? pre : PUNCH_PRESETS[0];
  const row = params.get('row');
  const col = params.get('col');
  const custom = preset === 'custom' && validPair(row, col);
  return {
    preset,
    row: custom ? row : PUNCH_CUSTOM.row,
    col: custom ? col : PUNCH_CUSTOM.col,
    size: PUNCH_SIZES.includes(siz) ? siz : PUNCH_SIZES[0],
    drawer: drw !== null && CELL_RE.test(drw) ? drw : null,
  };
}

export function formatPunchcard(state, prev = new URLSearchParams()) {
  const p = new URLSearchParams(prev);
  for (const k of PUNCH_OWNED) p.delete(k);
  if (PUNCH_PRESETS.includes(state.preset) && state.preset !== PUNCH_PRESETS[0]) p.set('pre', state.preset);
  if (state.preset === 'custom' && validPair(state.row, state.col)) {
    p.set('row', state.row);
    p.set('col', state.col);
  }
  if (PUNCH_SIZES.includes(state.size) && state.size !== PUNCH_SIZES[0]) p.set('siz', state.size);
  if (typeof state.drawer === 'string' && CELL_RE.test(state.drawer)) p.set('drw', state.drawer);
  return p;
}

// Animals & Industries lens state: shw (which subjects), hl (the Highlight, <g|t|m>:<code>), sel (the selected bubble's
// code), drw (the open bubble drawer's code). Whether a hl / sel / drw fits the loaded data is for the lens to check.
export const ANIMALS_SHOWS = ['animals', 'industries'];

const ANIMALS_OWNED = ['shw', 'hl', 'sel', 'drw'];
const HIGHLIGHT_RE = /^[gtm]:[A-Za-z0-9_-]{1,40}$/;

export function deriveAnimals(params) {
  const shw = params.get('shw');
  const hl = params.get('hl');
  const sel = params.get('sel');
  const drw = params.get('drw');
  return {
    show: ANIMALS_SHOWS.includes(shw) ? shw : ANIMALS_SHOWS[0],
    highlight: hl !== null && HIGHLIGHT_RE.test(hl) ? hl : 'none',
    selected: sel !== null && FOCUS_RE.test(sel) ? sel : null,
    drawer: drw !== null && FOCUS_RE.test(drw) ? drw : null,
  };
}

export function formatAnimals(state, prev = new URLSearchParams()) {
  const p = new URLSearchParams(prev);
  for (const k of ANIMALS_OWNED) p.delete(k);
  if (ANIMALS_SHOWS.includes(state.show) && state.show !== ANIMALS_SHOWS[0]) p.set('shw', state.show);
  if (typeof state.highlight === 'string' && HIGHLIGHT_RE.test(state.highlight)) p.set('hl', state.highlight);
  if (typeof state.selected === 'string' && FOCUS_RE.test(state.selected)) p.set('sel', state.selected);
  if (typeof state.drawer === 'string' && FOCUS_RE.test(state.drawer)) p.set('drw', state.drawer);
  return p;
}

// Holding the Mic lens state: cmp (what the dots compare across; emo is the default and is left out of the URL) and drw
// (the open drawer: <voice> or <voice>:<trait>). Whether a drw fits the loaded data is for the lens to check.
export const MIC_CMPS = ['emo', 'avoc', 'g'];

const MIC_OWNED = ['cmp', 'drw'];
const MIC_DRAWER_RE = /^[A-Za-z0-9_-]{1,40}(:[A-Za-z0-9_-]{1,40})?$/;

export function deriveMic(params) {
  const cmp = params.get('cmp');
  const drw = params.get('drw');
  return {
    cmp: MIC_CMPS.includes(cmp) ? cmp : MIC_CMPS[0],
    drawer: drw !== null && MIC_DRAWER_RE.test(drw) ? drw : null,
  };
}

export function formatMic(state, prev = new URLSearchParams()) {
  const p = new URLSearchParams(prev);
  for (const k of MIC_OWNED) p.delete(k);
  if (MIC_CMPS.includes(state.cmp) && state.cmp !== MIC_CMPS[0]) p.set('cmp', state.cmp);
  if (typeof state.drawer === 'string' && MIC_DRAWER_RE.test(state.drawer)) p.set('drw', state.drawer);
  return p;
}

// Theme Arcs lens state: ide (which ideas; thm is the default and is left out of the URL), sel (the selected idea's
// code) and drw (the open drawer: <code> or <codeA>:<codeB>). Whether a sel / drw fits the loaded data is for the lens.
export const THEME_IDEAS = ['thm', 'frm'];

const THEMES_OWNED = ['ide', 'sel', 'drw'];

export function deriveThemes(params) {
  const ide = params.get('ide');
  const sel = params.get('sel');
  const drw = params.get('drw');
  return {
    idea: THEME_IDEAS.includes(ide) ? ide : THEME_IDEAS[0],
    selected: sel !== null && FOCUS_RE.test(sel) ? sel : null,
    drawer: drw !== null && MIC_DRAWER_RE.test(drw) ? drw : null,
  };
}

export function formatThemes(state, prev = new URLSearchParams()) {
  const p = new URLSearchParams(prev);
  for (const k of THEMES_OWNED) p.delete(k);
  if (THEME_IDEAS.includes(state.idea) && state.idea !== THEME_IDEAS[0]) p.set('ide', state.idea);
  if (typeof state.selected === 'string' && FOCUS_RE.test(state.selected)) p.set('sel', state.selected);
  if (typeof state.drawer === 'string' && MIC_DRAWER_RE.test(state.drawer)) p.set('drw', state.drawer);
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
