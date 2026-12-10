// The six Data lenses: one list feeds the landing cards and the strip. A lens with `built: false` shows as a
// "Coming soon" card and has no strip pill; switching one on later is giving it a page and setting `built: true`.
// Pure: no React, no DOM.

const count = n => (Number.isFinite(n) ? n : 0).toLocaleString('en-US');
const field = (meta, key) => (meta ? meta[key] : undefined);
const songsLine = (label, key) => meta => `${label} · ${count(field(meta, key))} songs`;

function historyLine(meta) {
  const years = field(meta, 'years');
  const [from, to] = Array.isArray(years) ? years : [];
  return Number.isFinite(from) && Number.isFinite(to) ? `History · ${from}–${to}` : 'History';
}

export const DATA_LENSES = [
  {
    id: 'sound',
    to: '/explore/data/sound',
    title: 'How do the genres sound?',
    stripLabel: 'Sound Shape',
    hint: 'Every song placed by speed and loudness, grouped by genre or voice.',
    built: false,
    eyebrow: songsLine('Sound', 'audio'),
  },
  {
    id: 'time',
    to: '/explore/data/over-time',
    title: 'How has the catalogue shifted across the decades?',
    stripLabel: 'Over Time',
    hint: 'Decade rankings on top, five-year volume below, with a shared era scrubber.',
    built: true,
    eyebrow: historyLine,
  },
  {
    id: 'punch',
    to: '/explore/data/punchcard',
    title: 'Which sounds carry which messages?',
    stripLabel: 'Punchcard',
    hint: 'Compare voices, genres and moods against lyrical attitudes, or build your own grid.',
    built: false,
    eyebrow: songsLine('Sound × Message', 'both'),
  },
  {
    id: 'animals',
    to: '/explore/data/animals',
    title: 'Which animals and industries do songs talk about?',
    stripLabel: 'Animals & Industries',
    hint: 'Song-packed clusters, with the genres that focus on each target highlighted.',
    built: false,
    eyebrow: songsLine('Targets', 'lyric'),
  },
  {
    id: 'mic',
    to: '/explore/data/voices',
    title: 'Who is holding the mic?',
    stripLabel: 'Holding the Mic',
    hint: 'How emotions, vocals and genres shift from outside critic to captive animal or oppressor.',
    built: false,
    eyebrow: songsLine('Perspectives', 'lyric'),
  },
  {
    id: 'arcs',
    to: '/explore/data/themes',
    title: 'Which ideas travel together?',
    stripLabel: 'Theme Arcs',
    hint: 'Which themes and moral arguments share the same songs, and which stand alone.',
    built: false,
    eyebrow: songsLine('Ideas', 'lyric'),
  },
];

export const builtLenses = () => DATA_LENSES.filter(l => l.built);

// The earlier Arguments view: kept in the strip and as a plain text link under the cards until Phase 4 removes it.
export const LEGACY_ARGUMENTS = { to: '/explore/data/arguments', stripLabel: 'Arguments' };
