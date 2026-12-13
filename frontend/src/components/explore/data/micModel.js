// Pure model behind the Holding the Mic lens: one row per narrative perspective ("voice"), up to seven trait dots, typical
// sound. The grid itself is the Punchcard's (buildPunchcard); this shapes it into voices. No React, no DOM.
import { buildPunchcard } from './punchcardModel.js';
import { quantile } from './beeswarmModel.js';
import { MIN_N } from './lensCommon.js';

export const COMPARISONS = [
  { id: 'emo', label: 'Emotions' },
  { id: 'avoc', label: 'Vocal delivery' },
  { id: 'g', label: 'Genres' },
];
export const DEFAULT_CMP = 'emo';
export const ROW_MAX = 7;
export const COL_MAX = 7;
// Below this measured width the grid reflows into stacked voice cards.
export const MIC_STACK_W = 760;
// Share-of-voice sizes the key draws as reference dots.
export const SIZE_REFS = [0.1, 0.4, 0.8];

const EMPTY_R = 1.5;
const MIN_R = 3;
const MAX_R = 16;

// Radius of a dot for a share of its voice's songs (0..1).
export function micDotRadius(pct) {
  if (!(pct > 0)) return EMPTY_R;
  return Math.max(MIN_R, Math.sqrt(pct) * MAX_R);
}

const median = values => (values.length >= MIN_N ? quantile([...values].sort((a, b) => a - b), 0.5) : null);

function emptyModel(cmp) {
  const c = COMPARISONS.find(x => x.id === cmp) || COMPARISONS[0];
  return { cmp: c.id, cmpLabel: c.label, punch: buildPunchcard([], {}), cols: [], voices: [], small: [], lyricSongs: 0, audioSongs: 0 };
}

export function buildMic(songs, { cmp } = {}) {
  const list = Array.isArray(songs) ? songs : [];
  const comparison = COMPARISONS.find(x => x.id === cmp) || COMPARISONS[0];
  const lyric = list.filter(s => s && s.hl && typeof s.persp === 'string' && s.persp).sort((a, b) => a.id - b.id);
  if (lyric.length === 0) return emptyModel(comparison.id);

  const byVoice = new Map();
  for (const s of lyric) {
    if (!byVoice.has(s.persp)) byVoice.set(s.persp, []);
    byVoice.get(s.persp).push(s);
  }
  const ranked = [...byVoice].map(([code, own]) => ({ code, own }))
    .sort((a, b) => b.own.length - a.own.length || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));

  const punch = buildPunchcard(list, { rowDim: 'persp', colDim: comparison.id, rowMax: ROW_MAX, colMax: COL_MAX });
  const voices = ranked.filter(v => v.own.length >= MIN_N).slice(0, ROW_MAX).map(({ code, own }) => {
    const rowIndex = punch.rows.findIndex(r => r.key === code);
    const audio = own.filter(s => s.ha);
    return {
      code,
      n: own.length,
      share: own.length / lyric.length,
      songs: own,
      audioN: audio.length,
      medBpm: median(audio.map(s => s.bpm).filter(Number.isFinite)),
      medLufs: median(audio.map(s => s.lufs).filter(Number.isFinite)),
      denom: rowIndex >= 0 ? punch.rows[rowIndex].n : 0,
      cells: rowIndex >= 0 ? punch.cells.filter(c => c.r === rowIndex) : [],
    };
  });
  const small = ranked.filter(v => v.own.length < MIN_N).map(({ code, own }) => ({ code, n: own.length, songs: own }));

  return {
    cmp: comparison.id,
    cmpLabel: comparison.label,
    punch,
    cols: punch.cols,
    voices,
    small,
    lyricSongs: lyric.length,
    audioSongs: lyric.filter(s => s.ha).length,
  };
}
