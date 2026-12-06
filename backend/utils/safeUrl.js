// True only for a string that parses as an absolute http: or https: URL (never javascript:, data:, file: ...).
function isSafeHttpUrl(s) {
  if (typeof s !== 'string' || s.length === 0) return false;
  let u;
  try { u = new URL(s); } catch { return false; }
  return u.protocol === 'http:' || u.protocol === 'https:';
}

module.exports = { isSafeHttpUrl };
