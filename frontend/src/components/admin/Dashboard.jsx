import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { adminFetch } from '../../api/adminApi';
import AddSongPanel from './AddSongPanel';
import SpotifySyncCard from './SpotifySyncCard';
import PlatformLinksCard from './PlatformLinksCard';
import { relTime } from './relTime';
import { areaCards, jumpBackIn } from '../../utils/dashboardModel';

// Status pill text reuses the existing .queue-status.{pending,live,included,rejected} classes.
function statusLabel(s) {
  if (s.status === 'included') return s.published ? 'live' : 'included';
  return s.status; // 'pending' | 'rejected'
}

function AreaCard({ card }) {
  const { headline, rows, more, clear } = card;
  return (
    <section className="dash-card" aria-label={card.title}>
      <div className="dash-card-head">
        <h2 className="dash-card-title">{card.title}</h2>
        <Link className="dash-open" to={card.open}>Open &rarr;</Link>
      </div>
      <div className={`dash-big tone-${headline.tone}`}>{headline.value}</div>
      <div className="dash-sub">{headline.sub}</div>
      {rows.length > 0 && (
        <ul className="adm-list dash-rows">
          {rows.map(r => (
            <li key={r.key} className="adm-row">
              <Link className="adm-col-name" to={r.to}>{r.label}</Link>
              <span className="dash-count">{r.count.toLocaleString('en-US')}</span>
            </li>
          ))}
        </ul>
      )}
      {(more > 0 || clear > 0) && (
        <p className="dash-muted">
          {more > 0 && <Link to={card.open}>+{more} more</Link>}
          {more > 0 && clear > 0 && ' · '}
          {clear > 0 && `${clear} clear`}
        </p>
      )}
    </section>
  );
}

function Dashboard() {
  const [overview, setOverview] = useState(undefined); // undefined while loading, null when the request failed
  const [recent, setRecent] = useState([]);
  const [showAdd, setShowAdd] = useState(false);

  const load = useCallback(() => {
    adminFetch('/api/admin/curation/overview')
      .then(r => (r.ok ? r.json() : null)).then(setOverview).catch(() => setOverview(null));
    adminFetch('/api/admin/curation/recent')
      .then(r => (r.ok ? r.json() : []))
      .then(d => setRecent(Array.isArray(d) ? d : [])).catch(() => setRecent([]));
  }, []);

  useEffect(() => { load(); }, [load]);

  const cards = areaCards(overview);
  const tiles = jumpBackIn(overview);

  return (
    <div className="admin-dashboard">
      <div className="queue-toolbar">
        <h1>Dashboard</h1>
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}>+ Add a song</button>
      </div>

      <SpotifySyncCard />

      {overview === undefined && <p className="dash-muted">·</p>}
      {overview === null && (
        <p className="queue-empty">
          Couldn&rsquo;t load the overview.{' '}
          <button type="button" className="btn btn-secondary btn-sm" onClick={load}>Retry</button>
        </p>
      )}
      {cards.length > 0 && (
        <div className="dash-areas">
          {cards.map(c => <AreaCard key={c.key} card={c} />)}
        </div>
      )}

      <section className="dash-section">
        <h2 className="dash-heading">Jump back in</h2>
        {tiles.length > 0 && (
          <div className="dash-jump">
            {tiles.map(t => (
              <Link key={t.key} className="dash-jump-tile" to={t.to}>
                <span className="dash-jump-title">{t.title}</span>
                <span className="dash-jump-detail">{t.detail}</span>
              </Link>
            ))}
          </div>
        )}
        <PlatformLinksCard />
      </section>

      <section className="dash-section">
        <h2 className="dash-heading">Recent activity</h2>
        {recent.length === 0 ? (
          <p className="queue-empty">No recent activity.</p>
        ) : (
          <ul className="dash-recent">
            {recent.map(s => (
              <li key={s.id}>
                <Link to={`/admin/song/${s.id}`} className="dash-recent-row">
                  <span className="dash-recent-meta">
                    <span className="dash-recent-title">{s.title}</span>
                    <span className="dash-recent-artist">{s.artists}</span>
                  </span>
                  <span className={`queue-status ${statusLabel(s)}`}>{statusLabel(s)}</span>
                  <span className="dash-recent-time">{relTime(s.updated_at)}</span>
                  <span className="dash-recent-arrow" aria-hidden="true">{'→'}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {showAdd && <AddSongPanel onClose={() => setShowAdd(false)} onAdded={load} />}
    </div>
  );
}
export default Dashboard;
