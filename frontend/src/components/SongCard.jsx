import { Link } from 'react-router-dom';
import MoodBadge from './MoodBadge';
import GENRE_HIERARCHY from '../../../backend/data/genre_hierarchy.json';
import { parentGenreOf } from '../utils/genreHierarchy';
import { listState } from '../utils/songListNav';
import AddToPlaylistButton from './AddToPlaylistButton';

// `songList` (optional): the ids of the list this card sits in, so the song page can offer Previous / Next.
function SongCard({ song, songId, songList }) {
  // Format duration from milliseconds
  const formatDuration = (durationMs) => {
    const minutes = Math.floor(durationMs / 60000);
    const seconds = Math.floor((durationMs % 60000) / 1000);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  // Get album artwork (null → striped placeholder, never a blank box)
  const getArtwork = () => {
    if (song.album_images && song.album_images.length > 0) {
      const mediumImage = song.album_images.find(img => img.width === 300);
      return mediumImage ? mediumImage.url : song.album_images[0].url;
    }
    return null;
  };

  // The song's effective genre (served by the API: its own genre, else its artist's first - the same
  // value the browse Genre filter uses) and the parent it files under in the shared hierarchy.
  const getPrimaryGenre = () => song.genre || null;
  const getParentGenre = () => parentGenreOf(GENRE_HIERARCHY, song.genre);

  return (
    <div className="song-card">
      <div className="song-artwork">
        {getArtwork() ? (
          <img
            src={getArtwork()}
            alt=""
            loading="lazy"
          />
        ) : (
          <div className="artwork-placeholder" aria-hidden="true">
            <span>album cover</span>
          </div>
        )}

        {/* Mood badge overlay */}
        <div className="mood-badge-overlay">
          <MoodBadge song={song} size="small" />
        </div>
      </div>

      <div className="song-info">
        {/* The title is the card's one real link; its ::after stretches over the whole card, so the card is clickable. */}
        <h3 className="song-title">
          <Link to={`/song/${songId}`} state={listState(songList)} className="card-link">{song.title}</Link>
        </h3>
        <div className="song-artist-row">
          <p className="song-artist">
            {Array.isArray(song.artists) ? song.artists.join(', ') : song.artists}
          </p>
          <AddToPlaylistButton song={{ id: songId, title: song.title }} />
        </div>

        <div className="song-facts">
          {/* Show genre information if available */}
          {(getPrimaryGenre() || getParentGenre()) && (
            <div className="song-genre-info">
              {getParentGenre() && (
                <span className="song-parent-genre">{getParentGenre()}</span>
              )}
              {getPrimaryGenre() && getPrimaryGenre() !== getParentGenre() && (
                <span className="song-genre">{getPrimaryGenre()}</span>
              )}
            </div>
          )}

          <div className="song-meta">
            <span className="song-year">
              {song.release_date ? new Date(song.release_date).getFullYear() : 'Unknown'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="song-duration">{formatDuration(song.duration_ms)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SongCard;
