import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { shouldMoveFocus } from '../utils/focusPolicy';

// After the visitor arrives at a different page, put focus on the page's main region (not scrolling: the browser or the
// page restores scroll itself). Query and hash changes are left alone, see utils/focusPolicy.js.
export default function useRouteFocus() {
  const location = useLocation();
  const previous = useRef(null);
  useEffect(() => {
    const next = { pathname: location.pathname, search: location.search, hash: location.hash };
    if (shouldMoveFocus(previous.current, next)) {
      const main = document.getElementById('main-content');
      if (main) main.focus({ preventScroll: true });
    }
    previous.current = next;
  }, [location]);
}
