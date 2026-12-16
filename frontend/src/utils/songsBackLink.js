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

export function songsBackLink(navState) {
  if (navState && typeof navState.backTo === 'string' && BACK_PATH.test(navState.backTo)) return navState.backTo;
  const from = navState && typeof navState.from === 'string' ? navState.from : '';
  return from ? `/admin/songs?queue=${encodeURIComponent(from)}` : '/admin/songs';
}

// The button's text: a short custom label from the screen that linked here, else "Back to Songs".
export function songsBackLabel(navState) {
  const label = navState && typeof navState.backLabel === 'string' ? navState.backLabel.trim() : '';
  return label && label.length <= 40 ? label : 'Back to Songs';
}
