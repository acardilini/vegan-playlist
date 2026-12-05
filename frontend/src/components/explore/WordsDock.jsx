import WordsSelectionChips from './WordsSelectionChips';

// The closed-drawer pill, bottom right: the selected words, Clear and the "‹ Songs N" opener, in one place.
// While the drawer is open it is hidden and inert (not tabbable).
function WordsDock({ selected, count, hidden, onToggleWord, onClear, onOpen, toggleRef }) {
  return (
    <div className={`ew-dock${hidden ? ' is-hidden' : ''}`} inert={hidden}>
      <div className="ew-dock-chips">
        <WordsSelectionChips selected={selected} onToggleWord={onToggleWord} onClear={onClear} />
      </div>
      <button type="button" className="ew-drawer-open" ref={toggleRef} aria-expanded={!hidden} aria-controls="ew-drawer" onClick={onOpen}>
        <span>‹ Songs</span>
        <span className="ew-mono">{count}</span>
      </button>
    </div>
  );
}

export default WordsDock;
