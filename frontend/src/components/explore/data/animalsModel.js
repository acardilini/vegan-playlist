// The Animals & Industries lens model: which subjects get a bubble, which songs are its dots,
// and the Highlight choices. Pure: no React, no DOM. Group membership comes from labels.target_groups.
import { labelFor } from './overTimeText.js';

// A subject needs at least this many songs to get a bubble.
export const MIN_BUBBLE = 3;

export const MODES = {
  animals: { id: 'animals', kind: 'animal', label: 'Named animals', groupOrder: ['farmed', 'companion', 'wildlife'] },
  industries: { id: 'industries', kind: 'industry', label: 'Industries', groupOrder: ['agri', 'testing', 'other_ind'] },
};

// 0-based slot of --explore-cat-N (N = slot + 1) for each group.
export const GROUP_COLOUR = { farmed: 0, companion: 2, wildlife: 5, agri: 3, testing: 6, other_ind: 1 };

const SHORT = {
  'Marine Life': 'Marine',
  'Minks & Furbearers': 'Furbearers',
  'Pharmaceutical Testing': 'Pharma Lab',
  'Cosmetic Testing': 'Cosmetic Lab',
};

function shortName(label) {
  const base = label.replace(/ and /g, ' & ');
  return Object.hasOwn(SHORT, base) ? SHORT[base] : base;
}

const asObject = (v) => (v && typeof v === 'object' ? v : null);
const byCountThenCode = (a, b) => b.count - a.count || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0);

function targetInfo(labels, code) {
  const tg = asObject(asObject(labels)?.target_groups);
  return tg && Object.hasOwn(tg, code) ? asObject(tg[code]) : null;
}

function distinct(list) {
  return Array.isArray(list) ? [...new Set(list)] : [];
}

function topOf(songs, valuesOf, k, skip) {
  const counts = new Map();
  for (const s of songs) {
    for (const code of new Set(valuesOf(s))) {
      if (!code || code === skip) continue;
      counts.set(code, (counts.get(code) || 0) + 1);
    }
  }
  return [...counts].map(([code, count]) => ({ code, count })).sort(byCountThenCode).slice(0, k).map((r) => r.code);
}

// The Highlight pills: None, then the commonest genres, attitudes and musical moods among
// the songs that name an animal or an industry.
export function highlightOptions(songs, labels) {
  const none = { id: 'none', label: 'None (group colours)', test: null };
  const pool = (Array.isArray(songs) ? songs : []).filter((s) => {
    if (!s || !s.hl) return false;
    return distinct(s.tgt).some((c) => targetInfo(labels, c));
  });
  const moods = (s) => (s.ha ? distinct(s.amood) : []);
  const genres = topOf(pool, (s) => [s.g], 4, 'other');
  const tones = topOf(pool, (s) => [s.tone], 4);
  const mds = topOf(pool, moods, 3);
  return [
    none,
    ...genres.map((c) => ({ id: `g:${c}`, label: labelFor(labels, 'genres', c), test: (s) => s.g === c })),
    ...tones.map((c) => ({ id: `t:${c}`, label: labelFor(labels, 'tone', c), test: (s) => s.tone === c })),
    ...mds.map((c) => ({ id: `m:${c}`, label: labelFor(labels, 'amood', c), test: (s) => moods(s).includes(c) })),
  ];
}

export function buildAnimals(songs, labels, { mode, highlight } = {}) {
  const modeDef = Object.hasOwn(MODES, mode) ? MODES[mode] : MODES.animals;
  const options = highlightOptions(songs, labels);
  const active = options.find((o) => o.id === highlight) || options[0];
  const test = active.test;
  const lyric = (Array.isArray(songs) ? songs : []).filter((s) => s && s.hl).sort((a, b) => a.id - b.id);

  const names = asObject(asObject(labels)?.target_group_names) || {};
  const bySubject = new Map();
  const animalIds = new Set();
  const industryIds = new Set();
  for (const s of lyric) {
    for (const code of distinct(s.tgt)) {
      const info = targetInfo(labels, code);
      if (!info) continue;
      if (info.kind === 'animal') animalIds.add(s.id);
      if (info.kind === 'industry') industryIds.add(s.id);
      if (info.kind !== modeDef.kind || !modeDef.groupOrder.includes(info.group)) continue;
      if (!bySubject.has(code)) bySubject.set(code, { code, group: info.group, songs: [] });
      bySubject.get(code).songs.push(s);
    }
  }

  const all = [...bySubject.values()];
  const omitted = all.filter((b) => b.songs.length < MIN_BUBBLE).length;
  const drawn = all
    .filter((b) => b.songs.length >= MIN_BUBBLE)
    .sort((a, b) => modeDef.groupOrder.indexOf(a.group) - modeDef.groupOrder.indexOf(b.group)
      || b.songs.length - a.songs.length || (a.code < b.code ? -1 : 1));

  // Keys are fixed by bubble order and song id, before the highlight reorders anything.
  const seen = new Map();
  const bubbles = drawn.map((b) => {
    const keyed = b.songs.map((song) => {
      const occurrence = seen.get(song.id) || 0;
      seen.set(song.id, occurrence + 1);
      return { song, key: `${song.id}:${occurrence}`, highlighted: Boolean(test && test(song)) };
    });
    const entries = keyed
      .map((e, i) => ({ e, i }))
      .sort((a, b) => Number(b.e.highlighted) - Number(a.e.highlighted) || a.i - b.i)
      .map((x) => x.e);
    const label = labelFor(labels, 'tgt', b.code);
    return {
      code: b.code,
      label,
      short: shortName(label),
      group: b.group,
      groupName: Object.hasOwn(names, b.group) ? names[b.group] : b.group,
      colourIndex: GROUP_COLOUR[b.group],
      n: entries.length,
      songs: entries.map((e) => e.song),
      entries,
      matched: entries.filter((e) => e.highlighted).length,
    };
  });

  const groups = modeDef.groupOrder
    .filter((id) => bubbles.some((b) => b.group === id))
    .map((id) => ({ id, name: Object.hasOwn(names, id) ? names[id] : id, colourIndex: GROUP_COLOUR[id] }));

  const inBubbles = new Set();
  for (const b of bubbles) for (const s of b.songs) inBubbles.add(s.id);

  return {
    mode: modeDef.id,
    highlight: active.id,
    options,
    bubbles,
    groups,
    lyricSongs: lyric.length,
    animalSongs: animalIds.size,
    industrySongs: industryIds.size,
    songsIn: inBubbles.size,
    dotsTotal: bubbles.reduce((sum, b) => sum + b.n, 0),
    omitted,
  };
}
