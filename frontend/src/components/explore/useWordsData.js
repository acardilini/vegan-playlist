import { useEffect, useState } from 'react';
import { buildIndex } from '../../utils/wordsModel';

// One fetch of the whole Words payload, cached for the page session (5 minutes) so coming Back from a song page
// is instant and does not flash a loading state. A failed fetch is not cached, so the next mount retries.
const TTL_MS = 5 * 60 * 1000;
let settled = null; // { data, index, at }
let pending = null;

const fresh = () => settled && Date.now() - settled.at < TTL_MS;

function fetchWords() {
  if (pending) return pending;
  pending = fetch('/api/analytics/words')
    .then(r => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then(data => {
      settled = { data, index: buildIndex(data), at: Date.now() };
      return settled;
    })
    .finally(() => { pending = null; });
  return pending;
}

const ready = (s) => ({ status: 'ready', data: s.data, index: s.index });

export default function useWordsData() {
  const [state, setState] = useState(() => (fresh() ? ready(settled) : { status: 'loading', data: null, index: null }));
  useEffect(() => {
    if (fresh()) return undefined;
    let live = true;
    fetchWords()
      .then(s => { if (live) setState(ready(s)); })
      .catch(() => { if (live) setState({ status: 'error', data: null, index: null }); });
    return () => { live = false; };
  }, []);
  return state;
}
