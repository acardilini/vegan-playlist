import { memo, useMemo } from 'react';
import { soundPreview } from './previewModel';

const W = 320;
const H = 150;

// The Sound card's picture: the Sound Shape lens's first lanes in miniature (a dot per song, tempo left to right), drawn
// from the real data. One path per lane (zero-length round-capped segments), so it is a handful of elements. Decorative,
// so hidden from assistive tech. Colours are the categorical tokens only.
function SoundPreview({ songs }) {
  const { lanes } = useMemo(() => soundPreview(songs, { w: W, h: H }), [songs]);
  return (
    <svg className="data-landing-art" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      {lanes.map(l => (
        <path key={l.key} d={l.d} fill="none" stroke={`var(--explore-cat-${l.colourIndex + 1})`} strokeWidth="2.6" strokeLinecap="round" />
      ))}
    </svg>
  );
}

export default memo(SoundPreview);
