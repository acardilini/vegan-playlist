import { memo, useMemo, useState } from 'react';
import { STACK, animalsMinWidth, hitTest, layoutAnimals, layoutAnimalsStacked } from './animalsGeometry';
import { bubbleTip, clickAction, dotAction, dotTip } from './animalsText';
import useDotFlight from './useDotFlight';

// Longer than the Sound Shape flight: the dots cross between bubbles, not along a lane.
export const FLIGHT_MS = 1150;

const px = v => `${v.toFixed(1)}px`;
const colour = i => `var(--explore-cat-${i + 1})`;

// Drawn in one stable order (song id, then occurrence) whatever the layout, so a moved bubble's dots keep their DOM
// nodes and their running CSS transitions (the same rule as the Sound Shape dots).
const occurrence = key => Number(key.slice(key.indexOf(':') + 1));
const byKey = (a, b) => a.dot.id - b.dot.id || occurrence(a.dot.key) - occurrence(b.dot.key);

// The song dots only. Memoised on `items`, so hover state in the chart never re-renders ~1,500 circles. Position is a
// CSS transform, so a Show or Highlight change glides by CSS transition. An entering dot carries its start as CSS
// variables for the entry keyframe; a leaving one glides to toX/toY and fades.
const Dots = memo(function Dots({ items, highlight }) {
  const ordered = useMemo(() => [...items].sort(byKey), [items]);
  return (
    <g className="data-animals-dots" aria-hidden="true">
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
        const cls = highlight ? (dot.highlighted ? 'is-hl' : 'is-dim') : undefined;
        return (
          <circle key={dot.key} cx={0} cy={0} r={dot.r} className={cls} style={style}
            data-entering={entering ? '' : undefined} data-leaving={leaving ? '' : undefined} />
        );
      })}
    </g>
  );
});

// Animals & Industries: a ring per subject, one dot per song packed inside it, a label outside with a leader line
// when it cannot sit beside its ring. One transparent overlay takes every pointer event: hover finds the dot (song
// tooltip) or the ring (subject tooltip); a click on a dot opens the song, a click on a ring selects it. Neither is a
// keyboard target; the Table view is the keyboard path. On a phone the groups are stacked and a single dot is too small
// to aim at, so any tap on a bubble or its name opens that subject's songs.
function AnimalsChart({ width, built, selected, labels, onTip, onSelect, onOpenSong, onOpenBubble }) {
  const narrow = width < animalsMinWidth();
  const layout = useMemo(() => (narrow ? layoutAnimalsStacked(built, width) : layoutAnimals(built, width)), [built, width, narrow]);
  const { items } = useDotFlight(layout.dots, { ms: FLIGHT_MS });
  const [hover, setHover] = useState(null);
  const highlight = built.highlight !== 'none';

  const songs = useMemo(() => {
    const m = new Map();
    for (const b of built.bubbles) for (const s of b.songs) m.set(s.id, s);
    return m;
  }, [built]);
  const bubbleByCode = useMemo(() => new Map(built.bubbles.map(b => [b.code, b])), [built]);

  const locate = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  const hitAt = (p) => {
    const hit = hitTest(layout, p.x, p.y);
    if (!narrow || !hit || hit.kind !== 'dot') return hit;
    return { kind: 'bubble', bubble: layout.bubbles.find(b => b.code === hit.dot.laneKey) };
  };
  const clear = () => {
    setHover(null);
    onTip(null);
  };
  const onMove = (e) => {
    if (e.pointerType === 'touch') return;
    const hit = hitAt(locate(e));
    if (!hit) {
      clear();
      return;
    }
    if (hit.kind === 'dot') {
      setHover({ layout, code: hit.dot.laneKey, ring: { x: hit.dot.x, y: hit.dot.y, r: hit.dot.r } });
      const tip = dotTip(songs.get(hit.dot.id), labels);
      onTip({ x: e.clientX, y: e.clientY, title: tip.title, lines: [...tip.lines, dotAction(built, hit.dot.laneKey, selected)] });
    } else {
      setHover({ layout, code: hit.bubble.code, ring: null });
      const tip = bubbleTip(built, bubbleByCode.get(hit.bubble.code));
      if (narrow) tip.lines[tip.lines.length - 1] = 'Click to list its songs.';
      onTip({ x: e.clientX, y: e.clientY, ...tip });
    }
  };
  const onClick = (e) => {
    const hit = hitAt(locate(e));
    if (!hit) return;
    clear();
    if (narrow) {
      onOpenBubble(hit.bubble.code);
      return;
    }
    const action = clickAction(hit, selected);
    if (action.type === 'song') onOpenSong(action.id);
    else onSelect(action.code);
  };

  const live = hover && hover.layout === layout ? hover : null;

  return (
    <div className="data-svg-wrap">
      <svg className="data-lens-overlay" width={width} height={layout.height} role="img"
        aria-label={`Animals and industries: a ring for each subject, with one dot for each song that names it, grouped by ${built.groups.map(g => g.name).join(', ')}. A table view is available.`}>
        {layout.groups.map(g => (
          <text key={g.id} className="data-animals-group" x={g.x} y={g.y} textAnchor="middle" style={{ color: colour(g.colourIndex) }}>{g.name}</text>
        ))}
        {layout.bubbles.map(b => (
          <circle key={b.code} cx={b.x} cy={b.y} r={b.r} style={{ color: colour(b.colourIndex) }}
            className={`data-animals-ring${b.code === selected ? ' is-selected' : ''}${live && live.code === b.code ? ' is-hover' : ''}`} />
        ))}
        <Dots items={items} highlight={highlight} />
        {layout.labels.filter(l => l.placed).map(l => {
          const active = l.code === selected || (live && live.code === l.code);
          return (
            <g key={l.code} className={`data-animals-labelg${active ? ' is-active' : ''}${l.lines ? ' is-stacked' : ''}`}>
              {l.leader && <line className="data-animals-leader" x1={l.leader.x1} y1={l.leader.y1} x2={l.leader.x2} y2={l.leader.y2} />}
              <text className="data-animals-label" x={l.x} y={l.y} textAnchor={l.anchor}>
                {l.lines ? l.lines.map((line, i) => <tspan key={i} x={l.x} dy={i ? STACK.lineH : 0}>{line}</tspan>) : l.text}
                {l.lines && <tspan className="data-animals-count" x={l.x} dy={STACK.lineH}>{l.count}</tspan>}
              </text>
            </g>
          );
        })}
        {live && live.ring && <circle className="data-animals-dotring" cx={live.ring.x} cy={live.ring.y} r={live.ring.r + 2.6} />}
        <rect className="data-lens-mark" x={0} y={0} width={width} height={layout.height} fill="transparent"
          onPointerMove={onMove} onPointerLeave={clear} onClick={onClick} />
      </svg>
    </div>
  );
}

export default AnimalsChart;
