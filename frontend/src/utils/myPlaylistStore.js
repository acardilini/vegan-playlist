// The visitor's "My playlist": song ids kept only in their own browser (localStorage), shared by every Add button,
// the nav count and the My playlist page. Nothing here is ever sent to the server. The list rules themselves are
// the pure functions in myPlaylist.js; this file is the browser glue.
import { useMemo, useSyncExternalStore } from 'react';
import { MAX_PLAYLIST, parseStored, serialize, addIds, removeId } from './myPlaylist.js';

export const STORAGE_KEY = 'vp.myPlaylist';

// Read and write take the storage object as an argument so a throwing or missing storage (private mode, quota) is
// testable. A failure never throws: reading gives an empty list, writing reports false.
export function loadIds(storage) {
  try { return parseStored(storage.getItem(STORAGE_KEY)); } catch { return []; }
}
export function saveIds(storage, ids) {
  try { storage.setItem(STORAGE_KEY, serialize(ids)); return true; } catch { return false; }
}

const browserStorage = () => {
  try { return typeof window !== 'undefined' ? window.localStorage : null; } catch { return null; }
};

let state = null; // { ids, persisted, message }, replaced (never mutated) on every change
const listeners = new Set();

function ensure() {
  if (state) return state;
  const storage = browserStorage();
  state = { ids: loadIds(storage), persisted: storage !== null, message: '' };
  return state;
}
function commit(ids, message) {
  const persisted = saveIds(browserStorage(), ids);
  state = { ids, persisted, message };
  listeners.forEach((l) => l());
}
// Another tab changed the list: follow it.
function onStorage(e) {
  if (e.key !== null && e.key !== STORAGE_KEY) return;
  state = { ...ensure(), ids: loadIds(browserStorage()) };
  listeners.forEach((l) => l());
}
function subscribe(listener) {
  listeners.add(listener);
  if (listeners.size === 1 && typeof window !== 'undefined') window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && typeof window !== 'undefined') window.removeEventListener('storage', onStorage);
  };
}
const getSnapshot = () => ensure();

const songsWord = (n) => `${n} song${n === 1 ? '' : 's'}`;

// Add songs `{id, title?}` in order. Announces what happened (one songs: "Added <title>"; several: how many).
function addSongs(songs) {
  const cur = ensure();
  const r = addIds(cur.ids, songs.map((s) => s.id));
  let message;
  if (r.blocked > 0) message = `Added ${r.added} of ${r.added + r.blocked}; My playlist holds up to ${MAX_PLAYLIST}.`;
  else if (r.added === 0) message = 'Already in My playlist.';
  else if (songs.length === 1 && songs[0].title) message = `Added ${songs[0].title}. My playlist has ${songsWord(r.list.length)}.`;
  else message = `Added ${songsWord(r.added)}. My playlist has ${songsWord(r.list.length)}.`;
  if (r.added > 0) commit(r.list, message);
  else { state = { ...cur, message }; listeners.forEach((l) => l()); }
  return { added: r.added, blocked: r.blocked };
}
function removeSong(id, title) {
  const next = removeId(ensure().ids, id);
  commit(next, `Removed ${title || 'the song'}. My playlist has ${songsWord(next.length)}.`);
}
function setIds(ids) { // the page uses this to drop songs that are no longer live
  commit(ids, '');
}
function clear() {
  commit([], 'My playlist cleared.');
}

export function useMyPlaylist() {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const set = useMemo(() => new Set(snap.ids), [snap.ids]);
  return {
    ids: snap.ids,
    count: snap.ids.length,
    has: (id) => set.has(id),
    persisted: snap.persisted,
    message: snap.message,
    addSongs,
    removeSong,
    setIds,
    clear,
  };
}
