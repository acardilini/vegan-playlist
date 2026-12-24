import { useState } from 'react';
import { countryRows, COUNTRIES_SHOWN } from '../utils/countryFilter';

// The sidebar's Country list: the biggest countries first, the rest behind "Show more".
function CountryFilter({ options, noCountry, selected, onToggle, noun = 'song' }) {
  const [showAll, setShowAll] = useState(false);
  const { rows, hiddenCount } = countryRows(options, selected, showAll);
  return (
    <>
      <div className="filter-options">
        {rows.map((c) => (
          <label key={c.value} className="filter-option">
            <input type="checkbox" checked={selected.includes(c.value)}
              onChange={(e) => onToggle(c.value, e.target.checked)} />
            <span className="filter-label">{c.value}<span className="filter-count">({c.count})</span></span>
          </label>
        ))}
      </div>
      {(hiddenCount > 0 || (showAll && rows.length > COUNTRIES_SHOWN)) && (
        <button type="button" className="show-more" onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Show fewer' : `Show ${hiddenCount} more`}
        </button>
      )}
      {noCountry > 0 && (
        <p className="filter-note">{noCountry === 1 ? `1 ${noun} has` : `${noCountry} ${noun}s have`} no country yet.</p>
      )}
    </>
  );
}

export default CountryFilter;
