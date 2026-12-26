import { useCallback, useEffect, useRef, useState } from 'react';
import { api, SOURCE_LABEL } from './bandCheckApi';
import { parseMusicBrainzId } from '../../utils/musicbrainzId';
import { methodLabel, confidenceLabel } from '../../utils/enrichmentText';
import { labelNote } from '../../utils/bandcampLabelNote';
import { finderSearch, proposedCandidate } from '../../utils/artistLinks';
import ClearableField from '../ClearableField';

// The opened body of a links row: search candidates (Spotify, MusicBrainz, Bandcamp) and a paste box (MusicBrainz,
// Bandcamp, Website), with a way out to a search for Bandcamp and Website. An identity is written through the band-check identity route, the website through the artist save.
// `saved` is the stored value of this row, `match` the review's proposed MusicBrainz match, `onSaved` closes the row.
function LinkFinder({ artistId, name, source, saved, match, save, onSaved }) {
  const searchable = source !== 'website';
  const [cands, setCands] = useState(null);
  const [query, setQuery] = useState('');
  const [paste, setPaste] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const seq = useRef(0); // only the latest search is applied

  const search = useCallback(async (q) => {
    const my = ++seq.current;
    setCands(null); setError('');
    try {
      const d = await api(`/api/admin/band-check/bands/${artistId}/candidates?source=${source}&q=${encodeURIComponent(q || '')}`);
      if (my === seq.current) setCands(d.candidates);
    } catch (e) { if (my === seq.current) { setCands([]); setError(e.message); } }
  }, [artistId, source]);
  const invalidate = useCallback(() => { seq.current++; }, []);
  useEffect(() => {
    if (searchable) search('');
    return invalidate; // closing the row drops any in-flight result
  }, [search, searchable, invalidate]);

  const choose = async (value) => {
    if (source === 'spotify' && saved && saved !== value && !window.confirm("Replace this band's Spotify match? The old one is not kept.")) return;
    setBusy(true); setError('');
    try { await api(`/api/admin/band-check/bands/${artistId}/identity`, { method: 'PUT', body: { source, value } }); await onSaved(); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const saveWebsite = async () => {
    setBusy(true); setError('');
    const res = await save({ website_url: paste.trim() });
    setBusy(false);
    if (res.ok) onSaved(); else setError(res.error);
  };
  const submitPaste = () => {
    if (source === 'website') { saveWebsite(); return; }
    if (source === 'bandcamp') { choose(paste.trim()); return; }
    const id = parseMusicBrainzId(paste);
    if (!id) { setError('That is not a MusicBrainz artist link or id'); return; }
    choose(id);
  };

  const proposed = source === 'musicbrainz' ? proposedCandidate(match, saved) : null;
  const outside = finderSearch(source, name);
  const pasteBox = {
    musicbrainz: ['Or paste a MusicBrainz link or id:', 'MusicBrainz link or id', 'https://musicbrainz.org/artist/…'],
    bandcamp: [cands && cands.length === 0 ? 'No page found automatically. Paste its address:' : 'Or paste an address:', 'Bandcamp address', 'https://name.bandcamp.com'],
    website: ["Paste the band's website address:", 'Website address', 'https://'],
  }[source];
  const pasteUsable = source === 'musicbrainz' ? !!parseMusicBrainzId(paste) : !!paste.trim();

  return (
    <div className="aw-source-body">
      {error && <div className="admin-message error">{error}</div>}
      {(source === 'spotify' || source === 'musicbrainz') && (
        <form onSubmit={(e) => { e.preventDefault(); search(query); }}>
          <ClearableField value={query} onClear={() => setQuery('')}>
            <input className="input" aria-label={`Search ${SOURCE_LABEL[source]}`} placeholder={`Search ${SOURCE_LABEL[source]} (default: ${name})`} value={query} onChange={(e) => setQuery(e.target.value)} />
          </ClearableField>
        </form>
      )}
      {proposed && (
        <div className="band-cand">
          <div className="band-cand-text">
            <strong>Proposed by the enrichment</strong>{' '}
            <span className="band-muted">{methodLabel(proposed.method)}{proposed.confidence && ` · ${confidenceLabel(proposed.confidence)}`}</span>
            {proposed.url && <> <a href={proposed.url} target="_blank" rel="noopener noreferrer">open</a></>}
          </div>
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => choose(proposed.proposed_mbid)}>Choose</button>
        </div>
      )}
      {searchable && (cands === null ? <div className="band-muted">Searching…</div>
        : cands.length === 0 && source !== 'bandcamp' ? <div className="band-muted">No matches.</div>
        : cands.map((c) => {
          const note = c.page ? labelNote(c.page.label, name) : null;
          return (
            <div key={c.value} className="band-cand">
              <div className="band-cand-text"><strong>{c.label}</strong> <span className="band-muted">{c.detail}</span>{c.url && <> <a href={c.url} target="_blank" rel="noopener noreferrer">open</a></>}
                {note && <div className={`aw-label-note${note.kind === 'warn' ? ' is-warn' : ''}`}>{note.text}{note.others && <span className="band-muted"> Other credits: {note.others}.</span>}</div>}
              </div>
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy || saved === c.value} onClick={() => choose(c.value)}>{saved === c.value ? 'Chosen' : 'Choose'}</button>
            </div>
          );
        }))}
      {pasteBox && (
        <form className="band-paste" onSubmit={(e) => { e.preventDefault(); submitPaste(); }}>
          <span className="band-muted">{pasteBox[0]}</span>
          <input className="input" aria-label={pasteBox[1]} placeholder={pasteBox[2]} value={paste} onChange={(e) => setPaste(e.target.value)} />
          <button className="btn btn-ghost btn-sm" disabled={busy || !pasteUsable}>Use</button>
        </form>
      )}
      {outside && <div><a href={outside.url} target="_blank" rel="noopener noreferrer">{outside.text} ↗</a></div>}
    </div>
  );
}

export default LinkFinder;
