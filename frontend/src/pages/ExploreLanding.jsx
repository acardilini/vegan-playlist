import { Link, Navigate, useLocation } from 'react-router-dom';
import { EXPLORE_OPTIONS, hasMapState } from '../utils/exploreOptions';
import PREVIEWS from '../components/explore/ExplorePreviews';

// /explore: the landing page of option cards. Before the map moved to /explore/map it lived here, so a URL carrying a
// query string is an old shared map link and is sent on to the map with its query intact.
function ExploreLanding() {
  const { search } = useLocation();
  if (hasMapState(search)) return <Navigate to={{ pathname: '/explore/map', search }} replace />;
  return (
    <section className="explore-landing">
      <h1>Explore</h1>
      <p className="explore-lead">Five ways into the catalogue.</p>
      <ul className="explore-cards">
        {EXPLORE_OPTIONS.map(o => {
          const Preview = PREVIEWS[o.key];
          // A coming-soon option is plain text, not a link: nothing to click, nothing to tab to.
          return (
            <li key={o.key}>
              {o.soon ? (
                <div className="explore-card explore-card-soon">
                  <Preview />
                  <span className="explore-card-tag">Coming soon</span>
                  <h2 className="explore-card-title">{o.title}</h2>
                  <p className="explore-card-hint">{o.hint}</p>
                </div>
              ) : (
                <Link to={o.to} className="explore-card">
                  <Preview />
                  <h2 className="explore-card-title">{o.title}</h2>
                  <p className="explore-card-hint">{o.hint}</p>
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default ExploreLanding;
