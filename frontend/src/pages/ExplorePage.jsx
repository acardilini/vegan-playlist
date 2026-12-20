import { Link, Outlet, useLocation } from 'react-router-dom';
import { optionForPath } from '../utils/exploreOptions';
import SuggestNudge from '../components/SuggestNudge';

// The shell for every Explore page. /explore itself is the landing page of option cards (it brings its own heading);
// every page under it gets the same one-line breadcrumb header, "Explore › Name" (the link goes back to the landing page).
// Each option's own controls (Data's sub-tabs, the map's toolbar) live inside the page.
function ExplorePage() {
  const { pathname } = useLocation();
  const onLanding = pathname.replace(/\/+$/, '') === '/explore';
  const option = optionForPath(pathname);
  return (
    <div className="explore-page">
      {!onLanding && (
        <header className="explore-head">
          <Link to="/explore" className="explore-back">Explore</Link>
          {option && (
            <>
              <span className="explore-crumb-sep" aria-hidden="true">›</span>
              <h1 className="explore-crumb-title">{option.title}</h1>
            </>
          )}
        </header>
      )}
      <Outlet />
      <SuggestNudge context={/^\/explore\/stories(\/|$)/.test(pathname) ? 'stories' : 'explore'} />
    </div>
  );
}

export default ExplorePage;
