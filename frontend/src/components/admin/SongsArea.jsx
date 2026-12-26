import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { adminFetch } from '../../api/adminApi';
import QueueRail from './QueueRail';
import SongQueueList from './SongQueueList';
import AddSongPanel from './AddSongPanel';
import InboxList from './InboxList';
import ReportsList from './ReportsList';
import SpotifyLists from './SpotifyLists';
import JunkLyricsList from './JunkLyricsList';
import LanguagesReview from './LanguagesReview';

const DEFAULT_QUEUE = 'to-process';
// Only these queues are selectable — Needs analysis is rail-disabled (reserved for
// sub-project B). Guard against a stale/typo'd ?queue= landing on a queue that can't
// render. 'inbox' renders InboxList, 'reports' ReportsList, and 'spotify' SpotifyLists; the rest render SongQueueList.
const SELECTABLE_QUEUES = [
  'inbox', 'reports', 'languages', 'to-process', 'needs-lyrics', 'needs-cover', 'needs-album', 'needs-released', 'needs-language', 'check-transcripts', 'needs-genre', 'genre-from-artist', 'genre-from-audio', 'genre-conflicts', 'needs-video', 'no-video', 'broken-video', 'junk-lyrics', 'needs-sample-approval', 'check-links', 'polish-summaries',
  'to-transcribe', 'lyrics-on-hold', 'remind-later', 'to-finalise', 'live', 'all', 'featured', 'spotify',
];

function SongsArea() {
  const [params, setParams] = useSearchParams();
  const rawQueue = params.get('queue');
  const activeQueue = SELECTABLE_QUEUES.includes(rawQueue) ? rawQueue : DEFAULT_QUEUE;
  const [counts, setCounts] = useState(null);
  const [langCount, setLangCount] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadCounts = useCallback(() => {
    adminFetch('/api/admin/curation/counts')
      .then(r => r.ok ? r.json() : null)
      .then(setCounts)
      .catch(() => setCounts(null));
    // Review languages is not a queue: its rail count is the songs waiting in its three tabs.
    adminFetch('/api/admin/language-review/counts')
      .then(r => r.ok ? r.json() : null)
      .then((d) => setLangCount(d ? d.english + d.other + d.low : null))
      .catch(() => setLangCount(null));
  }, []);

  useEffect(() => { loadCounts(); }, [loadCounts]);

  const selectQueue = (key) => setParams({ queue: key });

  return (
    <div>
      <div className="queue-toolbar">
        <h1>Songs</h1>
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}>+ Add a song</button>
      </div>
      <div className="songs-layout">
        <QueueRail counts={counts && langCount !== null ? { ...counts, languages: langCount } : counts} activeQueue={activeQueue} onSelect={selectQueue} />
        {activeQueue === 'inbox'
          ? <InboxList refreshKey={refreshKey} onChanged={() => { loadCounts(); setRefreshKey(k => k + 1); }} />
          : activeQueue === 'reports'
          ? <ReportsList refreshKey={refreshKey} onChanged={() => { loadCounts(); setRefreshKey(k => k + 1); }} />
          : activeQueue === 'languages'
            ? <LanguagesReview onChanged={loadCounts} />
          : activeQueue === 'spotify'
            ? <SpotifyLists />
            : activeQueue === 'junk-lyrics'
              ? <JunkLyricsList refreshKey={refreshKey} onChanged={() => { loadCounts(); setRefreshKey(k => k + 1); }} />
              : <SongQueueList queue={activeQueue} refreshKey={refreshKey} onChanged={loadCounts} />}
      </div>
      {showAdd && (
        <AddSongPanel
          onClose={() => setShowAdd(false)}
          onAdded={() => { loadCounts(); setRefreshKey(k => k + 1); }}
        />
      )}
    </div>
  );
}
export default SongsArea;
