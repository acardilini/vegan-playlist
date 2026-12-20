import { useEffect, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { api, SOURCES, SOURCE_LABEL } from './bandCheckApi';
import { useBandcampLyricsRun } from './useBandcampLyricsRun';
import { RunProgress } from './BandcampLyricsResults';
import { songRows, newSongs as allNewSongs, sourceHealth, stripMessage, countsLine, applyLabel, alsoOnText } from '../../utils/catalogueModel';

function stateChip(match) {
  if (match.status === 'rejected') return 'rejected';
  if (match.status === 'pending') return 'pending';
  return match.published ? 'live' : 'not live';
}

// The artist workbench's Catalogue tab: a status strip (source health, counts, Refresh, Fetch lyrics, reviewed mark), a
// New | All switch over one table, and a pinned Apply bar. choice: song key -> 'process' | 'reject'. Untouched songs are left alone.
function CatalogueReview({ artistId, identity, onNeedIdentity, onAdded, reviewed, onReviewedChange, refreshKey }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false); // a read is in flight (a fresh read of a slow source can take several seconds)
  const [view, setView] = useState('new');
  const [choice, setChoice] = useState(() => new Map());
  const [result, setResult] = useState('');
  const [added, setAdded] = useState(0);
  const [adding, setAdding] = useState(false);
  const [markSaving, setMarkSaving] = useState(false);
  const [markError, setMarkError] = useState('');
  // Lyrics while reviewing: a fetch run (one chip per row), text pasted by hand (song key -> text), which rows are
  // expanded, held songs whose lyrics were saved from their row, and a per-row error.
  const lyr = useBandcampLyricsRun();
  const [pasted, setPasted] = useState(() => new Map());
  const [openRows, setOpenRows] = useState(() => new Set());
  const [savedHeld, setSavedHeld] = useState(() => new Set());
  const [rowError, setRowError] = useState(() => new Map());
  const seq = useRef(0);
  const resultRef = useRef(null);
  const focusResult = useRef(false);
  // held in a ref so an unstable parent callback can never retrigger load()
  const needIdentity = useRef(onNeedIdentity);
  useEffect(() => { needIdentity.current = onNeedIdentity; });

  // fresh: ask the server to re-read every source (slow, and MusicBrainz rate-limits back-to-back reads). keepView: keep the
  // table on screen while reading and keep the choices that are still new; a fresh read always does, and so does the read
  // after an apply (the apply's own fresh read is cached for five minutes, and what is held now comes from the database).
  const load = useCallback(async (fresh, keepView = fresh) => {
    const my = ++seq.current;
    setError(''); setLoading(true); setData(d => (keepView ? d : null));
    try {
      const d = await api(`/api/admin/band-check/bands/${artistId}${fresh ? '?fresh=1' : ''}`);
      if (my === seq.current) {
        setData(d);
        if (keepView) { // keep choices that are still new songs; drop ones that vanished or are now held
          const stillNew = new Set(d.releases.flatMap(r => r.songs).filter(s => s.state === 'new').map(s => s.key));
          setChoice(c => new Map([...c].filter(([k]) => stillNew.has(k))));
          const listed = new Set(d.releases.flatMap(r => r.songs).map(s => s.key));
          setPasted(p => new Map([...p].filter(([k]) => listed.has(k)))); // a Refresh must not drop text pasted for songs still listed
        } else { setChoice(new Map()); setPasted(new Map()); }
      }
    } catch (e) {
      if (my !== seq.current) return;
      // NO_IDENTITY (409) carries the band: ask the parent to open the Links step
      if (e.artist) {
        setData({ artist: e.artist, sources: {}, releases: [], counts: null });
        needIdentity.current?.(SOURCES.find(s => !(e.artist.identity || {})[s]) || null);
      } else {
        setError(e.message);
        setData(prev => prev || { artist: { id: artistId, name: '', identity: { spotify: null, bandcamp: null, musicbrainz: null } }, sources: {}, releases: [], counts: null });
      }
    } finally { if (my === seq.current) setLoading(false); }
  }, [artistId]);
  useEffect(() => { load(false); }, [load]);
  // the parent bumps refreshKey (starts at 0, so mount does not double-load) when identity changed
  useEffect(() => { if (refreshKey) load(true); }, [refreshKey, load]);
  // after a successful apply the focused Apply button unmounts: move focus to the footer message
  useEffect(() => {
    if (result && focusResult.current) { focusResult.current = false; resultRef.current?.focus(); }
  }, [result]);

  const toggleReviewed = async (next) => {
    setMarkSaving(true); setMarkError('');
    const res = await onReviewedChange(next);
    setMarkSaving(false);
    if (!res || !res.ok) setMarkError((res && res.error) || 'Save failed');
  };

  if (data === null) return <div className="cat"><div className="queue-empty">Reading the sources…</div></div>;

  const newList = allNewSongs(data.releases);
  const processKeys = [...choice].filter(([, v]) => v === 'process').map(([k]) => k);
  const rejectKeys = [...choice].filter(([, v]) => v === 'reject').map(([k]) => k);
  const P = processKeys.length, R = rejectKeys.length;
  // ticking the same box again clears the choice; ticking the other box switches it
  const setOne = (key, value) => {
    setResult('');
    setChoice(c => { const n = new Map(c); if (n.get(key) === value) n.delete(key); else n.set(key, value); return n; });
  };
  const setMany = (songs, value) => {
    setResult('');
    setChoice(c => { const n = new Map(c); songs.filter(s => s.state === 'new').forEach(s => n.set(s.key, value)); return n; });
  };

  const results = new Map(lyr.state.results.map(r => [r.key, r]));
  const toggleRow = (key) => setOpenRows(o => { const n = new Set(o); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  const setPastedText = (key, text) => setPasted(p => { const n = new Map(p); if (text.trim()) n.set(key, text); else n.delete(key); return n; });
  const saveHeld = async (s) => {
    setRowError(m => { const n = new Map(m); n.delete(s.key); return n; });
    try {
      const text = (pasted.get(s.key) || '').trim();
      await api(`/api/admin/bandcamp-lyrics/catalogue/${artistId}/save`, { method: 'POST',
        body: text ? { songId: s.match.song_id, text } : { songId: s.match.song_id, key: s.key, runId: lyr.state.runId } });
      setSavedHeld(h => new Set(h).add(s.key));
    } catch (e) { setRowError(m => new Map(m).set(s.key, e.message)); }
  };

  // chip + expandable text for a new or held row; only once a fetch has produced a result (rows with none show nothing extra)
  const lyricsBits = (s) => {
    if (s.state !== 'new' && !(s.state === 'in_catalogue' && s.match && s.match.status !== 'rejected')) return null;
    const res = results.get(s.key);
    const text = (pasted.get(s.key) || '').trim();
    if (!res && !text) return null;
    const held = s.state !== 'new';
    if (held && savedHeld.has(s.key)) return { chip: <span className="band-chip lyr-ok">lyrics saved</span>, panel: null };
    const found = !!res && res.status === 'found';
    const open = openRows.has(s.key);
    const chip = text ? <span className="band-chip lyr-ok">lyrics pasted</span>
      : found ? <span className="band-chip lyr-ok">lyrics found</span>
      : <span className="band-chip">no lyrics found</span>;
    const button = <button className="cat-link" onClick={() => toggleRow(s.key)}>{open ? 'Hide' : (found && !text ? 'Read' : 'Add lyrics')}</button>;
    const panel = open && (
      <div className="lyr-panel">
        {/* A scrolling region must be reachable by keyboard. */}
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
        {found && !text && <pre className="bcl-lyrics" tabIndex={0}>{res.lyrics}</pre>}
        {!(found && !text) && (
          <textarea className="input" rows={5} aria-label={`Lyrics for ${s.title}`} placeholder="Paste lyrics here" value={pasted.get(s.key) || ''}
            onChange={e => setPastedText(s.key, e.target.value)} />
        )}
        {held && (found || text) && <button className="aw-accept is-solid" onClick={() => saveHeld(s)}>Save lyrics</button>}
        {rowError.get(s.key) && <span className="modal-result">{rowError.get(s.key)}</span>}
      </div>
    );
    return { chip: <>{chip} {button}</>, panel };
  };

  const apply = async () => {
    setAdding(true); setResult('');
    try {
      const chosen = new Set([...processKeys, ...rejectKeys]);
      const pastedLyrics = Object.fromEntries([...pasted].filter(([k, t]) => chosen.has(k) && t.trim()));
      const body = { keys: processKeys, rejectKeys };
      if (lyr.state.phase === 'done' && lyr.state.runId) body.lyricsRunId = lyr.state.runId;
      if (Object.keys(pastedLyrics).length) body.pastedLyrics = pastedLyrics;
      const d = await api(`/api/admin/band-check/bands/${artistId}/add`, { method: 'POST', body });
      setAdded(d.added);
      setResult(`Added ${d.added}, rejected ${d.rejected}${d.skippedExisting ? `, ${d.skippedExisting} already held` : ''}${d.notFound ? `, ${d.notFound} no longer listed` : ''}`
        + `${d.lyricsSaved ? `, lyrics saved for ${d.lyricsSaved}` : ''}${d.lyricsFailed && d.lyricsFailed.length ? `, lyrics not saved for: ${d.lyricsFailed.join(', ')}` : ''}${d.lyricsRunMissing ? ' (the fetched lyrics had expired, so only pasted text was saved - fetch again to attach them)' : ''}.`);
      setPasted(p => new Map([...p].filter(([k]) => !chosen.has(k))));
      lyr.reset(); // the applied songs are now held and have their lyrics; a stale run must not label them
      focusResult.current = true;
      onAdded?.();
      await load(false, true);
    } catch (e) {
      // A source that could not be read aborts the add. Re-read from the cache (a failed source is never cached, so it is
      // read again and its pill shows why), and keep the add's own message on screen.
      const message = e.message;
      await load(false, true);
      setError((current) => current || message);
    } finally { setAdding(false); }
  };

  const health = sourceHealth(data.sources, { catalogueSongs: data.artist.songs || 0 });
  const bandcampLabel = data.sources.bandcamp && data.sources.bandcamp.status === 'ok' ? data.sources.bandcamp.label : null;
  const noIdentity = SOURCES.every(s => !(identity || {})[s]);
  // reviewed prompts only on a real read: counts exist and there is something listed
  const readOk = !error && !!data.counts && data.releases.length > 0 && Object.values(data.sources).every(s => s.status === 'ok');
  const message = stripMessage({ readOk, reviewed, counts: data.counts });
  const rows = songRows(data.releases, view);
  const line = countsLine(data.counts);
  const hasBandcamp = !!(identity || {}).bandcamp;

  return (
    <div className="cat">
      <div className="cat-strip">
        <div className="cat-strip-row">
          <h2 className="cat-title">Catalogue</h2>
          {health.map(p => (p.clickable
            ? <button key={p.key} className={`adm-pill is-${p.tone} cat-pill-btn`} onClick={() => onNeedIdentity(p.source)} title="Open this source's link">{p.text}</button>
            : <span key={p.key} className={`adm-pill is-${p.tone}`}>{p.text}</span>))}
          {line && <span className="cat-counts">{line}</span>}
          <span className="cat-strip-actions">
            <button className="btn btn-secondary btn-sm" disabled={loading} onClick={() => { setResult(''); load(true); }}>{loading ? 'Reading…' : 'Refresh'}</button>
            {hasBandcamp
              ? <button className="btn btn-secondary btn-sm" disabled={lyr.state.phase === 'running'} onClick={() => lyr.start('catalogue', artistId)}>Fetch lyrics</button>
              : <span className="band-meta">Set a Bandcamp link under Links to fetch lyrics</span>}
            <button className="btn btn-secondary btn-sm" disabled={markSaving} onClick={() => toggleReviewed(!reviewed)}>
              {reviewed ? 'Clear reviewed mark' : 'Mark catalogue reviewed'}
            </button>
          </span>
        </div>
        {message && (
          <div className={`cat-message is-${message.tone}`}>
            <span>{message.text}</span>
            {message.action && (
              <button className="cat-link" disabled={markSaving} onClick={() => toggleReviewed(message.action === 'mark')}>
                {message.action === 'mark' ? 'Mark catalogue reviewed' : 'Back to Needs catalogue check'}
              </button>
            )}
          </div>
        )}
        {markError && <div className="admin-message error">{markError}</div>}
        {error && <div className="admin-message error">{error}</div>}
        {loading && <div className="band-meta" role="status">Reading the sources… this can take several seconds.</div>}
        <RunProgress state={lyr.state} />
        {lyr.state.phase === 'error' && <div className="admin-message error">{lyr.state.message}</div>}
        {bandcampLabel && <LabelNote label={bandcampLabel} />}
      </div>

      {noIdentity && data.releases.length === 0 && <div className="queue-empty">Set at least one source under Links, then Refresh.</div>}

      {data.releases.length > 0 && (
        <>
          <div className="cat-bar">
            <span className="cat-switch" role="group" aria-label="Songs to show">
              <button className={`cat-seg${view === 'new' ? ' is-on' : ''}`} aria-pressed={view === 'new'} onClick={() => setView('new')}>New ({newList.length})</button>
              <button className={`cat-seg${view === 'all' ? ' is-on' : ''}`} aria-pressed={view === 'all'} onClick={() => setView('all')}>All</button>
            </span>
            {newList.length > 0 && (
              <>
                <button className="cat-link" onClick={() => setMany(newList, 'process')}>Process all new ({newList.length})</button>
                <button className="cat-link" onClick={() => setMany(newList, 'reject')}>Reject all new ({newList.length})</button>
              </>
            )}
          </div>

          {rows.length === 0 ? (
            <div className="queue-empty">
              Nothing new to add.{' '}
              <button className="cat-link" onClick={() => setView('all')}>Show the whole catalogue</button>
            </div>
          ) : (
            <ul className={`adm-list cat-table${view === 'all' ? ' is-all' : ''}`}>
              <li className="adm-head">
                <span className="cat-c-choice">Process</span><span className="cat-c-choice">Reject</span>
                <span className="cat-c-song">Song</span>
                {view === 'new' && <><span className="cat-c-release">Release</span><span className="cat-c-year">Year</span></>}
                <span className="cat-c-found">Found on</span><span className="cat-c-lyrics">Lyrics</span>
              </li>
              {rows.map((row, i) => {
                if (row.kind === 'release') {
                  return (
                    <li key={`r:${i}`} className="adm-row cat-release">
                      <span className="cat-release-name">{row.name}</span>
                      <span className="band-meta">{[row.albumType, row.year].filter(Boolean).join(' · ')}</span>
                      {row.hasNew && (
                        <span className="cat-release-actions">
                          <button className="cat-link" onClick={() => setMany(row.songs, 'process')}>Process all new</button>
                          <button className="cat-link" onClick={() => setMany(row.songs, 'reject')}>Reject all new</button>
                        </span>
                      )}
                    </li>
                  );
                }
                const s = row.song;
                const lb = lyricsBits(s);
                const isNew = s.state === 'new';
                return (
                  <li key={s.key} className={`adm-row cat-song${isNew ? '' : ' band-held'}`}>
                    <span className="cat-c-choice">
                      {isNew && <input type="checkbox" aria-label={`Process ${s.title}`} checked={choice.get(s.key) === 'process'} onChange={() => setOne(s.key, 'process')} />}
                    </span>
                    <span className="cat-c-choice">
                      {isNew && <input type="checkbox" aria-label={`Reject ${s.title}`} checked={choice.get(s.key) === 'reject'} onChange={() => setOne(s.key, 'reject')} />}
                    </span>
                    <span className="cat-c-song">
                      <strong>{s.title}</strong>
                      {alsoOnText(s) && <div className="band-meta">{alsoOnText(s)}</div>}
                    </span>
                    {view === 'new' && <><span className="cat-c-release" title={row.releaseName}>{row.releaseName}</span><span className="cat-c-year">{row.year}</span></>}
                    <span className="cat-c-found">
                      {Object.keys(s.sources).map(src => (s.sources[src].url
                        ? <a key={src} className="band-chip" href={s.sources[src].url} target="_blank" rel="noreferrer">{SOURCE_LABEL[src]}</a>
                        : <span key={src} className="band-chip">{SOURCE_LABEL[src]}</span>))}
                      {isNew && Object.keys(s.sources).length === 1 && <span className="band-chip warn">one source only</span>}
                      {s.match && <Link className="band-chip" to={`/admin/song/${s.match.song_id}`} title={s.match.matched_by === 'title' ? 'matched by title' : undefined}>{stateChip(s.match)}</Link>}
                    </span>
                    <span className="cat-c-lyrics">{lb && lb.chip}</span>
                    {lb && lb.panel && <div className="adm-sub cat-sub">{lb.panel}</div>}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {(P + R > 0 || result) && (
        <div className="cat-apply">
          {result && (
            <div ref={resultRef} tabIndex={-1} role="status" className="admin-message success">
              {result}{added > 0 && <> <Link to="/admin/songs?queue=to-process">Open To be processed</Link></>}
            </div>
          )}
          {P + R > 0 && (
            <button className="btn btn-primary" disabled={adding} onClick={apply}>
              {adding ? 'Applying…' : applyLabel(P, R)}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// Bandcamp label page: only this band's releases are read; the other credits are listed so a different spelling can be spotted.
function LabelNote({ label }) {
  const credits = <div className="band-meta">{label.credits.map(c => `${c.artist} (${c.count})`).join(', ')}</div>;
  if (label.noMatch) {
    return (
      <details className="band-note warn">
        <summary>Bandcamp: label page, and no release is credited to {label.artist}, so nothing was read. Check the link, or how Bandcamp spells the band.</summary>
        {credits}
      </details>
    );
  }
  return (
    <details className="band-note">
      <summary>Bandcamp: label page. Showing releases credited to {label.artist}; {label.hidden} by other artists hidden.</summary>
      {credits}
    </details>
  );
}

export default CatalogueReview;
