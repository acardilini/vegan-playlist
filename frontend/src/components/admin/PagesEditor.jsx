import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { adminFetch } from '../../api/adminApi';

// Admin > Site text > Pages: edit the Markdown behind About, How the analysis works and the Accessibility statement.
// Saving writes the file in backend/data and the public site shows it on the next refresh. {{tokens}} are shown as written
// in the preview (the live numbers are filled in on the public page). The preview uses the escaping Markdown renderer, so
// raw HTML is shown as text, never run.
function PagesEditor() {
  const [pages, setPages] = useState([]);
  const [slug, setSlug] = useState('');
  const [text, setText] = useState('');
  const [saved, setSaved] = useState('');
  const [preview, setPreview] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminFetch('/api/admin/pages').then((r) => (r.ok ? r.json() : Promise.reject(new Error('list'))))
      .then((list) => { setPages(list); if (list[0]) setSlug(list[0].slug); })
      .catch(() => setError('Could not load the pages.'));
  }, []);

  useEffect(() => {
    if (!slug) return undefined;
    let live = true;
    setStatus(''); setError('');
    adminFetch(`/api/admin/pages/${encodeURIComponent(slug)}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error('read'))))
      .then((p) => { if (live) { setText(p.markdown); setSaved(p.markdown); } })
      .catch(() => { if (live) setError('Could not load this page.'); });
    return () => { live = false; };
  }, [slug]);

  const dirty = text !== saved;
  const choose = (next) => {
    if (dirty && !window.confirm('You have unsaved changes to this page. Switch anyway?')) return;
    setSlug(next);
  };

  async function save() {
    setBusy(true); setStatus(''); setError('');
    try {
      const r = await adminFetch(`/api/admin/pages/${encodeURIComponent(slug)}`, { method: 'PUT', body: { markdown: text } });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.message || 'Could not save');
      setSaved(body.markdown); setText(body.markdown); setStatus('Saved');
    } catch (e) { setError(e.message || 'Could not save'); } finally { setBusy(false); }
  }

  return (
    <div className="tr-pages">
      <p className="tr-note">Saving changes the file on this computer (backend/data). It is live on the site after a refresh, and it is a change in the project for git to commit.</p>
      <div className="tr-pages-bar">
        <label>Page{' '}
          <select value={slug} onChange={(e) => choose(e.target.value)}>
            {pages.map((p) => <option key={p.slug} value={p.slug}>{p.title}</option>)}
          </select>
        </label>
        <button type="button" className="btn btn-sm btn-secondary" aria-pressed={preview} onClick={() => setPreview((v) => !v)}>{preview ? 'Edit' : 'Preview'}</button>
        <button type="button" className="btn btn-sm btn-primary" disabled={busy || !dirty || !text.trim()} onClick={save}>{busy ? 'Saving…' : 'Save page'}</button>
        {status && !dirty && <span role="status" className="tr-saved">{status}</span>}
        {dirty && <span className="tr-unsaved">Unsaved changes</span>}
      </div>
      {error && <p className="dm-error" role="alert">{error}</p>}
      {preview
        ? <div className="tr-preview"><ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown></div>
        : <textarea className="tr-editor" value={text} rows={28} aria-label="Page text (Markdown)" spellCheck onChange={(e) => { setText(e.target.value); setStatus(''); }} />}
    </div>
  );
}

export default PagesEditor;
