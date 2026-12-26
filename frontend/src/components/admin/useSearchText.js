import { useEffect, useRef, useState } from 'react';

// A rail's search box, whose value lives in the address bar. The box holds local state and writes it to the address after
// a pause, so a router transition cannot reset it mid-typing. `resetKey` (the queue) puts the box back to the address.
export default function useSearchText(value, onCommit, resetKey) {
  const [text, setText] = useState(value);
  const committed = useRef(value); // the last value this box wrote to (or read from) the address; another is an outside change
  useEffect(() => {
    if (value !== committed.current) { committed.current = value; setText(value); }
  }, [value]);
  useEffect(() => { committed.current = value; setText(value); }, [resetKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (text === committed.current) return undefined;
    const t = setTimeout(() => { committed.current = text; onCommit(text); }, 250);
    return () => clearTimeout(t);
  }, [text, onCommit]);
  return [text, setText];
}
