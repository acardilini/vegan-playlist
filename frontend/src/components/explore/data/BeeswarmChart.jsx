import { memo, useMemo, useState } from 'react';
import { GROUPS, METRICS, layoutSound } from './beeswarmModel';
import { isNarrow } from './lensCommon';
import { fitText } from './overTimeText';
import { dotTip, formatValue, laneTip } from './soundText';
import useDotFlight from './useDotFlight';

const WIDE = { gutter: 138, laneH: 88, r: 3.1 };
const MID = { gutter: 104, laneH: 76, r: 2.6 };
// On a phone the group name sits on its own line above the lane, so the dots get the full width.
const NARROW = { gutter: 6, rightPad: 8, head: 18, laneH: 64, r: 2.2 };
const CHAR_PX = 7;
const HIT_PX = 8;

const px = v => `${v.toFixed(1)}px`;
const colour = i => `var(--explore-cat-${i + 1})`;
const tickText = v => (Number.isInteger(v) ? String(v) : v.toFixed(1));

// The dots only. Memoised on `items` (from useDotFlight, memoised there), so hover state in the chart never re-renders
// ~2,000 circles. Position is a CSS transform, so a layout change glides by CSS transition, not by React frames.
// An entering dot carries its start as CSS variables for the entry keyframe; a leaving one moves to toX/toY and fades.
// The circles are drawn in one stable order (song id, then occurrence) whatever the layout: React moves a keyed DOM
// node whose position among its siblings changed, and a moved node loses its running CSS transition (it would jump).
const occurrence = key => Number(key.slice(key.indexOf(':') + 1));
const byKey = (a, b) => a.dot.id - b.dot.id || occurrence(a.dot.key) - occurrence(b.dot.key);

const Dots = memo(function Dots({ items }) {
  const ordered = useMemo(() => [...items].sort(byKey), [items]);
  return (
    <g className="data-sound-dots" aria-hidden="true">
      {ordered.map(({ dot, entering, from, leaving, toX, toY }) => {
        const x = leaving ? toX : dot.x;
        const y = leaving ? toY : dot.y;
        const style = { transform: `translate(${px(x)}, ${px(y)})`, color: colour(dot.colourIndex) };
        if (entering) {
          style['--x'] = px(x);
          style['--y'] = px(y);
          if (from) {
            style['--from-x'] = px(from.fromX);
            style['--from-y'] = px(from.fromY);
          }
        }
        return (
          <circle key={dot.key} cx={0} cy={0} r={dot.r} style={style}
            data-entering={entering ? '' : undefined} data-leaving={leaving ? '' : undefined} />
        );
      })}
    </g>
  );
});

