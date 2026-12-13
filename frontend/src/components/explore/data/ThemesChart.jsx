import { useMemo, useState } from 'react';
import { arcsFor } from './themesModel';
import { BASE_Y, HEIGHT, hitTest, keepHover, layoutArcs } from './themesGeometry';
import { arcTip, dotLabel, nodeTip } from './themesText';

const MAX_LABEL = 20;
const HEADING_PX = 6.4;

const colour = i => `var(--explore-cat-${Math.min(7, i + 1)})`;
// A Moral arguments dot has one colour (not the blue the dashed partner arcs use).
const FRAME_COLOUR = 'var(--explore-cat-6)';

const shorten = (text, max) => (text.length > max ? `${text.slice(0, Math.max(1, max - 1))}…` : text);

// A family heading on up to two lines, broken at a space; the second line is shortened if it still does not fit.
function wrapHeading(text, max) {
  if (text.length <= max) return [text];
  const cut = text.lastIndexOf(' ', max);
  if (cut < 4) return [shorten(text, max)];
  return [text.slice(0, cut), shorten(text.slice(cut + 1), max)];
}

// The Theme Arcs picture: dots on a baseline, an arc for each pairing that stands out, and the partners of an idea
// when it is hovered, focused or selected. One transparent overlay rect hit-tests the pointer; each dot is also a
// focusable button so the chart can be driven from the keyboard (the Table view is the other keyboard path).
function ThemesChart({ width, model, layout: given, selected, onTip, onSelect, onOpenArc }) {
  const layout = useMemo(() => given || layoutArcs(model, width), [given, model, width]);
  const [hoverCode, setHoverCode] = useState(null);
  const [focusCode, setFocusCode] = useState(null);
  const [hoverArc, setHoverArc] = useState(null);

  const nodeByCode = useMemo(() => new Map(model.nodes.map(n => [n.code, n])), [model]);
  const active = hoverCode || focusCode || selected || null;
  const activeKnown = active && nodeByCode.has(active) ? active : null;
  const visible = useMemo(() => arcsFor(model, activeKnown), [model, activeKnown]);
  const visibleKeys = useMemo(() => new Set(visible.map(a => a.key)), [visible]);
  const related = useMemo(() => {
    if (!activeKnown) return null;
    const set = new Set([activeKnown]);
    for (const p of nodeByCode.get(activeKnown).partners) set.add(p.code);
    return set;
  }, [activeKnown, nodeByCode]);

  const dotColour = code => {
    const n = nodeByCode.get(code);
    return model.families.length > 0 && n ? colour(n.groupIndex) : FRAME_COLOUR;
  };

  const clear = () => {
    setHoverCode(null);
    setHoverArc(null);
    onTip(null);
  };
  const locate = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  const onMove = (e) => {
    if (e.pointerType === 'touch') return;
    const p = locate(e);
    const hit = hitTest(layout, p.x, p.y, visibleKeys);
    if (!hit) {
      clear();
      return;
    }
    if (hit.kind === 'node') {
      setHoverCode(hit.code);
      setHoverArc(null);
      onTip({ x: e.clientX, y: e.clientY, ...nodeTip(model, nodeByCode.get(hit.code)) });
    } else {
      const arc = model.arcs.find(a => a.key === hit.key);
      // On one of the hovered idea's own arcs, that idea stays hovered so its partner arcs do not vanish.
      setHoverCode(keepHover(hoverCode, arc));
      setHoverArc(hit.key);
      onTip({ x: e.clientX, y: e.clientY, ...arcTip(model, arc) });
    }
  };
  const onClick = (e) => {
    const p = locate(e);
    const hit = hitTest(layout, p.x, p.y, visibleKeys);
    clear();
    if (!hit) onSelect(null);
    else if (hit.kind === 'node') onSelect(hit.code === selected ? null : hit.code);
    else onOpenArc(hit.key);
  };
  const onDotKey = (e, code) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(code === selected ? null : code);
    }
  };

  const drawn = new Set(layout.arcs.map(a => a.key));
  const faded = activeKnown ? model.arcs.filter(a => a.stands && !visibleKeys.has(a.key) && drawn.has(a.key)) : [];

  return (
    <div className="data-svg-wrap">
      <svg className="data-lens-overlay data-arcs-svg" width={width} height={layout.h} role="group"
        aria-label={`Theme arcs: a dot for each ${model.noun}, with an arc joining each pair that appears together more often than chance. Use Tab to move between dots and Enter to select one. A table view is available.`}>
        <line className="data-arcs-base" x1={0} y1={BASE_Y} x2={width} y2={BASE_Y} />
        {model.families.map((f) => {
          const a = layout.nodes[f.from];
          const b = layout.nodes[f.to];
          if (!a || !b) return null;
          const mid = (a.x + b.x) / 2;
          const room = Math.max(60, b.x - a.x + 40);
          const lines = wrapHeading(f.name, Math.floor(room / HEADING_PX));
          return (
            <g key={f.id} className="data-arcs-family" style={{ color: colour(model.nodes[f.from].groupIndex) }}>
              <text x={mid} y={lines.length > 1 ? 11 : 22} textAnchor="middle">
                {lines.map((line, i) => <tspan key={i} x={mid} dy={i === 0 ? 0 : 12}>{line}</tspan>)}
              </text>
              <line x1={a.x - 10} y1={30} x2={b.x + 10} y2={30} />
            </g>
          );
        })}
        {faded.map((a) => {
          const l = layout.arcs.find(x => x.key === a.key);
          return <path key={a.key} className="data-arcs-arc is-faded" d={l.d} style={{ strokeWidth: l.sw }} />;
        })}
        {layout.arcs.filter(l => visibleKeys.has(l.key)).map(l => (
          <path key={l.key} d={l.d} style={{ strokeWidth: l.sw }}
            className={`data-arcs-arc ${l.stands ? 'is-standout' : 'is-partner'}${hoverArc === l.key ? ' is-hover' : ''}`} />
        ))}
        {layout.nodes.map((n) => {
          const node = nodeByCode.get(n.code);
          const dim = related && !related.has(n.code);
          const isActive = n.code === activeKnown;
          return (
            <g key={n.code} className={`data-arcs-dotg${dim ? ' is-dim' : ''}`} role="button" tabIndex={0}
              aria-pressed={n.code === selected} aria-label={`${node.label}, ${node.n} songs`}
              onFocus={() => setFocusCode(n.code)} onBlur={() => setFocusCode(null)}
              onKeyDown={e => onDotKey(e, n.code)}>
              <circle className="data-arcs-dot" cx={n.x} cy={n.y} r={n.r} style={{ color: dotColour(n.code) }} />
              {isActive && <circle className="data-arcs-ring" cx={n.x} cy={n.y} r={n.r + 3} />}
            </g>
          );
        })}
        {layout.labels.map((l) => {
          const node = nodeByCode.get(l.code);
          const dim = related && !related.has(l.code);
          return (
            <text key={l.code} className={`data-arcs-label${dim ? ' is-dim' : ''}${l.code === activeKnown ? ' is-active' : ''}`}
              x={l.x} y={l.y} textAnchor="end" transform={`rotate(-70 ${l.x} ${l.y})`}>
              {dotLabel(node, MAX_LABEL)}
            </text>
          );
        })}
        <rect className="data-lens-mark" x={0} y={0} width={width} height={HEIGHT} fill="transparent"
          onPointerMove={onMove} onPointerLeave={clear} onClick={onClick} />
      </svg>
    </div>
  );
}

export default ThemesChart;
