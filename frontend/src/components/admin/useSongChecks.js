import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './bandCheckApi';

// One artist's "Check songs" answers, by page address. Held by the artist page, so a tab switch keeps them and leaving
// the artist drops them. `last` is the page the song list's marks are for.
function useSongChecks(artistId) {
  const [checks, setChecks] = useState(() => new Map());
  const [last, setLast] = useState(null);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const run = useCallback(async (url) => {
    const put = (change) => { if (mounted.current) setChecks((m) => new Map(m).set(url, { ...m.get(url), ...change })); };
    put({ busy: true, error: false });
    try {
      const result = await api(`/api/admin/artists/${artistId}/check-songs`, { method: 'POST', body: { url } });
      put({ busy: false, result });
      if (mounted.current) setLast(url);
    } catch { put({ busy: false, result: null, error: true }); }
  }, [artistId]);
  return { checks, last, run };
}

export default useSongChecks;
