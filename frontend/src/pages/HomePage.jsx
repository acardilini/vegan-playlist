import { useState, useEffect, useCallback } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { spotifyService } from '../api/spotifyService';
import { readBrowseState } from '../utils/browseUrlState';
import { activeSlide } from '../utils/carousel';
import SearchAndFilter from '../components/SearchAndFilter';
import SongCard from '../components/SongCard';
import ArtistsStrip from '../components/ArtistsStrip';
import PaginationControls from '../components/PaginationControls';
import BrowseBulkActions from '../components/BrowseBulkActions';
import useSiteText from '../components/useSiteText';

// Exact live figure; '…' while loading
const statValue = (value) => (value ? value.toLocaleString() : '…');

function HeroArea() {
  const text = useSiteText();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    spotifyService.getStats()
      .then(setStats)
      .catch((err) => console.error('Error loading stats:', err));
  }, []);

  return (
    <section className="hero">
      <div className="hero-copy">
        <h1>{text('home.title', 'A searchable database of vegan & animal-liberation songs')}</h1>
        <p>{text('home.lead', 'Tagged by theme, genre, artist, and date.')}</p>
      </div>
      <div className="hero-stats">
        {/* Songs jumps to the full collection further down this page; Artists opens the artist list. Hours has nothing to open. */}
        <a className="stat-badge stat-link" href="#browse">
          <span className="stat-value">{statValue(stats?.songs)}</span>
          <span className="stat-label">Songs</span>
        </a>
        <Link className="stat-badge stat-link" to="/artists">
          <span className="stat-value">{statValue(stats?.artists)}</span>
          <span className="stat-label">Artists</span>
        </Link>
        <div className="stat-badge">
          <span className="stat-value">{statValue(stats?.hours)}</span>
          <span className="stat-label">Hours</span>
        </div>
      </div>
    </section>
  );
}

// Phones swipe through all of them; wider screens show the first four (components.css).
const FEATURED_COUNT = 8;

