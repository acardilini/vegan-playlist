import { Link, useLocation } from 'react-router-dom';
import { isNavActive } from '../utils/navActive';
import useSuggestionsStatus from './useSuggestionsStatus';
import { topAfterClick } from '../utils/stickyHeader';
import { useMyPlaylist } from '../utils/myPlaylistStore';

function NavigationMenu() {
  const suggestionsOpen = useSuggestionsStatus()?.enabled === true;
  const { pathname } = useLocation();
  const { count } = useMyPlaylist();

  const items = [
    { path: '/', label: 'Home' },
    { path: '/artists', label: 'Artists' },
    { path: '/my-playlist', label: count > 0 ? `My playlist (${count})` : 'My playlist' },
    { path: '/explore', label: 'Explore' },
    ...(suggestionsOpen ? [{ path: '/suggest', label: 'Suggest' }] : []),
    { path: '/about', label: 'About' },
    // The curator's own link: shown under `npm run dev` (the launcher), never in a production build. The hosted site does
    // not mount the admin routes at all; /admin stays reachable by address for the curator.
    ...(import.meta.env.DEV ? [{ path: '/admin', label: 'Admin' }] : []),
  ];

  return (
    <nav className="navigation-menu" aria-label="Main">
      <ul>
        {items.map(({ path, label }) => {
          const active = isNavActive(pathname, path);
          return (
            <li key={path} className={`nav-item ${active ? 'active' : ''}`}>
              <Link to={path} aria-current={active ? 'page' : undefined} onClick={topAfterClick}>{label}</Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export default NavigationMenu;
