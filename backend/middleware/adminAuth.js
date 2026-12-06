const crypto = require('crypto');

// Admin authentication: a constant-time password check and a stateless signed session cookie.
// Stateless on purpose: the dev server restarts on every code save, and an in-memory session store
// would log the curator out each time. Nothing here logs, returns or stores the password or the secret.

const COOKIE = 'vp_admin';
const DENIED = { error: 'Admin authentication required' };

const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest();
const hmacHex = (secret, text) => crypto.createHmac('sha256', secret).update(text).digest('hex');

// Cookie header -> value of one cookie (no cookie-parser dependency).
function readCookie(header, name) {
  if (typeof header !== 'string') return undefined;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return undefined;
}

function createAdminAuth({ password, secret, ttlMs = 12 * 3600 * 1000, now = Date.now, loginLimiter } = {}) {
  let key = secret;
  if (!key) {
    // Works for the life of this process; every restart logs the curator out.
    key = crypto.randomBytes(32).toString('hex');
    console.warn('ADMIN_SESSION_SECRET is not set: admin sessions will end when the server restarts.');
  }

  const passwordHash = typeof password === 'string' && password.length > 0 ? sha256(password) : null;

  function verifyPassword(given) {
    if (!passwordHash || typeof given !== 'string' || given.length === 0) return false;
    return crypto.timingSafeEqual(sha256(given), passwordHash);
  }

  function issueToken() {
    const expiry = String(now() + ttlMs);
    return `${expiry}.${hmacHex(key, expiry)}`;
  }

  function readToken(token) {
    if (typeof token !== 'string') return false;
    const dot = token.indexOf('.');
    if (dot < 1) return false;
    const expiry = token.slice(0, dot);
    const sig = token.slice(dot + 1);
    if (!/^[0-9]+$/.test(expiry) || !/^[0-9a-f]{64}$/.test(sig)) return false;
    const expected = Buffer.from(hmacHex(key, expiry), 'hex');
    if (!crypto.timingSafeEqual(Buffer.from(sig, 'hex'), expected)) return false;
    return Number(expiry) > now();
  }

  const cookieAttrs = (maxAgeSec) =>
    `HttpOnly; SameSite=Strict; Path=/api; Max-Age=${maxAgeSec}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;

  // A valid session cookie, or the X-Admin-Password header (curl, scripts, tests). Never the query or body.
  function requireAdmin(req, res, next) {
    const headers = req.headers || {};
    if (readToken(readCookie(headers.cookie, COOKIE)) || verifyPassword(headers['x-admin-password'])) return next();
    return res.status(401).json(DENIED);
  }

  function doLogin(req, res) {
    const given = req.body && req.body.password;
    if (!verifyPassword(given)) return res.status(401).json(DENIED);
    res.setHeader('Set-Cookie', `${COOKIE}=${issueToken()}; ${cookieAttrs(Math.floor(ttlMs / 1000))}`);
    return res.json({ ok: true });
  }

  // The limiter (if any) counts failed attempts per IP; a blocked IP never reaches the password check.
  function login(req, res) {
    if (!loginLimiter) return doLogin(req, res);
    return loginLimiter(req, res, () => doLogin(req, res));
  }

  function logout(req, res) {
    res.setHeader('Set-Cookie', `${COOKIE}=; ${cookieAttrs(0)}`);
    return res.json({ ok: true });
  }

  function session(req, res) {
    if (readToken(readCookie((req.headers || {}).cookie, COOKIE))) return res.json({ authed: true });
    return res.status(401).json(DENIED);
  }

  return { verifyPassword, issueToken, readToken, requireAdmin, login, logout, session };
}

module.exports = { createAdminAuth };
