import { useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Toggle from '../data/Toggle';
import useModalFocus from './useModalFocus';
import { countryInsights } from './worldModel';
import { listState } from '../../../utils/songListNav';
import AddToPlaylistButton from '../../AddToPlaylistButton';
import SongListActions from '../../SongListActions';
import ClearableField from '../../ClearableField';

const LIMIT = 100;
const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// The country panel: four counts, a few plain-words facts, and the songs and artists of the country in the current
// year window. A modal dialog (focus in, Tab trapped, Escape closes, focus back to the opener). Every name below is a
// React text node.
function CountryDrawer({ countryId, data, idx, agg, layer, onClose }) {
  const open = countryId != null;
  const country = open ? idx.countryById.get(countryId) : null;
  const rec = open ? agg.countries.get(countryId) : null;
  const titleId = useId();
  const panelRef = useRef(null);
  const titleRef = useRef(null);
  const [tab, setTab] = useState('songs');
  const [query, setQuery] = useState('');
  useModalFocus({ open, onClose, panelRef, titleRef });

  const songs = useMemo(() => (rec ? [...rec.songIds].map(id => idx.songById.get(id)).filter(Boolean).sort((a, b) => (b.y || 0) - (a.y || 0) || a.id - b.id) : []), [rec, idx]);
  const artists = useMemo(() => (rec
    ? [...rec.artistSongs.entries()].map(([id, n]) => ({ artist: idx.artistById.get(id), n })).filter(x => x.artist).sort((a, b) => b.n - a.n || a.artist.n.localeCompare(b.artist.n))
    : []), [rec, idx]);
  const insights = useMemo(() => (rec ? countryInsights(rec, agg, idx, data, layer) : []), [rec, agg, idx, data, layer]);

  const q = fold(query.trim());
  const shownSongs = q ? songs.filter(s => fold(s.t).includes(q) || fold(s.a).includes(q)) : songs;
  const shownArtists = q ? artists.filter(x => fold(x.artist.n).includes(q)) : artists;
  const cappedSongs = shownSongs.slice(0, LIMIT);
  const step = listState(cappedSongs.map(s => s.id));

  return (
    <div role="presentation" className={`data-drawer-backdrop${open ? ' is-open' : ''}`} inert={!open} onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={panelRef} className="data-drawer" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="data-drawer-head">
          <div className="data-drawer-heading">
            <h2 id={titleId} ref={titleRef} tabIndex={-1} className="data-drawer-title">{country ? country.name : ''}</h2>
            {rec ? (
              <dl className="world-kpis">
                <div><dt>Songs</dt><dd>{rec.songs}</dd></div>
                <div><dt>Artists</dt><dd>{rec.artists}</dd></div>
                <div><dt>Songs per artist</dt><dd>{rec.ratio.toFixed(1)}</dd></div>
                <div><dt>Share of placed songs</dt><dd>{agg.placedSongs ? `${Math.round((rec.songs / agg.placedSongs) * 100)}%` : '0%'}</dd></div>
              </dl>
            ) : (
              <p className="data-drawer-sub">No songs in this window.</p>
            )}
          </div>
          <button type="button" className="data-drawer-close" onClick={onClose} aria-label="Close country panel">Close</button>
        </div>
        <div className="data-drawer-body">
          {insights.length > 0 && (
            <ul className="world-insights">{insights.map(i => <li key={i.kind + i.text}>{i.text}</li>)}</ul>
          )}
          {rec && (
            <>
              <div className="world-drawer-tools">
                <Toggle label="List" value={tab} options={[['songs', 'Songs'], ['artists', 'Artists']]} onChange={setTab} />
                <label className="world-visually-hidden" htmlFor={`${titleId}-q`}>Filter by title or artist</label>
                <ClearableField value={query} onClear={() => setQuery('')} label="Clear filter">
                  <input id={`${titleId}-q`} className="world-drawer-search" type="search" placeholder="Filter title or artist" value={query} onChange={e => setQuery(e.target.value)} />
                </ClearableField>
              </div>
              {tab === 'songs' ? (
                <>
                  {cappedSongs.length === 0 && <p className="data-drawer-empty">No matching songs.</p>}
                  {shownSongs.length > 0 && <SongListActions key={`${shownSongs.length}:${shownSongs[0].id}:${shownSongs[shownSongs.length - 1].id}`} songs={shownSongs} />}
                  <ul className="data-drawer-list">
                    {cappedSongs.map(s => (
                      <li key={s.id} className="data-drawer-row">
                        <Link className="data-drawer-item" to={`/song/${s.id}`} state={{ fromLabel: 'Back to World', ...step }}>
                          <span className="data-drawer-item-title">{s.t}</span>
                          <span className="data-drawer-item-meta">{[s.a, s.y].filter(Boolean).join(' · ')}</span>
                        </Link>
                        <AddToPlaylistButton song={{ id: s.id, title: s.t }} />
                      </li>
                    ))}
                  </ul>
                  {shownSongs.length > LIMIT && <p className="data-drawer-more">{`Showing ${LIMIT} of ${shownSongs.length} matching songs.`}</p>}
                </>
              ) : (
                <>
                  {shownArtists.length === 0 && <p className="data-drawer-empty">No matching artists.</p>}
                  <ul className="data-drawer-list">
                    {shownArtists.slice(0, LIMIT).map(({ artist, n }) => (
                      <li key={artist.id}>
                        <Link className="data-drawer-item" to={`/artist/${artist.id}`} state={{ fromLabel: 'Back to World' }}>
                          <span className="data-drawer-item-title">{artist.n}</span>
                          <span className="data-drawer-item-meta">{n} {n === 1 ? 'song' : 'songs'} here</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default CountryDrawer;
