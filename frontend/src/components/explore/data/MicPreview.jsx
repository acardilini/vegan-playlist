import { memo, useMemo } from 'react';
import { micPreview } from './previewModel';

const W = 320;
const H = 150;
const PAD = 10;

// The Holding the Mic card's picture: a share bar and five trait dots per voice, drawn from the real data (orange dots
// are the ones that stand out). Decorative, so hidden from assistive tech. Tokens only.
function MicPreview({ songs }) {
  const { rows } = useMemo(() => micPreview(songs, { w: W, h: H }), [songs]);
  return (
    <svg className="data-landing-art" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      {rows.map((row, i) => (
        <g key={i}>
          <rect className="data-mic-prev-bar" x={PAD} y={row.y - 2} width={row.bar} height="4" rx="2" />
          {row.dots.map((d, j) => (
            <circle key={j} className={d.standout ? 'data-punch-dot is-standout' : 'data-punch-dot'} cx={d.x} cy={row.y} r={d.r} />
          ))}
        </g>
      ))}
    </svg>
  );
}

export default memo(MicPreview);
