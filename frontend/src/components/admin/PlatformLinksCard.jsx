import { useEffect, useRef, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { adminFetch } from '../../api/adminApi';

const POLL_MS = 2000;

// Dashboard card for the platform-links run (Deezer by ISRC, Apple Music by search). Click-only: Find links starts a
// paced server-side run (it is slow on purpose: Apple allows about 20 searches a minute), this card polls it, and the
// links Apple proposes wait in the Check links rail for the curator to confirm.
function PlatformLinksCard() {
  const [counts, setCounts] = useState(null);
  const [run, setRun] = useState(null);      // { state, total, done, found, skipped } while or after a run started here
  const [msg, setMsg] = useState('');
  const [asking, setAsking] = useState(false);   // the inline "Confirm N links?" step
  const [confirming, setConfirming] = useState(false);
  const timer = useRef(null);

  const loadCounts = useCallback(() => (
    adminFetch('/api/admin/platform-links/counts')
      .then(r => (r.ok ? r.json() : Promise.reject(new Error('counts failed'))))
      .then(setCounts)
      .catch(() => setCounts(null))
  ), []);
  useEffect(() => { loadCounts(); return () => clearInterval(timer.current); }, [loadCounts]);

  const poll = useCallback((runId) => {
    clearInterval(timer.current);
    timer.current = setInterval(async () => {
      try {
        const r = await adminFetch(`/api/admin/platform-links/runs/${runId}`);
        if (!r.ok) throw new Error('poll failed');
        const d = await r.json();
        setRun(d);
        if (d.state !== 'running') { clearInterval(timer.current); loadCounts(); }
      } catch { clearInterval(timer.current); setMsg('Lost track of the run. It may still be going on the server.'); }
    }, POLL_MS);
  }, [loadCounts]);

  const start = async () => {
    setMsg('');
    try {
      const r = await adminFetch('/api/admin/platform-links/run', { method: 'POST', body: {} });
      const d = await r.json().catch(() => ({}));
      if (r.status === 409) return setMsg('A run is already going on the server.');
      if (!r.ok || !d.runId) return setMsg(d.message || 'Could not start the run.');
      setRun({ state: 'running', total: 0, done: 0, found: { deezer: 0, apple_proposed: 0 }, skipped: 0 });
      poll(d.runId);
    } catch { setMsg('Could not start the run.'); }
  };

  const confirmExact = async () => {
    setConfirming(true);
    setMsg('');
    try {
      const r = await adminFetch('/api/admin/platform-links/confirm-exact', { method: 'POST', body: {} });
      if (!r.ok) throw new Error('confirm failed');
      const d = await r.json();
      setMsg(`Confirmed ${d.confirmed} ${d.confirmed === 1 ? 'link' : 'links'}.${d.left ? ` ${d.left} still need a look in Check links.` : ''}`);
      setAsking(false);
      await loadCounts();
    } catch { setMsg('Could not confirm the links. Nothing may have changed; reload to check.'); }
    finally { setConfirming(false); }
  };

  const running = run && run.state === 'running';
  const exact = counts ? counts.exactProposed || 0 : 0;
  const c = counts && counts.confirmed;
  return (
    <div className="platform-links-card dash-platform">
      <span className="dash-platform-title">Platform links</span>
      <span>{c ? `On the song page now: Deezer ${c.deezer} · Apple Music ${c.apple_music} · Tidal ${c.tidal}` : '·'}</span>
      <span>
        {counts && counts.proposed > 0
          ? <Link to="/admin/songs?queue=check-links">{counts.proposed} Apple Music links to check</Link>
          : 'No links waiting for you.'}
      </span>
      <button type="button" className="btn btn-secondary btn-sm" disabled={running} onClick={start}
        title="Slow on purpose: Apple allows about 20 searches a minute, so leave the server running.">
        {running ? 'Looking…' : 'Find links'}
      </button>
      {exact > 0 && (
        <div className="dash-platform-line">
          {asking ? (
            <>
              <span>Confirm {exact} {exact === 1 ? 'link' : 'links'}? They will appear on song pages.</span>{' '}
              <button type="button" className="btn btn-primary btn-sm" disabled={confirming} onClick={confirmExact}>{confirming ? 'Confirming…' : 'Confirm'}</button>{' '}
              <button type="button" className="btn btn-ghost btn-sm" disabled={confirming} onClick={() => setAsking(false)}>Cancel</button>
            </>
          ) : (
            <>
              <span>{exact} proposed {exact === 1 ? 'link matches' : 'links match'} the song's title and artist exactly.</span>{' '}
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAsking(true)}>Confirm these {exact}</button>
            </>
          )}
        </div>
      )}
      {msg && <div className="modal-result dash-platform-line" role="status">{msg}</div>}
      {run && (
        <p className="dash-muted dash-platform-line">
          {running
            ? `Looked at ${run.done} of ${run.total || '…'} songs. Found ${run.found.deezer} on Deezer, ${run.found.apple_proposed} on Apple Music to check.`
            : run.state === 'done'
              ? `Done. ${run.found.deezer} new on Deezer, ${run.found.apple_proposed} on Apple Music to check${run.skipped ? `, ${run.skipped} songs skipped` : ''}.`
              : 'The run failed. Try again.'}
        </p>
      )}
    </div>
  );
}
export default PlatformLinksCard;
