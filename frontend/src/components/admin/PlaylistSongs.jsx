import { useState } from 'react';
import { SONGS_SHOWN, visibleSongs, releaseLine, songMark } from '../../utils/songCheck';
import { shortAddress } from '../../utils/artistLinks';

// The artist's published songs, above the links: what the curator compares a page against.
function PlaylistSongs({ songs, songChecks }) {
  const [all, setAll] = useState(false);
  const { checks, last } = songChecks;
  const result = last ? checks.get(last)?.result : null; // the page checked last
  return (
    <div className="aw-songs">
      <div className="aw-songs-head">
        On the playlist{songs.length > 0 && ` · ${songs.length} ${songs.length === 1 ? 'song' : 'songs'}`}
      </div>
      {songs.length === 0 && <div className="band-muted">No published songs yet</div>}
      {result && !result.label_no_match && <div className="aw-songs-note">Marks are for {shortAddress(last)}</div>}
      {songs.length > 0 && (
        <ul className="aw-songs-list">
          {visibleSongs(songs, all).map((s) => {
            const mark = songMark(result, s.id);
            return (
              <li key={s.id} className="aw-song">
                <span className="aw-song-title">{s.title}</span>
                <span className="aw-song-release">{releaseLine(s)}</span>
                {mark && <span className={`aw-song-mark${mark.found ? ' is-found' : ''}`}>{mark.found ? '✓ ' : ''}{mark.text}</span>}
              </li>
            );
          })}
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
