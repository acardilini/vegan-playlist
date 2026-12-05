// The drawer's scroll position survives a trip to a song page: {top, limit} per URL, in sessionStorage.
// `limit` matters because the drawer pages 35 songs at a time, so the list must first grow back to the
// length the saved offset needs. Storage is injected so this stays pure; every access is guarded
// (private mode and quota errors must never break the page).
export function scrollKey(pathname, search) {
  return `explore_words_scroll:${pathname}${search}`;
}

export function saveScroll(storage, key, { top, limit }) {
  try {
    storage.setItem(key, JSON.stringify({ top, limit }));
  } catch { /* storage unavailable: no restore, nothing else */ }
}

export function loadScroll(storage, key) {
  try {
    const raw = storage.getItem(key);
    if (raw == null) return null;
    const v = JSON.parse(raw);
    if (!v || !Number.isFinite(v.top) || !Number.isFinite(v.limit)) return null;
    if (v.top < 0 || v.limit < 35 || v.limit > 5000) return null;
    return { top: v.top, limit: v.limit };
  } catch {
    return null;
  }
}
