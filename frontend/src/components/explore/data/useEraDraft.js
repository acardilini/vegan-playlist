import { useCallback, useEffect, useRef, useState } from 'react';
import { resolveDraft, startDraft } from './eraDraftModel';

// The selected era as the user sees it: the URL value, or a hovered era shown at once and written to the URL only
// after `ms` of calm (fast hovering would otherwise replace the URL on every column; Safari throttles that).
// preview(i): show i now, commit later. flush(): commit a pending preview now. set(i): commit at once (a deliberate
// change, such as the range input). A URL change from elsewhere wins over a stale preview, including a return to the
// value the URL held before a committed preview (eraDraftModel.resolveDraft). On unmount the timer is
// only cleared: committing then would write this lens's params onto whatever page the user went to.
export default function useEraDraft(urlEra, commit, ms = 300) {
  const [draft, setDraft] = useState(null); // { era, from: the URL era when the preview started }
  const timer = useRef(0);
  const pending = useRef(null);
  const commitRef = useRef(commit);

  useEffect(() => { commitRef.current = commit; });
  useEffect(() => () => clearTimeout(timer.current), []);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = 0;
    if (pending.current === null) return;
    const value = pending.current;
    pending.current = null;
    commitRef.current(value);
  }, []);

  // The pending preview, handed to the caller to write in its OWN URL update (two setSearchParams calls in one tick
  // would each start from the same render's params, so the second would undo the first). Clears the timer.
  const take = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = 0;
    const value = pending.current;
    pending.current = null;
    return value;
  }, []);

  const preview = useCallback((i) => {
    setDraft(d => startDraft(d, i, urlEra));
    pending.current = i;
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, ms);
  }, [urlEra, ms, flush]);

  const set = useCallback((i) => {
    clearTimeout(timer.current);
    timer.current = 0;
    pending.current = null;
    setDraft(null);
    commitRef.current(i);
  }, []);

  // Settle or drop the draft as the URL moves (React's "adjust state while rendering" pattern; it re-renders at once
  // and stops because resolveDraft returns the same object once nothing changes).
  const resolved = resolveDraft(draft, urlEra);
  if (resolved.draft !== draft) setDraft(resolved.draft);
  return { era: resolved.era, preview, flush, take, set };
}
