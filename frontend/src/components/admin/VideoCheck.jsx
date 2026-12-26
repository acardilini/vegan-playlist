import { useState } from 'react';
import { adminFetch } from '../../api/adminApi';
import { checkSummary } from '../../utils/videoProblem';

// The Broken video rail's check: asks YouTube which videos visitors can watch, then the list is read again.
function VideoCheck({ onChecked }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const run = async () => {
    setBusy(true); setMessage('');
    try {
      const r = await adminFetch('/api/admin/videos/check', { method: 'POST', body: {} });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setMessage(d.message || 'The check failed'); return; }
      setMessage(checkSummary(d));
      onChecked();
    } catch { setMessage('Request failed'); } finally { setBusy(false); }
  };
  return (
    <div className="queue-toolbar">
      <button type="button" className="btn btn-secondary btn-sm" onClick={run} disabled={busy}>
        {busy ? 'Checking…' : 'Check videos'}
      </button>
      <span className="admin-stub" role="status">{message || 'Finds videos visitors cannot watch.'}</span>
    </div>
  );
}
export default VideoCheck;
