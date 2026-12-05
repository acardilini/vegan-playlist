// True only for an absolute http: or https: URL. Links come from the database (curator- or import-supplied), so a
// javascript:, data: or file: value must never become an href. Same contract as backend/utils/safeUrl.js.
export function isSafeHttpUrl(s) {
  if (typeof s !== 'string' || s.length === 0) return false;
  let u;
  try { u = new URL(s); } catch { return false; }
  return u.protocol === 'http:' || u.protocol === 'https:';
}
