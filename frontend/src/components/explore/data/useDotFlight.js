import { useEffect, useMemo, useState } from 'react';
import { dotDiff } from './dotFlight.js';
import { prefersReducedMotion } from './tween.js';

// The dots to draw: the current ones (an entering one carries `from`, where it starts) followed by
// the leaving ones (each with `toX`/`toY`, where it glides to while fading out). The leaving dots are
// dropped ms + 50 after the layout changes. `dots` must be memoised by the caller: a new array on
// every render counts as a new layout. Reduced motion returns the current dots only.
export default function useDotFlight(dots, { ms = 1050 } = {}) {
  const [pair, setPair] = useState({ now: dots, before: null });
  const [cleared, setCleared] = useState(null);

  // Derived state: when the layout changes, remember the one it replaced.
  if (pair.now !== dots) setPair({ now: dots, before: pair.now });

  const reduced = prefersReducedMotion();
  const diff = useMemo(() => dotDiff(pair.before, pair.now), [pair]);
  const showLeaving = !reduced && cleared !== pair && diff.leaving.length > 0;

  useEffect(() => {
    if (reduced || pair.before === null) return undefined;
    const timer = setTimeout(() => setCleared(pair), ms + 50);
    return () => clearTimeout(timer);
  }, [pair, ms, reduced]);

  const items = useMemo(() => {
    const current = pair.now.map((dot) => ({
      dot,
      from: reduced ? null : diff.enter.get(dot.key) || null,
      leaving: false,
    }));
    if (!showLeaving) return current;
    const gone = diff.leaving.map((d) => ({ dot: d, leaving: true, toX: d.toX, toY: d.toY }));
    return current.concat(gone);
  }, [pair, diff, reduced, showLeaving]);

  return { items };
}
