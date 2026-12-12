import { memo, useMemo } from 'react';
import { animalsPreview } from './previewModel';

const W = 320;
const H = 150;

// The Animals & Industries card's picture: the named animals' bubbles in miniature (one column per group, sized by song
// count), drawn from the real data. Decorative, so hidden from assistive tech. Colours are the categorical tokens only.
function AnimalsPreview({ songs, labels }) {
  const { bubbles } = useMemo(() => animalsPreview(songs, labels, { w: W, h: H }), [songs, labels]);
  return (
    <svg className="data-landing-art" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      {bubbles.map((b, i) => (
        <circle key={i} className="data-animals-mini" cx={b.x} cy={b.y} r={b.r} style={{ color: `var(--explore-cat-${b.colourIndex + 1})` }} />
      ))}
    </svg>
  );
}

export default memo(AnimalsPreview);
