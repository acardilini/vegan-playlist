import { Fragment } from 'react';

// The selected words as removable chips with a Clear action; used by the closed dock and by the drawer head.
function WordsSelectionChips({ selected, onToggleWord, onClear }) {
  return (
    <>
      {selected.map((w, i) => (
        <Fragment key={w}>
          {i > 0 && <span className="ew-plus" aria-hidden="true">+</span>}
          <button type="button" className="ew-chip" onClick={() => onToggleWord(w)} aria-label={`Remove ${w}`}>
            <span>{w}</span>
            <span className="ew-chip-x" aria-hidden="true">×</span>
          </button>
        </Fragment>
      ))}
      {selected.length > 0 && (
        <button type="button" className="ew-action" onClick={onClear}>Clear</button>
      )}
    </>
  );
}

export default WordsSelectionChips;
