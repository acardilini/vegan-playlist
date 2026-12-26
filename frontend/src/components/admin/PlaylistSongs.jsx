import { useState } from 'react';
import { SONGS_SHOWN, visibleSongs, releaseLine } from '../../utils/songCheck';

// The artist's published songs, above the links: what the curator compares a page against.
function PlaylistSongs({ songs }) {
  const [all, setAll] = useState(false);
  return (
    <div className="aw-songs">
      <div className="aw-songs-head">
        On the playlist{songs.length > 0 && ` · ${songs.length} ${songs.length === 1 ? 'song' : 'songs'}`}
      </div>
      {songs.length === 0 && <div className="band-muted">No published songs yet</div>}
      {songs.length > 0 && (
        <ul className="aw-songs-list">
          {visibleSongs(songs, all).map((s) => (
            <li key={s.id} className="aw-song">
              <span className="aw-song-title">{s.title}</span>
              <span className="aw-song-release">{releaseLine(s)}</span>
            </li>
          ))}
        </ul>
      )}
      {songs.length > SONGS_SHOWN && (
        <button type="button" className="btn btn-ghost btn-sm" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `Show all ${songs.length}`}
        </button>
      )}
    </div>
  );
}

export default PlaylistSongs;
