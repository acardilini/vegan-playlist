// The Explore options: one list feeds the landing page's cards and the header title on every Explore page.
// `header` is how its page's header reads: 'title' (a back link and the name as a heading) or 'crumb' (one small
// "Explore › Name" line, for a page that already carries its own tab row, like Data).
// An option with `soon: true` and `to: null` is shown as a non-clickable "Coming soon" card; switching it on later is
// giving it a route and clearing `soon` (World map waits on artists' countries being confirmed).
export const EXPLORE_OPTIONS = [
  {
    key: 'map',
    to: '/explore/map',
    title: 'Map',
    hint: 'Every song as a dot, placed by how alike they sound or what they say. Zoom in, take a guided walk, or view it in 3D.',
    soon: false,
    header: 'title',
  },
  {
    key: 'stories',
    to: '/explore/stories',
    title: 'Stories',
    hint: 'Short guided reads, one question each, answered with charts and songs.',
    soon: false,
    header: 'title',
  },
  {
    key: 'data',
    to: '/explore/data',
    title: 'Data',
    hint: 'Charts of the whole catalogue by decade and genre: who sings what, and how it changed.',
    soon: false,
    header: 'crumb',
  },
  {
    key: 'words',
    to: '/explore/words',
    title: 'Words',
    hint: 'The words songs actually use, in islands. Click words to narrow to the songs that use them.',
    soon: false,
    header: 'title',
  },
  {
    key: 'world',
    to: null,
    title: 'World map',
    hint: 'Where the artists come from, once their home countries are confirmed.',
    soon: true,
    header: 'title',
  },
];

// The live option a pathname belongs to (a sub-page counts), else null. The landing page and the coming-soon option are null.
export function optionForPath(pathname) {
  const path = String(pathname || '').replace(/\/+$/, '');
  return EXPLORE_OPTIONS.find(o => o.to && (path === o.to || path.startsWith(`${o.to}/`))) || null;
}

// Every shared map link carries its view in the query string (?space=...&colour=...), so a bare /explore with any query
// is an old map link and goes to /explore/map; a bare /explore with none is the landing page.
export function hasMapState(search) {
  const s = String(search || '').replace(/^\?/, '');
  return [...new URLSearchParams(s).keys()].length > 0;
}
