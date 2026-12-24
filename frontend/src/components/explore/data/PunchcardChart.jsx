import { useEffect, useMemo, useState } from 'react';
import { fitText, pct as pctText } from './overTimeText';
import useTweenedArray from './useTweenedArray';
import { wrapWords } from './lensCommon';
import { cellAt, dotRadius, punchLayout } from './punchcardGeometry';
import { DIMENSIONS } from './punchcardModel';
import { cellKey, cellTip, codeLabel } from './punchcardText';

const CHAR_PX = 7;
const COL_CHARS = 17;
const NARROW_COL_CHARS = 20;
const NARROW_CHAR_PX = 6.6;
// A phone label keeps the first name of "A / B".
const shortName = label => String(label).split(' / ')[0];
const TEXT_MIN_R = 12;
const GROW_MS = 450; // a gentle grow / shrink when the dot size, comparison or width changes

// Punchcard: one dot per row x column cell, its area the share of the row (or the song count). Orange dots (with a
// ring, so colour is never the only signal) stand out from the average; blue ones are typical; an empty cell is a tiny
// grey dot. One transparent overlay takes every pointer event: hover finds the cell (tooltip), a click or tap opens
// that cell's drawer. Dots are not keyboard targets; the Table view is the keyboard path.
function PunchcardChart({ width, built, size, labels, onTip, onOpenCell, onTurn }) {
  const layout = useMemo(() => punchLayout(built, width, size), [built, width, size]);
  // The lens words its "Dot size" button to match the grid it is showing.
  useEffect(() => { if (onTurn) onTurn(layout.turned); }, [layout.turned, onTurn]);
  const [hover, setHover] = useState(null);
  // Dot radii glide to their new sizes (instantly under reduced motion). The targets are memoised on the layout.
  const targetRadii = useMemo(() => layout.cells.map(c => c.radius), [layout]);
  const radii = useTweenedArray(targetRadii, GROW_MS);
  const byCount = size === 'count';
  const { narrow, turned, labelW, headH } = layout;
  const acrossDim = turned ? built.rowDim : built.colDim;
  const downDim = turned ? built.colDim : built.rowDim;
  const rowLabelChars = Math.floor((labelW - (narrow ? 8 : 14)) / (narrow ? NARROW_CHAR_PX : CHAR_PX));
  const gridRight = labelW + layout.cellW * layout.colLabels.length;
  const gridBottom = headH + layout.rowH * layout.rowLabels.length;

  const locate = e => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  const cellFor = e => {
    const p = locate(e);
    const hit = cellAt(layout, p.x, p.y);
    return hit ? built.cells[hit.r * built.cols.length + hit.c] : null;
  };
  const clear = () => {
    setHover(null);
    onTip(null);
  };
  const onMove = e => {
    if (e.pointerType === 'touch') return;
    const cell = cellFor(e);
    if (!cell || cell.n === 0) {
      clear();
      return;
    }
    setHover(cellKey(cell.rowKey, cell.colKey));
    onTip({ x: e.clientX, y: e.clientY, ...cellTip(built, cell, labels) });
  };
  const onClick = e => {
    const cell = cellFor(e);
    if (!cell || cell.n === 0) return;
    clear();
    onOpenCell(cellKey(cell.rowKey, cell.colKey));
  };

  const max = byCount ? built.maxCount : built.maxPct;
  const refTargets = useMemo(() => [max / 4, max / 2, max].map(v => dotRadius(v, max, layout.maxR)), [max, layout.maxR]);
  const refRadii = useTweenedArray(refTargets, GROW_MS);
  const refs = [max / 4, max / 2, max].map(v => ({ text: byCount ? String(Math.round(v)) : pctText(v) }));
  const refX = [22, 64, 106];
  // The dot-size key: top left beside the column names on a wide screen, under the grid on a phone.
  const keyTop = layout.keyTop;
  const share = turned ? 'column' : 'row';
  const hovered = hover ? layout.cells.find(c => c.key === hover) : null;

  return (
    <div className="data-svg-wrap">
      <svg className="data-lens-overlay" width={width} height={layout.height} role="img"
        aria-label={`Punchcard: ${DIMENSIONS[downDim].label.toLowerCase()} down the side, ${DIMENSIONS[acrossDim].label.toLowerCase()} across the top; each dot's size is the ${byCount ? 'number of songs' : `share of the ${share}`}. A table view is available.`}>
        <text className="data-axis" x={6} y={keyTop + 14}>{byCount ? 'Dot size: songs' : `Dot size: % of ${share}`}</text>
        {refs.map((ref, i) => (
          <g key={i} aria-hidden="true">
            <circle className="data-punch-ref" cx={refX[i]} cy={layout.keyCy} r={refRadii[i]} />
            <text className="data-axis" x={refX[i]} y={keyTop + (narrow ? 68 : headH - 14)} textAnchor="middle">{ref.text}</text>
          </g>
        ))}
        {layout.rowLabels.map(row => (
          <line key={row.key} className="data-punch-guide" x1={labelW} x2={gridRight} y1={row.y} y2={row.y} />
        ))}
        {layout.colLabels.map(col => {
          // Counts go with the list the dot sizes are shares of (the model's rows).
          const count = turned ? ` (${col.n.toLocaleString('en-US')})` : '';
          const name = codeLabel(labels, acrossDim, col.key);
          return (
            <g key={col.key}>
              <line className="data-punch-guide" x1={col.x} x2={col.x} y1={headH} y2={gridBottom} />
              <text className="data-punch-collabel" x={col.x} y={headH - 8} textAnchor="end"
                transform={`rotate(45 ${col.x} ${headH - 8})`}>
                {narrow ? fitText(shortName(name), NARROW_COL_CHARS - count.length) : fitText(name, COL_CHARS)}{count}
              </text>
            </g>
          );
        })}
        {layout.rowLabels.map(row => {
          const count = turned ? '' : row.n.toLocaleString('en-US');
          const name = codeLabel(labels, downDim, row.key);
          if (narrow) {
            // With a count underneath the name gets one line; on its own it may take two.
            const lines = wrapWords(shortName(name), rowLabelChars, count ? 1 : 2);
            return (
              <text key={row.key} className="data-punch-rowlabel" x={4} y={row.y + (count ? -2 : 4 - (lines.length - 1) * 6.5)}>
                {lines.map((line, i) => <tspan key={i} x={4} dy={i ? 13 : 0}>{line}</tspan>)}
                {count && <tspan className="data-axis" x={4} dy={13}>{`${count} songs`}</tspan>}
              </text>
            );
          }
          const suffix = ` (${count})`;
          return (
            <text key={row.key} className="data-punch-rowlabel" x={6} y={row.y + 4}>
              {fitText(name, rowLabelChars - suffix.length)}{suffix}
            </text>
          );
        })}
        {hovered && (
          <rect className="data-punch-hover" x={hovered.cx - layout.cellW / 2} y={hovered.cy - layout.rowH / 2} width={layout.cellW} height={layout.rowH} />
        )}
        <g aria-hidden="true">
          {layout.cells.map((c, i) => {
            const cell = built.cells[i];
            const cls = c.n === 0 ? 'data-punch-dot is-empty' : c.standout ? 'data-punch-dot is-standout' : 'data-punch-dot';
            return (
              <g key={c.key}>
                <circle className={cls} cx={c.cx} cy={c.cy} r={radii[i]} />
                {c.standout && <circle className="data-punch-ring" cx={c.cx} cy={c.cy} r={radii[i] + 2.5} />}
                {c.n > 0 && c.radius >= TEXT_MIN_R && (
                  <text className="data-punch-value" x={c.cx} y={c.cy + 4} textAnchor="middle">
                    {byCount ? c.n : `${Math.round(cell.pct * 100)}%`}
                  </text>
                )}
              </g>
            );
          })}
        </g>
        <rect className="data-lens-mark" x={0} y={0} width={width} height={layout.height} fill="transparent"
          onPointerMove={onMove} onPointerLeave={clear} onClick={onClick} />
      </svg>
    </div>
  );
}

export default PunchcardChart;
