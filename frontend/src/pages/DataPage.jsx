import { NavLink, Outlet, useLocation } from 'react-router-dom';

// A tab appears here only once it is built. Every tab works on the shared slice (genre + years in the query string), so
// the query string travels with the user between them.
const TABS = [
  { to: 'over-time', label: 'Over time' },
  { to: 'arguments', label: 'Arguments' },
];

// Explore > Data: the tab row and a route per view. The views sit inside SliceLayout, which owns the dataset fetch and the
// slice bar. (Stories are their own Explore tab, /explore/stories.)
function DataPage() {
  const { search } = useLocation();
  return (
    <div className="data-page">
      <nav className="data-tabs" aria-label="Data views">
        {TABS.map(t => (
          <NavLink key={t.to} to={{ pathname: t.to, search }}
            className={({ isActive }) => `data-tab-link ${isActive ? 'active' : ''}`}>
            {t.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  );
}

export default DataPage;
