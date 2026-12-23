// The Content-Security-Policy for the public site. Explicit on purpose: helmet's default policy blocks what the
// site loads (Google Fonts, album art, the YouTube embed). Plain objects with helmet's directive names, so a test
// can compare them exactly; app.js hands one to helmet with useDefaults: false.
//
// Hosts are found by reading the frontend and, for album art, the catalogue itself (albums.images of live songs,
// queried 2026-12-23): i.scdn.co 1332 songs, f4.bcbits.com 13, yt3.googleusercontent.com 1, encrypted-tbn0.gstatic.com 1.
// A song whose art comes from a NEW host shows a broken image until the host is added to img-src below.
// img.youtube.com is used by the admin's video search thumbnails; the public site does not need it but the spec allows it.
// `upgrade-insecure-requests` is deliberately NOT set: it would break http://localhost.

const TURNSTILE = 'https://challenges.cloudflare.com'; // the Suggest form's bot check (script, its frame, its requests)

// suggestions: true only when the public suggestion form is on; Turnstile is not allowed anywhere otherwise.
function buildDirectives({ suggestions = false } = {}) {
  const turnstile = suggestions ? [TURNSTILE] : [];
  return {
    'default-src': ["'self'"],
    'script-src': ["'self'", ...turnstile],
    'style-src': ["'self'", 'https://fonts.googleapis.com', "'unsafe-inline'"], // React style={{}} attributes; scripts stay locked down
    'font-src': ['https://fonts.gstatic.com'],
    'img-src': [
      "'self'", 'data:', 'https://i.scdn.co', 'https://img.youtube.com',
      'https://*.bcbits.com', 'https://yt3.googleusercontent.com', 'https://encrypted-tbn0.gstatic.com',
    ],
    'frame-src': ['https://www.youtube.com', ...turnstile],
    'connect-src': ["'self'", ...turnstile],
    'base-uri': ["'self'"],
    'object-src': ["'none'"],
    'frame-ancestors': ["'self'"],
    'form-action': ["'self'"],
  };
}

module.exports = { buildDirectives, directives: buildDirectives() };
