// Curator overrides for a few registered strings (backend/data/site_text_keys.json, table site_text). The text written in
// the code is always the fallback, so a page can never be blank: no override, a failed request, a blank or non-string
// value, or an inherited key such as "constructor" all give the fallback. Override text is shown as plain text.
export function pick(texts, key, fallback) {
  if (!texts || typeof texts !== 'object' || !Object.prototype.hasOwnProperty.call(texts, key)) return fallback;
  const v = texts[key];
  return typeof v === 'string' && v.trim() ? v : fallback;
}
