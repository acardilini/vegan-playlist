import FilterSection from './FilterSection';
import InfoTip from './InfoTip';

// A set of analysis components rendered as collapsible checkbox groups. Used for both the
// six lyric-metadata components (`scalar_facets`) and the eight audio dimensions
// (`audio_facets`). Options, labels, counts and the description all come from the API —
// the codebooks live in the backend only. Selecting several codes in one group widens (OR);
// selecting across groups narrows (AND).
function ScalarFacetGroups({ groups, selected, onToggle }) {
  const keys = Object.keys(groups || {});
  if (keys.length === 0) return null;

  return (
    <>
      {keys.map(key => {
        const g = groups[key];
        const sel = selected[key] || [];
        return (
          <FilterSection key={key} title={g.heading} hint={g.description} count={sel.length}>
            <div className="filter-options">
              {g.options.map(o => {
                const isSel = sel.includes(o.code);
                const zero = o.count === 0 && !isSel;
                return (
                  <InfoTip key={o.code} text={o.definition} focusable={false} block>
                    <label className={`filter-option ${zero ? 'is-zero' : ''}`}>
                      <input
                        type="checkbox"
                        checked={isSel}
                        disabled={zero}
                        onChange={(e) => onToggle(key, o.code, e.target.checked)}
                      />
                      <span className="filter-label">
                        {o.label}<span className="filter-count">({o.count})</span>
                      </span>
                    </label>
                  </InfoTip>
                );
              })}
            </div>
          </FilterSection>
        );
      })}
    </>
  );
}

export default ScalarFacetGroups;
