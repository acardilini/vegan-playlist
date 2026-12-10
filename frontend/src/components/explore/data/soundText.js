// Pure text behind the Sound Shape lens: value formatting, the caption, the Table view, tooltips and the lane drawer.
// Every number comes from the model (buildLanes); every string is plain text the components render as React text
// nodes (never as markup). No React, no DOM.
import { browseHref } from '../../../utils/browseUrlState.js';
import { MIN_N } from './lensCommon.js';
import { GROUPS, METRICS } from './beeswarmModel.js';
import { GENRE_BROWSE_NOTE } from './overTimeModel.js';
import { labelFor } from './overTimeText.js';

const metricOf = id => (Object.hasOwn(METRICS, id) ? METRICS[id] : METRICS.bpm);
const count = n => n.toLocaleString('en-US');
const songsWord = n => (n === 1 ? '1 song' : `${count(n)} songs`);

// The number alone, rounded to the metric's digits ("-0.0" is written "0.0").
function numText(metric, v) {
  const s = v.toFixed(metricOf(metric).digits);
  return Number(s) === 0 ? s.replace('-', '') : s;
}

export function formatValue(metric, v) {
  return `${numText(metric, v)} ${metricOf(metric).unit}`;
}

// A one-line plain-language explanation of the measure, shown under the controls. Only LUFS needs one (BPM is
// beats per minute, familiar). No figures are typed here, so it cannot go stale as the catalogue changes.
export function measureNote(metric) {
  return metric === 'lufs'
    ? 'LUFS measures how loud a song sounds over its whole length. The scale runs below zero: the closer a song is to 0, the louder it is.'
    : null;
}

// The key when it is one of the current lanes, else null (a stale or forged URL value, or a key of the other grouping).
export function resolveLane(built, key) {
  if (!built || typeof key !== 'string') return null;
  return built.lanes.some(l => l.key === key) ? key : null;
}

const MISSING = {
  bpm: 'no steady beat',
  lufs: 'no loudness measure',
};

export function soundCaption(built) {
  const m = metricOf(built.metric);
  const gap = built.audio - built.measured;
  const k = built.lanes.length;
  let text = `${count(built.measured)} of ${count(built.audio)} sound-analysed songs have a measured ${m.label.toLowerCase()}.`;
  if (gap > 0) {
    text += ` ${songsWord(gap)} ${gap === 1 ? 'has' : 'have'} ${MISSING[m.id]} and ${gap === 1 ? 'is' : 'are'} not drawn.`;
  }
  if (built.group === 'voice') {
    text += ` A song with several vocal styles appears in every lane it belongs to: ${count(built.placements)} dots stand for ${songsWord(built.distinct)}, not tags.`;
  } else {
    text += ' Each song is in one lane.';
  }
  const voice = built.group === 'voice';
  const noun = voice ? 'vocal style' : 'genre';
  if (k === 0) {
    text += ` No group has at least ${MIN_N} measured songs.`;
  } else {
    // Lanes are the largest groups (capped), each over the floor; a capped set is not "every group over the floor".
    const capped = k === GROUPS[built.group].max;
    text += capped
      ? ` ${k} lanes: the ${k} largest ${noun}s, each with at least ${MIN_N} measured songs.`
      : ` ${k} ${k === 1 ? 'lane' : 'lanes'}, one per ${noun} with at least ${MIN_N} measured songs.`;
    // Measured songs on no lane (a genre song is in one group, a voice song counts once however many lanes).
    const left = built.measured - (voice ? built.distinct : built.placements);
    if (left > 0) {
      text += ` ${songsWord(left)} ${left === 1 ? 'belongs' : 'belong'} to smaller groups and ${left === 1 ? 'is' : 'are'} not drawn.`;
    }
  }
  return text;
}

// One row per lane; laneOf[i] is the lane key behind row i.
export function soundTable(built, labelOf) {
  const head = ['Group', 'Songs', 'Median', 'Middle half'];
  const rows = built.lanes.map(l => [
    labelOf(l.key),
    count(l.n),
    formatValue(built.metric, l.median),
    `${numText(built.metric, l.q1)} to ${formatValue(built.metric, l.q3)}`,
  ]);
  return { head, rows, laneOf: built.lanes.map(l => l.key) };
}

export function dotTip(song, laneLabel, metric, labels) {
  const m = metricOf(metric);
  const title = [song.t, song.a].filter(Boolean).join(' — ');
  const lines = [`${formatValue(m.id, song[m.field])} · ${laneLabel}`];
  const meta = [song.g ? labelFor(labels, 'genres', song.g) : null, song.y ? String(song.y) : null].filter(Boolean);
  if (meta.length > 0) lines.push(meta.join(' · '));
  return { title, lines };
}

function laneSummary(lane, metric) {
  return `${songsWord(lane.n)} · median ${formatValue(metric, lane.median)}`;
}

export function laneTip(lane, laneLabel, metric) {
  return { title: laneLabel, lines: [laneSummary(lane, metric), 'Click to list them.'] };
}

const GENRE_NOTE = `${GENRE_BROWSE_NOTE} It also lists songs without a measured speed or loudness.`;
const VOICE_NOTE = 'Browse lists every song with this vocal style, including songs without a measured speed or loudness, so it can show more than this lane.';

// The drawer for one lane, or null when the key is not a current lane. The Browse link filters by the group only
// (never by the measure), for both measures, so its note says it can list more than the lane.
export function soundDrawer(built, laneKey, labelOf) {
  const lane = built && typeof laneKey === 'string' ? built.lanes.find(l => l.key === laneKey) : null;
  if (!lane) return null;
  const voice = built.group === 'voice';
  return {
    title: labelOf(lane.key),
    sub: laneSummary(lane, built.metric),
    songs: lane.songs,
    browseHref: browseHref(voice ? { vocal_style: [lane.key] } : { parent_genres: [lane.key] }),
    note: voice ? VOICE_NOTE : GENRE_NOTE,
  };
}
