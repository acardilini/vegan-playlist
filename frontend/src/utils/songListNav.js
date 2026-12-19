// Next / Previous on the song page. A screen that opens a song from a list (browse results, a playlist, an artist's
// songs, a Data or Words drawer) passes that list's song ids in the navigation state; the song page then steps
// through them. A visit with no list (a pasted link, a similar-songs link) shows no buttons. Nothing here is stored
// or sent anywhere: the list lives only in the history entry.
export const MAX_LIST = 2000;

const isId = (n) => Number.isSafeInteger(n) && n > 0;

// The navigation state to attach to a link: `{ songList: [ids] }`, or `{}` when there is nothing to step through.
// Order is kept; a repeated id keeps its first place; anything that is not a positive integer id is dropped.
export function listState(ids) {
  if (!Array.isArray(ids)) return {};
  const seen = new Set();
  const out = [];
  for (const raw of ids) {
    const id = typeof raw === 'string' && /^[0-9]+$/.test(raw) ? Number(raw) : raw;
    if (!isId(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length === MAX_LIST) break;
  }
  return out.length >= 2 ? { songList: out } : {};
}

// The list carried by a location state, validated again (history state is not trusted), or null.
export function readList(state) {
  const raw = state && typeof state === 'object' ? state.songList : null;
  if (!Array.isArray(raw) || raw.length < 2 || raw.length > MAX_LIST) return null;
  return raw.every(isId) ? raw : null;
}

// Where `currentId` (the route's string) sits in the list: previous and next ids (null at an end), a 1-based
// position and the total. Null when the song is not in the list.
export function neighbours(list, currentId) {
  if (!Array.isArray(list) || typeof currentId !== 'string' || !/^[0-9]+$/.test(currentId)) return null;
  const i = list.indexOf(Number(currentId));
  if (i === -1) return null;
  return { prev: i > 0 ? list[i - 1] : null, next: i < list.length - 1 ? list[i + 1] : null, position: i + 1, total: list.length };
}