// Sound Shape: one lane per group, one dot per song placed by the measure, a median line per lane. One transparent
// overlay takes every pointer event: hover finds the nearest dot (tooltip and ring) or else describes the lane; a
// click (or a touch tap, which shows no tooltip) opens the lane's drawer. Dots are not keyboard targets; the Table
// view is the keyboard path.
function BeeswarmChart({ width, built, labelOf, labels, onTip, onOpenLane }) {
  const narrow = isNarrow(width);
  const sizes = narrow ? NARROW : width >= 800 ? WIDE : MID;
  const layout = useMemo(() => layoutSound(built, width, sizes), [built, width, sizes]);
  const { items } = useDotFlight(layout.dots);
  const [ring, setRing] = useState(null);
  const metric = METRICS[built.metric];
  const group = GROUPS[built.group];
  const maxChars = Math.floor((sizes.gutter - 14) / CHAR_PX);
  const plotTop = layout.lanes.length > 0 ? layout.lanes[0].top : 0;
  const plotBottom = layout.lanes.length > 0 ? layout.lanes[layout.lanes.length - 1].bottom : 0;

  // Per lane: the lane itself, its dots and a song lookup, for the pointer hit test.
  const hit = useMemo(() => {
    const byLane = new Map(built.lanes.map(l => [l.key, { lane: l, dots: [], songs: new Map(l.songs.map(s => [s.id, s])) }]));
    for (const d of layout.dots) byLane.get(d.laneKey).dots.push(d);
    return byLane;
  }, [built, layout]);

  const laneAt = (py) => layout.lanes.find(l => py >= l.top && py < l.bottom) || null;

  const locate = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const clear = () => {
    setRing(null);
    onTip(null);
  };

  const onMove = (e) => {
    if (e.pointerType === 'touch') return;
    const p = locate(e);
    const row = laneAt(p.y);
    if (!row) {
      clear();
      return;
    }
    const entry = hit.get(row.key);
    let best = null;
    let bestD = HIT_PX;
    for (const d of entry.dots) {
      const dist = Math.hypot(d.x - p.x, d.y - p.y);
      if (dist <= bestD) {
        best = d;
        bestD = dist;
      }
    }
    const laneLabel = labelOf(row.key);
    if (best) {
      setRing({ layout, x: best.x, y: best.y, r: best.r });
      onTip({ x: e.clientX, y: e.clientY, ...dotTip(entry.songs.get(best.id), laneLabel, built.metric, labels) });
    } else {
      setRing(null);
      onTip({ x: e.clientX, y: e.clientY, ...laneTip(entry.lane, laneLabel, built.metric) });
    }
  };

  const onClick = (e) => {
    const row = laneAt(locate(e).y);
    if (!row) return;
    clear();
    onOpenLane(row.key);
  };

  const shownRing = ring && ring.layout === layout ? ring : null;
  const lastTick = layout.ticks.length - 1;

  return (
    <div className="data-svg-wrap">
      <svg className="data-lens-overlay" width={width} height={layout.height} role="img"
        aria-label={`Sound shape: ${metric.label.toLowerCase()} (${metric.unit}) of each song, in lanes by ${group.label.toLowerCase()}, with each lane's median. A table view is available.`}>
        {layout.ticks.map((t, i) => (
          <g key={t.value}>
            <line className="data-grid data-lens-grid" x1={t.x} x2={t.x} y1={plotTop} y2={plotBottom} />
            {/* The last tick label gives way to the unit label when they would collide. */}
            {(i !== lastTick || width - t.x > 64) && (
              <text className="data-axis" x={t.x} y={layout.height - 10} textAnchor="middle">{tickText(t.value)}</text>
            )}
          </g>
        ))}
        <text className="data-axis" x={width - 4} y={layout.height - 10} textAnchor="end">{metric.unit}</text>
        {layout.lanes.map((row, i) => (
          <g key={row.key}>
            <line className="data-sound-guide" x1={sizes.gutter} x2={width - 4} y1={row.cy} y2={row.cy} />
            {narrow ? (
              <text className="data-sound-lane" x={NARROW.gutter} y={row.top + 13} style={{ color: colour(i) }}>
                {labelOf(row.key)}
                <tspan className="data-axis" dx={6}>{`${built.lanes[i].n.toLocaleString('en-US')} songs`}</tspan>
              </text>
            ) : (
              <>
                <text className="data-sound-lane" x={6} y={row.cy - 3} style={{ color: colour(i) }}>
                  {fitText(labelOf(row.key), maxChars)}
                </text>
                <text className="data-axis" x={6} y={row.cy + 13}>{`${built.lanes[i].n.toLocaleString('en-US')} songs`}</text>
              </>
            )}
          </g>
        ))}
        <Dots items={items} />
        {layout.medians.map((m, i) => {
          const row = layout.lanes[i];
          const half = sizes.laneH * 0.37;
          return (
            <g key={m.laneKey} className="data-sound-median-g">
              <line className="data-sound-median" x1={m.x} x2={m.x} y1={row.cy - half} y2={row.cy + half} />
              <text className="data-sound-median-label" x={m.anchor === 'end' ? m.x - 5 : m.x + 5} y={row.cy - half + 10}
                textAnchor={m.anchor}>{formatValue(built.metric, m.value)}</text>
            </g>
          );
        })}
        {shownRing && <circle className="data-sound-ring" cx={shownRing.x} cy={shownRing.y} r={shownRing.r + 2.6} />}
        <rect className="data-lens-mark" x={0} y={0} width={width} height={layout.height} fill="transparent"
          onPointerMove={onMove} onPointerLeave={clear} onClick={onClick} />
      </svg>
    </div>
  );
}

export default BeeswarmChart;
