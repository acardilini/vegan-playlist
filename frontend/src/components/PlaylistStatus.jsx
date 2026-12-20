import { useMyPlaylist } from '../utils/myPlaylistStore';

// The app's one live region for My playlist: every Add and Remove button announces through it, so a screen reader
// hears "Added <title>. My playlist has 3 songs." once, not once per button.
function PlaylistStatus() {
  const { message } = useMyPlaylist();
  return <div className="visually-hidden" role="status" aria-live="polite">{message}</div>;
}

export default PlaylistStatus;
