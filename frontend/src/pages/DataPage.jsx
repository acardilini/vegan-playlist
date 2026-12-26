import { useMemo } from 'react';
import LoadError from '../components/LoadError';
import { Link, NavLink, Outlet, useLocation, useMatch, useNavigate } from 'react-router-dom';
import useDataset from '../components/explore/data/useDataset';
import { builtLenses } from '../utils/dataLenses';

const PILLS = builtLenses();

// Explore > Data. /explore/data is the landing (six question cards); every other page under it gets a strip: a way back to
// the cards, then a pill per built lens (one "View" drop-down on a phone). The page fetches the dataset once
// (useDataset is cached) and hands it to the lens through the outlet context. Each lens keeps its own state in its own URL
// params, so the strip carries no query string between pages.
function DataPage() {
  const { status, data } = useDataset();
  const onLanding = Boolean(useMatch({ path: '/explore/data', end: true }));
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const current = PILLS.find(p => pathname.startsWith(p.to))?.to ?? '';
  const ready = status === 'ready' && data && Array.isArray(data.songs);
  const context = useMemo(
    () => (ready ? { data, songs: data.songs, labels: data.labels, meta: data.meta } : null),
    [ready, data],
  );

  let body;
  if (status === 'loading') body = <p className="data-status" role="status">Loading the catalogue&hellip;</p>;
  else if (!ready) body = <LoadError />;
  else body = <Outlet context={context} />;

  return (
    <div className="data-page">
      {!onLanding && (
        <nav className="data-strip" aria-label="Data views">
          <Link to="/explore/data" className="data-strip-back">&larr; All views</Link>
          {/* NavLink marks the current view with .active, which .seg fills green. */}
          <div className="seg data-wide-only">
            {PILLS.map(p => <NavLink key={p.to} to={p.to}>{p.stripLabel}</NavLink>)}
          </div>
          <label className="data-strip-view data-narrow-only">
            View
            <select className="data-punch-select" value={current} onChange={e => navigate(e.target.value)}>
              {PILLS.map(p => <option key={p.to} value={p.to}>{p.stripLabel}</option>)}
            </select>
          </label>
        </nav>
      )}
      {body}
    </div>
  );
}

export default DataPage;
