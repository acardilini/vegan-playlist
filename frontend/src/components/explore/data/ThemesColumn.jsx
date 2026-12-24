import { useMemo, useState } from 'react';
import { arcsFor } from './themesModel';
import { COLUMN, hitColumn, layoutColumn } from './themesGeometry';
import { dotLabel } from './themesText';

const CHAR_PX = 5.7;

const colour = i => `var(--explore-cat-${Math.min(7, i + 1)})`;
// The same single colour the wide picture gives a Moral arguments dot.
const FRAME_COLOUR = 'var(--explore-cat-6)';

// Theme Arcs on a phone: the ideas run down the left under their family headings and the arcs bulge to the right.
// Tapping an idea's row draws all its pairings and fades the ideas it shares no songs with; tapping an arc opens that
// pair. One transparent overlay takes the taps; each row is also a focusable button for the keyboard, with its own click
// handler for screen readers that click the row itself (a finger or mouse only ever reaches the overlay).
function ThemesColumn({ width, model, selected, onSelect, onOpenArc }) {
  const layout = useMemo(() => layoutColumn(model, width), [model, width]);
  const [focusCode, setFocusCode] = useState(null);

  const nodeByCode = useMemo(() => new Map(model.nodes.map(n => [n.code, n])), [model]);
  const active = focusCode || selected || null;
  const activeKnown = active && nodeByCode.has(active) ? active : null;
  const visible = useMemo(() => arcsFor(model, activeKnown), [model, activeKnown]);
  const visibleKeys = useMemo(() => new Set(visible.map(a => a.key)), [visible]);
  const related = useMemo(() => {
    if (!activeKnown) return null;
    return new Set([activeKnown, ...nodeByCode.get(activeKnown).partners.map(p => p.code)]);
  }, [activeKnown, nodeByCode]);

  const dotColour = code => (model.families.length > 0 ? colour(nodeByCode.get(code).groupIndex) : FRAME_COLOUR);
  const maxChars = Math.floor((layout.nodeX - COLUMN.labelGap) / CHAR_PX);
  const toggle = code => onSelect(code === selected ? null : code);

  const onClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const hit = hitColumn(layout, e.clientX - rect.left, e.clientY - rect.top, visibleKeys);
    if (!hit) onSelect(null);
    else if (hit.kind === 'node') toggle(hit.code);
    else onOpenArc(hit.key);
  };
  const onRowKey = (e, code) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle(code);
    }
  };

  return (
    <div className="data-svg-wrap">
      <p className="data-arcs-hint">Tap an idea to see which others it shares songs with. They are listed under the picture.</p>
      <svg className="data-lens-overlay data-arcs-svg" width={width} height={layout.h} role="group"
        aria-label={`Theme arcs: a list of each ${model.noun}, with an arc joining each pair that appears together more often than chance. A table view is available.`}>
        {activeKnown && layout.nodes.filter(n => n.code === activeKnown).map(n => (
          <rect key={n.code} className="data-arcs-rowmark" x={0} y={n.y - COLUMN.rowH / 2} width={layout.nodeX + COLUMN.reach} height={COLUMN.rowH} rx={4} />
        ))}
        {layout.arcs.filter(l => visibleKeys.has(l.key)).map(l => (
          <path key={l.key} d={l.d} style={{ strokeWidth: l.sw }} className={`data-arcs-arc ${l.stands ? 'is-standout' : 'is-partner'}`} />
        ))}
        {layout.nodes.map((n) => {
          const node = nodeByCode.get(n.code);
          const dim = related && !related.has(n.code);
          return (
            <g key={n.code} className={`data-arcs-dotg${dim ? ' is-dim' : ''}`} role="button" tabIndex={0}
              aria-pressed={n.code === selected} aria-label={`${dotLabel(node)} songs`}
              onFocus={() => setFocusCode(n.code)}
              onBlur={() => setFocusCode(null)}
              onClick={() => toggle(n.code)}
              onKeyDown={e => onRowKey(e, n.code)}>
              <text className={`data-arcs-label${dim ? ' is-dim' : ''}${n.code === activeKnown ? ' is-active' : ''}`}
                x={n.x - COLUMN.labelGap} y={n.y + 4} textAnchor="end">
                {dotLabel(node, maxChars)}
              </text>
              <circle className="data-arcs-dot" cx={n.x} cy={n.y} r={n.r} style={{ color: dotColour(n.code) }} />
              {n.code === activeKnown && <circle className="data-arcs-ring" cx={n.x} cy={n.y} r={n.r + 3} />}
            </g>
          );
        })}
        {/* Drawn over the arcs, with a halo, so no arc runs through a heading. */}
        {layout.families.map(f => (
          <text key={f.id} className="data-arcs-column-family" x={2} y={f.y} style={{ color: colour(f.colourIndex) }}>{f.name}</text>
        ))}
        <rect className="data-lens-mark" x={0} y={0} width={width} height={layout.h} fill="transparent" onClick={onClick} />
      </svg>
    </div>
  );
}

export default ThemesColumn;
