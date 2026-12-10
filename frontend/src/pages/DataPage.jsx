import { useMemo } from 'react';
import { Link, NavLink, Outlet, useMatch } from 'react-router-dom';
import useDataset from '../components/explore/data/useDataset';
import { LEGACY_ARGUMENTS, builtLenses } from '../utils/dataLenses';

const PILLS = [...builtLenses(), LEGACY_ARGUMENTS];

// Explore > Data. /explore/data is the landing (six question cards); every other page under it gets a strip: a way back to
// the cards, then a pill per built lens (plus the earlier Arguments view until Phase 4). The page fetches the dataset once
// (useDataset is cached) and hands it to the lens through the outlet context. Each lens keeps its own state in its own URL
// params, so the strip carries no query string between pages.
function DataPage() {
  const { status, data } = useDataset();
  const onLanding = Boolean(useMatch({ path: '/explore/data', end: true }));
  const ready = status === 'ready' && data && Array.isArray(data.songs);
  const context = useMemo(
    () => (ready ? { data, songs: data.songs, labels: data.labels, meta: data.meta } : null),
    [ready, data],
  );

  let body;
  if (status === 'loading') body = <p className="data-status" role="status">Loading the catalogue&hellip;</p>;
  else if (!ready) body = <p className="data-status" role="alert">The data could not be loaded. Please try again in a moment.</p>;
  else body = <Outlet context={context} />;

  return (
    <div className="data-page">
      {!onLanding && (
        <nav className="data-strip" aria-label="Data views">
          <Link to="/explore/data" className="data-strip-back">&larr; All views</Link>
          {PILLS.map(p => (
            <NavLink key={p.to} to={p.to} className={({ isActive }) => `data-strip-pill ${isActive ? 'active' : ''}`}>
              {p.stripLabel}
            </NavLink>
          ))}
        </nav>
      )}
      {body}
    </div>
  );
}

export default DataPage;
