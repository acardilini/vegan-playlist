import { useRef } from 'react';

// A search box with a ✕ that empties it. Wrap the input:
//   <ClearableField value={q} onClear={() => setQ('')}><input value={q} … /></ClearableField>
// The ✕ is there only while the box holds text, and leaves the cursor in the box, ready to type again.
function ClearableField({ value, onClear, label = 'Clear search', children }) {
  const wrap = useRef(null);
  const clear = () => {
    onClear();
    wrap.current.querySelector('input').focus();
  };
  return (
    <span ref={wrap} className={value ? 'clearable has-value' : 'clearable'}>
      {children}
      {value ? (
        // Holding off mousedown keeps the cursor in the box, so a phone keyboard does not close and reopen.
        <button type="button" className="clearable-x" aria-label={label} onMouseDown={(e) => e.preventDefault()} onClick={clear}>
          <span aria-hidden="true">✕</span>
        </button>
      ) : null}
    </span>
  );
}

export default ClearableField;
