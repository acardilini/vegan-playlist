import { useState } from 'react';
import { useMyPlaylist } from '../utils/myPlaylistStore';
import { fetchSongsByIds } from '../api/playlistExportApi';
import YouTubeParts from './YouTubeParts';

const CHUNK = 300; // /songs/by-ids takes at most 300 ids a call

// "Add all" and "Open all in YouTube" for any list of songs a drawer shows. The songs only need `{id, t}`. The ids are
// the whole list (not just the rows on screen). Open is two steps on purpose, as under Browse: it loads each song's
// video, then shows the link(s) to press, because a link opened after waiting on the network is blocked by phone
// pop-up blockers. A long list shows as a compact row of part buttons (1-50, 51-100, ...), not one button per line.
// The parent keys this by its list, so a different list starts fresh.
function SongListActions({ songs }) {
  const { addSongs } = useMyPlaylist();
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(null);
  const [message, setMessage] = useState('');
  if (!songs || songs.length === 0) return null;

  const openAll = async () => {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const out = [];
      for (let i = 0; i < songs.length; i += CHUNK) {
        out.push(...await fetchSongsByIds(songs.slice(i, i + CHUNK).map(s => s.id)));
      }
      setLoaded(out);
      setMessage('The YouTube list is ready.');
    } catch {
      setMessage('Could not load the list. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="song-list-actions">
      <div className="song-list-actions-buttons">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => addSongs(songs.map(s => ({ id: s.id, title: s.t })))}>
          {`Add all ${songs.length} to my playlist`}
        </button>
        <button type="button" className="btn btn-secondary btn-sm" aria-disabled={busy} onClick={openAll}>
          {busy ? 'Loading…' : `Open all ${songs.length} in YouTube`}
        </button>
      </div>
      <p className="visually-hidden" role="status">{message}</p>
      {loaded && <YouTubeParts songs={loaded} compact />}
    </div>
  );
}

export default SongListActions;
