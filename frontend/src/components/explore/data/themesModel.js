// Pure model behind the Theme Arcs lens: which themes (or moral arguments) the songs put together more often than chance.
// Counts ideas and pairs from the payload and applies the Punchcard's "stands out" rule. No React, no DOM.
import { COUNT_MIN, LIFT_MIN } from './punchcardModel.js';
import { labelFor } from './overTimeText.js';

export const IDEAS = [
  { id: 'thm', label: 'Themes', noun: 'theme' },
  { id: 'frm', label: 'Moral arguments', noun: 'moral argument' },
];
export const DEFAULT_IDEA = 'thm';
// An idea gets a dot from this many songs; a pair gets an arc candidate from this many shared songs.
export const MIN_NODE = 15;
export const MIN_PAIR = 5;

const own = (obj, key) => (obj && typeof obj === 'object' && Object.hasOwn(obj, key) ? obj[key] : undefined);
const order = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const standsFirst = (x, y) => Number(y.stands) - Number(x.stands) || y.count - x.count;

export function emptyArcs(idea) {
  const def = IDEAS.find(i => i.id === idea) || IDEAS[0];
  return { idea: def.id, ideaLabel: def.label, noun: def.noun, pool: 0, nodes: [], arcs: [], families: [], omitted: 0 };
}

export function buildArcs(songs, labels, { idea } = {}) {
  const def = IDEAS.find(i => i.id === idea) || IDEAS[0];
  const model = emptyArcs(def.id);
  if (!Array.isArray(songs)) return model;

  // The pool: lyric-coded songs with at least one code of this kind; a song counts once per code.
  const pool = [];
  for (const s of songs) {
    if (!s || !s.hl || !Array.isArray(s[def.id])) continue;
    const codes = [...new Set(s[def.id].filter(c => typeof c === 'string' && c))];
    if (codes.length > 0) pool.push({ song: s, codes });
  }
  pool.sort((a, b) => a.song.id - b.song.id);
  model.pool = pool.length;
  if (pool.length === 0) return model;

  const counts = new Map();
  const solo = new Map();
  for (const { codes } of pool) {
    for (const c of codes) counts.set(c, (counts.get(c) || 0) + 1);
    if (codes.length === 1) solo.set(codes[0], (solo.get(codes[0]) || 0) + 1);
  }
  const drawn = [...counts].filter(([, n]) => n >= MIN_NODE).map(([code]) => code);
  model.omitted = counts.size - drawn.length;

  const themes = def.id === 'thm';
  const familyIds = themes && labels && labels.thm_group_names && typeof labels.thm_group_names === 'object'
    ? Object.keys(labels.thm_group_names) : [];
  const groupOf = (code) => {
    const g = themes ? own(labels && labels.thm_group, code) : null;
    return themes ? (typeof g === 'string' && familyIds.includes(g) ? g : 'other') : null;
  };
  const rank = code => counts.get(code);
  const nodes = drawn.map((code) => {
    const group = groupOf(code);
    const n = counts.get(code);
    const idx = themes ? familyIds.indexOf(group) : 0;
    return {
      code,
      label: labelFor(labels, def.id, code),
      n,
      solo: solo.get(code) || 0,
      soloShare: (solo.get(code) || 0) / n,
      group,
      groupName: themes ? (group === 'other' ? 'Other' : own(labels.thm_group_names, group)) : null,
      groupIndex: idx >= 0 ? idx : familyIds.length,
      partners: [],
      songs: [],
    };
  }).sort((a, b) => a.groupIndex - b.groupIndex || rank(b.code) - rank(a.code) || order(a.code, b.code));
  model.nodes = nodes;
  const byCode = new Map(nodes.map(n => [n.code, n]));
  for (const { song, codes } of pool) for (const c of codes) if (byCode.has(c)) byCode.get(c).songs.push(song);

  if (themes) {
    nodes.forEach((n, i) => {
      const last = model.families[model.families.length - 1];
      if (last && last.id === n.group) last.to = i;
      else model.families.push({ id: n.group, name: n.groupName, from: i, to: i });
    });
  }

  // Pairs among drawn ideas, a before b in display order.
  const index = new Map(nodes.map((n, i) => [n.code, i]));
  const shared = new Map();
  for (const { song, codes } of pool) {
    const here = codes.filter(c => index.has(c)).sort((a, b) => index.get(a) - index.get(b));
    for (let i = 0; i < here.length; i += 1) {
      for (let j = i + 1; j < here.length; j += 1) {
        const key = `${here[i]}:${here[j]}`;
        if (!shared.has(key)) shared.set(key, { a: here[i], b: here[j], songs: [] });
        shared.get(key).songs.push(song);
      }
    }
  }
  const total = pool.length;
  for (const [key, { a, b, songs: list }] of shared) {
    const count = list.length;
    if (count < MIN_PAIR) continue;
    const na = counts.get(a);
    const nb = counts.get(b);
    model.arcs.push({
      a, b, key, count,
      lift: (count * total) / (na * nb),
      // Integer arithmetic, as the Punchcard does: lift >= 1.35 without a floating-point division.
      stands: count >= COUNT_MIN && count * total * 100 >= Math.round(LIFT_MIN * 100) * na * nb,
      songs: list,
    });
  }
  model.arcs.sort((x, y) => standsFirst(x, y) || order(x.key, y.key));

  for (const arc of model.arcs) {
    for (const [from, to] of [[arc.a, arc.b], [arc.b, arc.a]]) {
      nodes[index.get(from)].partners.push({ code: to, count: arc.count, lift: arc.lift, stands: arc.stands });
    }
  }
  for (const n of nodes) n.partners.sort((x, y) => standsFirst(x, y) || order(x.code, y.code));
  return model;
}

// The arcs to draw for an idea: all its partners; with no (or an unknown) idea, the standouts only.
export function arcsFor(model, code) {
  const arcs = model && Array.isArray(model.arcs) ? model.arcs : [];
  if (typeof code === 'string' && model.nodes.some(n => n.code === code)) return arcs.filter(x => x.a === code || x.b === code);
  return arcs.filter(x => x.stands);
}
