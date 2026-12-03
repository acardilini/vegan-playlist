import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { adminFetch } from '../api/adminApi';
import { statusPill, yesNo, rejectedMessage, rejectFailureMessage, formatAdded, needsRejectConfirm, rejectConfirmText } from '../utils/duplicateModel';

// Data-quality tab: duplicate detection + Spotify validation. Song intake (sync) lives in the Staging tab.
// Duplicates are dealt with by REJECTING a song (reversible, keeps its lyrics/analysis/videos/Spotify id);
// the scan skips rejected songs. The Spotify Issues tab still deletes permanently, with a confirm.
function DuplicateManager() {
  // The tab lives in the URL (?tab=spotify-validation) so the workbench's back button can return to the same tab.
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'spotify-validation' ? 'spotify-validation' : 'duplicates';
  const [duplicateGroups, setDuplicateGroups] = useState([]);
  const [dupSummary, setDupSummary] = useState(null);
  const [suspiciousSongs, setSuspiciousSongs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null); // the song being rejected / removed; blocks a second click
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadDuplicates = useCallback(async () => {
    setLoading(true);
    try {
      const response = await adminFetch('/api/admin/duplicate-songs');
      const data = await response.json().catch(() => ({}));
      if (data.success) {
        setDuplicateGroups(data.duplicateGroups);
        setDupSummary(data.summary);
      } else {
        setError(data.error || 'Failed to load duplicates');
      }
    } catch {
      setError('Failed to connect to server');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSpotifyValidation = useCallback(async () => {
    setLoading(true);
    try {
      const response = await adminFetch('/api/admin/spotify-validation');
      const data = await response.json().catch(() => ({}));
      if (data.success) {
        setSuspiciousSongs(data.suspiciousSongs);
      } else {
        setError(data.error || 'Failed to load Spotify validation');
      }
    } catch {
      setError('Failed to connect to server');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'duplicates') loadDuplicates();
    else loadSpotifyValidation();
  }, [activeTab, loadDuplicates, loadSpotifyValidation]);

  const switchTab = (tab) => {
    setMessage(''); setError('');
    setSearchParams(tab === 'spotify-validation' ? { tab } : {}, { replace: true });
  };

  const rescan = () => { setMessage(''); setError(''); loadDuplicates(); };

  const reject = async (song) => {
    if (busyId !== null) return;
    if (needsRejectConfirm(song) && !window.confirm(rejectConfirmText(song))) return;
    setBusyId(song.id); setMessage(''); setError('');
    try {
      const res = await adminFetch(`/api/admin/songs/${song.id}/reject`, { method: 'POST', body: {} });
      const body = await res.json().catch(() => ({}));
      if (res.ok) {
        setMessage(rejectedMessage(song));
        await loadDuplicates();
      } else {
        setError(rejectFailureMessage(res.status, body));
        if (res.status === 404) await loadDuplicates();
      }
    } catch {
      setError(rejectFailureMessage(0, null));
    } finally {
      setBusyId(null);
    }
  };

  const dismissGroup = async (group) => {
    setMessage(''); setError('');
    try {
      const res = await adminFetch('/api/admin/duplicate-dismiss', {
        method: 'POST',
        body: { songIds: group.songs.map((s) => s.id) },
      });
      const data = await res.json().catch(() => ({}));
      if (data.success) {
        setMessage('Marked as not a duplicate. It will not be flagged again.');
        await loadDuplicates();
      } else {
        setError(data.error || 'Failed to dismiss');
      }
    } catch {
      setError('Failed to dismiss group');
    }
  };

  // Spotify Issues tab only: a permanent delete, so it keeps its confirm.
  const removeSong = async (song) => {
    if (busyId !== null) return;
    if (!window.confirm('Permanently remove this song? This cannot be undone.')) return;
    setBusyId(song.id); setMessage(''); setError('');
    try {
      const res = await adminFetch(`/api/admin/songs/${song.id}`, { method: 'DELETE', body: { reason: 'removed-from-spotify' } });
      const data = await res.json().catch(() => ({}));
      if (data.success) {
        setMessage(data.message);
        await loadSpotifyValidation();
      } else {
        setError(data.error || 'Failed to remove song');
      }
    } catch {
      setError('Failed to remove song');
    } finally {
      setBusyId(null);
    }
  };

  const renderDuplicates = () => (
    <>
      <div className="dm-bar">
        <h2 className="dm-title">Duplicate songs</h2>
        <button type="button" className="btn btn-secondary btn-sm" onClick={rescan} disabled={loading}>
          {loading ? 'Scanning…' : 'Rescan'}
        </button>
      </div>
      {dupSummary && (
        <p className="admin-stub">
          {dupSummary.songsInDuplicates} songs in {dupSummary.duplicateGroups} groups, {dupSummary.totalSongs} scanned. Rejected songs are not scanned.
        </p>
      )}
      {duplicateGroups.length === 0 && !loading && dupSummary && <p className="admin-stub">No duplicate songs found.</p>}
      {duplicateGroups.map((group) => (
        <section key={group.groupId} className="wb-panel dm-group">
          <div className="dm-group-head">
            <h3 className="dm-group-title">Group {group.groupId}</h3>
            <span className="adm-pill">{group.confidence} confidence</span>
            <button type="button" className="btn btn-secondary btn-sm dm-dismiss" onClick={() => dismissGroup(group)} disabled={busyId !== null}>
              Not a duplicate
            </button>
          </div>
          <ul className="adm-list">
            <li className="adm-head" aria-hidden="true">
              <span className="adm-col-name">Song</span>
              <span className="dm-col-status">Status</span>
              <span className="dm-col-narrow">Lyrics</span>
              <span className="dm-col-narrow">Analysis</span>
              <span className="dm-col-narrow">Videos</span>
              <span className="dm-col-narrow">Spotify</span>
              <span className="dm-col-added">Added</span>
              <span className="dm-col-act" />
            </li>
            {group.songs.map((song) => {
              const pill = statusPill(song);
              const label = `${song.title} by ${song.artists || 'unknown artist'}`;
              return (
                <li key={song.id} className="adm-row">
                  <span className="adm-col-name" title={`${label}${song.album_name ? ` · ${song.album_name}` : ''}`}>
                    <Link to={`/admin/song/${song.id}`} state={{ backTo: '/admin/data-quality', backLabel: 'Back to Duplicate songs' }}
                      title="Open this song in the workbench"><strong>{song.title}</strong></Link>
                    <span className="dm-sub"> by {song.artists || 'unknown artist'}{song.album_name ? ` · ${song.album_name}` : ''}</span>
                  </span>
                  <span className="dm-col-status">
                    <span className={`adm-pill${pill.tone ? ` is-${pill.tone}` : ''}`}>{pill.label}</span>
                  </span>
                  <span className="dm-col-narrow">{yesNo(song.has_lyrics)}</span>
                  <span className="dm-col-narrow">{yesNo(song.has_analysis)}</span>
                  <span className="dm-col-narrow">{song.video_count}</span>
                  <span className="dm-col-narrow">{yesNo(song.has_spotify_id)}</span>
                  <span className="dm-col-added">{formatAdded(song.created_at)}</span>
                  <span className="dm-col-act">
                    <button type="button" className="btn btn-secondary btn-sm" aria-label={`Reject ${label}`}
                      title="Reject this song (reversible: use Re-include in the song workbench)"
                      onClick={() => reject(song)} disabled={busyId !== null}>
                      Reject
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );

  const renderSpotifyValidation = () => (
    <>
      <div className="dm-bar">
        <h2 className="dm-title">Spotify issues</h2>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setMessage(''); setError(''); loadSpotifyValidation(); }} disabled={loading}>
          {loading ? 'Checking…' : 'Check again'}
        </button>
      </div>
      <p className="admin-stub">Spotify songs with zero popularity, no preview, or few markets may have been removed from Spotify.</p>
      {suspiciousSongs.length === 0 && !loading && <p className="admin-stub">All Spotify songs look healthy.</p>}
      {suspiciousSongs.length > 0 && (
        <ul className="adm-list">
          <li className="adm-head" aria-hidden="true">
            <span className="adm-col-name">Song</span>
            <span className="dm-col-narrow">Popularity</span>
            <span className="dm-col-narrow">Markets</span>
            <span className="dm-col-issues">Issues</span>
            <span className="dm-col-link" />
            <span className="dm-col-act" />
          </li>
          {suspiciousSongs.map((song) => (
            <li key={song.id} className="adm-row">
              <span className="adm-col-name" title={`${song.title} by ${song.artists}${song.album_name ? ` · ${song.album_name}` : ''}`}>
                <Link to={`/admin/song/${song.id}`} state={{ backTo: '/admin/data-quality?tab=spotify-validation', backLabel: 'Back to Spotify issues' }}
                  title="Open this song in the workbench"><strong>{song.title}</strong></Link>
                <span className="dm-sub"> by {song.artists}{song.album_name ? ` · ${song.album_name}` : ''}</span>
              </span>
              <span className="dm-col-narrow">{song.popularity}</span>
              <span className="dm-col-narrow">{song.marketCount || (song.available_markets ? song.available_markets.length : 0)}</span>
              <span className="dm-col-issues">
                {song.issues.map((issue) => <span key={issue} className="adm-pill is-warn">{issue}</span>)}
              </span>
              <span className="dm-col-link">
                {song.spotify_url && <a href={song.spotify_url} target="_blank" rel="noreferrer">Check on Spotify</a>}
              </span>
              <span className="dm-col-act">
                <button type="button" className="btn btn-secondary btn-sm" aria-label={`Remove ${song.title} permanently`}
                  onClick={() => removeSong(song)} disabled={busyId !== null}>
                  Remove
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );

  return (
    <div className="dm">
      <div className="dm-tabs">
        <button type="button" className={`btn btn-sm ${activeTab === 'duplicates' ? 'btn-primary' : 'btn-secondary'}`}
          aria-pressed={activeTab === 'duplicates'} onClick={() => switchTab('duplicates')}>Find duplicates</button>
        <button type="button" className={`btn btn-sm ${activeTab === 'spotify-validation' ? 'btn-primary' : 'btn-secondary'}`}
          aria-pressed={activeTab === 'spotify-validation'} onClick={() => switchTab('spotify-validation')}>Spotify issues</button>
      </div>

      {message && <div className="modal-result" role="status">{message}</div>}
      {error && <div className="modal-result dm-error" role="alert">{error}</div>}

      {activeTab === 'duplicates' ? renderDuplicates() : renderSpotifyValidation()}
    </div>
  );
}

export default DuplicateManager;
