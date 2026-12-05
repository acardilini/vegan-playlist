// Pure model for Explore > Words: the word/song index, AND-narrowing, per-word active counts, drawer sorting and
// the whisper text. No DOM. Words are identified by their string everywhere outside the payload (that is what
// the URL carries); numeric ids only exist inside one payload.

// payload: GET /api/analytics/words. Each word gains songIds / songSet / hitMap, derived from every song's `ws`.
export function buildIndex(payload) {
  const words = (payload.words || []).map(w => ({ ...w, songIds: [], songSet: new Set(), hitMap: new Map() }));
  const songs = payload.songs || [];
  for (const song of songs) {
    for (const [wordId, count] of song.ws || []) {
      const w = words[wordId];
      if (!w) continue;
      w.songIds.push(song.id);
      w.songSet.add(song.id);
      w.hitMap.set(song.id, count);
    }
  }
  return {
    types: payload.types || [],
    words,
    songs,
    wordByKey: new Map(words.map(w => [w.w, w])),
    songById: new Map(songs.map(s => [s.id, s])),
  };
}

// The songs carrying EVERY known selected word, or null when nothing known is selected. Unknown words are ignored.
export function matchingSongSet(selected, index) {
  const known = selected.filter(w => index.wordByKey.has(w));
  if (known.length === 0) return null;
  let cur = new Set(index.wordByKey.get(known[0]).songSet);
  for (let i = 1; i < known.length; i++) {
    const next = index.wordByKey.get(known[i]).songSet;
    cur = new Set([...cur].filter(id => next.has(id)));
  }
  return cur;
}

// word -> how many songs it has inside the current match (a selected word shows the whole match size).
export function activeCounts(index, selected, matchSet) {
  const sel = new Set(selected);
  const out = new Map();
  for (const w of index.words) {
    if (!matchSet) out.set(w.w, w.n);
    else if (sel.has(w.w)) out.set(w.w, matchSet.size);
    else {
      let n = 0;
      for (const id of w.songIds) if (matchSet.has(id)) n++;
      out.set(w.w, n);
    }
  }
  return out;
}

export function songRelevanceScore(song, selected, index) {
  if (selected.length === 0) return (song.ws || []).length;
  let total = 0;
  for (const key of selected) {
    const w = index.wordByKey.get(key);
    if (w) total += w.hitMap.get(song.id) || 0;
  }
  return total;
}

export function sortSongs(songs, mode, selected, index) {
  const out = [...songs];
  out.sort((a, b) => {
    if (mode === 'newest') return (b.y || 0) - (a.y || 0) || a.t.localeCompare(b.t);
    if (mode === 'oldest') return (a.y || 9999) - (b.y || 9999) || a.t.localeCompare(b.t);
    if (mode === 'title') return a.t.localeCompare(b.t);
    return songRelevanceScore(b, selected, index) - songRelevanceScore(a, selected, index) || (b.y || 0) - (a.y || 0);
  });
  return out;
}

export function matchingSongs(index, selected, mode) {
  const set = matchingSongSet(selected, index);
  const songs = set ? index.songs.filter(s => set.has(s.id)) : index.songs;
  return sortSongs(songs, mode, selected, index);
}

// The word pills on a card: the selected words first (in selection order), then the song's own words.
export function orderedCardWords(song, selected, index, max = 7) {
  const sel = new Set(selected);
  const own = (song.ws || []).map(([id]) => index.words[id] && index.words[id].w).filter(w => w && !sel.has(w));
  return [...selected, ...own].slice(0, max);
}

const plural = (n) => `${n} song${n === 1 ? '' : 's'}`;

// The whisper pill / live-region text, in three parts so the pill can style the count: lead (bold), mono, tail.
export function statusParts({ highlight, selected, matchCount, activeCount }) {
  if (highlight) {
    const syns = highlight.syns && highlight.syns.length ? ` · linked: ${highlight.syns.slice(0, 5).join(', ')}` : '';
    if (selected.length > 0 && !selected.includes(highlight.w)) {
      return { lead: highlight.w, mono: `+ ${activeCount} shared`, tail: syns };
    }
    return { lead: highlight.w, mono: plural(highlight.n), tail: syns };
  }
  if (selected.length > 0) {
    return { lead: '', mono: plural(matchCount), tail: ' matching · click another word to narrow further' };
  }
  return { lead: 'Move across the archipelago to lift each group · click words to combine', mono: '', tail: '' };
}
