// Pure text behind the Punchcard lens: the caption, the pairs table, tooltips, the cell drawer and its Browse link.
// Every number comes from the model (buildPunchcard); every string is plain text the components render as React text
// nodes (never as markup). No React, no DOM.
import { browseHref } from '../../../utils/browseUrlState.js';
import { MIN_N } from './lensCommon.js';
import { GENRE_BROWSE_NOTE } from './overTimeModel.js';
import { labelFor, pct } from './overTimeText.js';
import { DIMENSIONS } from './punchcardModel.js';

export const EMPTY_MESSAGE = `Not enough songs carry both traits yet (needs ${MIN_N} per group).`;

// The Browse filter behind each dimension that has one (a decade is a year range, handled separately).
export const BROWSE_KEYS = {
  avoc: 'vocal_style', g: 'parent_genres', amood: 'musical_mood', aint: 'sonic_intensity', atex: 'production_texture',
  tone: 'lyrical_tone', persp: 'perspective', emo: 'emotions', thm: 'themes', act: 'actions', frm: 'moral_frames', tgt: 'targets',
};

const BROWSE_NOTE = 'Browse counts a code anywhere on a song, so it can list more songs than this cell.';
const DECADE_RE = /^(\d{3})0s$/;

const count = n => n.toLocaleString('en-US');
const songsWord = n => (n === 1 ? '1 song' : `${count(n)} songs`);
const groupsWord = n => (n === 1 ? '1 group' : `${count(n)} groups`);
const dimLabel = key => (Object.hasOwn(DIMENSIONS, key) ? DIMENSIONS[key].label : String(key));

export function codeLabel(labels, dimKey, code) {
  if (!Object.hasOwn(DIMENSIONS, dimKey) || DIMENSIONS[dimKey].labelKey === null) return String(code);
  return labelFor(labels, DIMENSIONS[dimKey].labelKey, code);
}

export const liftText = lift => `${lift.toFixed(1)}× the average`;
const liftShort = lift => `${lift.toFixed(1)}×`;

export const cellKey = (rowKey, colKey) => `${rowKey}:${colKey}`;

// The drawn, non-empty cell behind a key, else null (stale, forged, empty or malformed keys).
export function resolveCell(built, key) {
  if (!built || typeof key !== 'string') return null;
  const cell = built.cells.find(c => cellKey(c.rowKey, c.colKey) === key);
  return cell && cell.n > 0 ? cell : null;
}

export function punchCaption(built) {
  let text = `Based on ${songsWord(built.eligible.length)} carrying both ${dimLabel(built.rowDim)} and ${dimLabel(built.colDim)}. A song can appear in several cells.`;
  const left = built.omitted.rows + built.omitted.cols;
  if (left > 0) text += ` ${groupsWord(left)} with fewer than ${MIN_N} songs ${left === 1 ? 'is' : 'are'} left out.`;
  if (built.cut.rows + built.cut.cols > 0) text += ' Only the largest groups are drawn.';
  return text;
}

const pairTitle = (built, cell, labels) =>
  `${codeLabel(labels, built.rowDim, cell.rowKey)} × ${codeLabel(labels, built.colDim, cell.colKey)}`;

// One row per non-empty pair (not a wide matrix, so it never scrolls sideways); cellKeys[i] is the key behind row i.
export function punchTable(built, labels) {
  const head = ['Pair', 'Songs', 'Share of row', 'Versus average', 'Stands out'];
  const key = c => cellKey(c.rowKey, c.colKey);
  const cells = built.cells.filter(c => c.n > 0).sort((a, b) =>
    Number(b.standout) - Number(a.standout) || b.n - a.n || (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
  return {
    head,
    rows: cells.map(c => [pairTitle(built, c, labels), count(c.n), pct(c.pct), liftShort(c.lift), c.standout ? 'Yes' : 'No']),
    cellKeys: cells.map(key),
  };
}

function cellSub(built, cell, labels) {
  return `${songsWord(cell.n)}, ${pct(cell.pct)} of ${codeLabel(labels, built.rowDim, cell.rowKey)}, ${liftText(cell.lift)}`;
}

export function cellTip(built, cell, labels) {
  return {
    title: pairTitle(built, cell, labels),
    lines: [
      songsWord(cell.n),
      `${pct(cell.pct)} of ${codeLabel(labels, built.rowDim, cell.rowKey)}`,
      liftText(cell.lift),
      ...(cell.n > 0 ? ['Click to list them.'] : []),
    ],
  };
}

// One dimension's Browse filter as a partial filters object, or null when Browse cannot filter it.
function filterFor(dim, code) {
  if (dim === 'dec') {
    const m = typeof code === 'string' ? DECADE_RE.exec(code) : null;
    return m ? { year_from: `${m[1]}0`, year_to: `${m[1]}9` } : null;
  }
  return Object.hasOwn(BROWSE_KEYS, dim) ? { [BROWSE_KEYS[dim]]: [code] } : null;
}

export function cellBrowseHref(rowDim, rowCode, colDim, colCode) {
  const a = filterFor(rowDim, rowCode);
  const b = filterFor(colDim, colCode);
  return a && b ? browseHref({ ...a, ...b }) : null;
}

// The drawer for one cell, or null when the key is not a drawn non-empty cell.
export function cellDrawer(built, key, labels) {
  const cell = resolveCell(built, key);
  if (!cell) return null;
  const genre = built.rowDim === 'g' || built.colDim === 'g';
  const href = cellBrowseHref(built.rowDim, cell.rowKey, built.colDim, cell.colKey);
  return {
    title: pairTitle(built, cell, labels),
    sub: cellSub(built, cell, labels),
    songs: cell.songs,
    browseHref: href,
    // The note explains the Browse link, so a drawer without a link carries none.
    note: href ? (genre ? `${BROWSE_NOTE} ${GENRE_BROWSE_NOTE}` : BROWSE_NOTE) : null,
  };
}
