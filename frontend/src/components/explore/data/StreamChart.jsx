import { useRef } from 'react';
import { labelStep, tickIndices } from './chartScale';
import { MIN_N, isNarrow } from './lensCommon';
import { STREAM_SLOTS, areaPath, colourFor, indexAtX, layerAt, readStream, spreadX } from './overTimeGeometry';
import { eraTick, pct } from './overTimeText';

const M = { top: 12, right: 16, bottom: 28, left: 16 };

// Five-year volume and balance. `values` is the tweened streamTarget array (lo, hi, opacity per slot over every era);
// `layout` is the untweened streamLayout used to hit-test the pointer. One overlay takes every pointer event: moving
// scrubs the era, a click on a layer spotlights it and a click elsewhere in the column (or on the era label) opens
// the era. A touch tap opens the drawer directly; the svg has `touch-action: pan-y`, so a horizontal touch drag
// scrubs while a vertical one still scrolls the page. Scrubbing here is a preview the lens writes to the URL after a
// pause (and on leave or click). The scrubber and the Table view are the keyboard path.
function StreamChart({ width, model, layout, values, eraIndex, labelOf, onScrub, onLeave, onLayer, onOpen, onTip }) {
  const pointerType = useRef('mouse');
  const E = model.eras.length;
  const height = width < 768 ? 220 : 260;
  const innerW = width - M.left - M.right;
  const innerH = height - M.top - M.bottom;
  const xs = model.eras.map((_, i) => spreadX(i, E, M.left, innerW));
  const y = f => M.top + innerH * (1 - f);
  const { lo, hi, op } = readStream(values, E);
  const every = labelStep(E, innerW, 64);
  const narrow = isNarrow(width);
  const narrowTicks = new Set(narrow ? tickIndices(E, innerW, 30, [eraIndex]) : []);
  const showTick = i => (narrow ? narrowTicks.has(i) : i % every === 0 || i === eraIndex);

  const locate = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const i = indexAtX(e.clientX - rect.left, E, M.left, innerW);
    const frac = 1 - (e.clientY - rect.top - M.top) / innerH;
    return { i, key: frac >= 0 && frac <= 1 ? layerAt(layout, i, frac) : null };
  };

  const onMove = (e) => {
    pointerType.current = e.pointerType || 'mouse';
    const { i, key } = locate(e);
    if (i !== eraIndex) onScrub(i);
    if (e.pointerType === 'touch') return;
    const era = model.eras[i];
    if (!key) {
      onTip({ x: e.clientX, y: e.clientY, title: era.label, lines: [`${era.n} songs. Click to list them.`] });
      return;
    }
    const count = era.counts[key] || 0;
    const lines = [`${count} songs`];
    if (era.n >= MIN_N) lines[0] += ` (${pct(count / era.n)} of ${era.n})`;
    onTip({ x: e.clientX, y: e.clientY, title: `${labelOf(key)} · ${era.label}`, lines });
  };

  const onClick = (e) => {
    const { i, key } = locate(e);
    if (pointerType.current === 'touch') onOpen(i, key);
    else if (key) onLayer(key);
    else onOpen(i, null);
  };

  return (
    <div className="data-svg-wrap">
      <svg className="data-lens-overlay" width={width} height={height} role="img" aria-label="Five-year eras, streamgraph. A table view is available.">
        {model.eras.map((era, i) => (
          <g key={era.key}>
            <line className="data-grid data-lens-grid" x1={xs[i]} x2={xs[i]} y1={M.top} y2={M.top + innerH} />
            {showTick(i) ? (
              <text className={`data-axis${i === eraIndex ? ' data-lens-axis-on' : ''}`} x={xs[i]} y={height - 8}
                textAnchor={i === 0 ? 'start' : i === E - 1 ? 'end' : 'middle'}>{narrow ? eraTick(era.label) : era.label}</text>
            ) : null}
          </g>
        ))}
        {Array.from({ length: STREAM_SLOTS }, (_, s) => {
          const layer = layout.layers[s];
          const d = areaPath(xs, (hi[s] || []).map(y), (lo[s] || []).map(y));
          if (!d) return null;
          return (
            <path key={s} className="data-lens-layer" d={d} fillOpacity={Number.isFinite(op[s]) ? op[s] : 0}
              style={{ color: layer ? colourFor(model, layer.key) : 'var(--explore-not-coded)' }} />
          );
        })}
        {eraIndex >= 0 && eraIndex < E && (
          <line className="data-lens-scrub" x1={xs[eraIndex]} x2={xs[eraIndex]} y1={M.top} y2={M.top + innerH} />
        )}
        <rect className="data-lens-mark" x={0} y={0} width={width} height={height} fill="transparent"
          onPointerDown={e => { pointerType.current = e.pointerType || 'mouse'; }}
          onPointerMove={onMove} onPointerLeave={() => { onTip(null); if (onLeave) onLeave(); }} onClick={onClick} />
      </svg>
    </div>
  );
}

export default StreamChart;
