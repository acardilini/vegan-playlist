// Where the back button goes from a song page. Three cases, in this order:
//  1. a screen that links to a song can pass `backTo` (a plain /admin/... path, optionally with a simple query), so the
//     Duplicate songs and Spotify issues screens can take the curator back to themselves;
//  2. the rail the song was opened from (the rail rows pass `from: <queue>` in the navigation state);
//  3. the plain Songs page. SongsArea ignores a queue name it does not know, so a stale value is harmless.
// `backTo` is checked against a strict pattern: anything else (another site, `//host`, `..`) is ignored.
const BACK_PATH = /^\/admin\/[a-z-]+(\?[a-z0-9=&_-]*)?$/i;

// A screen's own way back (any /admin page, not only Songs): `{ to, label }` when the linking screen passed a safe `backTo`,
// else null. The artist page uses it so Back from an artist opened out of Review countries returns there.
export function customBack(navState) {
  if (!navState || typeof navState.backTo !== 'string' || !BACK_PATH.test(navState.backTo)) return null;
  const label = typeof navState.backLabel === 'string' ? navState.backLabel.trim() : '';
  return { to: navState.backTo, label: label && label.length <= 40 ? label : 'Back' };
}

// What a rail keeps in its own address besides the queue.
const LIST_KEYS = ['q', 'page', 'pair', 'sort', 'tier', 'list'];

// A rail's address rebuilt from what the clicked row passed along, so Back returns to the same search: `from` names the
// queue and `listSearch` is the rail's query string at the click. The path is fixed by the caller and only LIST_KEYS
// survive, so nothing in the navigation state can send the curator anywhere else.
export function railLink(path, navState) {
  const kept = new URLSearchParams();
  const from = navState && typeof navState.from === 'string' ? navState.from : '';
  if (from) kept.set('queue', from);
  const list = new URLSearchParams(navState && typeof navState.listSearch === 'string' ? navState.listSearch : '');
  for (const key of LIST_KEYS) if (list.get(key)) kept.set(key, list.get(key));
  const query = kept.toString();
  return query ? `${path}?${query}` : path;
}

export function songsBackLink(navState) {
  if (navState && typeof navState.backTo === 'string' && BACK_PATH.test(navState.backTo)) return navState.backTo;
  return railLink('/admin/songs', navState);
}

// The button's text: a short custom label from the screen that linked here, else "Back to Songs".
export function songsBackLabel(navState) {
  const label = navState && typeof navState.backLabel === 'string' ? navState.backLabel.trim() : '';
  return label && label.length <= 40 ? label : 'Back to Songs';
}
