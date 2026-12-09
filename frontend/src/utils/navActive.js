// Whether a nav item is highlighted for the current page: the home item only on '/', every other item on its own page and
// on any page beneath it ('/explore' lights up on '/explore/data' but not on '/explorer').
export function isNavActive(pathname, path) {
  const here = String(pathname || '').replace(/\/+$/, '') || '/';
  if (path === '/') return here === '/';
  return here === path || here.startsWith(`${path}/`);
}
