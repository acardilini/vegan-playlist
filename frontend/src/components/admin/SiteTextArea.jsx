import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { adminFetch } from '../../api/adminApi';
import PagesEditor from './PagesEditor';
import SiteFieldsEditor from './SiteFieldsEditor';

const PUBLIC_ROUTE = new Map([['about', '/about'], ['analysis', '/about/analysis'], ['accessibility', '/accessibility']]);

// Admin > Site text: pick a page, see its text, edit it. Three kinds of page: Site pages (a few lines of static text, shown as
// fields), Pages (the Markdown of About, How the analysis works and Accessibility) and Stories (the Markdown of each Data story).
// Song and artist pages are not here: their text comes from the song and artist records.
function SiteTextArea() {
  const [params, setParams] = useSearchParams();
  const [sitePages, setSitePages] = useState(null);
  const [files, setFiles] = useState(null);
  const [error, setError] = useState('');
  const dirty = useRef(false);

  const load = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([adminFetch('/api/admin/site-text'), adminFetch('/api/admin/pages')]);
      if (!a.ok || !b.ok) throw new Error('load');
      setSitePages((await a.json()).pages);
      setFiles(await b.json());
      setError('');
    } catch { setError('Could not load the site text.'); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const groups = [
    ['Site pages', (sitePages || []).map((p) => ({ id: `site:${p.id}`, title: p.title, changed: p.fields.filter((f) => f.value !== null).length }))],
    ['Pages', (files || []).filter((f) => f.group === 'pages').map((f) => ({ id: f.slug, title: f.title }))],
    ['Stories', (files || []).filter((f) => f.group === 'stories').map((f) => ({ id: f.slug, title: f.title }))],
  ];
  const all = groups.flatMap(([, items]) => items);
  const wanted = params.get('page');
  const current = all.find((i) => i.id === wanted) || all[0] || null;

  const choose = (id) => {
    if (id === (current && current.id)) return;
    if (dirty.current && !window.confirm('You have unsaved changes. Switch anyway?')) return;
    dirty.current = false;
    setParams({ page: id }, { replace: true });
  };

  const onFieldSaved = (key, value) => setSitePages((pages) => pages.map((p) => ({ ...p, fields: p.fields.map((f) => (f.key === key ? { ...f, value } : f)) })));
  const sitePage = current && current.id.startsWith('site:') ? sitePages.find((p) => `site:${p.id}` === current.id) : null;
  const isStory = current && current.id.startsWith('story:');
  const openRoute = sitePage ? sitePage.route : isStory ? `/explore/stories/${current.id.slice(6)}` : current ? PUBLIC_ROUTE.get(current.id) : null;

  if (error) return <p className="dm-error" role="alert">{error}</p>;
  if (!sitePages || !files) return <p>Loading…</p>;

  return (
    <div className="tr-area">
      <div className="queue-toolbar"><h2>Site text</h2></div>
      <div className="tr-layout">
        <nav className="tr-rail" aria-label="Pages">
          {groups.map(([name, items]) => (
            <div key={name} className="tr-group">
              <h3 className="tr-group-title">{name}</h3>
              <ul className="tr-sections">
                {items.map((i) => (
                  <li key={i.id}>
                    <button type="button" className={`tr-section ${current && current.id === i.id ? 'is-active' : ''}`} aria-current={current && current.id === i.id ? 'page' : undefined} onClick={() => choose(i.id)}>
                      <span className="tr-section-title">{i.title}</span>
                      {i.changed > 0 && <span className="adm-pill is-ok">{i.changed} changed</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="tr-note">Song and artist pages are not here: their text comes from the song and artist records.</p>
        </nav>
        <section className="tr-main" aria-label={current ? current.title : 'Text'}>
          {current && (
            <>
              <div className="tr-head">
                <h2>{current.title}</h2>
                {openRoute && <p className="tr-source"><Link to={openRoute} target="_blank" rel="noopener noreferrer">Open this page on the site</Link></p>}
              </div>
              {sitePage
                ? <SiteFieldsEditor key={sitePage.id} page={sitePage} onSaved={onFieldSaved} />
                : <PagesEditor key={current.id} slug={current.id} isStory={isStory} onDirty={(d) => { dirty.current = d; }} />}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default SiteTextArea;
