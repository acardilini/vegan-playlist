// How a genre family's tick box looks: 'all' when the family itself is ticked, 'some' (a dash) when only genres
// inside it are, so a ticked sub-genre shows which family it is in even while the family is closed.
export function familyState(parent, selectedGenres, selectedParents) {
  const inside = parent.subgenres.filter((s) => selectedGenres.includes(s.value)).length;
  if (selectedParents.includes(parent.value) && (inside === 0 || inside === parent.subgenres.length)) return 'all';
  return inside > 0 ? 'some' : 'none';
}

// The families still listed after one genre is ticked or unticked by hand. A family listed with none of its genres
// (a link naming it alone) means everything inside it, so it comes off once that is no longer what was asked for:
// ticking one of its genres narrows to that genre, and unticking its last one must not bring the whole family back.
export function familiesAfterToggle(families, genresBefore, value, on, tree) {
  const parent = (tree?.parents || []).find((p) => p.subgenres.some((s) => s.value === value));
  if (!parent) return families;
  const others = parent.subgenres.map((s) => s.value).filter((v) => on || v !== value);
  return genresBefore.some((g) => others.includes(g)) ? families : families.filter((f) => f !== parent.value);
}
