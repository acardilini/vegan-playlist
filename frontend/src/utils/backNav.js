// The song page's Back button. A link into a song may carry state.fromLabel ("Back to Words"); the button shows it.
// A visit that did not come from inside the app (new tab, pasted link) has the default location key, and Back
// then goes home rather than out of the site.
export function backLabel(state) {
  const label = state && typeof state === 'object' ? state.fromLabel : null;
  return typeof label === 'string' && label.length >= 1 && label.length <= 40 ? label : null;
}

export function canGoBack(locationKey) {
  return locationKey !== 'default';
}
