import { memo, useMemo } from 'react';
import { themesPreview } from './previewModel';

const W = 320;
const H = 150;

// The Theme Arcs card's picture: the themes as dots on a line with an arc over each pairing that stands out, drawn from
// the real data. Decorative, so hidden from assistive tech. Tokens only.
function ThemesPreview({ songs, labels }) {
  const { dots, arcs } = useMemo(() => themesPreview(songs, labels, { w: W, h: H }), [songs, labels]);
  return (
    <svg className="data-landing-art" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      {arcs.map((a, i) => <path key={i} className="data-arcs-arc is-standout" d={a.d} style={{ strokeWidth: a.sw }} />)}
      {dots.map((d, i) => (
        <circle key={i} className="data-arcs-dot" cx={d.x} cy={d.y} r={d.r} style={{ color: `var(--explore-cat-${Math.min(7, d.colourIndex + 1)})` }} />
      ))}
    </svg>
  );
}

export default memo(ThemesPreview);
