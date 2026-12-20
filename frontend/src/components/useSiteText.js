import { useEffect, useState } from 'react';
import { pick } from '../utils/siteText';

let cached = null; // one request per page load, shared by every component that reads site text

function load() {
  if (!cached) {
    cached = fetch('/api/content/text')
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => (body && body.texts && typeof body.texts === 'object' ? body.texts : {}))
      .catch(() => ({}));
  }
  return cached;
}

// Returns text(key, fallback): the curator's override for a registered key if there is one, else the fallback written in the
// code. It answers with the fallback straight away and swaps in an override once the request is back, so the text is never
// blank and a failed request changes nothing.
export default function useSiteText() {
  const [texts, setTexts] = useState(null);
  useEffect(() => {
    let live = true;
    load().then((v) => { if (live) setTexts(v); });
    return () => { live = false; };
  }, []);
  return (key, fallback) => pick(texts, key, fallback);
}
