import { Navigate, useLocation } from 'react-router-dom';
import { hasMapState } from '../utils/exploreOptions';

// /explore: the landing page of option cards. Before the map moved to /explore/map it lived here, so a URL carrying a
// query string is an old shared map link and is sent on to the map with its query intact.
function ExploreLanding() {
  const { search } = useLocation();
  if (hasMapState(search)) return <Navigate to={{ pathname: '/explore/map', search }} replace />;
  return (
    <section className="explore-landing">
      <h1>Explore</h1>
    </section>
  );
}

export default ExploreLanding;
