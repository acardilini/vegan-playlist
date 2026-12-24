// Pure text behind the Over Time lens: labels, the era readout, captions and the two Table views. Every number comes
// from the model; every string is plain text the components render as React text nodes. No React, no DOM.
import { MIN_N } from './lensCommon.js';
import { OTHER, seriesKeys } from './overTimeGeometry.js';

const WHAT = {
  genre: { songs: 'with a genre', noun: 'Genre' },
  voice: { songs: 'with an analysed vocal style', noun: 'Vocal style' },
  tone: { songs: 'with a coded attitude', noun: 'Attitude' },
};
const whatOf = id => (Object.hasOwn(WHAT, id) ? WHAT[id] : WHAT.genre);

// A code's label from the payload dictionary, else the code itself. Other is always "Other".
export function labelFor(labels, labelKey, code) {
  if (code === OTHER) return 'Other';
  const dict = labels && typeof labels === 'object' ? labels[labelKey] : null;
  const v = dict && typeof dict === 'object' && Object.hasOwn(dict, code) ? dict[code] : undefined;
  return typeof v === 'string' && v ? v : String(code);
}

export const pct = share => `${Math.round(share * 100)}%`;

// Text cut to at most `max` characters with an ellipsis, for a direct label in a fixed gutter.
// An era label for a narrow axis: "1980s" -> "’80s", "1980–84" -> "’80", "≤1979" -> "≤’79".
export function eraTick(label) {
  return String(label).replace(/(?:19|20)(\d\d)(s?)(–\d\d)?/, '’$1$2');
}

export function fitText(text, max) {
  const s = String(text);
  if (max < 2) return '';
  return s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`;
}

// A plain five-year era (not the open pre-1980 bin, not a last bin clipped to the latest year).
export function isFiveYear(era) {
  return Boolean(era) && era.from !== null && era.from !== undefined && era.to - era.from === 4;
}

const songsWord = n => (n === 1 ? '1 song' : `${n} songs`);

export function eraValueText(era) {
  return era ? `${era.label}, ${songsWord(era.n)}` : '';
}

// "1990–94 (52 songs): #1 X (31%) · #2 Y (24%) · #3 Z (12%)"; an era under the floor is not ranked.
export function readoutText(era, top, labelOf) {
  if (!era) return '';
  const head = `${era.label} (${songsWord(era.n)})`;
  if (era.n < MIN_N) return `${head}: too few songs to rank (needs ${MIN_N}).`;
  if (top.length === 0) return `${head}: no ranked songs.`;
  return `${head}: ${top.map((r, i) => `#${i + 1} ${labelOf(r.key)} (${pct(r.share)})`).join(' · ')}`;
}

const sum = (list, get) => list.reduce((a, x) => a + get(x), 0);

export function bumpCaption(model) {
  const what = whatOf(model.track);
  const n = sum(model.decades, d => d.n);
  const list = model.decades.map(d => `${d.label} (${d.n})`).join(', ');
  let text = `Based on ${n} dated songs ${what.songs}, in decades with at least ${MIN_N} of them: ${list}. `
    + `Rank 1 is the most common of the top ${model.codes.length}.`;
  if (model.track === 'voice') text += ' A song can have several vocal styles; ranks count songs, not tags.';
  return text;
}

export function streamCaption(model, layout, style) {
  const what = whatOf(model.track);
  const n = sum(model.eras, e => e.n);
  const odd = model.eras.filter(e => !isFiveYear(e)).map(e => e.label);
  let text = `Based on ${n} dated songs ${what.songs}, in five-year eras${odd.length ? ` (except ${odd.join(' and ')})` : ''}.`;
  if (model.track === 'voice') text += ' A song can have several vocal styles; layers count each mention.';
  if (style === 'share') {
    const absent = model.eras.filter((_, i) => !layout.eraIdx.includes(i)).map(e => e.label);
    text += ' Each era is shown as 100%.';
    if (absent.length > 0) text += ` Eras under ${MIN_N} songs are left out: ${absent.join(', ')}.`;
  } else {
    text += ' The stream is as thick as the era is large.';
  }
  return text;
}

// One row per decade: its size, then each top code's rank and song count.
export function bumpTable(model, labelOf) {
  const head = ['Decade', 'Songs', ...model.codes.map(c => labelOf(c))];
  const rows = model.decades.map(d => [
    d.label,
    String(d.n),
    ...model.codes.map(c => {
      const r = d.ranked.find(x => x.key === c);
      return r ? `#${r.rank} · ${r.count}` : '—';
    }),
  ]);
  return { head, rows };
}

// Long form: one row per era and series, in rank order, so an era's first rows match the readout.
// eraOf[i] is the era index behind row i.
export function streamTable(model, labelOf) {
  const what = whatOf(model.track);
  const head = ['Era', 'Rank', what.noun, 'Songs', 'Share'];
  const rows = [];
  const eraOf = [];
  const keys = seriesKeys(model);
  model.eras.forEach((era, i) => {
    const eraCell = `${era.label} (${songsWord(era.n)})`;
    const shareOf = count => (era.n >= MIN_N ? pct(count / era.n) : '—');
    const ranked = era.ranked.filter(r => r.count > 0);
    for (const r of ranked) {
      rows.push([eraCell, `#${r.rank}`, labelOf(r.key), String(r.count), shareOf(r.count)]);
      eraOf.push(i);
    }
    if (keys.includes(OTHER) && (era.counts[OTHER] || 0) > 0) {
      rows.push([eraCell, '—', labelOf(OTHER), String(era.counts[OTHER]), shareOf(era.counts[OTHER])]);
      eraOf.push(i);
    }
    if (eraOf[eraOf.length - 1] !== i) {
      rows.push([eraCell, '—', '—', '0', '—']);
      eraOf.push(i);
    }
  });
  return { head, rows, eraOf };
}
