// The colour key of the current layer. Each entry spotlights its category while hovered or focused and solos it when
// pressed (the same toggle again clears). Counts are songs across the whole catalogue.
function WorldLegend({ entries, colours, solo, onSolo, onHover }) {
  if (!entries.length) return null;
  return (
    <ul className="world-legend" aria-label="Colour key. Press a category to show only it.">
      {entries.map(e => (
        <li key={e.code}>
          <button
            type="button"
            className={`world-legend-btn${solo && solo !== e.code ? ' is-dim' : ''}`}
            aria-pressed={solo === e.code}
            onClick={() => onSolo(solo === e.code ? null : e.code)}
            onMouseEnter={() => onHover(e.code)}
            onMouseLeave={() => onHover(null)}
            onFocus={() => onHover(e.code)}
            onBlur={() => onHover(null)}
          >
            <span className="world-swatch" style={{ background: colours.get(e.code) }} aria-hidden="true" />
            <span>{e.label}</span>
            <span className="world-legend-n">{e.count}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export default WorldLegend;
