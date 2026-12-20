// When should the page take focus? On arriving at a different page (a new path), so a keyboard or screen-reader user
// starts at the top of the new content instead of on a link that no longer exists. Never on the first render, and never
// when only the query or hash changed: filters, the map and the lenses keep their state in the query and change it
// constantly, and pulling focus each time would make them unusable.
export function shouldMoveFocus(prev, next) {
  if (!prev || !next) return false;
  return prev.pathname !== next.pathname;
}
