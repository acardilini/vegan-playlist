import { Link, Outlet, useLocation } from 'react-router-dom';
import { optionForPath } from '../utils/exploreOptions';

// The shell for every Explore page. /explore itself is the landing page of option cards (it brings its own heading);
// every page under it gets a slim header: a way back to the landing page and the option's name. Each option's own
// controls (Data's sub-tabs, the map's toolbar) live inside the page.
function ExplorePage() {
  const { pathname } = useLocation();
  const onLanding = pathname.replace(/\/+$/, '') === '/explore';
  const option = optionForPath(pathname);
  return (
    <div className="explore-page">
      {!onLanding && (
        <header className="explore-head">
          <Link to="/explore" className="explore-back">← Explore</Link>
          {option && <h1>{option.title}</h1>}
        </header>
      )}
      <Outlet />
    </div>
  );
}

export default ExplorePage;
