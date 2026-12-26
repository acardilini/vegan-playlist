import { memberList } from '../utils/artistFactsText';
import { groupReleases, factsLine, listenLinks, formatDuration, thumbnail } from '../utils/artistPageModel';
import { listState } from '../utils/songListNav';
import { useState, useEffect } from 'react';
import useDocumentTitle from './useDocumentTitle';
import { titles } from '../utils/siteTitles';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { spotifyService } from '../api/spotifyService';
import SuggestCorrection from './SuggestCorrection';
import AddToPlaylistButton from './AddToPlaylistButton';
import AddAllSongsButton from './AddAllSongsButton';

// One song: a whole release on its own (with its cover and where it came from), or a line under a release heading.
function SongRow({ song, state, release }) {
  return (
    <li className={`artist-track${release ? '' : ' is-child'}`}>
      {release && (release.cover
        ? <img className="artist-cover" src={release.cover} alt="" />
        : <span className="artist-cover" />)}
      <div className="artist-track-text">
        <h3><Link to={`/song/${song.id}`} state={state} className="card-link">{song.title}</Link></h3>
        {release?.subtitle && <span>{release.subtitle}</span>}
      </div>
      <span className="artist-track-time">{formatDuration(song.duration_ms)}</span>
      <AddToPlaylistButton song={{ id: song.id, title: song.title }} />
    </li>
  );
}

function ArtistDetailPage() {
  const { artistId } = useParams();
  const navigate = useNavigate();
  const [artistData, setArtistData] = useState(null);
  useDocumentTitle(artistData && artistData.artist ? titles.artistTitle(artistData.artist.name) : null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchArtistData = async () => {
      try {
        setLoading(true);
        const data = await spotifyService.getArtist(artistId);
        setArtistData(data);
      } catch (err) {
        console.error('Error fetching artist:', err);
        setError('Failed to load artist details');
      } finally {
        setLoading(false);
      }
    };

    if (artistId) {
      fetchArtistData();
    }
  }, [artistId]);

  if (loading) {
    return (
      <div className="artist-detail-container loading">
        <div className="loading-content">
          <p>Loading artist details…</p>
        </div>
      </div>
    );
  }

  if (error || !artistData) {
    return (
      <div className="artist-detail-container error">
        <h2>Artist not found</h2>
        <p>{error || 'The artist you\'re looking for doesn\'t exist.'}</p>
        <button className="back-button" onClick={() => navigate(-1)}>
          ← Go back
        </button>
      </div>
    );
  }

  const { artist, songs, stats } = artistData;
  const releases = groupReleases(songs);
  const inOrder = releases.flatMap((r) => r.songs);
  const songListState = listState(inOrder.map((s) => s.id));
  const photo = thumbnail(artist.images, 400);
  const links = listenLinks(artist);
  const members = memberList(artist.facts);

  return (
    <div className="artist-detail-container">
      <div className="artist-page-top">
        <button className="back-button" onClick={() => navigate(-1)}>← Back</button>
        <button className="share-button" onClick={() => navigator.clipboard.writeText(window.location.href)}>Share</button>
      </div>

      <header className="artist-head">
        {photo && <div className="artist-head-photo"><img src={photo} alt={artist.name} /></div>}
        <div className="artist-head-text">
          <h1>{artist.name}</h1>
          <p className="artist-head-facts">{factsLine(artist.facts, stats.total_songs)}</p>
          {artist.genres?.length > 0 && <p className="artist-head-genres">{artist.genres.join(' · ')}</p>}
          {links.length > 0 && (
            <div className="artist-head-links" role="group" aria-label="Listen on">
              <span className="listen-label">Listen on</span>
              {links.map((l) => (
                <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">{l.label}</a>
              ))}
            </div>
          )}
        </div>
      </header>

      {artist.vegan_advocacy_notes && (
        <section className="artist-advocacy">
          <h2>Vegan advocacy</h2>
          <p>{artist.vegan_advocacy_notes}</p>
        </section>
      )}

      <section>
        <div className="artist-songs-head">
          <h2>Songs</h2>
          {inOrder.length > 1 && <AddAllSongsButton songs={inOrder} label={`Add all ${inOrder.length}`} />}
        </div>
        <ul className="artist-releases">
          {releases.map((release) => (release.single ? (
            <SongRow key={release.name} song={release.songs[0]} state={songListState} release={release} />
          ) : (
            <li key={release.name} className="artist-release">
              <div className="artist-release-head">
                {release.cover ? <img className="artist-cover" src={release.cover} alt="" /> : <span className="artist-cover" />}
                <div className="artist-track-text">
                  <h3>{release.name}</h3>
                  <span>{release.subtitle}</span>
                </div>
              </div>
              <ul>
                {release.songs.map((song) => <SongRow key={song.id} song={song} state={songListState} />)}
              </ul>
            </li>
          )))}
        </ul>
      </section>

      {(artist.bio || members.length > 0) && (
        <section className="artist-about">
          <h2>About</h2>
          {artist.bio && <p>{artist.bio}</p>}
          {members.length > 0 && (
            <p className="artist-members">
              Members:{' '}
              {members.map((m, i) => (
                <span key={m.name} className="artist-member">
                  {i > 0 && ', '}{m.name}
                  {m.vegan && <span className="vmark-public" role="img" aria-label="vegan" title="Vegan">V</span>}
                  {m.former && ' (former)'}
                </span>
              ))}
            </p>
          )}
        </section>
      )}

      <SuggestCorrection type="artist" id={artistId} />
    </div>
  );
}

export default ArtistDetailPage;
