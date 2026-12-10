import { useEffect, useState } from 'react';

const TTL_MS = 5 * 60 * 1000;

// Module-level cache: the landing, a lens and Arguments are different routes but ONE fetch of the whole Data payload;
// every tab, filter and chart works from it client-side. A request already in flight is shared, and an error is not kept.
let cached = null; // { data, at }
let inflight = null;

const isFresh = () => cached !== null && Date.now() - cached.at < TTL_MS;

export function loadDataset() {
  if (isFresh()) return Promise.resolve(cached.data);
  if (!inflight) {
    inflight = fetch('/api/analytics/dataset')
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(data => { cached = { data, at: Date.now() }; return data; })
      .finally(() => { inflight = null; });
  }
  return inflight;
}

// For tests: forget everything.
export function clearDatasetCache() {
  cached = null;
  inflight = null;
}

export default function useDataset() {
  const [state, setState] = useState(() => (isFresh() ? { status: 'ready', data: cached.data } : { status: 'loading', data: null }));
  // Always ask loadDataset (it answers from the cache when fresh), so a hook that started as `loading` cannot stay stuck
  // when the cache filled between its first render and this effect.
  useEffect(() => {
    let live = true;
    loadDataset()
      .then(data => { if (live) setState({ status: 'ready', data }); })
      .catch(() => { if (live) setState({ status: 'error', data: null }); });
    return () => { live = false; };
  }, []);
  return state;
}
