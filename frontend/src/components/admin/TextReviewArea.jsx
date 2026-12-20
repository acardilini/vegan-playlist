import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { adminFetch } from '../../api/adminApi';
import { DECISIONS, decisionLabel, filterBlocks, savePayload, sectionProgress } from '../../utils/textReviewModel';
import PagesEditor from './PagesEditor';

const FILTERS = [['all', 'All'], ['todo', 'Still to review'], ['changes', 'Changes and cuts']];
const filterFrom = (v) => (FILTERS.some(([id]) => id === v) ? v : 'all');

// One text block: Reviewed tick, a decision, and the new wording for a Change. Every change saves at once.
function BlockRow({ block, onSave, saving, error }) {
  const [wording, setWording] = useState(block.edit || '');
  const [picked, setPicked] = useState(block.decision || '');
  useEffect(() => { setWording(block.edit || ''); setPicked(block.decision || ''); }, [block.edit, block.decision]);

  const decide = (value) => {
    setPicked(value);
    // Change waits for its wording (saved when the box loses focus); the others save at once, and deciding counts as reviewing.
    if (value === 'change') return;
    onSave(block, { decision: value || null, edit: null, reviewed: value ? true : block.reviewed });
  };
  const saveWording = () => {
    if (picked !== 'change' || !wording.trim() || (block.decision === 'change' && wording.trim() === (block.edit || ''))) return;
    onSave(block, { decision: 'change', edit: wording, reviewed: true });
  };

  return (
    <li className="adm-row tr-row">
      <label className="tr-col-check">
        <input type="checkbox" checked={block.reviewed} disabled={saving} onChange={(e) => onSave(block, { reviewed: e.target.checked })} />
        <span className="visually-hidden">Reviewed: {block.text.slice(0, 40)}</span>
      </label>
      <div className="tr-col-text">
        <div className="tr-meta">
          <span className="adm-pill">{block.id}</span>
          <span className="tr-element">{block.element}</span>
          {block.key && <span className={`adm-pill ${block.live ? 'is-ok' : ''}`}>{block.live ? 'Live override' : 'Can go live'}</span>}
          {block.stale && <span className="adm-pill is-warn">text changed since you reviewed it</span>}
        </div>
        <p className="tr-text">{block.text}</p>
        {block.live && <p className="tr-live">The site now shows: {block.live}</p>}
        {picked === 'change' && (
          <textarea className="tr-wording" rows={2} value={wording} aria-label={`New wording for ${block.id}`} placeholder="Write the new wording"
            onChange={(e) => setWording(e.target.value)} onBlur={saveWording} />
        )}
        {picked === 'change' && block.key && <p className="tr-hint">Saving this wording puts it on the live site.</p>}
        {error && <p className="dm-error" role="alert">{error}</p>}
      </div>
      <label className="tr-col-decision">
        <span className="visually-hidden">Decision for {block.id}</span>
        <select value={picked} disabled={saving} onChange={(e) => decide(e.target.value)}>
          <option value="">{decisionLabel(null)}</option>
          {DECISIONS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
    </li>
  );
}

function ReviewTab() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState('');
  const [rowError, setRowError] = useState({});
  const filter = filterFrom(params.get('show'));

  const load = useCallback(async () => {
    try {
      const r = await adminFetch('/api/admin/text-review');
      if (!r.ok) throw new Error('load');
      setData(await r.json());
      setError('');
    } catch { setError('Could not load the site text.'); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const sections = useMemo(() => (data ? data.sections : []), [data]);
  const sectionId = params.get('section') && sections.some((s) => s.id === params.get('section')) ? params.get('section') : (sections[0] && sections[0].id);
  const section = sections.find((s) => s.id === sectionId) || null;
  const blocks = useMemo(() => (section ? filterBlocks(section.blocks, filter) : []), [section, filter]);
  const overall = useMemo(() => sections.reduce((a, s) => ({ total: a.total + s.total, reviewed: a.reviewed + s.reviewed, changes: a.changes + s.changes }), { total: 0, reviewed: 0, changes: 0 }), [sections]);

  const setParam = (k, v) => setParams((prev) => { const n = new URLSearchParams(prev); n.set('tab', 'review'); n.set(k, v); return n; }, { replace: true });

  async function save(block, patch) {
    setSaving(block.id);
    setRowError((e) => ({ ...e, [block.id]: '' }));
    try {
      const r = await adminFetch(`/api/admin/text-review/${encodeURIComponent(block.id)}`, { method: 'PUT', body: savePayload(block, patch) });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.message || 'Could not save');
      setData((d) => ({ sections: d.sections.map((s) => (s.id === sectionId ? { ...s, blocks: s.blocks.map((b) => (b.id === block.id ? body.block : b)) } : s)) }));
      await load(); // section counts come from the server
    } catch (e) {
      setRowError((er) => ({ ...er, [block.id]: e.message || 'Could not save' }));
      await load();
    } finally { setSaving(''); }
  }

  if (error) return <p className="dm-error" role="alert">{error}</p>;
  if (!data) return <p>Loading…</p>;

  return (
    <div className="tr-layout">
      <nav className="tr-rail" aria-label="Pages and sections">
        <p className="tr-overall">{overall.reviewed} of {overall.total} reviewed · {overall.changes} to change</p>
        <ul className="tr-sections">
          {sections.map((s) => {
            const p = sectionProgress(s);
            return (
              <li key={s.id}>
                <button type="button" className={`tr-section ${s.id === sectionId ? 'is-active' : ''}`} aria-current={s.id === sectionId ? 'true' : undefined} onClick={() => setParam('section', s.id)}>
                  <span className="tr-section-title">{s.title}</span>
                  <span className={`adm-pill ${p.done ? 'is-ok' : ''}`}>{p.reviewed}/{p.total}{p.changes ? ` · ${p.changes} change${p.changes === 1 ? '' : 's'}` : ''}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      <section className="tr-main" aria-label={section ? section.title : 'Text'}>
        {section && (
          <>
            <div className="tr-head">
              <h2>{section.title}</h2>
              <p className="tr-source">Source: {section.source}{section.route && <> · <Link to={section.route} target="_blank" rel="noopener noreferrer">Open the page</Link></>}</p>
              <div className="tr-filters" role="group" aria-label="Show">
                {FILTERS.map(([id, label]) => (
                  <button key={id} type="button" aria-pressed={filter === id} className={`btn btn-sm ${filter === id ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setParam('show', id)}>{label}</button>
                ))}
              </div>
            </div>
            {blocks.length === 0
              ? <p className="tr-empty">{filter === 'all' ? 'No text in this section.' : 'Nothing here. Every block matches the other filter.'}</p>
              : <ul className="adm-list tr-list">{blocks.map((b) => <BlockRow key={b.id} block={b} onSave={save} saving={saving === b.id} error={rowError[b.id]} />)}</ul>}
          </>
        )}
      </section>
    </div>
  );
}

// Admin > Site text: review every piece of public text (Review) and edit the About, Analysis and Accessibility pages (Pages).
function TextReviewArea() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'pages' ? 'pages' : 'review';
  const go = (t) => setParams((prev) => { const n = new URLSearchParams(prev); n.set('tab', t); return n; }, { replace: true });
  return (
    <div className="tr-area">
      <div className="queue-toolbar"><h2>Site text</h2></div>
      <div className="spotify-tabs">
        {[['review', 'Review'], ['pages', 'Pages']].map(([id, label]) => (
          <button key={id} type="button" aria-pressed={tab === id} className={`btn btn-sm ${tab === id ? 'btn-primary' : 'btn-secondary'}`} onClick={() => go(id)}>{label}</button>
        ))}
      </div>
      {tab === 'review' ? <ReviewTab /> : <PagesEditor />}
    </div>
  );
}

export default TextReviewArea;
