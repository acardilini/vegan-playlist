// Pure text behind the Holding the Mic lens: caption, key, share and sound lines, the table and the drawers. Every number
// comes from the model (buildMic); every string is plain text the components render as React text nodes. No React, no DOM.
import { browseHref } from '../../../utils/browseUrlState.js';
import { labelFor, pct } from './overTimeText.js';
import { COUNT_MIN, LIFT_MIN } from './punchcardModel.js';
import { cellDrawer, cellTip, codeLabel, punchTable } from './punchcardText.js';

export const EMPTY_MESSAGE = 'Not enough songs carry a perspective yet (needs 10 per voice).';

// One line of our own copy per known perspective. A code that is not here shows no line.
export const VOICE_NOTES = {
  CRITIC_PHILOSOPHER: 'Condemns society and slaughter from outside',
  ACTIVIST_LIBERATOR: 'Collective "we" urging rescue and confrontation',
  STORYTELLER: 'Personal vegan life, choices and reflections',
  CAPTIVE_ANIMAL: 'First-person voice inside the cage',
  WITNESS: 'Observer bearing witness at gates and labs',
  OPPRESSOR: 'Dark satire wearing the hunter or butcher mask',
};

export function voiceNote(code) {
  return typeof code === 'string' && Object.hasOwn(VOICE_NOTES, code) ? VOICE_NOTES[code] : null;
}

export const KEY_STANDOUT = `Stands out: at least ${LIFT_MIN}× the average, ${COUNT_MIN}+ songs`;
export const KEY_TYPICAL = 'Typical';
export const sizeRefLabels = ['10%', '40%', '80%'];

const BROWSE_NOTE = 'Browse counts a code anywhere on a song, so it can list more songs than this view.';

export function micCaption(model) {
  const n = model.lyricSongs;
  let text = `Based on ${n.toLocaleString('en-US')} lyric-coded ${n === 1 ? 'song' : 'songs'} with a narrative perspective. A song counts once per voice.`;
  if (model.cmp === 'avoc') text += ` Vocal delivery covers the ${model.audioSongs.toLocaleString('en-US')} of them with audio analysis.`;
  if (model.cmp === 'g') text += ' Songs with the genre Other are not drawn.';
  return text;
}

export const shareLine = voice => `${voice.n.toLocaleString('en-US')} songs · ${pct(voice.share)}`;

export function soundLines(voice) {
  return {
    bpm: Number.isFinite(voice.medBpm) ? `${Math.round(voice.medBpm)} BPM` : '—',
    lufs: Number.isFinite(voice.medLufs) ? `${voice.medLufs.toFixed(1)} LUFS` : '—',
  };
}

// A listed voice the comparison cannot measure (fewer than 10 of its songs carry the compared trait) gets this line
// instead of five misleading 0% dots; a measured voice gets null.
const UNMEASURED = new Map([
  ['emo', 'Too few songs with an emotion to compare'],
  ['avoc', 'Too few songs with audio analysis to compare'],
  ['g', 'Too few songs with a genre to compare'],
]);
export function unmeasuredNote(model, voice) {
  return voice && voice.denom === 0 ? UNMEASURED.get(model.cmp) || null : null;
}

export const voiceLabel = (labels, code) => labelFor(labels, 'persp', code);
export const traitLabel = (model, labels, code) => codeLabel(labels, model.cmp, code);

// The voice x trait pairs as a table (the Punchcard's pairs table); cellKeys[i] is the `voice:trait` behind row i.
export const micTable = (model, labels) => punchTable(model.punch, labels);

export const micTip = (model, cell, labels) => cellTip(model.punch, cell, labels);

// The drawer behind a key: `voice` (a drawn or a small voice) or `voice:trait` (a drawn, non-empty cell), else null.
export function micDrawer(model, key, labels) {
  if (typeof key !== 'string' || key === '') return null;
  if (!key.includes(':')) {
    const voice = model.voices.find(v => v.code === key) || model.small.find(v => v.code === key);
    if (!voice) return null;
    return {
      title: voiceLabel(labels, voice.code),
      sub: `${voice.n.toLocaleString('en-US')} songs`,
      songs: voice.songs,
      browseHref: browseHref({ perspective: [voice.code] }),
      note: BROWSE_NOTE,
    };
  }
  return cellDrawer(model.punch, key, labels);
}
