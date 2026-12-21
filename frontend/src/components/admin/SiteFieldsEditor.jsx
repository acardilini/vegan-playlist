import { useEffect, useState } from 'react';
import { adminFetch } from '../../api/adminApi';

// One editable line of page text: the box shows what the site shows now; Save puts the new wording live (after a refresh of the
// site), Back to original removes the change so the page shows the text written in the code again.
function Field({ field, onSaved }) {
  const shown = field.value === null ? field.fallback : field.value;
  const [text, setText] = useState(shown);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => { setText(shown); }, [shown]);
  const dirty = text.trim() !== shown;

  async function call(method, body) {
    setBusy(true); setError(''); setNote('');
    try {
      const r = await adminFetch(`/api/admin/site-text/${encodeURIComponent(field.key)}`, { method, body });
      const out = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(out.message || 'Could not save');
      onSaved(field.key, out.value);
      setNote(method === 'DELETE' ? 'Back to the original' : 'Saved');
    } catch (e) { setError(e.message || 'Could not save'); } finally { setBusy(false); }
  }

  return (
    <li className="adm-row tr-field">
      <div className="tr-col-text">
        <label className="tr-label" htmlFor={`sf-${field.key}`}>
          {field.label}
          {field.value !== null && <span className="adm-pill is-ok">Changed</span>}
        </label>
        <textarea id={`sf-${field.key}`} className="tr-wording" rows={Math.max(2, Math.ceil(text.length / 90))} value={text} onChange={(e) => { setText(e.target.value); setNote(''); }} />
        {field.value !== null && <p className="tr-hint">Original: {field.fallback}</p>}
        {error && <p className="dm-error" role="alert">{error}</p>}
      </div>
      <div className="tr-col-actions">
        <button type="button" className="btn btn-sm btn-primary" disabled={busy || !dirty || !text.trim()} onClick={() => call('PUT', { text })}>Save</button>
        <button type="button" className="btn btn-sm btn-secondary" disabled={busy || field.value === null} onClick={() => call('DELETE')}>Back to original</button>
        {note && !dirty && <span role="status" className="tr-saved">{note}</span>}
      </div>
    </li>
  );
}

function SiteFieldsEditor({ page, onSaved }) {
  return (
    <div>
      <p className="tr-note">Changes show on the public site after a refresh. Text that is not listed here is edited in the code, or on a Markdown page below.</p>
      <ul className="adm-list tr-list">
        {page.fields.map((f) => <Field key={f.key} field={f} onSaved={onSaved} />)}
      </ul>
    </div>
  );
}

export default SiteFieldsEditor;
