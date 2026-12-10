// What the Over Time drawer shows for a decade (bump chart) or an era (scrubber, stream, tables), optionally narrowed
// to one code. Pure: plain strings and the song list. No React, no DOM.
import { browseHref } from '../../../utils/browseUrlState.js';
import { GENRE_BROWSE_NOTE, browseFilters, songsFor } from './overTimeModel.js';
import { OTHER } from './overTimeGeometry.js';

const songsWord = n => (n === 1 ? '1 song' : `${n} songs`);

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
  const sub = desc.kind === 'era' && !code ? `${songsWord(list.length)} in this 5-year window` : songsWord(list.length);
  return {
    title,
    sub,
    songs: list,
    // Other is everything outside the top codes: Browse cannot express it, so it gets no link.
    browseHref: code === OTHER ? null : browseHref(browseFilters(model.track, code, group)),
    note: model.track === 'genre' && code && code !== OTHER ? GENRE_BROWSE_NOTE : null,
  };
}
