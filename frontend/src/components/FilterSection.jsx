import { useState } from 'react';
import InfoTip from './InfoTip';

// One collapsible sidebar section. Every filter group uses this so the whole panel behaves
// identically. Nests — a FilterSection inside another one's children is how the theme
// dimensions and metadata components are grouped.
//
// There is deliberately no always-on explanatory text under a heading, and no "i" icon: the curator
// found both cluttering. `hint` is hover text for the heading (the description the API serves for it,
// see analysis.scalarFacets / facetTree), shown through InfoTip.
function FilterSection({ title, hint, count = 0, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="filter-section">
      <InfoTip text={hint} focusable={false} block>
        <button
          type="button"
          className="filter-title filter-title-toggle"
          aria-expanded={open}
          onClick={() => setOpen(o => !o)}
        >
          <span>{title}{count > 0 && <span className="filter-badge">{count}</span>}</span>
          <span aria-hidden="true">{open ? '−' : '+'}</span>
        </button>
      </InfoTip>
      {open && (
        <div className="filter-section-body">
          {children}
        </div>
      )}
    </div>
  );
}

export default FilterSection;
