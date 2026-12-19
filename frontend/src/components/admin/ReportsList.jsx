import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { adminFetch } from '../../api/adminApi';
import { relTime } from './relTime';
import { KIND_LABELS, targetLink, safeLink, fieldLabel, siteSays, suggestionLine } from '../../utils/reportsModel';

// Reports: corrections, broken links and vegan-stance notes that visitors sent (pulled from the host). Each row
// links to the song or artist it is about; the curator checks it there and makes any change themselves. Done and
// Dismiss only mark the report. Everything a visitor wrote is shown as plain text, never as HTML.
function ReportsList({ refreshKey, onChanged }) {
  const [rows, setRows] = useState(null);   // null = loading
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    adminFetch('/api/admin/curation/reports')
      .then(r => r.ok ? r.json() : Promise.reject(new Error('load failed')))
      .then(d => { setRows(d.rows || []); setError(''); })
      .catch(() => { setRows([]); setError('Could not load the reports.'); });
  }, []);

  useEffect(() => { load(); }, [load, refreshKey]);

  const act = async (row, action) => {
    setBusyId(row.id); setError('');
    try {
      const r = await adminFetch(`/api/admin/curation/reports/${row.id}/${action}`, { method: 'POST', body: {} });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Request failed');
      onChanged();
    } catch (e) {
      setError(e.message);
      load(); // the report may already have been resolved elsewhere
    } finally { setBusyId(null); }
  };

  return (
    <div className="songs-main" style={{ flex: 1, minWidth: 0 }}>
      <div className="queue-toolbar"><h2>Reports</h2></div>
      {error && <div className="admin-message error">{error} <button type="button" className="btn btn-secondary btn-sm" onClick={load}>Reload</button></div>}
      {rows === null ? (
        <div className="queue-empty">Loading…</div>
      ) : rows.length === 0 ? (
        <div className="queue-empty">Nothing waiting.</div>
      ) : (
        <ul className="adm-list rp-list">
          {rows.map((row) => {
            const link = targetLink(row);
            const says = siteSays(row);
            const url = safeLink(row.link);
            const evidence = safeLink(row.evidence_url);
            return (
              <li key={row.id} className="adm-row rp-row">
                <span className="adm-pill rp-kind">{KIND_LABELS.get(row.kind) || row.kind}</span>
                <div className="rp-body">
                  <div className="rp-head">
                    {link
                      ? <Link to={link.to} state={link.state}>{row.target.name}</Link>
                      : <span className="admin-stub">No longer in the catalogue</span>}
                    <span className="rp-field">{fieldLabel(row.kind, row.field)}</span>
                    <span className="admin-stub">{relTime(row.created_at)}</span>
                  </div>
                  {says && <div className="rp-says">{says}</div>}
                  {suggestionLine(row) && <div className="rp-note">{suggestionLine(row)}</div>}
                  {(url || evidence) && (
                    <div className="rp-links">
                      {url && <a href={url} target="_blank" rel="noopener noreferrer nofollow">Link they sent</a>}
                      {evidence && <a href={evidence} target="_blank" rel="noopener noreferrer nofollow">Evidence they sent</a>}
                    </div>
                  )}
                </div>
                <span className="rp-actions">
                  <button type="button" className="btn btn-primary btn-sm" disabled={busyId === row.id} onClick={() => act(row, 'done')}>Done</button>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busyId === row.id} onClick={() => act(row, 'dismiss')}>Dismiss</button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
export default ReportsList;
