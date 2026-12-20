import { useEffect, useState } from 'react';
import { fetchWorld } from '../../../api/worldService';
import { buildIndex } from './worldModel.js';

// One fetch of the World payload, cached for the page session (5 minutes) so coming Back from a song is instant.
// A failed fetch is not cached, so the next visit retries.
const TTL_MS = 5 * 60 * 1000;
let settled = null; // { data, idx, at }
let pending = null;

const fresh = () => settled && Date.now() - settled.at < TTL_MS;

function load() {
  if (pending) return pending;
  pending = fetchWorld()
    .then(data => { settled = { data, idx: buildIndex(data), at: Date.now() }; return settled; })
    .finally(() => { pending = null; });
  return pending;
}

const ready = s => ({ status: 'ready', data: s.data, idx: s.idx });

export default function useWorldData() {
  const [state, setState] = useState(() => (fresh() ? ready(settled) : { status: 'loading', data: null, idx: null }));
  useEffect(() => {
    if (fresh()) return undefined;
    let live = true;
    load()
      .then(s => { if (live) setState(ready(s)); })
      .catch(() => { if (live) setState({ status: 'error', data: null, idx: null }); });
    return () => { live = false; };
  }, []);
  return state;
}
