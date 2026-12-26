import { useEffect, useRef, useState } from 'react';

// A search box whose value lives in the address bar (the admin lists, the song map). The box holds local state and writes
// it to the address after a pause: the address updates a moment late, and a box reading its value from there loses
// letters and jumps the cursor to the end. `resetKey` (a list's queue) puts the box back to the address.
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
