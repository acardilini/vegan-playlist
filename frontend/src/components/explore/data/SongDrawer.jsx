import { useEffect, useId, useRef } from 'react';
import { Link } from 'react-router-dom';
import { DRAWER_LIMIT, capSongs, songSubline, songTags } from './drawerModel';
import { listState } from '../../../utils/songListNav';
import AddToPlaylistButton from '../../AddToPlaylistButton';
import SongListActions from '../../SongListActions';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// The song list a lens opens when a mark is clicked. A modal dialog: focus moves to the title on open, Tab stays inside,
// Escape or a click on the backdrop closes, focus goes back to whatever opened it, and it is inert while closed.
// A chart mark is not focusable, so a drawer opened from one has no opener to return to: `returnFocusRef` (optional)
// names a stable element that takes focus instead (also when the opener was removed while the drawer was open).
// Every title, artist and tag below is a React text node; nothing here builds markup from song data.
function SongDrawer({ open, title, sub, songs, labels, browseHref, note, onClose, returnFocusRef }) {
  const titleId = useId();
  const panelRef = useRef(null);
  const titleRef = useRef(null);
  const { shown, hidden } = capSongs(songs, DRAWER_LIMIT);
  const stepState = listState(shown.map((s) => s.id));

  // Move focus in on open; give it back to the opener on close (or unmount).
  useEffect(() => {
    if (!open) return undefined;
    const opener = document.activeElement;
    const fallback = returnFocusRef;
    titleRef.current?.focus();
    return () => {
      if (opener && opener !== document.body && opener.isConnected && typeof opener.focus === 'function') {
        opener.focus({ preventScroll: true });
        return;
      }
      const el = fallback && fallback.current;
      if (el && el.isConnected && typeof el.focus === 'function') el.focus({ preventScroll: true });
    };
  }, [open, returnFocusRef]);

  // Escape closes; Tab and Shift+Tab wrap inside the panel (also when focus has drifted onto the page body).
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const panel = panelRef.current;
      if (!panel) return;
      const items = [...panel.querySelectorAll(FOCUSABLE)];
      if (items.length === 0) {
        e.preventDefault();
        titleRef.current?.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!panel.contains(active)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && (active === first || active === titleRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <div
      role="presentation"
      className={`data-drawer-backdrop${open ? ' is-open' : ''}`}
      inert={!open}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div ref={panelRef} className="data-drawer" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="data-drawer-head">
          <div className="data-drawer-heading">
            <h2 id={titleId} ref={titleRef} tabIndex={-1} className="data-drawer-title">{title}</h2>
            {sub && <p className="data-drawer-sub">{sub}</p>}
            {note && <p className="data-drawer-note">{note}</p>}
          </div>
          <button type="button" className="data-drawer-close" onClick={onClose} aria-label="Close song list">Close</button>
        </div>
        <div className="data-drawer-body">
          {shown.length === 0 && <p className="data-drawer-empty">No matching songs.</p>}
          {shown.length > 0 && <SongListActions key={`${songs.length}:${songs[0].id}:${songs[songs.length - 1].id}`} songs={songs} />}
          {shown.length > 0 && (
            <ul className="data-drawer-list">
              {shown.map(song => (
                <li key={song.id} className="data-drawer-row">
                  <Link className="data-drawer-item" to={`/song/${song.id}`} state={{ fromLabel: 'Back to Data', ...stepState }}>
                    <span className="data-drawer-item-title">{song.t}</span>
                    <span className="data-drawer-item-meta">{songSubline(song)}</span>
                    <span className="data-drawer-tags">
                      {songTags(song, labels).map((tag, i) => <span key={i} className="data-drawer-tag">{tag}</span>)}
                    </span>
                  </Link>
                  <AddToPlaylistButton song={{ id: song.id, title: song.t }} />
                </li>
              ))}
            </ul>
          )}
          {hidden > 0 && <p className="data-drawer-more">{`Showing ${DRAWER_LIMIT} of ${shown.length + hidden} matching songs.`}</p>}
          {browseHref && <Link className="data-drawer-browse" to={browseHref}>Browse these songs ↗</Link>}
        </div>
      </div>
    </div>
  );
}

export default SongDrawer;
