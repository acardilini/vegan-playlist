// What the Over Time drawer shows for a decade (bump chart) or an era (scrubber, stream, tables), optionally narrowed
// to one code. Pure: plain strings and the song list. No React, no DOM.
import { browseHref } from '../../../utils/browseUrlState.js';
import { GENRE_BROWSE_NOTE, browseFilters, songsFor } from './overTimeModel.js';
import { OTHER, seriesKeys } from './overTimeGeometry.js';
import { isFiveYear } from './overTimeText.js';

const songsWord = n => (n === 1 ? '1 song' : `${n} songs`);

// A drawer descriptor (from the URL) that fits the current model, or null: the era or decade must exist and a code
// must be one of the current series (the top codes, or Other for a single-valued track).
export function resolveDrawer(model, desc) {
  if (!model || !desc) return null;
  const groups = desc.kind === 'era' ? model.eras : desc.kind === 'decade' ? model.decades : null;
  if (!groups || !Number.isInteger(desc.index) || desc.index < 0 || desc.index >= groups.length) return null;
  if (desc.code != null && !seriesKeys(model).includes(desc.code)) return null;
  return desc;
}

// desc: { kind: 'era' | 'decade', index, code? }. Returns null for a stale descriptor.
export function drawerContent(model, desc, labelOf) {
  if (!model || !desc) return null;
  const code = desc.code ?? null;
  let group;
  let title;
  let list;
  if (desc.kind === 'decade') {
    const d = model.decades[desc.index];
    if (!d) return null;
    group = { from: d.decade, to: d.decade + 9 };
    list = songsFor(model, { decadeIndex: desc.index, code });
    title = code ? `${labelOf(code)} in the ${d.label}` : `Songs in the ${d.label}`;
  } else {
    const era = model.eras[desc.index];
    if (!era) return null;
    group = era;
    list = songsFor(model, { eraIndex: desc.index, code });
    title = code ? `${labelOf(code)} in ${era.label}` : era.label;
  }
  let sub = songsWord(list.length);
  if (desc.kind === 'era' && !code) sub += isFiveYear(group) ? ' in this 5-year window' : ` in ${group.label}`;
  return {
    title,
    sub,
    songs: list,
    // Other is everything outside the top codes: Browse cannot express it, so it gets no link.
    browseHref: code === OTHER ? null : browseHref(browseFilters(model.track, code, group)),
    note: noteFor(model.track, code),
  };
}

// The drawer lists only songs carrying a value for the track; a Browse link with only years lists every song then.
export const YEARS_BROWSE_NOTE = 'Browse lists every song from these years, so it can show more than this list.';

function noteFor(trackId, code) {
  if (!code) return YEARS_BROWSE_NOTE;
  if (code === OTHER) return null;
  return trackId === 'genre' ? GENRE_BROWSE_NOTE : null;
}
