// The analysis filter's categories in page order. Species and Industries & Ideologies are two views of the one
// `targets` filter, so a category's own key and its filter key (URL and filter state) can differ.
const CATEGORY_KEYS = ['themes', 'species', 'industries', 'actions', 'moral_frames'];

// Every category is three levels: category, group, term.
const groupsOf = (cat) => cat.groups || [];

export function categoriesOf(facets) {
  return CATEGORY_KEYS
    .filter((key) => facets?.[key] && groupsOf(facets[key]).length > 0)
    .map((key) => ({ ...facets[key], key, filterKey: facets[key].filter_key || key }));
}

export const groupsFor = (facets, filterKey) => categoriesOf(facets)
  .filter((c) => c.filterKey === filterKey)
  .flatMap(groupsOf);

// A group whose word list holds one term is drawn as that term's own tick box; null means draw the group.
export const soleTerm = (group) => (group.single && group.codes.length === 1 ? group.codes[0] : null);

// What ticking or unticking that box has to change. An old link may have ticked the group itself, which ticks
// the box too, so unticking clears whichever of the two is set. A null `code` leaves the term alone.
export function soleTermChange(checked, { codeOn, groupOn }) {
  return { clearGroup: !checked && groupOn, code: checked || codeOn ? checked : null };
}

// The song page's "What it's about" rows. The payload has one list of targets; the page shows it as two.
export function songThemeRows(analysis) {
  const targets = analysis.targets || [];
  return [
    ['themes', 'Themes', analysis.themes || []],
    ['species', 'Species', targets.filter((c) => c.category === 'species')],
    ['industries', 'Industries & ideologies', targets.filter((c) => c.category !== 'species')],
    ['actions', 'Actions & advocacy', analysis.actions || []],
    ['moral_frames', 'Moral frames', analysis.moral_frames || []],
  ].filter(([, , codes]) => codes.length > 0);
}

// A term's tooltip: the group heading it sits under, then its definition.
export function termTip(c) {
  return [c.group_label, c.definition].filter(Boolean).join(': ');
}
