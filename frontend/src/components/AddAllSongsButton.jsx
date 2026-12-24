import { useMyPlaylist } from '../utils/myPlaylistStore';

// "Add all N songs" for a list the page already holds (an artist's songs). The result is announced through the
// app's status region (see PlaylistStatus). `label` shortens the text where the context already says the rest; the
// full sentence stays the button's accessible name and starts with the visible words.
function AddAllSongsButton({ songs, label }) {
  const { addSongs } = useMyPlaylist();
  if (!songs || songs.length === 0) return null;
  const full = `Add all ${songs.length} song${songs.length === 1 ? '' : 's'} to my playlist`;
  return (
    <button type="button" className="btn btn-secondary btn-sm" aria-label={label ? `${label} songs to my playlist` : undefined}
      onClick={() => addSongs(songs.map((s) => ({ id: s.id, title: s.title })))}>
      {label || full}
    </button>
  );
}

export default AddAllSongsButton;
