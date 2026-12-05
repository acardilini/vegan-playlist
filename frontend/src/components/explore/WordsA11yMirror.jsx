import { useEffect, useMemo, useRef, useState } from 'react';

const label = (word, n, hasSelection) => `${word}, ${n} ${n === 1 ? 'song' : 'songs'}${hasSelection ? ' match' : ''}`;

// The canvas is a picture; this is the same cloud as real controls, visually hidden: a heading per island and a
// list of toggle buttons, one tab stop per island (roving tabindex), arrows to move inside it.
function WordsA11yMirror({ types, words, selected, counts, onToggleWord, onFocusWord }) {
  const hasSelection = selected.length > 0;
  const islands = useMemo(() => types.map((t) => ({
    ...t,
    words: words
      .filter(w => w.type === t.key && (counts.get(w.w) || 0) > 0)
      .sort((a, b) => (counts.get(b.w) - counts.get(a.w)) || a.w.localeCompare(b.w)),
  })).filter(i => i.words.length > 0), [types, words, counts]);

  // the word that holds each island's single tab stop
  const [stops, setStops] = useState({});
  const buttons = useRef(new Map());
  const wantFocus = useRef(null); // island index to recover to if a keyboard toggle makes the focused word vanish

  const stopFor = (island) => (island.words.some(w => w.w === stops[island.key]) ? stops[island.key] : island.words[0].w);

  useEffect(() => {
    if (wantFocus.current == null) return;
    const from = wantFocus.current;
    wantFocus.current = null;
    const root = buttons.current;
    if (document.activeElement && [...root.values()].includes(document.activeElement)) return;
    // focus was lost with the removed button: first remaining word of this island, else the next island that has one
    const order = [...islands.slice(from), ...islands.slice(0, from)];
    const target = order.length ? root.get(stopFor(order[0])) : null;
    if (target) target.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [islands]);

  const onKeyDown = (e, island, i) => {
    const list = island.words;
    let next = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % list.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + list.length) % list.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = list.length - 1;
    if (next != null) {
      e.preventDefault();
      buttons.current.get(list[next].w)?.focus();
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      wantFocus.current = islands.indexOf(island);
      onToggleWord(list[i].w);
    }
  };

  return (
    <div className="visually-hidden" role="group" aria-label="Words, grouped by theme. Press a word to narrow the songs.">
      {islands.map((island) => {
        const stop = stopFor(island);
        return (
          <section key={island.key} aria-labelledby={`ew-island-${island.key}`}>
            <h3 id={`ew-island-${island.key}`}>{island.label}</h3>
            <ul>
              {island.words.map((w, i) => (
                <li key={w.w}>
                  <button
                    type="button"
                    ref={(el) => { if (el) buttons.current.set(w.w, el); else buttons.current.delete(w.w); }}
                    aria-pressed={selected.includes(w.w)}
                    tabIndex={w.w === stop ? 0 : -1}
                    onFocus={() => { setStops(s => (s[island.key] === w.w ? s : { ...s, [island.key]: w.w })); onFocusWord(w.w); }}
                    onBlur={() => onFocusWord(null)}
                    onKeyDown={(e) => onKeyDown(e, island, i)}
                    onClick={(e) => { if (e.detail === 0) return; onToggleWord(w.w); }}
                  >
                    {label(w.w, counts.get(w.w) || 0, hasSelection)}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export default WordsA11yMirror;
