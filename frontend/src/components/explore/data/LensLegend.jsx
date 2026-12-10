// A clickable colour key: each item is a toggle button that spotlights its series across the lens's charts.
// items: [{ key, label, colour }]; focus is the spotlit key or null.
function LensLegend({ items, focus, onToggle }) {
  if (items.length === 0) return null;
  return (
    <ul className="data-legend data-lens-legend" aria-label="Spotlight a series">
      {items.map(it => (
        <li key={it.key}>
          <button
            type="button"
            className={`data-lens-legend-btn${focus && focus !== it.key ? ' is-dim' : ''}`}
            aria-pressed={focus === it.key}
            onClick={() => onToggle(it.key)}
          >
            <span className="data-swatch" style={{ background: it.colour }} aria-hidden="true" />
            {it.label}
          </button>
        </li>
      ))}
    </ul>
  );
}

export default LensLegend;
