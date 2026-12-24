import FilterSection from './FilterSection';
import InfoTip from './InfoTip';
import { categoriesOf, soleTerm, soleTermChange } from '../utils/themeFacets';

const keyOf = (dimKey, id) => `${dimKey}:${id}`;

// Hierarchical analysis facet tree: Category -> Group -> Code. Groups and codes are checkbox rows, the codes
// in a left rail under their group so the two read distinctly. A code = exact term; a group = OR-term over
// its codes; all AND together (logic lives in the backend). A ticked group covers (checked+disabled) its codes.
// A group with only one term is that term's tick box, with no heading of its own.
function ThemeFacetTree({ facets, selected, onToggle, selectedGroups = [], onToggleGroup }) {
  const categories = categoriesOf(facets);
  if (categories.length === 0) return null;

  const grpSel = (dimKey, id) => selectedGroups.includes(keyOf(dimKey, id));
  const codeSel = (dimKey, code) => (selected[dimKey] || []).includes(code);

  const renderSole = (dimKey, group, c) => {
    const on = { codeOn: codeSel(dimKey, c.code), groupOn: grpSel(dimKey, group.id) };
    const checked = on.codeOn || on.groupOn;
    return (
      <div key={group.id} className="facet-group">
        <InfoTip text={c.definition} focusable={false} block>
          <label className={`filter-option facet-code ${c.count === 0 && !checked ? 'is-zero' : ''}`}>
            <input type="checkbox" checked={checked} disabled={c.count === 0 && !checked}
              onChange={(e) => {
                const change = soleTermChange(e.target.checked, on);
                if (change.clearGroup) onToggleGroup(dimKey, group.id, false);
                if (change.code !== null) onToggle(dimKey, c.code, change.code);
              }} />
            <span className="filter-label">
              <span>{c.label}</span>
              <span className="filter-count">({c.count})</span>
            </span>
          </label>
        </InfoTip>
      </div>
    );
  };

  // `dimKey` is the filter key the ticks are stored under.
  const renderGroup = (dimKey, group) => {
    const sole = soleTerm(group);
    if (sole) return renderSole(dimKey, group, sole);
    const grpOn = grpSel(dimKey, group.id);
    const grpZero = group.count === 0 && !grpOn;
    return (
      <div key={group.id} className="facet-group">
        <label className={`filter-option facet-grouprow ${grpZero ? 'is-zero' : ''}`}>
          <input type="checkbox" checked={grpOn} disabled={grpZero}
            onChange={(e) => onToggleGroup(dimKey, group.id, e.target.checked)} />
          <span className="filter-label">
            <span className="facet-group-label">{group.label}</span>
            <span className="filter-count">({group.count})</span>
          </span>
        </label>

        <div className="facet-rail">
          {group.codes.map((c) => {
            const cChecked = codeSel(dimKey, c.code) || grpOn; // its group covers it
            const cZero = c.count === 0 && !cChecked;
            return (
              <InfoTip key={c.code} text={c.definition} focusable={false} block>
                <label className={`filter-option facet-code ${cZero ? 'is-zero' : ''}`}>
                  <input type="checkbox" checked={cChecked} disabled={grpOn || cZero}
                    onChange={(e) => onToggle(dimKey, c.code, e.target.checked)} />
                  <span className="filter-label">
                    <span>{c.label}</span>
                    <span className="filter-count">({c.count})</span>
                  </span>
                </label>
              </InfoTip>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="theme-facet-tree">
      <div className="filter-options">
        {categories.map((cat) => (
          <FilterSection
            key={cat.key}
            title={`${cat.label} (${cat.count})`}
            hint={cat.description}
          >
            {cat.groups.map((group) => renderGroup(cat.filterKey, group))}
          </FilterSection>
        ))}
      </div>
    </div>
  );
}

export default ThemeFacetTree;
