// Shared fetch helper for the admin UI.
// Uses relative /api URLs (the Vite dev proxy forwards them to the backend). The admin signs in through
// the server, which sets an HttpOnly session cookie: no password is kept or sent from this code, and none
// exists in the built bundle. A 401 from any admin call tells the layout to show the login form again.

export function adminFetch(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return fetch(path, {
    method,
    headers,
    credentials: 'same-origin',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  }).then((res) => {
    if (res.status === 401) window.dispatchEvent(new Event('admin-unauthorized'));
    return res;
  });
}

// True when the password was accepted (the server has then set the session cookie).
export async function adminLogin(password) {
  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ password }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function adminLogout() {
  try {
    await fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' });
  } catch {
    // the cookie simply stays until it expires; the screen still returns to the login form
  }
}

// True when a valid session cookie is already present (so a page reload keeps the login).
export async function adminSession() {
  try {
    const res = await fetch('/api/admin/session', { credentials: 'same-origin' });
    return res.ok;
  } catch {
    return false;
  }
}
