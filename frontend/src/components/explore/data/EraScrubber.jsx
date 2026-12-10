import { useId } from 'react';

// The era control between the two Over Time charts: a native range input over the five-year eras, a live readout of
// the selected era's top codes (the only live region in the lens) and a button that opens the era's songs.
function EraScrubber({ count, index, valueText, readout, onChange, onOpen }) {
  const id = useId();
  if (count <= 0 || index < 0) return null;
  return (
    <div className="data-lens-scrubber">
      <label className="data-lens-ctrl-label" htmlFor={id}>Scrub era</label>
      <input
        id={id}
        className="data-lens-range"
        type="range"
        min={0}
        max={count - 1}
        step={1}
        value={index}
        aria-valuetext={valueText}
        onChange={e => onChange(Number(e.target.value))}
      />
      <p className="data-lens-readout" aria-live="polite">{readout}</p>
      <button type="button" className="data-lens-action" onClick={onOpen}>View era songs</button>
    </div>
  );
}

export default EraScrubber;
