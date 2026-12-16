import { useEffect, useState } from 'react';
import { suggestionsEnabled } from '../utils/suggestForm';

let cached = null; // one request per page load, shared by the nav, the correction links and the Suggest page

function load() {
  if (!cached) {
    cached = fetch('/api/suggestions/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => (suggestionsEnabled(body) ? { enabled: true, siteKey: body.siteKey } : { enabled: false, siteKey: '' }))
      .catch(() => ({ enabled: false, siteKey: '' }));
  }
  return cached;
}

// null while loading, then { enabled, siteKey }. A failed request means closed.
export default function useSuggestionsStatus() {
  const [status, setStatus] = useState(null);
  useEffect(() => {
    let live = true;
    load().then((v) => { if (live) setStatus(v); });
    return () => { live = false; };
  }, []);
  return status;
}
