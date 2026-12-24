import { labelStep, tickIndices } from './chartScale';
import { isNarrow } from './lensCommon';
import { colourFor, linePath, readBump, spreadX } from './overTimeGeometry';
import { eraTick, fitText, pct } from './overTimeText';

const TOP = 16;
const BOTTOM = 30;
const ROW = 34;
const CHAR_PX = 7;
// On a phone the side labels drop the rank (the line's height shows it) and keep the first name of "A / B".
const NARROW_CHAR_PX = 6.6;
const NARROW_TICK_GAP = 30;
const shortName = label => String(label).split(' / ')[0];

// Decade rankings: one line per top code, rank 1 at the top, labelled at both ends. `values` is the tweened
// bumpTarget array (rank fractions, then opacities); the chart only scales those fractions to pixels.
// Dots are mouse/touch targets only; the Table view is the keyboard path.
function BumpChart({ width, model, values, labelOf, cursorIndex, onDot, onTip }) {
  const { codes, decades } = model;
  const D = decades.length;
  const narrow = isNarrow(width);
  const pad = Math.round(narrow ? Math.min(92, Math.max(64, width * 0.3)) : Math.min(150, Math.max(90, width * 0.17)));
  const innerW = width - 2 * pad;
  const innerH = ROW * Math.max(1, codes.length - 1);
  const height = TOP + innerH + BOTTOM;
  const { ys, op } = readBump(values, D);
  const xs = decades.map((_, i) => spreadX(i, D, pad, innerW));
  const y = f => TOP + f * innerH;
  const every = labelStep(D, innerW, 80);
  const narrowTicks = new Set(narrow ? tickIndices(D, innerW, NARROW_TICK_GAP, [0, D - 1]) : []);
  const showTick = i => (narrow ? narrowTicks.has(i) : i % every === 0 || i === D - 1);
  const tickText = d => (narrow ? eraTick(d.label) : `${d.label} (n=${d.n})`);
  const maxChars = narrow ? Math.floor((pad - 8) / NARROW_CHAR_PX) : Math.floor((pad - 16) / CHAR_PX);
  const gap = narrow ? 8 : 12;
  const sideText = (rank, code) => fitText(narrow ? shortName(labelOf(code)) : `#${rank} ${labelOf(code)}`, maxChars);

  const tipFor = (e, code, di) => {
    if (e.pointerType === 'touch') return;
    const d = decades[di];
    const r = d.ranked.find(x => x.key === code);
    if (!r) return;
    onTip({ x: e.clientX, y: e.clientY, title: `${labelOf(code)} · ${d.label}`, lines: [`Rank #${r.rank} · ${r.count} songs (${pct(r.share)})`] });
  };

  return (
    <div className="data-svg-wrap">
      <svg width={width} height={height} role="img" aria-label="Decade rankings, bump chart. A table view is available.">
        {decades.map((d, i) => (
          <g key={d.decade}>
            <line className="data-grid data-lens-grid" x1={xs[i]} x2={xs[i]} y1={TOP - 6} y2={TOP + innerH + 4} />
            {showTick(i) ? (
              <text className="data-axis" x={xs[i]} y={height - 8} textAnchor="middle">{tickText(d)}</text>
            ) : null}
          </g>
        ))}
        {cursorIndex >= 0 && cursorIndex < D && (
          <line className="data-lens-cursor" x1={xs[cursorIndex]} x2={xs[cursorIndex]} y1={TOP - 8} y2={TOP + innerH + 6} />
        )}
        {codes.map((code, s) => {
          const colour = colourFor(model, code);
          const o = Number.isFinite(op[s]) ? op[s] : 0;
          const py = ys[s].map(y);
          const first = decades[0].ranks[code];
          const last = decades[D - 1].ranks[code];
          return (
            <g key={s} style={{ color: colour }}>
              <path className="data-lens-bump-line" d={linePath(xs, py)} strokeOpacity={o} strokeWidth={1.5 + 2.6 * o} />
              {py.map((cy, di) => (
                <circle
                  key={di}
                  className="data-lens-mark data-lens-bump-dot"
                  cx={xs[di]}
                  cy={cy}
                  r={3 + 3.7 * o}
                  fillOpacity={Math.min(1, o + 0.08)}
                  onPointerEnter={e => tipFor(e, code, di)}
                  onPointerMove={e => tipFor(e, code, di)}
                  onPointerLeave={() => onTip(null)}
                  onClick={() => onDot(code, di)}
                />
              ))}
              <text className="data-lens-label" x={pad - gap} y={py[0] + 4} textAnchor="end" opacity={Math.max(0.28, o)}>
                {sideText(first, code)}
              </text>
              <text className="data-lens-label" x={width - pad + gap} y={py[D - 1] + 4} textAnchor="start" opacity={Math.max(0.28, o)}>
                {sideText(last, code)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default BumpChart;
