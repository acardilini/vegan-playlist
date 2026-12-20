import { useState } from 'react';
import { useMyPlaylist } from '../utils/myPlaylistStore';
import { fetchSearchExport } from '../api/playlistExportApi';
import YouTubeParts from './YouTubeParts';

// Under a filtered Browse result: take EVERY matching song (not just this page) to My playlist or to YouTube.
// "Open all" is two steps on purpose: it loads the list, then shows the YouTube link(s) to press. A link opened
// after waiting on the network is blocked by phone pop-up blockers; a link the visitor presses is not.
// The parent keys this component by the search, so a new search starts it fresh.
function BrowseBulkActions({ total, exportQuery }) {
  const { addSongs } = useMyPlaylist();
  const [busy, setBusy] = useState(null); // 'add' | 'open' | null
  const [opened, setOpened] = useState(null); // { songs, total }
  const [message, setMessage] = useState('');

  const run = async (kind) => {
    if (busy) return;
    setBusy(kind);
    setMessage('');
    try {
      const data = await fetchSearchExport(exportQuery);
      if (kind === 'add') {
        addSongs(data.songs.map((s) => ({ id: s.id, title: s.title })));
      } else {
        setOpened(data);
        setMessage(data.songs.length < data.total
          ? `The YouTube list is ready. It holds the first ${data.songs.length} of ${data.total} songs.`
          : 'The YouTube list is ready.');
      }
    } catch {
      setMessage('Could not load the list. Try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="browse-bulk">
      <div className="browse-bulk-buttons">
        <button type="button" className="btn btn-secondary btn-sm" aria-disabled={busy === 'add'} onClick={() => run('add')}>
          {busy === 'add' ? 'Adding…' : `Add all ${total} to my playlist`}
        </button>
        <button type="button" className="btn btn-secondary btn-sm" aria-disabled={busy === 'open'} onClick={() => run('open')}>
          {busy === 'open' ? 'Loading…' : `Open all ${total} in YouTube`}
        </button>
      </div>
      <p className="visually-hidden" role="status">{message}</p>
      {message && <p className="youtube-parts-note" aria-hidden="true">{message}</p>}
      {opened && <YouTubeParts songs={opened.songs} />}
    </div>
  );
}

export default BrowseBulkActions;
