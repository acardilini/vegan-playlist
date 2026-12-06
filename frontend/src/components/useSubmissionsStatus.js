import { useEffect, useState } from 'react';
import { submissionsEnabled } from '../utils/submissionsStatus';

let cached = null; // one request per page load, shared by the nav and the Submit page

function load() {
  if (!cached) {
    cached = fetch('/api/submissions/status')
      .then((r) => (r.ok ? r.json() : null))
      .then(submissionsEnabled)
      .catch(() => false);
  }
  return cached;
}

// null while loading, then true or false.
export default function useSubmissionsStatus() {
  const [enabled, setEnabled] = useState(null);
  useEffect(() => {
    let live = true;
    load().then((v) => { if (live) setEnabled(v); });
    return () => { live = false; };
  }, []);
  return enabled;
}
