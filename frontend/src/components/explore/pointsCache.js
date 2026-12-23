const TTL_MS = 5 * 60 * 1000;

// Module-level cache of the map's one payload (161 KB), like the Data, Words and World pages: a visitor who opens a song
// and comes back to the map does not fetch it again. A request already in flight is shared and an error is not kept.
// Relative URL so it goes through the Vite proxy; never hardcode localhost:5000.
let cached = null; // { data, at }
let inflight = null;

const isFresh = () => cached !== null && Date.now() - cached.at < TTL_MS;

export function loadPoints() {
  if (isFresh()) return Promise.resolve(cached.data);
  if (!inflight) {
    inflight = fetch('/api/analysis/explore/points')
      .then(r => (r.ok ? r.json() : Promise.reject(new Error('Failed to load the map'))))
      .then(data => { cached = { data, at: Date.now() }; return data; })
      .finally(() => { inflight = null; });
  }
  return inflight;
}

// For tests: forget everything.
export function clearPointsCache() {
  cached = null;
  inflight = null;
}
