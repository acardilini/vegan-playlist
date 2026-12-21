import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useMyPlaylist } from '../utils/myPlaylistStore';
import { parseShared, sharePath } from '../utils/myPlaylist';
import { listText } from '../utils/playlistExport';
import { listState } from '../utils/songListNav';
import { fetchSongsByIds } from '../api/playlistExportApi';
import YouTubeParts from '../components/YouTubeParts';
import InfoTip from '../components/InfoTip';
import useSiteText from '../components/useSiteText';

// Copy text to the clipboard; falls back to a hidden textarea where the clipboard API is missing (older browsers,
// an insecure address). Resolves true when it worked.
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const box = document.createElement('textarea');
    box.value = text;
    box.setAttribute('readonly', '');
    box.style.position = 'fixed';
    box.style.opacity = '0';
    document.body.appendChild(box);
    box.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    document.body.removeChild(box);
    return ok;
  }
}

const songsWord = (n) => `${n} song${n === 1 ? '' : 's'}`;
const artistsOf = (song) => (Array.isArray(song.artists) ? song.artists.join(', ') : song.artists || '');

function SongRows({ songs, children }) {
  const state = listState(songs.map((s) => s.id));
  return (
    <ol className="my-playlist-list">
      {songs.map((song) => (
        <li key={song.id} className="my-playlist-row">
          <div className="my-playlist-song">
            <Link to={`/song/${song.id}`} state={state} className="my-playlist-title">{song.title}</Link>
            <span className="my-playlist-artist">{artistsOf(song)}</span>
          </div>
          {children && children(song)}
        </li>
      ))}
    </ol>
  );
}

// The Open / Copy buttons both views share. `shareIds` adds "Copy share link" (own list only); `extra` is more
// controls for the same row (the own list puts Clear list there, at the top, so it is reachable without scrolling).
function TakeItAway({ songs, shareIds, extra }) {
  const [note, setNote] = useState('');
  const run = async (text, done) => {
    setNote((await copyText(text)) ? done : 'Could not copy. Select the text and copy it yourself.');
  };
  return (
    <div className="my-playlist-actions">
      <YouTubeParts songs={songs} />
      <div className="my-playlist-copy">
        <button type="button" className="btn btn-secondary" onClick={() => run(listText(songs), 'Copied the list.')}>Copy list</button>
        {shareIds && (
          <InfoTip text="Copies a link to this particular list. Anyone you send it to will see these songs." focusable={false}>
            <button type="button" className="btn btn-secondary" onClick={() => run(`${window.location.origin}${sharePath(shareIds)}`, 'Copied the share link.')}>
              Copy share link
            </button>
          </InfoTip>
        )}
        {extra}
      </div>
      <p className="my-playlist-hint">
        Copy list gives one &ldquo;Title – Artist&rdquo; line per song, to paste into a playlist converter for Spotify, Apple Music and others.
      </p>
      <p className="visually-hidden" role="status">{note}</p>
      {note && <p className="my-playlist-hint" aria-hidden="true">{note}</p>}
    </div>
  );
}

