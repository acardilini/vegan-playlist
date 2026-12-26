import { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { adminFetch } from '../../api/adminApi';
import { scoreText, detailText, toneOf, TIER_OPTIONS, SORT_OPTIONS } from '../../utils/transcriptConfidence';
import useSearchText from '../useSearchText';
import VideoCheck from './VideoCheck';
import ClearableField from '../ClearableField';
import { rowProblemText } from '../../utils/videoProblem';

const PAGE_SIZE = 50;
const ORIGIN_LABELS = { spotify: 'From Spotify', submission: 'From submit form', bandcheck: 'From band check', crosscheck: 'From playlist cross-check' };

const QUEUE_LABELS = {
  'to-process': 'To be processed', 'needs-lyrics': 'Needs lyrics', 'needs-cover': 'Needs cover',
  'needs-album': 'Needs album', 'needs-released': 'Needs released', 'needs-language': 'Needs language', 'check-transcripts': 'Check transcripts', 'needs-genre': 'Needs genre', 'genre-from-artist': 'Genre from artist',
  'genre-from-audio': 'Genre from audio', 'genre-conflicts': 'Genre conflicts',
  'needs-video': 'Needs video', 'no-video': 'No video available', 'broken-video': 'Broken video', 'junk-lyrics': 'Junk lyrics', 'needs-sample-approval': 'Needs sample approval', 'check-links': 'Check links', 'polish-summaries': 'Polish summaries', 'to-transcribe': 'To transcribe', 'lyrics-on-hold': 'Lyrics on hold',
  'remind-later': 'Remind me later', 'to-finalise': 'To finalise',
  'live': 'Live', 'all': 'All songs', 'featured': 'Featured',
};

function coverStyle(row) {
  // A1 rows carry has_art but not the image URL; show a placeholder unless art exists.
  return row.has_art ? {} : {};
}

function statusClass(row) {
  if (row.status === 'included' && row.published) return 'live';
  return row.status; // 'pending' | 'included' | 'rejected'
}
function statusLabel(row) {
  if (row.status === 'included' && row.published) return 'live';
  return row.status;
}

function SongQueueList({ queue, refreshKey, onChanged }) {
  const navigate = useNavigate();
  // The search, page and filters live in the address, so coming back from a song lands on the same list. Choosing a
  // queue on the rail writes an address with none of them.
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const page = Math.max(0, parseInt(params.get('page'), 10) || 0);
  const pair = params.get('pair') || '';     // genre-conflicts only: 'existingParent>audioParent', '' = all
  const sort = params.get('sort') === 'worst' ? 'worst' : 'best';  // check-transcripts only: best-first by default
  const tier = TIER_OPTIONS.some(([v]) => v === params.get('tier')) ? params.get('tier') : ''; // check-transcripts only: '' = all
  const update = useCallback((changes) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    for (const [key, value] of Object.entries(changes)) { if (value) next.set(key, String(value)); else next.delete(key); }
    return next;
  }, { replace: true }), [setParams]);
  const onQuery = useCallback((value) => update({ q: value, page: 0 }), [update]);
  const [text, setText] = useSearchText(q, onQuery, queue);
  const [data, setData] = useState(null);    // { query, rows, failed }
  const [loading, setLoading] = useState(false);
  const [pairs, setPairs] = useState([]);
  const latest = useRef(0);                  // only the newest request's answer is shown
  const rows = data ? data.rows : [];

  // The genre-conflicts queue is mostly neighbouring genres (hardcore vs metal...); a pair filter lets the
  // curator take one kind of disagreement at a time. Counts reload with the list so they track decisions.
  useEffect(() => {
    if (queue !== 'genre-conflicts') { setPairs([]); return; }
    adminFetch('/api/admin/curation/genre-conflict-pairs')
      .then(r => (r.ok ? r.json() : { pairs: [] }))
      .then(d => setPairs(d.pairs || []))
      .catch(() => setPairs([]));
  }, [queue, refreshKey]);

  const request = new URLSearchParams({ queue, q, limit: String(PAGE_SIZE), offset: String(page * PAGE_SIZE) });
  if (queue === 'genre-conflicts' && pair) request.set('pair', pair);
  if (queue === 'check-transcripts') { request.set('sort', sort); if (tier) request.set('tier', tier); }
  const query = request.toString();

  const load = useCallback(() => {
    const mine = ++latest.current;
    const show = (next) => { if (mine === latest.current) { setData({ query, ...next }); setLoading(false); } };
    setLoading(true);
    adminFetch(`/api/admin/curation/queue?${query}`)
      .then(async (r) => (r.ok ? { rows: (await r.json()).rows || [] } : { rows: [], failed: true }))
      .then(show)
      .catch(() => show({ rows: [], failed: true }));
  }, [query]);

  const unfeature = useCallback(async (id) => {
    try {
      const r = await adminFetch(`/api/admin/songs/${id}/unfeature`, { method: 'POST' });
      if (r.ok) load(); else window.alert('Failed to unfeature');
    } catch { window.alert('Request failed'); }
  }, [load]);

  useEffect(() => { load(); }, [load, refreshKey]);

  // A kept page number can be past the end once songs have left the queue.
  useEffect(() => {
    if (data && data.query === query && !data.failed && data.rows.length === 0 && page > 0) update({ page: 0 });
  }, [data, query, page, update]);

  const hasNext = rows.length === PAGE_SIZE;

  return (
    <div className="songs-main" style={{ flex: 1, minWidth: 0 }}>
      <div className="queue-toolbar">
        <h2>{QUEUE_LABELS[queue] || queue}</h2>
        <ClearableField value={text} onClear={() => setText('')}>
          <input className="input input-pill" placeholder={queue === 'all' ? 'Search all songs…' : 'Search this queue…'}
            value={text} onChange={(e) => setText(e.target.value)}
            style={{ width: 220 }} />
        </ClearableField>
        {queue === 'genre-conflicts' && pairs.length > 0 && (
          <select className="input" aria-label="Kind of disagreement" value={pair}
            onChange={(e) => update({ pair: e.target.value, page: 0 })}>
            <option value="">All disagreements ({pairs.reduce((n, p) => n + p.count, 0)})</option>
            {pairs.map((p) => (
              <option key={`${p.from}>${p.to}`} value={`${p.from}>${p.to}`}>{p.from} → {p.to} ({p.count})</option>
            ))}
          </select>
        )}
        {queue === 'check-transcripts' && (
          <>
            <select className="input input-sm" aria-label="Sort by confidence" value={sort}
              onChange={(e) => update({ sort: e.target.value === 'best' ? '' : e.target.value, page: 0 })}>
              {SORT_OPTIONS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
            <select className="input input-sm" aria-label="Confidence tier" value={tier}
              onChange={(e) => update({ tier: e.target.value, page: 0 })}>
              {TIER_OPTIONS.map(([v, label]) => <option key={v || 'all'} value={v}>{label}</option>)}
            </select>
          </>
        )}
      </div>
      {queue === 'broken-video' && <VideoCheck onChecked={() => { load(); onChanged(); }} />}

      {loading && rows.length === 0 ? (
        <div className="queue-empty">Loading…</div>
      ) : rows.length === 0 ? (
        <div className="queue-empty">Nothing here right now.</div>
      ) : (
        rows.map(row => (
          <div key={row.id} className="song-row-wrap">
            <button className="song-row" onClick={() => navigate(`/admin/song/${row.id}`, {
              state: { from: queue, ids: rows.map((r) => r.id), index: rows.findIndex((r) => r.id === row.id), listSearch: params.toString() },
            })}>
              <span className={`cover ${row.has_art ? '' : 'placeholder'}`} style={coverStyle(row)} />
              <span className="song-meta">
                <span className="song-title">{row.title}</span>
                <span className="song-artist">{row.artists || '—'}</span>
              </span>
              {queue === 'check-transcripts' && row.transcript && (
                <span className="tr-tags">
                  {row.transcript.tier && <span className={`tr-badge tr-${toneOf(row.transcript.tier)}`} title={detailText(row.transcript)}>{scoreText(row.transcript)}</span>}
                </span>
              )}
              <span className={`queue-status ${statusClass(row)}`}>{statusLabel(row)}</span>
              {row.featured && <span className="featured-badge">Featured</span>}
              {ORIGIN_LABELS[row.origin] && <span className="origin-tag">{ORIGIN_LABELS[row.origin]}</span>}
              {rowProblemText(row) && <span className="miss-chip warn">{rowProblemText(row)}</span>}
              {row.genre && queue === 'genre-from-artist' && <span className="origin-tag" title={row.genre_source === 'artist' ? 'Genre comes from the artist' : 'Genre set on the song'}>{row.genre}{row.genre_source === 'artist' ? ' (artist)' : ''}</span>}
              {row.audio_subgenre && queue === 'genre-from-audio' && (
                <span className="origin-tag" title="Genre inferred from the audio">{row.audio_subgenre}{row.audio_confidence ? ` (${row.audio_confidence.toLowerCase()})` : ''}</span>
              )}
              {row.audio_subgenre && queue === 'genre-conflicts' && (
                <span className="origin-tag" title="Genre the site shows now → genre inferred from the audio">{row.genre} → {row.audio_subgenre}</span>
              )}
              <span className="miss-chips">
                {(row.missing || []).map(m => (
                  <span key={m} className="miss-chip warn">no {m}</span>
                ))}
              </span>
            </button>
            {queue === 'featured' && (
              <button className="btn btn-secondary btn-sm song-row-action"
                onClick={() => unfeature(row.id)}>Unfeature</button>
            )}
          </div>
        ))
      )}

      <div className="queue-pager">
        <button className="btn btn-secondary btn-sm" disabled={page === 0}
          onClick={() => update({ page: Math.max(0, page - 1) })}>← Prev</button>
        <span className="admin-stub">Page {page + 1}</span>
        <button className="btn btn-secondary btn-sm" disabled={!hasNext}
          onClick={() => update({ page: page + 1 })}>Next →</button>
      </div>
    </div>
  );
}
export default SongQueueList;
