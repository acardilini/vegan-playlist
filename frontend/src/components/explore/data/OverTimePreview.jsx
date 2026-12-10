import { useMemo } from 'react';
import { overTimePreview } from './previewModel';

const W = 320;
const H = 150;

// The Over Time card's picture: the lens's Flowing stream for Genres in miniature, drawn from the real data. Decorative
// (the card's text says everything), so it is hidden from assistive tech. Fills are the categorical tokens only.
function OverTimePreview({ songs, years }) {
  const { layers } = useMemo(() => overTimePreview(songs, years, { w: W, h: H }), [songs, years]);
  return (
    <svg className="data-landing-art" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      {layers.map(l => (
        <path key={l.key} d={l.d} fill={l.colourIndex >= 0 ? `var(--explore-cat-${l.colourIndex + 1})` : 'var(--explore-not-coded)'} fillOpacity="0.85" />
      ))}
    </svg>
  );
}

export default OverTimePreview;
