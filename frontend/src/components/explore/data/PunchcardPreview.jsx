import { memo, useMemo } from 'react';
import { punchcardPreview } from './previewModel';

const W = 320;
const H = 150;

// The Punchcard card's picture: the default comparison's grid in miniature, drawn from the real data (dot size = share
// of the row; orange dots are the ones that stand out). Decorative, so hidden from assistive tech. Tokens only.
function PunchcardPreview({ songs }) {
  const { dots } = useMemo(() => punchcardPreview(songs, { w: W, h: H }), [songs]);
  return (
    <svg className="data-landing-art" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      {dots.map((d, i) => (
        <circle key={i} className={d.standout ? 'data-punch-dot is-standout' : 'data-punch-dot'} cx={d.x} cy={d.y} r={d.r} />
      ))}
    </svg>
  );
}

export default memo(PunchcardPreview);
