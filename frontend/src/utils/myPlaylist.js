// The rules of "My playlist": a list of song ids kept in the visitor's own browser. Pure and DOM-free, so the
// rules are tested directly; the browser glue (localStorage, subscriptions) lives in myPlaylistStore.js.
export const MAX_PLAYLIST = 300;

const isId = (n) => Number.isSafeInteger(n) && n > 0;

// Keep only valid ids, first occurrence wins, at most `max`.
function cleanIds(ids, max = MAX_PLAYLIST) {
  const seen = new Set();
  const out = [];
  if (!Array.isArray(ids)) return out;
  for (const id of ids) {
    if (!isId(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length === max) break;
  }
  return out;
}

// The saved list from its stored text: `{"v":1,"ids":[...]}`. Anything else (missing, garbage, another version)
// is an empty list, never an error.
export function parseStored(raw) {
  if (typeof raw !== 'string') return [];
  let data;
  try { data = JSON.parse(raw); } catch { return []; }
  if (!data || typeof data !== 'object' || data.v !== 1) return [];
  return cleanIds(data.ids);
}

export function serialize(ids) {
  return JSON.stringify({ v: 1, ids: cleanIds(ids) });
}

// Append ids that are not already there, in order. `added` = how many were appended; `blocked` = how many new ids
// did not fit under `max`. An id already in the list, or not a valid id, counts as neither.
export function addIds(list, ids, max = MAX_PLAYLIST) {
  const next = list.slice();
  const have = new Set(next);
  let added = 0;
  let blocked = 0;
  for (const id of Array.isArray(ids) ? ids : []) {
    if (!isId(id) || have.has(id)) continue;
    if (next.length >= max) { blocked++; have.add(id); continue; }
    next.push(id);
    have.add(id);
    added++;
  }
  return { list: next, added, blocked };
}

export function removeId(list, id) {
  return list.filter((x) => x !== id);
}

// Drop ids the server no longer lists as live (unpublished or removed songs), keeping the list's order.
export function reconcile(list, liveIds) {
  const live = new Set(liveIds);
  return list.filter((id) => live.has(id));
}

// The ids in a shared link's `?songs=12,40,7`, or null when there are none. Only plain digits count.
export function parseShared(search) {
  const value = new URLSearchParams(typeof search === 'string' ? search : '').get('songs');
  if (!value) return null;
  const ids = cleanIds(value.split(',').map((part) => (/^[0-9]+$/.test(part) ? Number(part) : NaN)));
  return ids.length ? ids : null;
}

// The shareable address for a list, with literal commas (URLSearchParams would write %2C).
export function sharePath(ids) {
  return `/my-playlist?songs=${cleanIds(ids).join(',')}`;
}
