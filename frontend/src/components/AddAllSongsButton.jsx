import { useMyPlaylist } from '../utils/myPlaylistStore';

// "Add all N songs" for a list the page already holds (an artist's songs). The result is announced through the
// app's status region (see PlaylistStatus).
function AddAllSongsButton({ songs }) {
  const { addSongs } = useMyPlaylist();
  if (!songs || songs.length === 0) return null;
  return (
    <button type="button" className="btn btn-secondary btn-sm" onClick={() => addSongs(songs.map((s) => ({ id: s.id, title: s.title })))}>
      Add all {songs.length} song{songs.length === 1 ? '' : 's'} to my playlist
    </button>
  );
}

export default AddAllSongsButton;
