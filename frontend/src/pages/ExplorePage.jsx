import { Link, Outlet, useLocation } from 'react-router-dom';
import { optionForPath } from '../utils/exploreOptions';

// The shell for every Explore page. /explore itself is the landing page of option cards (it brings its own heading);
// every page under it gets a slim header: a way back to the landing page and the option's name (a one-line breadcrumb
// for Data, which has its own tab row beneath). Each option's own
// controls (Data's sub-tabs, the map's toolbar) live inside the page.
function ExplorePage() {
  const { pathname } = useLocation();
  const onLanding = pathname.replace(/\/+$/, '') === '/explore';
  const option = optionForPath(pathname);
  return (
    <div className="explore-page">
      {!onLanding && (
        option && option.header === 'crumb' ? (
          <header className="explore-head explore-head-crumb">
            <Link to="/explore" className="explore-back">Explore</Link>
            <span className="explore-crumb-sep" aria-hidden="true">›</span>
            <h1 className="explore-crumb-title">{option.title}</h1>
          </header>
        ) : (
          <header className="explore-head">
            <Link to="/explore" className="explore-back">← Explore</Link>
            {option && <h1>{option.title}</h1>}
          </header>
        )
      )}
      <Outlet />
    </div>
  );
}

export default ExplorePage;
