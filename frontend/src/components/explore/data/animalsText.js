// Pure text behind the Animals & Industries lens: the caption, the Table form, tooltips, the fingerprint card
// and the bubble drawer. Plain strings only; the components render them as React text nodes. No React, no DOM.
import { MIN_N } from './lensCommon.js';
import { labelFor, pct } from './overTimeText.js';
import { browseHref } from '../../../utils/browseUrlState.js';
import { MIN_BUBBLE } from './animalsModel.js';

export const EMPTY_MESSAGE = `No subject has ${MIN_BUBBLE} songs yet.`;

const BROWSE_NOTE = 'Browse counts a subject anywhere on a song, so its number can differ from this bubble.';
const MOOD_NOTE = 'Moods come from the sound analysis, so only songs with a measured mood can match.';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// "12 of 120 (10%)": a percentage only when at least MIN_N songs stand behind it.
export function countOf(n, total) {
  return total >= MIN_N ? `${n} of ${total} (${pct(n / total)})` : `${n} of ${total}`;
}

function highlightLabel(built) {
  const o = (built.options || []).find((x) => x.id === built.highlight);
  return o && o.id !== 'none' ? o.label : null;
}

export function animalsCaption(built) {
  const { lyricSongs, animalSongs, industrySongs, omitted, dotsTotal, songsIn } = built;
  const share = (n) => (lyricSongs > 0 ? pct(n / lyricSongs) : '0%');
  let text = `Based on ${plural(lyricSongs, 'lyric-coded song')}; ${animalSongs} name an animal (${share(animalSongs)}) and ${industrySongs} an industry (${share(industrySongs)}).`;
  if (omitted > 0) text += ` Bubbles with fewer than ${MIN_BUBBLE} songs are left out (${plural(omitted, 'subject')}).`;
  if (dotsTotal !== songsIn) text += ` A song that names several subjects is a dot in each: ${dotsTotal} dots stand for ${songsIn} songs.`;
  if (String(built.highlight).startsWith('m:')) text += ` ${MOOD_NOTE}`;
  return text;
}

// The Table form: one row per bubble, biggest first.
export function animalsTable(built) {
  const hl = highlightLabel(built);
  const head = ['Subject', 'Group', 'Songs'];
  if (hl) head.push(`Matches ${hl}`);
  const ordered = [...built.bubbles].sort((a, b) => b.n - a.n || (a.label < b.label ? -1 : a.label > b.label ? 1 : 0));
  return {
    head,
    rows: ordered.map((b) => {
      const row = [b.label, b.groupName, String(b.n)];
      if (hl) row.push(countOf(b.matched, b.n));
      return row;
    }),
    bubbleKeys: ordered.map((b) => b.code),
  };
}

export function resolveBubble(built, code) {
  if (typeof code !== 'string') return null;
  return built.bubbles.find((b) => b.code === code) || null;
}

// The bubble with the most songs (ties: code order, which is the display order's own tie-break).
export function defaultSelected(built) {
  let best = null;
  for (const b of built.bubbles) {
    if (!best || b.n > best.n || (b.n === best.n && b.code < best.code)) best = b;
  }
  return best ? best.code : null;
}

export function bubbleTip(built, bubble) {
  const hl = highlightLabel(built);
  const lines = [];
  if (hl) lines.push(`${hl}: ${countOf(bubble.matched, bubble.n)}`);
  lines.push('Click to select.');
  return { title: `${bubble.label} (${bubble.n} songs)`, lines };
}

export function dotTip(song, labels) {
  const title = song.a ? `${song.t} — ${song.a}` : String(song.t);
  const parts = [];
  if (song.g) parts.push(labelFor(labels, 'genres', song.g));
  if (song.y) parts.push(String(song.y));
  return { title, lines: parts.length ? [parts.join(' · ')] : [] };
}

function topThree(songs, codesOf, labelOf, total) {
  const counts = new Map();
  for (const s of songs) for (const code of new Set(codesOf(s))) counts.set(code, (counts.get(code) || 0) + 1);
  return [...counts]
    .map(([code, n]) => ({ label: labelOf(code), n }))
    .sort((a, b) => b.n - a.n || (a.label < b.label ? -1 : a.label > b.label ? 1 : 0))
    .slice(0, 3)
    .map((r) => ({ label: r.label, text: countOf(r.n, total) }));
}

// What the songs in one bubble have in common: genres, attitudes and the other kind of subject they name.
export function fingerprint(built, bubble, labels) {
  const counterpart = built.mode === 'industries' ? 'animal' : 'industry';
  const groups = labels && labels.target_groups && typeof labels.target_groups === 'object' ? labels.target_groups : {};
  const isPaired = (code) => Object.hasOwn(groups, code) && groups[code] && groups[code].kind === counterpart;
  return {
    title: bubble.label,
    count: bubble.n,
    genres: topThree(bubble.songs, (s) => (s.g && s.g !== 'other' ? [s.g] : []), (c) => labelFor(labels, 'genres', c), bubble.n),
    attitudes: topThree(bubble.songs, (s) => (s.tone ? [s.tone] : []), (c) => labelFor(labels, 'tone', c), bubble.n),
    paired: {
      heading: counterpart === 'industry' ? 'Paired industries' : 'Paired animals',
      items: topThree(bubble.songs, (s) => (Array.isArray(s.tgt) ? s.tgt.filter(isPaired) : []), (c) => labelFor(labels, 'tgt', c), bubble.n),
    },
  };
}

export function bubbleDrawer(built, code) {
  const bubble = resolveBubble(built, code);
  if (!bubble) return null;
  const hl = highlightLabel(built);
  let sub = `${bubble.n} songs`;
  if (hl) sub += ` · ${countOf(bubble.matched, bubble.n)} match ${hl}`;
  return {
    title: bubble.label,
    sub,
    songs: bubble.songs,
    browseHref: browseHref({ targets: [bubble.code] }),
    note: BROWSE_NOTE,
  };
}

// What a click on a hit does. A click inside a ring selects that ring first, even when it lands on a dot (the dots fill
// the ring, so a dot is nearly always under the pointer); a dot opens its song only once its ring is the selected one.
export function clickAction(hit, selected) {
  if (!hit) return null;
  if (hit.kind === 'dot') {
    return hit.dot.laneKey === selected ? { type: 'song', id: hit.dot.id } : { type: 'select', code: hit.dot.laneKey };
  }
  return { type: 'select', code: hit.bubble.code };
}

// The last line of a dot's tooltip: what a click will do.
export function dotAction(built, code, selected) {
  const b = resolveBubble(built, code);
  return code === selected || !b ? 'Click to open the song.' : `Click to select ${b.label}.`;
}
