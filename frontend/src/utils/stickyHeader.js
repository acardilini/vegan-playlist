// What the pinned header keeps on screen. When the menu sits on its own row under the site name (phones and narrow
// windows) only the menu row stays: the header is pinned `away` pixels above the top, so the name scrolls off first.
// titleBottom and navTop are measured from the top of the header.
export function headerOffsets({ height, titleBottom, navTop, gapAbove = 4 }) {
  const stacked = height > 0 && navTop >= titleBottom;
  const away = stacked ? Math.max(0, Math.floor(navTop - gapAbove)) : 0;
  return { away, stuck: Math.ceil(height - away) };
}

// The menu can be pressed half way down a page, so a press starts the next page at the top. It waits until the router
// has pushed the new address, so the page being left keeps its scroll position for Back. A click that opens the link in
// a new tab or window leaves this page where it is.
export function topAfterClick(e, win = window) {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  win.setTimeout(() => win.scrollTo(0, 0), 0);
}