// Looks up the rows for `ids`. Returns {rows, status, missing}: rows keyed by id, status 'loading' | 'ready' | 'error',
// and the ids the server no longer lists as live.
function useSongRows(ids) {
  const [rows, setRows] = useState(() => new Map());
  const [gone, setGone] = useState(() => new Set());
  const [failed, setFailed] = useState(false);
  const key = ids.join(',');

  useEffect(() => {
    const wanted = key ? key.split(',').map(Number) : [];
    const need = wanted.filter((id) => !rows.has(id) && !gone.has(id));
    if (need.length === 0) return undefined;
    let cancelled = false;
    fetchSongsByIds(need)
      .then((songs) => {
        if (cancelled) return;
        const got = new Set(songs.map((s) => s.id));
        setRows((prev) => { const next = new Map(prev); songs.forEach((s) => next.set(s.id, s)); return next; });
        setGone((prev) => { const next = new Set(prev); need.forEach((id) => { if (!got.has(id)) next.add(id); }); return next; });
        setFailed(false);
      })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [key, rows, gone]);

  const pending = ids.some((id) => !rows.has(id) && !gone.has(id));
  return { rows, gone, status: failed ? 'error' : pending ? 'loading' : 'ready' };
}

function OwnPlaylist() {
  const { ids, persisted, removeSong, setIds, clear } = useMyPlaylist();
  const text = useSiteText();
  const { rows, gone, status } = useSongRows(ids);
  const [confirming, setConfirming] = useState(false);
  const headingRef = useRef(null);
  const keepRef = useRef(null);
  const focusId = useRef(null);

  // Songs that are no longer public drop out of the saved list.
  useEffect(() => {
    if (gone.size > 0 && ids.some((id) => gone.has(id))) setIds(ids.filter((id) => !gone.has(id)));
  }, [gone, ids, setIds]);

  useEffect(() => { if (confirming) keepRef.current?.focus(); }, [confirming]);

  const songs = ids.map((id) => rows.get(id)).filter(Boolean);

  // After Remove, focus moves to the next row's Remove button, else the previous, else the heading.
  useEffect(() => {
    const target = focusId.current;
    if (target === null) return;
    focusId.current = null;
    const el = target === 'heading' ? headingRef.current : document.querySelector(`[data-remove-id="${target}"]`);
    el?.focus();
  }, [ids]);

  const remove = (song) => {
    const i = ids.indexOf(song.id);
    focusId.current = ids[i + 1] ?? ids[i - 1] ?? 'heading';
    removeSong(song.id, song.title);
  };

  const clearControl = !confirming ? (
    <button type="button" className="btn btn-ghost" onClick={() => setConfirming(true)}>Clear list</button>
  ) : (
    <div role="group" aria-label="Clear my playlist">
      <span>Clear all {songsWord(ids.length)}?</span>{' '}
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => { focusId.current = 'heading'; clear(); setConfirming(false); }}>Yes, clear</button>{' '}
      <button type="button" className="btn btn-ghost btn-sm" ref={keepRef} onClick={() => setConfirming(false)}>Keep</button>
    </div>
  );

  return (
    <div className="page-container my-playlist">
      <div className="page-header">
        <h1 ref={headingRef} tabIndex={-1}>My playlist</h1>
        <p>{songsWord(ids.length)}</p>
        <p className="my-playlist-hint">
          {persisted
            ? text('playlist.saved', 'Saved in this browser only.')
            : 'This browser cannot save your list, so it will be lost when you close the page.'}
        </p>
      </div>

      {ids.length === 0 && (
        <div className="no-results">
          <p>{text('playlist.empty', 'Your playlist is empty. Press Add on a song to start one.')}</p>
          <p><Link to="/">Browse songs</Link> or <Link to="/explore">explore the collection</Link>.</p>
        </div>
      )}

      {ids.length > 0 && status === 'loading' && songs.length === 0 && <p className="loading-message">Loading your playlist…</p>}
      {status === 'error' && <p className="error-message">Could not load your playlist. Try again in a moment.</p>}

      {songs.length > 0 && (
        <>
          <TakeItAway songs={songs} shareIds={ids} extra={clearControl} />
          <SongRows songs={songs}>
            {(song) => (
              <button type="button" className="playlist-remove" data-remove-id={song.id} onClick={() => remove(song)}>
                Remove<span className="visually-hidden"> {song.title} from my playlist</span>
              </button>
            )}
          </SongRows>
        </>
      )}
    </div>
  );
}

function SharedPlaylist({ ids }) {
  const { addSongs } = useMyPlaylist();
  const { rows, status } = useSongRows(ids);
  const songs = ids.map((id) => rows.get(id)).filter(Boolean);
  return (
    <div className="page-container my-playlist">
      <div className="page-header">
        <h1 tabIndex={-1}>A shared playlist</h1>
        <p>{status === 'loading' ? 'Loading…' : songsWord(songs.length)}</p>
        <p className="my-playlist-hint">Someone sent you this list. It is not saved unless you add it to your own.</p>
      </div>
      {status === 'error' && <p className="error-message">Could not load this playlist. Try again in a moment.</p>}
      {status === 'ready' && songs.length === 0 && (
        <div className="no-results">
          <p>None of these songs are on the site any more.</p>
          <p><Link to="/">Browse songs</Link>.</p>
        </div>
      )}
      {songs.length > 0 && (
        <>
          <div className="my-playlist-actions">
            <button type="button" className="btn btn-primary" onClick={() => addSongs(songs.map((s) => ({ id: s.id, title: s.title })))}>
              Add these to my playlist
            </button>
          </div>
          <TakeItAway songs={songs} />
          <SongRows songs={songs} />
        </>
      )}
    </div>
  );
}

function MyPlaylistPage() {
  const { search } = useLocation();
  const shared = parseShared(search);
  return shared ? <SharedPlaylist ids={shared} /> : <OwnPlaylist />;
}

export default MyPlaylistPage;
