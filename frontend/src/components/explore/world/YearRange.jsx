import { useId, useMemo } from 'react';

// Two range inputs over the catalogue's years, a sparkline of placed songs per year behind them, and Play, which sweeps
// the end year from the start year to the last year. The inputs are the keyboard path; the sparkline is decoration.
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
  return (
    <div className="world-years">
      <button type="button" className="data-table-toggle world-play" onClick={onPlay} aria-pressed={playing}>
        {playing ? 'Pause' : 'Play'}
      </button>
      <div className="world-years-body">
        <svg className="world-spark" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <path d={path} />
        </svg>
        <div className="world-years-inputs">
          <label htmlFor={startId} className="world-visually-hidden">First year</label>
          <input id={startId} type="range" min={lo} max={hi} step={1} value={y0} onChange={e => onChange(Math.min(Number(e.target.value), y1), y1)} />
          <label htmlFor={endId} className="world-visually-hidden">Last year</label>
          <input id={endId} type="range" min={lo} max={hi} step={1} value={y1} onChange={e => onChange(y0, Math.max(Number(e.target.value), y0))} />
        </div>
      </div>
      <output className="world-years-readout">{y0} to {y1}</output>
    </div>
  );
}

export default YearRange;
