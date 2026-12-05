const { isSafeHttpUrl } = require('./safeUrl');

// Field name -> { max length, required, url }. The caps are the curator-approved limits (security design, Part A).
const FIELDS = {
  song_title: { max: 200, required: true },
  artist_name: { max: 200, required: true },
  album_name: { max: 200 },
  youtube_url: { max: 300, url: true },
  lyrics_excerpt: { max: 500 },
  submission_reason: { max: 2000 },
  submitter_name: { max: 100 },
  submitter_email: { max: 254 },
};

// Validates and normalises a public song suggestion. Returns { ok: true, value } with trimmed strings (blank optional
// fields become null) and release_year as an integer or null, or { ok: false, error } with a message safe to show.
function validateSubmission(body) {
  const b = body && typeof body === 'object' ? body : {};
  const value = {};
  for (const [key, rule] of Object.entries(FIELDS)) {
    const raw = b[key];
    if (raw === undefined || raw === null) {
      if (rule.required) return { ok: false, error: 'Song title and artist name are required' };
      value[key] = null;
      continue;
    }
    if (typeof raw !== 'string') return { ok: false, error: `${key.replace(/_/g, ' ')} must be text` };
    const t = raw.trim();
    if (!t) {
      if (rule.required) return { ok: false, error: 'Song title and artist name are required' };
      value[key] = null;
      continue;
    }
    if (t.length > rule.max) return { ok: false, error: `${key.replace(/_/g, ' ')} is too long (at most ${rule.max} characters)` };
    if (rule.url && !isSafeHttpUrl(t)) return { ok: false, error: 'The video link must start with http:// or https://' };
    value[key] = t;
  }
  const y = b.release_year;
  if (y === undefined || y === null || (typeof y === 'string' && y.trim() === '')) {
    value.release_year = null;
  } else {
    const n = typeof y === 'number' ? y : (typeof y === 'string' && /^[0-9]{1,4}$/.test(y.trim()) ? Number(y.trim()) : NaN);
    if (!Number.isInteger(n) || n < 1000 || n > 2100) return { ok: false, error: 'Release year must be a four-digit year' };
    value.release_year = n;
  }
  return { ok: true, value };
}

module.exports = { validateSubmission };
