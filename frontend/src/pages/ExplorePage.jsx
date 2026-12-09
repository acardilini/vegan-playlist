import { NavLink, Outlet } from 'react-router-dom';

// Ways of looking at the whole catalogue: the vector map, guided Stories, the Data charts (what the
// standalone /dashboard used to serve) and Words. Tabs are real routes so each is linkable.
function ExplorePage() {
  return (
    <div className="explore-page">
      <header className="explore-head">
        <h1>Explore</h1>
        <nav className="explore-tabs" aria-label="Explore views">
          <NavLink to="/explore" end className={({ isActive }) => `explore-tab ${isActive ? 'active' : ''}`}>
            Map
          </NavLink>
          <NavLink to="/explore/stories" className={({ isActive }) => `explore-tab ${isActive ? 'active' : ''}`}>
            Stories
          </NavLink>
          <NavLink to="/explore/data" className={({ isActive }) => `explore-tab ${isActive ? 'active' : ''}`}>
            Data
          </NavLink>
          <NavLink to="/explore/words" className={({ isActive }) => `explore-tab ${isActive ? 'active' : ''}`}>
            Words
          </NavLink>
        </nav>
      </header>
      <Outlet />
    </div>
  );
}

export default ExplorePage;
