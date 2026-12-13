// Pure text behind the Theme Arcs lens: caption, key, tooltips, the idea card, drawers and the pairs table. Every number
// comes from the model (buildArcs); every string is plain text the components render as React text nodes. No React, no DOM.
import { browseHref } from '../../../utils/browseUrlState.js';
import { pct } from './overTimeText.js';
import { COUNT_MIN, LIFT_MIN } from './punchcardModel.js';
import { MIN_N } from './lensCommon.js';

export const EMPTY_MESSAGE = 'Not enough songs carry these ideas yet (an idea needs 15 songs).';
export const KEY_STANDOUT = `Orange arc: stands out (at least ${LIFT_MIN}× chance, ${COUNT_MIN}+ shared songs)`;
export const KEY_PARTNER = `Dashed blue arc, shown for the selected idea: shares 5+ songs, but under ${LIFT_MIN}× chance (not a standout)`;
export const KEY_SIZE = 'Dot size = number of songs';
export const BACKDROP = 'The biggest ideas appear in so many songs that they overlap with everything about as often as chance would; arcs show the pairings that go beyond that.';

const SOLO_MIN_N = 25;
const SOLO_SHOW = 0.15;
const CARD_PARTNERS = 6;
const TIP_PARTNERS = 3;
const BROWSE_KEY = new Map([['thm', 'themes'], ['frm', 'moral_frames']]);

const num = n => n.toLocaleString('en-US');
const times = lift => `${lift.toFixed(1)}×`;
const nodeOf = (model, code) => model.nodes.find(n => n.code === code) || null;
const labelOf = (model, code) => {
  const n = nodeOf(model, code);
  return n ? n.label : code;
};

export function themesCaption(model) {
  const n = model.pool;
  let text = `Based on ${num(n)} lyric-coded ${n === 1 ? 'song that carries' : 'songs that carry'} at least one ${model.noun}.`;
  text += ' A song counts once per idea; arcs join ideas that share a song.';
  if (model.omitted > 0) {
    text += model.omitted === 1
      ? ' 1 idea in fewer than 15 songs is not drawn.'
      : ` ${model.omitted} ideas in fewer than 15 songs are not drawn.`;
  }
  const top = model.nodes
    .filter(x => x.n >= SOLO_MIN_N)
    .sort((a, b) => b.soloShare - a.soloShare || b.n - a.n || (a.code < b.code ? -1 : 1))[0];
  if (top && top.soloShare >= SOLO_SHOW) text += ` ${top.label} stands alone in ${pct(top.soloShare)} of its songs.`;
  if (model.idea === 'thm') text += ` ${BACKDROP}`;
  return text;
}

export const chanceText = lift => `${times(lift)} chance`;

export function relationText(arc) {
  if (arc.stands) return 'stands out';
  if (arc.lift >= 1.1) return 'a little above chance';
  if (arc.lift >= 0.9) return 'about chance';
  return 'less often than chance';
}

export function arcTip(model, arc) {
  return {
    title: `${labelOf(model, arc.a)} + ${labelOf(model, arc.b)}`,
    lines: [`${num(arc.count)} songs together`, `${chanceText(arc.lift)}, ${relationText(arc)}`, 'Click to list them.'],
  };
}

const soloText = (node, tail) => (node.n >= MIN_N
  ? `Stands alone in ${pct(node.soloShare)} of ${tail}`
  : `Stands alone in ${node.solo} of ${tail}`);

export function nodeTip(model, node) {
  const partners = node.partners.slice(0, TIP_PARTNERS)
    .map(p => `${labelOf(model, p.code)} (${num(p.count)} songs, ${times(p.lift)})`);
  return {
    title: node.label,
    lines: [
      `${num(node.n)} songs`,
      soloText(node, 'them'),
      partners.length > 0 ? `Top partners: ${partners.join(', ')}` : 'No pairing shares 5+ songs',
    ],
  };
}

export function ideaCard(model, node) {
  const partners = node.partners.slice(0, CARD_PARTNERS).map(p => ({
    code: p.code,
    label: labelOf(model, p.code),
    text: `${num(p.count)} songs, ${chanceText(p.lift)}${p.stands ? ', stands out' : ''}`,
  }));
  return {
    title: node.label,
    count: node.n,
    soloLine: soloText(node, 'its songs'),
    partners,
    hidden: Math.max(0, node.partners.length - partners.length),
  };
}

export function resolveNode(model, code) {
  return typeof code === 'string' && code ? nodeOf(model, code) : null;
}

// The drawer behind a key: `a:b` (a drawn pair, in the model's order) or `code` (a drawn idea), else null.
export function themesDrawer(model, key) {
  if (typeof key !== 'string' || key === '') return null;
  const field = BROWSE_KEY.get(model.idea);
  if (key.includes(':')) {
    const arc = model.arcs.find(x => x.key === key);
    if (!arc) return null;
    return {
      title: `${labelOf(model, arc.a)} + ${labelOf(model, arc.b)}`,
      sub: `${num(arc.count)} songs sharing both`,
      songs: arc.songs,
      browseHref: browseHref({ [field]: [arc.a, arc.b] }),
      note: null,
    };
  }
  const node = nodeOf(model, key);
  if (!node) return null;
  return {
    title: node.label,
    sub: `${num(node.n)} songs`,
    songs: node.songs,
    browseHref: browseHref({ [field]: [node.code] }),
    note: null,
  };
}

export function themesTable(model) {
  return {
    head: ['Pair', 'Songs', 'Times chance', 'Stands out'],
    rows: model.arcs.map(x => [
      `${labelOf(model, x.a)} + ${labelOf(model, x.b)}`, x.count, times(x.lift), x.stands ? 'Yes' : 'No',
    ]),
    arcKeys: model.arcs.map(x => x.key),
  };
}

// The label under a dot: the full name and count, unless a `max` is given (then only the name is shortened).
export function dotLabel(node, max = Infinity) {
  const suffix = ` (${node.n})`;
  const room = Math.max(1, max - suffix.length);
  const name = node.label.length > room ? `${node.label.slice(0, Math.max(1, room - 1))}…` : node.label;
  return `${name}${suffix}`;
}
