// Pure animation helpers. No React, no DOM (the window is passed in).

export function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// The result has b's length; a start value that does not exist yet uses the end value.
export function lerpArray(a, b, t) {
  return b.map((end, i) => lerp(Number.isFinite(a[i]) ? a[i] : end, end, t));
}

export function prefersReducedMotion(win = globalThis.window) {
  if (!win || typeof win.matchMedia !== 'function') return false;
  return Boolean(win.matchMedia('(prefers-reduced-motion: reduce)').matches);
}
