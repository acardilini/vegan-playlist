import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { adminFetch } from '../../api/adminApi';

// Edits the Markdown behind one page (About, How the analysis works, Accessibility) or one Data story. Saving writes the file in
// backend/data and the public site shows it on the next refresh. {{tokens}} are shown as written in the preview (the live numbers
// are filled in on the public page). The preview uses the escaping Markdown renderer, so raw HTML is shown as text, never run.
// A story is checked before it is saved: a typed number or an unknown {{token}} is refused and the file is left alone.
function PagesEditor({ slug, isStory, onDirty }) {
  const [text, setText] = useState('');
  const [saved, setSaved] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [preview, setPreview] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    setLoaded(false); setStatus(''); setError(''); setPreview(false);
    adminFetch(`/api/admin/pages/${encodeURIComponent(slug)}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error('read'))))
      .then((p) => { if (live) { setText(p.markdown); setSaved(p.markdown); setLoaded(true); } })
      .catch(() => { if (live) setError('Could not load this page.'); });
    return () => { live = false; };
  }, [slug]);

  const dirty = loaded && text !== saved;
  useEffect(() => { if (onDirty) onDirty(dirty); }, [dirty, onDirty]);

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
      <p className="tr-note">
        {isStory
          ? 'Saving changes the story file on this computer (backend/data/stories). The story is checked first: a typed number or an unknown {{token}} is refused. It shows on the site after a refresh.'
          : 'Saving changes the file on this computer (backend/data). It shows on the site after a refresh, and it is a change in the project for git to commit.'}
      </p>
      <div className="tr-pages-bar">
        {!isStory && <button type="button" className="btn btn-sm btn-secondary" aria-pressed={preview} onClick={() => setPreview((v) => !v)}>{preview ? 'Edit' : 'Preview'}</button>}
        <button type="button" className="btn btn-sm btn-primary" disabled={busy || !dirty || !text.trim()} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
        {status && !dirty && <span role="status" className="tr-saved">{status}</span>}
        {dirty && <span className="tr-unsaved">Unsaved changes</span>}
      </div>
      {error && <p className="dm-error" role="alert">{error}</p>}
      {preview
        ? <div className="tr-preview"><ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown></div>
        : <textarea className="tr-editor" value={text} rows={28} aria-label="Text (Markdown)" spellCheck disabled={!loaded} onChange={(e) => { setText(e.target.value); setStatus(''); }} />}
    </div>
  );
}

export default PagesEditor;
