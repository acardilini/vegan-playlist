import { Link, useLocation } from 'react-router-dom';
import { isNavActive } from '../utils/navActive';
import useSuggestionsStatus from './useSuggestionsStatus';

function NavigationMenu() {
  const suggestionsOpen = useSuggestionsStatus()?.enabled === true;
  const { pathname } = useLocation();

  const items = [
    { path: '/', label: 'Home' },
    { path: '/artists', label: 'Artists' },
    { path: '/playlists', label: 'Playlists' },
    { path: '/explore', label: 'Explore' },
    ...(suggestionsOpen ? [{ path: '/suggest', label: 'Suggest' }] : []),
    { path: '/about', label: 'About' },
    { path: '/admin', label: 'Admin' },
  ];

  return (
    <nav className="navigation-menu" aria-label="Main">
      <ul>
        {items.map(({ path, label }) => {
          const active = isNavActive(pathname, path);
          return (
            <li key={path} className={`nav-item ${active ? 'active' : ''}`}>
              <Link to={path} aria-current={active ? 'page' : undefined}>{label}</Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export default NavigationMenu;
