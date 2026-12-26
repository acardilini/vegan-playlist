import { useEffect, useRef } from 'react';
import { headerOffsets } from '../utils/stickyHeader';

// Measures the header whenever it changes size and publishes, as CSS variables on the page root, how far above the top
// it is pinned (--header-away) and how much of it stays on screen (--header-stuck). Other pinned things and anchor jumps
// sit below --header-stuck. `active` false (the admin pages, which pin their own bar) leaves both unset.
export default function useStickyHeader(active) {
  const ref = useRef(null);
  useEffect(() => {
    const header = ref.current;
    if (!active || !header) return undefined;
    const root = document.documentElement.style;
    const measure = () => {
      const title = header.querySelector('.site-title');
      const nav = header.querySelector('nav');
      if (!title || !nav) return;
      const top = header.getBoundingClientRect().top;
      const { away, stuck } = headerOffsets({
        height: header.offsetHeight,
        titleBottom: title.getBoundingClientRect().bottom - top,
        navTop: nav.getBoundingClientRect().top - top,
      });
      root.setProperty('--header-away', `${away}px`);
      root.setProperty('--header-stuck', `${stuck}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => {
      observer.disconnect();
      root.removeProperty('--header-away');
      root.removeProperty('--header-stuck');
    };
  }, [active]);
  return ref;
}
