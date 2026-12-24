import { useState, useEffect, useRef } from 'react';

// Below 900px a filter sidebar is an off-screen drawer: while closed it must not be reachable by Tab, while open it
// behaves as a dialog (focus moves in, Escape closes, focus returns to the button that opened it). Used with
// <FilterDrawer>.
export default function useFilterDrawer() {
  const [open, setOpen] = useState(false);
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches);
  const toggleRef = useRef(null);
  const closeRef = useRef(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 900px)');
    const onChange = () => setNarrow(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (open && narrow) {
      wasOpen.current = true;
      closeRef.current?.focus();
      const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    }
    if (wasOpen.current) { wasOpen.current = false; toggleRef.current?.focus(); }
    return undefined;
  }, [open, narrow]);

  return { open, narrow, show: () => setOpen(true), close: () => setOpen(false), toggleRef, closeRef };
}
