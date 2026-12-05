// Explore > Words URL state: ?w=cow,milk&drawer=1&sort=newest. The URL is the only copy of the selection, the
// drawer and the sort, so Back from a song restores them for free. Defaults are omitted so /explore/words is clean.
export const SORTS = ['relevance', 'newest', 'oldest', 'title'];
export const PAGE = 35; // songs the drawer adds per "Show more"

// validWords: a Set of known words once the data has loaded (unknown ones are dropped), or null before that.
export function parseWordsSearchParams(params, validWords = null) {
  const seen = new Set();
  const selected = [];
  for (const raw of (params.get('w') || '').split(',')) {
    const w = raw.trim().toLowerCase();
    if (!w || seen.has(w)) continue;
    if (validWords && !validWords.has(w)) continue;
    seen.add(w);
    selected.push(w);
  }
  const sort = params.get('sort');
  return {
    selected,
    drawerOpen: params.get('drawer') === '1',
    drawerSort: SORTS.includes(sort) ? sort : 'relevance',
  };
}

// A string without the leading '?'. Not URLSearchParams: it would write the commas as %2C.
export function serializeWordsQuery({ selected, drawerOpen, drawerSort }) {
  const parts = [];
  if (selected.length) parts.push(`w=${selected.map(encodeURIComponent).join(',')}`);
  if (drawerOpen) parts.push('drawer=1');
  if (drawerSort && drawerSort !== 'relevance') parts.push(`sort=${drawerSort}`);
  return parts.join('&');
}
