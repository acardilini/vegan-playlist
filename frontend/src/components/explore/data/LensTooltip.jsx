import { useLayoutEffect, useRef } from 'react';

const GAP = 14;
const MARGIN = 8;

// A hover tooltip for the lens marks: fixed-position, kept inside the viewport, never catches the pointer, and
// deliberately NOT a live region (the Table view and the drawer are the screen-reader path). Text nodes only.
function LensTooltip({ tip }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !tip) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    let left = tip.x + GAP;
    let top = tip.y + GAP;
    if (left + w > vw - MARGIN) left = tip.x - GAP - w;
    if (top + h > vh - MARGIN) top = tip.y - GAP - h;
    el.style.left = `${Math.max(MARGIN, Math.min(left, vw - w - MARGIN))}px`;
    el.style.top = `${Math.max(MARGIN, Math.min(top, vh - h - MARGIN))}px`;
  }, [tip]);

  if (!tip) return null;
  return (
    <div ref={ref} className="data-tooltip">
      <div className="data-tooltip-title">{tip.title}</div>
      {(tip.lines || []).map((line, i) => <div key={i} className="data-tooltip-line">{line}</div>)}
    </div>
  );
}

export default LensTooltip;
