import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { adminFetch, adminLogin, adminLogout, adminSession } from '../../api/adminApi';

const AREAS = [
  ['/admin', 'Dashboard', true],       // index route → end match
  ['/admin/songs', 'Songs', false],
  ['/admin/artists', 'Artists', false],
  ['/admin/leads', 'Leads', false],
  ['/admin/crosscheck', 'Playlist cross-check', false],
  ['/admin/playlists', 'Playlists', false],
  ['/admin/data-quality', 'Data quality', false],
  ['/admin/text', 'Site text', false],
];

function AdminLayout() {
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true); // asking the server whether a session cookie is already valid
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [leadCount, setLeadCount] = useState(0); // leads still to look into, shown on the Leads tab

  // Fetched once after login, and again whenever the Leads area changes a lead.
  useEffect(() => {
    if (!authed) return undefined;
    const refresh = () => adminFetch('/api/admin/leads?status=new')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d && d.counts) setLeadCount(d.counts.new); })
      .catch(() => {});
    refresh();
    window.addEventListener('leads-changed', refresh);
    return () => window.removeEventListener('leads-changed', refresh);
  }, [authed]);

  // A reload keeps the login while the server's session cookie is still valid.
  useEffect(() => {
    let live = true;
    adminSession().then((ok) => { if (live) { setAuthed(ok); setChecking(false); } });
    return () => { live = false; };
  }, []);

  // Any 401 from an admin call (an expired session, a restarted server with a new secret) returns to the form.
  useEffect(() => {
    const ended = () => { setAuthed(false); setPw(''); setError('Your session ended. Log in again.'); };
    window.addEventListener('admin-unauthorized', ended);
    return () => window.removeEventListener('admin-unauthorized', ended);
  }, []);

  const login = async (e) => {
    e.preventDefault();
    setBusy(true);
    const result = await adminLogin(pw);
    setBusy(false);
    setPw('');
    if (result === 'ok') { setAuthed(true); setError(''); }
    else if (result === 'limited') setError('Too many failed attempts. Wait 15 minutes and try again.');
    else if (result === 'error') setError('Could not reach the server. Is the backend running?');
    else setError('Invalid admin password');
  };

  const logout = async () => {
    await adminLogout();
    setAuthed(false);
    setError('');
  };

  if (checking) return <div className="admin-login"><p className="admin-stub">Checking sign-in...</p></div>;

  if (!authed) {
    return (
      <div className="admin-login">
        <h2>Admin access</h2>
        <p className="admin-stub">Enter the admin password to continue.</p>
        {error && <div className="admin-message error">{error}</div>}
        <form onSubmit={login}>
          <input className="input" type="password" placeholder="Admin password"
            value={pw} onChange={(e) => setPw(e.target.value)} required
            style={{ width: '100%', marginBottom: 'var(--space-3)' }} />
          <button className="btn btn-primary" type="submit" disabled={busy} style={{ width: '100%' }}>Log in</button>
        </form>
      </div>
    );
  }

  return (
    <div className="admin-shell">
      <nav className="admin-topbar">
        <div className="admin-brand">Admin</div>
        {AREAS.map(([to, label, end]) => (
          <NavLink key={to} to={to} end={end} className="admin-area-link">{to === '/admin/leads' && leadCount > 0 ? `${label} (${leadCount})` : label}</NavLink>
        ))}
        <button className="admin-logout" onClick={logout}>Log out</button>
      </nav>
      <main className="admin-main" id="main-content" tabIndex={-1}><Outlet /></main>
    </div>
  );
}

export default AdminLayout;