function FeaturedSongs() {
  const text = useSiteText();
  const [slide, setSlide] = useState(0);
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchFeaturedSongs = async () => {
      try {
        setLoading(true);
        const fetchedSongs = await spotifyService.getFeaturedSongs(FEATURED_COUNT);
        setSongs(fetchedSongs);
      } catch (err) {
        setError('Failed to load featured songs');
        console.error('Error loading featured songs:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchFeaturedSongs();
  }, []);

  const handleScroll = (event) => {
    const row = event.currentTarget;
    const [first, second] = row.children;
    setSlide(activeSlide({
      scrollLeft: row.scrollLeft,
      maxScroll: row.scrollWidth - row.clientWidth,
      step: second ? second.offsetLeft - first.offsetLeft : 0,
      count: row.children.length,
    }));
  };

  if (loading) {
    return (
      <section className="featured-songs">
        <div className="section-header">
          <h2>{text('home.featured', 'Featured songs')}</h2>
        </div>
        <div className="loading-placeholder">
          <p>Loading songs…</p>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="featured-songs">
        <div className="section-header">
          <h2>{text('home.featured', 'Featured songs')}</h2>
        </div>
        <div className="error-message">
          <p>{error}</p>
        </div>
      </section>
    );
  }

  return (
    <section className="featured-songs">
      <div className="section-header">
        <h2>{text('home.featured', 'Featured songs')}</h2>
      </div>
      <div className="songs-grid" onScroll={handleScroll}>
        {songs.map((song) => (
          <SongCard
            key={song.id}
            song={song}
            songId={song.id}
          />
        ))}
      </div>
      {songs.length > 1 && (
        <div className="featured-dots" aria-hidden="true">
          {songs.map((song, i) => <span key={song.id} className={i === slide ? 'is-current' : undefined} />)}
        </div>
      )}
    </section>
  );
}

function SearchSection({ initialSearchQuery = '' }) {
  const text = useSiteText();
  const [searchResults, setSearchResults] = useState(null);
  const [loading, setLoading] = useState(true); // Start with loading true to load initial songs
  const [error, setError] = useState(null);
  const [hasSearched, setHasSearched] = useState(true); // Start with true to show results immediately
  const [searchParams, setSearchParams] = useSearchParams();
  const [currentPage, setCurrentPage] = useState(() => readBrowseState(searchParams).page);

  // Mirror the results page into the URL. Touches only the `page` key (disjoint from
  // SearchAndFilter's filter/query/sort keys), so the two URL writers never clobber.
  // Runs on mount too, so a page restored from sessionStorage on a param-less '/' is
  // republished to the URL (keeping it shareable/consistent with the shown results).
  useEffect(() => {
    setSearchParams(prev => {
      const p = new URLSearchParams(prev);
      if (currentPage > 1) p.set('page', String(currentPage)); else p.delete('page');
      return p;
    }, { replace: true });
  }, [currentPage, setSearchParams]);

  // No mount-fetch: SearchAndFilter's own debounced effect performs the initial,
  // URL-hydrated search. `loading`/`hasSearched` start true so "Loading songs…"
  // shows until that first search resolves.

  const handleResults = useCallback((results) => {
    // Store the full API response object including pagination info
    setSearchResults(results);
    setHasSearched(true);
  }, []);

  const handleLoading = useCallback((isLoading) => {
    setLoading(isLoading);
  }, []);

  const handleError = useCallback((errorMessage) => {
    setError(errorMessage);
    setHasSearched(true);
  }, []);

  return (
    <section className="search-section" id="browse">
      <div className="search-section-content">
        <div className="section-header centered">
          <h2>{text('home.browse.title', 'Browse the collection')}</h2>
          <p>{text('home.browse.lead', 'Search by title, artist, or use filters to narrow by genre and theme.')}</p>
        </div>

        <SearchAndFilter
          onResults={handleResults}
          onLoading={handleLoading}
          onError={handleError}
          currentPage={currentPage}
          onPageReset={() => setCurrentPage(1)}
          initialQuery={initialSearchQuery}
        >
          {/* Song Results */}
          {hasSearched && (
            <div className="home-search-results">
              <p className="visually-hidden" role="status">
                {loading ? 'Loading songs' : error ? 'Could not load songs' : searchResults ? `${searchResults.pagination?.total ?? 0} songs found, page ${searchResults.pagination?.page ?? 1}` : ''}
              </p>
              {loading && <div className="loading">Loading songs…</div>}
              {error && <div className="error-message">{error}</div>}
              {!loading && !error && (!searchResults || searchResults.songs?.length === 0) && (
                <div className="no-results">No songs found. Try different filters or search terms.</div>
              )}
              {!loading && !error && searchResults && (
                <ArtistsStrip query={searchResults.filters_applied?.query} />
              )}
              {!loading && !error && searchResults && searchResults.songs?.length > 0 && (
                <div className="search-results-container">
                  <h3>
                    {/* `filtered`: the server says whether the search or any filter narrowed the list. */}
                    {searchResults.filtered ? (
                      <>
                        {searchResults.pagination.total} songs found
                        {searchResults.filters_applied?.query && (
                          <span> for "{searchResults.filters_applied.query}"</span>
                        )}
                      </>
                    ) : (
                      <>Showing {searchResults.pagination.total} songs</>
                    )}
                  </h3>

                  {searchResults.filtered && searchResults.exportQuery !== undefined && (
                    <BrowseBulkActions key={searchResults.exportQuery} total={searchResults.pagination.total} exportQuery={searchResults.exportQuery} />
                  )}

                  {/* Applied-filter summary removed — the removable chips at the top of
                      the results column are the single source of truth for active filters. */}

                  <div className="songs-grid">
                    {searchResults.songs.map((song) => (
                      <SongCard
                        key={song.id}
                        song={song}
                        songId={song.id}
                        songList={searchResults.songs.map((s) => s.id)}
                      />
                    ))}
                  </div>

                  {/* Pagination */}
                  {searchResults.pagination.pages > 1 && (
                    <PaginationControls
                      currentPage={searchResults.pagination.page}
                      totalPages={searchResults.pagination.pages}
                      onPageChange={setCurrentPage}
                    />
                  )}
                </div>
              )}
            </div>
          )}
        </SearchAndFilter>
      </div>
    </section>
  );
}

function HomePage() {
  const location = useLocation();

  // Extract search query from URL parameters
  const searchParams = new URLSearchParams(location.search);
  const initialSearchQuery = searchParams.get('q') || '';

  return (
    <>
      <HeroArea />
      <FeaturedSongs />
      <SearchSection initialSearchQuery={initialSearchQuery} />
    </>
  );
}

export default HomePage;
