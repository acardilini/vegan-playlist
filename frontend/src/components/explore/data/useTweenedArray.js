import { useEffect, useRef, useState } from 'react';
import { easeInOutCubic, fitLength, lerpArray, prefersReducedMotion } from './tween.js';

// The array currently shown, gliding from the previous shown values to `target`.
// `target` must be memoised by the caller: a new array on every render restarts the glide.
// Reduced motion or ms <= 0 returns `target` at once. Only the animation frames set state, and the
// pending frame is cancelled when `target` changes again and on unmount.
export default function useTweenedArray(target, ms = 950) {
  const [shown, setShown] = useState(target);
  const shownRef = useRef(target);
  const instant = ms <= 0 || prefersReducedMotion();

  useEffect(() => {
    if (instant) {
      shownRef.current = target;
      return undefined;
    }
    const from = shownRef.current;
    const start = performance.now();
    let frame = 0;
    let live = true;
    const step = (now) => {
      if (!live) return;
      const t = Math.min(1, (now - start) / ms);
      const values = lerpArray(from, target, easeInOutCubic(t));
      shownRef.current = values;
      setShown(values);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      live = false;
      cancelAnimationFrame(frame);
    };
  }, [target, ms, instant]);

  return instant ? target : fitLength(shown, target);
}
