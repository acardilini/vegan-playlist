import { useMemo, useState } from 'react';
import { fitText, pct as pctText } from './overTimeText';
import useTweenedArray from './useTweenedArray';
import { COL_HEAD_H, ROW_LABEL_W, cellAt, dotRadius, punchLayout } from './punchcardGeometry';
import { DIMENSIONS } from './punchcardModel';
import { cellKey, cellTip, codeLabel } from './punchcardText';

const CHAR_PX = 7;
const COL_CHARS = 17;
const TEXT_MIN_R = 12;
const GROW_MS = 450; // a gentle grow / shrink when the dot size, comparison or width changes

// Punchcard: one dot per row x column cell, its area the share of the row (or the song count). Orange dots (with a
// ring, so colour is never the only signal) stand out from the average; blue ones are typical; an empty cell is a tiny
// grey dot. One transparent overlay takes every pointer event: hover finds the cell (tooltip), a click or tap opens
// that cell's drawer. Dots are not keyboard targets; the Table view is the keyboard path.
function PunchcardChart({ width, built, size, labels, onTip, onOpenCell }) {
  const layout = useMemo(() => punchLayout(built, width, size), [built, width, size]);
  const [hover, setHover] = useState(null);
  // Dot radii glide to their new sizes (instantly under reduced motion). The targets are memoised on the layout.
  const targetRadii = useMemo(() => layout.cells.map(c => c.radius), [layout]);
  const radii = useTweenedArray(targetRadii, GROW_MS);
  const byCount = size === 'count';
  const rowLabelChars = Math.floor((ROW_LABEL_W - 14) / CHAR_PX);
  const gridRight = ROW_LABEL_W + layout.cellW * built.cols.length;
  const gridBottom = layout.height;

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

  const rowDim = DIMENSIONS[built.rowDim];
  const colDim = DIMENSIONS[built.colDim];
  const max = byCount ? built.maxCount : built.maxPct;
  const refTargets = useMemo(() => [max / 4, max / 2, max].map(v => dotRadius(v, max, layout.maxR)), [max, layout.maxR]);
  const refRadii = useTweenedArray(refTargets, GROW_MS);
  const refs = [max / 4, max / 2, max].map(v => ({ text: byCount ? String(Math.round(v)) : pctText(v) }));
  const refX = [22, 64, 106];
  const hovered = hover ? layout.cells.find(c => c.key === hover) : null;

  return (
    <div className="data-svg-wrap">
      <svg className="data-lens-overlay" width={width} height={layout.height} role="img"
        aria-label={`Punchcard: ${rowDim.label.toLowerCase()} down the side, ${colDim.label.toLowerCase()} across the top; each dot's size is the ${byCount ? 'number of songs' : 'share of the row'}. A table view is available.`}>
        <text className="data-axis" x={6} y={14}>{byCount ? 'Dot size: songs' : 'Dot size: % of row'}</text>
        {refs.map((ref, i) => (
          <g key={i} aria-hidden="true">
            <circle className="data-punch-ref" cx={refX[i]} cy={44} r={refRadii[i]} />
            <text className="data-axis" x={refX[i]} y={COL_HEAD_H - 14} textAnchor="middle">{ref.text}</text>
          </g>
        ))}
        {built.rows.map((row, r) => (
          <line key={row.key} className="data-punch-guide" x1={ROW_LABEL_W} x2={gridRight} y1={layout.rowLabels[r].y} y2={layout.rowLabels[r].y} />
        ))}
        {layout.colLabels.map((col, c) => (
          <g key={built.cols[c].key}>
            <line className="data-punch-guide" x1={col.x} x2={col.x} y1={COL_HEAD_H} y2={gridBottom} />
            <text className="data-punch-collabel" x={col.x} y={COL_HEAD_H - 8} textAnchor="end"
              transform={`rotate(45 ${col.x} ${COL_HEAD_H - 8})`}>
              {fitText(codeLabel(labels, built.colDim, built.cols[c].key), COL_CHARS)}
            </text>
          </g>
        ))}
        {layout.rowLabels.map((row, r) => {
          const count = ` (${built.rows[r].n.toLocaleString('en-US')})`;
          return (
            <text key={row.key} className="data-punch-rowlabel" x={6} y={row.y + 4}>
              {fitText(codeLabel(labels, built.rowDim, row.key), rowLabelChars - count.length)}{count}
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
