import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { finderHits } from './worldModel';
import ClearableField from '../../ClearableField';

// Find a country, artist or song. A combobox: type, arrows move through the hits, Enter picks, Escape closes. "/" opens
// it from anywhere on the page that is not a text field.
function WorldFinder({ data, idx, onPick }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const wrapRef = useRef(null);
  const listId = useId();
  const hits = useMemo(() => finderHits(query, data, idx), [query, data, idx]);

  useEffect(() => {
    const onKey = (e) => {
      const el = document.activeElement;
      const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
      if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); setOpen(true); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const close = () => { setOpen(false); setQuery(''); setActive(0); };
  const pick = (hit) => { close(); onPick(hit); };
  const onKeyDown = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (!hits.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => (a + 1) % hits.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => (a - 1 + hits.length) % hits.length); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(hits[Math.min(active, hits.length - 1)]); }
  };

  return (
    <div className="world-finder" ref={wrapRef}>
      {!open ? (
        <button type="button" className="data-table-toggle" onClick={() => setOpen(true)} aria-keyshortcuts="/">Find</button>
      ) : (
        <>
          <label className="world-visually-hidden" htmlFor={`${listId}-in`}>Find a country, artist or song</label>
          <ClearableField value={query} onClear={() => { setQuery(''); setActive(0); }}>
            <input
              id={`${listId}-in`}
              ref={inputRef}
              className="world-finder-input"
              type="text"
              role="combobox"
              aria-expanded={hits.length > 0}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={hits.length ? `${listId}-${Math.min(active, hits.length - 1)}` : undefined}
              placeholder="Find a country, artist or song"
              autoComplete="off"
              value={query}
              onChange={e => { setQuery(e.target.value); setActive(0); }}
              onKeyDown={onKeyDown}
            />
          </ClearableField>
          <ul id={listId} className="world-finder-list" role="listbox" aria-label="Matches">
            {hits.map((h, i) => (
              <li
                key={`${h.kind}-${h.id}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === Math.min(active, hits.length - 1)}
                className={i === Math.min(active, hits.length - 1) ? 'is-active' : ''}
                onMouseDown={e => { e.preventDefault(); pick(h); }}
              >
                <span>{h.title}</span>
                <span className="world-finder-sub">{h.kind === 'country' ? 'Country' : h.kind === 'artist' ? `Artist · ${h.sub}` : `Song · ${h.sub}`}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export default WorldFinder;
