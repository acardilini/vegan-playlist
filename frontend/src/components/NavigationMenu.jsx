import { useLocation, useNavigate } from 'react-router-dom';
import { isNavActive } from '../utils/navActive';
import useSuggestionsStatus from './useSuggestionsStatus';

function NavigationMenu() {
  const navigate = useNavigate();
  const suggestionsOpen = useSuggestionsStatus()?.enabled === true;
  const { pathname } = useLocation();

  const handleNavClick = (path) => {
    navigate(path);
  };

  const isActive = (path) => isNavActive(pathname, path);

  return (
    <nav className="navigation-menu">
      <ul>
        <li className={`nav-item ${isActive('/') ? 'active' : ''}`}>
          <a href="#" onClick={(e) => { e.preventDefault(); handleNavClick('/', 'Home'); }}>
            Home
          </a>
        </li>
        <li className={`nav-item ${isActive('/artists') ? 'active' : ''}`}>
          <a href="#" onClick={(e) => { e.preventDefault(); handleNavClick('/artists', 'Artists'); }}>
            Artists
          </a>
        </li>
        <li className={`nav-item ${isActive('/playlists') ? 'active' : ''}`}>
          <a href="#" onClick={(e) => { e.preventDefault(); handleNavClick('/playlists', 'Playlists'); }}>
            Playlists
          </a>
        </li>
        <li className={`nav-item ${isActive('/explore') ? 'active' : ''}`}>
          <a href="#" onClick={(e) => { e.preventDefault(); handleNavClick('/explore', 'Explore'); }}>
            Explore
          </a>
        </li>
        {suggestionsOpen && (
          <li className={`nav-item ${isActive('/suggest') ? 'active' : ''}`}>
            <a href="#" onClick={(e) => { e.preventDefault(); handleNavClick('/suggest', 'Suggest'); }}>
              Suggest
            </a>
          </li>
        )}
        <li className={`nav-item ${isActive('/about') ? 'active' : ''}`}>
          <a href="#" onClick={(e) => { e.preventDefault(); handleNavClick('/about', 'About'); }}>
            About
          </a>
        </li>
        <li className={`nav-item ${isActive('/admin') ? 'active' : ''}`}>
          <a href="#" onClick={(e) => { e.preventDefault(); handleNavClick('/admin', 'Admin'); }}>
            Admin
          </a>
        </li>
      </ul>
    </nav>
  );
}

export default NavigationMenu;
