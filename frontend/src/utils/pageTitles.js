// Every page needs its own title (WCAG 2.4.2): it is the first thing a screen reader says and what a browser tab shows.
// Static routes get theirs here; pages that load a song, artist or story replace it once the name arrives.
const SITE = 'The Vegan Playlist';

const STATIC = new Map([
  ['/', 'Home'],
  ['/search', 'Browse songs'],
  ['/artists', 'Artists'],
  ['/my-playlist', 'My playlist'],
  ['/suggest', 'Suggest a song or a correction'],
  ['/about', 'About'],
  ['/about/analysis', 'How the analysis works'],
  ['/about/reference', 'Analysis reference'],
  ['/explore', 'Explore'],
  ['/explore/map', 'Explore: Song map'],
  ['/explore/words', 'Explore: Words'],
  ['/explore/world', 'Explore: World'],
  ['/explore/stories', 'Explore: Stories'],
  ['/explore/data', 'Explore: Data'],
  ['/explore/data/over-time', 'Data: Over time'],
  ['/explore/data/sound', 'Data: Sound'],
  ['/explore/data/punchcard', 'Data: Punchcard'],
  ['/explore/data/animals', 'Data: Animals and industries'],
  ['/explore/data/voices', 'Data: Voices'],
  ['/explore/data/themes', 'Data: Themes'],
  ['/accessibility', 'Accessibility'],
]);

const DYNAMIC = [
  [/^\/song\/[^/]+$/, 'Song'],
  [/^\/artist\/[^/]+$/, 'Artist'],
  [/^\/explore\/stories\/[^/]+$/, 'Story'],
  [/^\/admin(\/|$)/, 'Admin'],
];

export function pageName(pathname) {
  const path = String(pathname || '/').replace(/\/+$/, '') || '/';
  if (STATIC.has(path)) return STATIC.get(path);
  const hit = DYNAMIC.find(([re]) => re.test(path));
  return hit ? hit[1] : null;
}

export function fullTitle(name) {
  return name ? `${name} - ${SITE}` : SITE;
}
