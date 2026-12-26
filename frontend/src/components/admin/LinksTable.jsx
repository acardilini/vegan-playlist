import { useEffect, useRef, useState } from 'react';
import { api } from './bandCheckApi';
import LinkFinder from './LinkFinder';
import MatchStep from './MatchStep';
import CheckSongs from './CheckSongs';
import { linkRows, topLinks, suggestionKey, shortAddress } from '../../utils/artistLinks';
import { labelNote } from '../../utils/bandcampLabelNote';
import { checkable } from '../../utils/songCheck';

const PILL = { saved: ['saved', 'is-ok'], suggested: ['suggested', 'is-todo'], read: ['to read', ''], none: ['not set', 'is-todo'] };
const FINDABLE = new Set(['bandcamp', 'website', 'musicbrainz', 'spotify']);
const CLEARABLE = new Set(['bandcamp', 'website', 'musicbrainz']);

function Outside({ href, children, ...rest }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" {...rest}>{children}</a>;
}

// The address column: the saved page, the proposed MusicBrainz page or the page to read. A suggested Bandcamp or website
// address has its own line under the row.
function Address({ row }) {
  if (row.saved) {
    const text = row.key === 'spotify' || row.key === 'musicbrainz' ? 'artist page' : shortAddress(row.saved.text);
    return row.saved.url ? <Outside href={row.saved.url}>{text}</Outside> : <span>{row.saved.text}</span>;
  }
  if (row.key === 'musicbrainz' && row.suggestions.length) return <Outside href={row.suggestions[0].url}>artist page</Outside>;
  if (row.readUrl) return <Outside href={row.readUrl}>{shortAddress(row.readUrl)}</Outside>;
  const empty = row.key === 'metalarchives' ? 'search only' : row.suggestions.length ? 'not saved' : 'none found';
  return <span className="band-muted">{empty}</span>;
}

// Every page about the artist, one row each: open it, take a suggestion, or find and paste one. initialOpen is the row to
// expand on mount (the Catalogue tab asks for one); `skipped` hides suggestions until the artist is left.
function LinksTable({ artist, enr, save, initialOpen, onIdentitySaved, skipped, onSkip, songChecks }) {
  const [open, setOpen] = useState(initialOpen);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const rows = linkRows(artist, enr.review, skipped);
  const primary = topLinks(rows);
  const match = enr.review && enr.review.has_proposal ? enr.review.match : null;
  // A Bandcamp page can be checked for the playlist songs, when there are any.
  const canCheck = (row, url) => row === 'bandcamp' && (artist.playlist_songs || []).length > 0 && checkable(url);

  // The label note for the SAVED Bandcamp address (one /music read, server-cached). A failed or empty read shows nothing.
  const [bcPage, setBcPage] = useState(null);
  const pageSeq = useRef(0);
  useEffect(() => {
    const my = ++pageSeq.current;
    setBcPage(null);
    if (!artist.bandcamp_url) return;
    api(`/api/admin/band-check/bands/${artist.id}/bandcamp-page`)
      .then((r) => { if (my === pageSeq.current) setBcPage(r && r.label ? r.label : null); })
      .catch(() => {});
  }, [artist.id, artist.bandcamp_url]);
  const savedNote = artist.bandcamp_url ? labelNote(bcPage, artist.name) : null;

  const saved = async () => { await onIdentitySaved(); setOpen(null); };
  const clear = async (row) => {
    if (!window.confirm(`Clear the saved ${row.label} link?`)) return;
    setBusy(true); setError('');
    try {
      if (row.key === 'website') {
        const res = await save({ website_url: null });
        if (!res.ok) setError(res.error);
      } else {
        await api(`/api/admin/band-check/bands/${artist.id}/identity`, { method: 'PUT', body: { source: row.key, value: null } });
        await saved();
      }
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="aw-identify">
      {error && <div className="admin-message error">{error}</div>}
      {enr.error && enr.errorScope === 'links' && <div className="admin-message error">{enr.error}</div>}
      <ul className="adm-list">
        {rows.map((row, i) => {
          const link = primary[i];
          const verb = link.kind === 'search' ? 'Search' : 'Open';
          const isOpen = open === row.key;
          return (
            <li key={row.key} id={`aw-row-${row.key}`} className="aw-source">
              <div className="adm-row adm-wrap">
                <span className="adm-col-label">{row.label}</span>
                <span className="adm-col-name"><Address row={row} /></span>
                {/* Always there, so the tags and buttons sit in the same columns on every row. */}
                <span className="aw-source-state">
                  {row.key !== 'metalarchives' && !(row.key === 'wikipedia' && row.state === 'none') && (
                    <span className={`adm-pill ${PILL[row.state][1]}`}>{PILL[row.state][0]}</span>
                  )}
                </span>
                <span className="aw-source-actions">
                  <Outside className="btn btn-ghost btn-sm aw-act-first" href={link.url} aria-label={`${verb} ${row.label}`}>{verb} ↗</Outside>
                  {row.saved && CLEARABLE.has(row.key) && <button type="button" className="btn btn-ghost btn-sm aw-act-second" disabled={busy} onClick={() => clear(row)}>Clear</button>}
                  {FINDABLE.has(row.key) && (
                    <button type="button" className="btn btn-ghost btn-sm aw-act-third" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : row.key)}>
                      {isOpen ? 'Close' : row.saved ? 'Change' : row.key === 'website' ? 'Add' : 'Find'}
                    </button>
                  )}
                </span>
                {row.readWarnings.map((w) => <div key={w} className="adm-sub enr-warn">{w}</div>)}
                {row.key === 'bandcamp' && savedNote && (
                  <div className={`aw-label-note${savedNote.kind === 'warn' ? ' is-warn' : ''}`}>
                    {savedNote.text}{savedNote.others && <span className="band-muted"> Other credits: {savedNote.others}.</span>}
                  </div>
                )}
                {row.saved && canCheck(row.key, row.saved.text) && <CheckSongs url={row.saved.text} artist={artist} songChecks={songChecks} />}
                {row.suggestions.filter((s) => s.acceptable).map((s) => (
                  <div key={s.url} className="aw-prop">
                    <span className="aw-prop-text">
                      Suggested: <Outside href={s.url}>{shortAddress(s.url)}</Outside>{' · '}{s.source}
                      {s.warnings.map((w) => <span key={w} className="enr-warn"> · {w}</span>)}
                    </span>
                    <span className="aw-source-actions">
                      <button type="button" className="aw-accept aw-act-first" disabled={enr.busy} onClick={() => enr.acceptLink(row.key, s.url)}>{s.replaces ? 'Replace' : 'Accept'}</button>
                      <button type="button" className="aw-skip aw-act-second" onClick={() => onSkip(suggestionKey(row.key, s.url))}>Skip</button>
                    </span>
                    {canCheck(row.key, s.url) && <CheckSongs url={s.url} artist={artist} songChecks={songChecks} />}
                  </div>
                ))}
                {isOpen && (
                  <LinkFinder artistId={artist.id} name={artist.name} source={row.key} saved={row.saved ? row.saved.text : null}
                    match={match} save={save} onSaved={row.key === 'website' ? () => setOpen(null) : saved} />
                )}
              </div>
              {row.key === 'musicbrainz' && <MatchStep artist={artist} enr={enr} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default LinksTable;
