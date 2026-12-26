import './App.css'
import './styles/components.css' // design system — must come after App.css to win the cascade
import './styles/explore-words.css'
import './styles/explore-world.css'
import { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, Navigate, useParams, useLocation } from 'react-router-dom';
import NavigationMenu from './components/NavigationMenu';
import BrandMark from './components/BrandMark';
import SkipLink from './components/SkipLink';
import useStickyHeader from './components/useStickyHeader';
import { topAfterClick } from './utils/stickyHeader';
import PlaylistStatus from './components/PlaylistStatus';
import SuggestNudge from './components/SuggestNudge';
import useRouteFocus from './components/useRouteFocus';
import useDocumentTitle from './components/useDocumentTitle';
import { titles } from './utils/siteTitles';
import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';
import SongDetailPage from './pages/SongDetailPage';
import MyPlaylistPage from './pages/MyPlaylistPage';
import AboutPage from './pages/AboutPage';
import AboutOverview from './pages/about/AboutOverview';
import AnalysisExplainer from './pages/about/AnalysisExplainer';
import AnalysisReference from './pages/about/AnalysisReference';
import SearchResults from './components/SearchResults';
import ArtistSearchResults from './components/ArtistSearchResults';
import ArtistDetailPage from './components/ArtistDetailPage';
import SuggestPage from './pages/SuggestPage';
import AccessibilityPage from './pages/AccessibilityPage';
import DataPage from './pages/DataPage';
import StoriesIndex from './pages/StoriesIndex';
import StoryPage from './pages/StoryPage';
import DataLanding from './components/explore/data/DataLanding';
import OverTimeLens from './components/explore/data/OverTimeLens';
import SoundLens from './components/explore/data/SoundLens';
import AnimalsLens from './components/explore/data/AnimalsLens';
import MicLens from './components/explore/data/MicLens';
import ThemesLens from './components/explore/data/ThemesLens';
import PunchcardLens from './components/explore/data/PunchcardLens';
import ExplorePage from './pages/ExplorePage';
import ExploreLanding from './pages/ExploreLanding';
import ExploreMap from './components/explore/ExploreMap';
import ExploreWords from './components/explore/ExploreWords';
import ExploreWorld from './components/explore/world/ExploreWorld';
import './styles/admin.css';
import AdminLayout from './components/admin/AdminLayout';
import Dashboard from './components/admin/Dashboard';
import SongsArea from './components/admin/SongsArea';
import Workbench from './components/admin/Workbench';
import ArtistsArea from './components/admin/ArtistsArea';
import PlaylistCrosscheck from './components/admin/PlaylistCrosscheck';
import LeadsArea from './components/admin/LeadsArea';
import SiteTextArea from './components/admin/SiteTextArea';
import ArtistWorkbench from './components/admin/ArtistWorkbench';
import ManagePlaylistsTab from './components/ManagePlaylistsTab';
import DuplicateManager from './components/DuplicateManager';

// Stories moved out of Data (/explore/data/stories/:slug -> /explore/stories/:slug); a <Navigate> cannot read the slug itself.
function OldStoryLink() {
  const { slug } = useParams();
  return <Navigate to={`/explore/stories/${encodeURIComponent(slug)}`} replace />;
}

// Inside the router so it can read the location. The admin area draws its own <main>, so only public pages get this one.
function AppShell() {
  const { pathname, search } = useLocation();
  useRouteFocus();
  // The server has already titled the first page; a song, artist or story keeps that title until it has loaded.
  const [landed] = useState(pathname);
  const [moved, setMoved] = useState(false);
  if (!moved && pathname !== landed) setMoved(true);
  useDocumentTitle(!moved && titles.isDynamic(pathname) ? null : titles.documentTitle(pathname, search));
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
  const headerRef = useStickyHeader(!isAdmin);
  const routes = (
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/search" element={<SearchResults />} />
          <Route path="/song/:songId" element={<SongDetailPage />} />
          <Route path="/artists" element={<ArtistSearchResults />} />
          <Route path="/artist/:artistId" element={<ArtistDetailPage />} />
          <Route path="/my-playlist" element={<MyPlaylistPage />} />
          <Route path="/playlists" element={<Navigate to="/my-playlist" replace />} />
          <Route path="/suggest" element={<SuggestPage />} />
          <Route path="/accessibility" element={<AccessibilityPage />} />
          <Route path="/submit" element={<Navigate to="/suggest" replace />} />
          <Route path="/explore" element={<ExplorePage />}>
            <Route index element={<ExploreLanding />} />
            <Route path="map" element={<ExploreMap />} />
            <Route path="stories" element={<StoriesIndex />} />
            <Route path="stories/:slug" element={<StoryPage />} />
            <Route path="words" element={<ExploreWords />} />
            <Route path="world" element={<ExploreWorld />} />
            {/* Redirects sit beside DataPage, not inside it: DataPage shows a loading line instead of its outlet until the
                dataset arrives, and a redirect must not wait for (or fail with) the data. A lens that is not built yet, and
                any other subpath, land on the cards. */}
            <Route path="data/stories" element={<Navigate to="/explore/stories" replace />} />
            <Route path="data/arguments" element={<Navigate to="/explore/data/punchcard" replace />} />
            <Route path="data/stories/:slug" element={<OldStoryLink />} />
            <Route path="data/*" element={<Navigate to="/explore/data" replace />} />
            <Route path="data" element={<DataPage />}>
              <Route index element={<DataLanding />} />
              <Route path="over-time" element={<OverTimeLens />} />
              <Route path="sound" element={<SoundLens />} />
              <Route path="punchcard" element={<PunchcardLens />} />
              <Route path="animals" element={<AnimalsLens />} />
              <Route path="voices" element={<MicLens />} />
              <Route path="themes" element={<ThemesLens />} />
            </Route>
            <Route path="*" element={<Navigate to="/explore" replace />} />
          </Route>
          <Route path="/dashboard" element={<Navigate to="/explore/data" replace />} />
          <Route path="/about" element={<AboutPage />}>
            <Route index element={<AboutOverview />} />
            <Route path="analysis" element={<AnalysisExplainer />} />
            <Route path="reference" element={<AnalysisReference />} />
          </Route>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="songs" element={<SongsArea />} />
            <Route path="artists" element={<ArtistsArea />} />
            <Route path="leads" element={<LeadsArea />} />
            <Route path="crosscheck" element={<PlaylistCrosscheck />} />
            <Route path="playlists" element={<ManagePlaylistsTab />} />
            <Route path="data-quality" element={<DuplicateManager />} />
            <Route path="text" element={<SiteTextArea />} />
            <Route path="song/:id" element={<Workbench />} />
            <Route path="artist/:id" element={<ArtistWorkbench />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
  );

  return (
    <div className="app-container">
      <SkipLink />
      <PlaylistStatus />
      <header ref={headerRef} className={isAdmin ? 'app-header' : 'app-header is-sticky'}>
        <div className="header-content">
          <Link to="/" className="site-title" onClick={topAfterClick}><BrandMark />The Vegan Playlist</Link>
          <NavigationMenu />
        </div>
      </header>

      {isAdmin ? routes : <main id="main-content" tabIndex={-1}>{routes}</main>}

      <footer className="app-footer">
        <p>&copy; {new Date().getFullYear()} The Vegan Playlist · <Link to="/accessibility">Accessibility</Link><SuggestNudge context="footer" inline /></p>
      </footer>
    </div>
  );
}

function App() {
  return (
    <Router>
      <AppShell />
    </Router>
  );
}

export default App
