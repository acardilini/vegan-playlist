import { useCallback, useEffect, useState } from 'react';
import { loadPoints } from './pointsCache';

// One request serves the whole page, and the answer is kept for five minutes (see pointsCache.js).
export function useExplorePoints() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await loadPoints());
    } catch (e) {
      setError(e.message || 'Failed to load the map');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return { data, loading, error, reload: load };
}
