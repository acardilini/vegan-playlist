import { useId, useMemo } from 'react';

// One bar with two handles over the catalogue's years (the stretch between the handles is the part filled in), a
// sparkline of placed songs per year above it, and Play, which sweeps the window's end from its start year up to where
// the end handle sits. The two range inputs are the keyboard path; the sparkline is decoration.
function YearRange({ bounds, bins, y0, y1, onChange, playing, onPlay }) {
  const startId = useId();
  const endId = useId();
  const [lo, hi] = bounds;
  const path = useMemo(() => {
    if (!bins.length) return '';
    const max = Math.max(1, ...bins);
    const w = 100, h = 24;
    const step = bins.length > 1 ? w / (bins.length - 1) : w;
    return bins.map((n, i) => `${i === 0 ? 'M' : 'L'}${(i * step).toFixed(2)},${(h - (n / max) * h).toFixed(2)}`).join(' ');
  }, [bins]);
  if (lo == null) return null;
  const span = hi - lo || 1;
  const pct = v => ((v - lo) / span) * 100;
  const startOnTop = y0 > lo + span / 2; // when both handles sit at the far end, the start handle must be the one on top
  return (
    <div className="world-years">
      <button type="button" className="data-table-toggle world-play" onClick={onPlay} aria-pressed={playing}>
        {playing ? 'Pause' : 'Play'}
      </button>
      <div className="world-years-body">
        <svg className="world-spark" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <path d={path} />
        </svg>
        <div className="explore-yearstrip-dual world-years-dual">
          <div className="explore-yearstrip-track" aria-hidden="true">
            <div className="explore-yearstrip-fill" style={{ left: `${pct(y0)}%`, width: `${pct(y1) - pct(y0)}%` }} />
          </div>
          <label htmlFor={startId} className="world-visually-hidden">First year</label>
          <input id={startId} className="explore-yearstrip-range" style={{ zIndex: startOnTop ? 3 : 2 }} type="range" min={lo} max={hi} step={1} value={y0} onChange={e => onChange(Math.min(Number(e.target.value), y1), y1)} />
          <label htmlFor={endId} className="world-visually-hidden">Last year</label>
          <input id={endId} className="explore-yearstrip-range" style={{ zIndex: startOnTop ? 2 : 3 }} type="range" min={lo} max={hi} step={1} value={y1} onChange={e => onChange(y0, Math.max(Number(e.target.value), y0))} />
        </div>
      </div>
      <output className="world-years-readout">{y0} to {y1}</output>
    </div>
  );
}

export default YearRange;
