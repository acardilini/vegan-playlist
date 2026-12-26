import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { spotifyService } from '../api/spotifyService';
import {
  SORTS, readArtistState, writeArtistState, apiParams, changeArtistState, toggleFamily, toggleGenre, artistChips,
} from '../utils/artistListState';
import { thumbnail } from '../utils/artistPageModel';
import FilterSection from './FilterSection';
import FilterDrawer from './FilterDrawer';
import useFilterDrawer from './useFilterDrawer';
import FilterChips from './FilterChips';
import GenreFilterTree from './GenreFilterTree';
import CountryFilter from './CountryFilter';
import InfoTip from './InfoTip';
import PaginationControls from './PaginationControls';
import ClearableField from './ClearableField';

const NO_FILTERS = { q: '', genres: [], parent_genres: [], countries: [], year_from: '', year_to: '' };
const textOf = (state) => ({ q: state.q, year_from: state.year_from, year_to: state.year_to });
const keyOf = (text) => JSON.stringify([text.q, text.year_from, text.year_to]);
const songCount = (n) => `${n} song${n === 1 ? '' : 's'}`;

function ArtistRow({ artist }) {
  const photo = thumbnail(artist.images, 192);
  const genres = artist.genres?.slice(0, 3).join(' · ');
  return (
    <li className="artist-row">
      <span className="artist-row-photo" aria-hidden="true">
        {photo ? <img src={photo} alt="" loading="lazy" /> : artist.name.trim().charAt(0).toUpperCase()}
      </span>
      <div className="artist-row-text">
        <h2><Link to={`/artist/${artist.id}`} className="card-link">{artist.name}</Link></h2>
        <p>{[songCount(Number(artist.song_count)), artist.country].filter(Boolean).join(' · ')}</p>
        {genres && <p className="artist-row-genres">{genres}</p>}
      </div>
    </li>
  );
}

function ArtistSearchResults() {
  const [params, setParams] = useSearchParams();
  const state = readArtistState(params);
  const drawer = useFilterDrawer();
  const [options, setOptions] = useState({});

  const update = (patch) => setParams(
    (prev) => writeArtistState(changeArtistState(readArtistState(prev), patch)),
    { replace: true },
  );

  // The text boxes keep their own value while being typed in, and the address catches up after a pause. An address
  // changed by something else (a chip, Back, the nav link) replaces what is in the boxes.
  const urlText = textOf(state);
  const urlKey = keyOf(urlText);
  const [draft, setDraft] = useState(urlText);
  const [seen, setSeen] = useState(urlKey);
  const [typed, setTyped] = useState(urlKey);
  if (urlKey !== seen) {
    setSeen(urlKey);
    if (urlKey !== typed) { setDraft(urlText); setTyped(urlKey); }
  }
  const draftKey = keyOf(draft);

  useEffect(() => {
    if (draftKey === urlKey) return undefined;
    const timer = setTimeout(() => {
      setTyped(draftKey);
      setParams((prev) => writeArtistState(changeArtistState(readArtistState(prev), draft)), { replace: true });
    }, 300);
    return () => clearTimeout(timer);
  }, [draft, draftKey, urlKey, setParams]);

  useEffect(() => {
    spotifyService.getArtistFilterOptions()
      .then(setOptions)
      .catch(() => {}); // without the options the list still works; the sidebar is just shorter
  }, []);

  // The last answer stays on screen until the next one arrives.
  const query = JSON.stringify(apiParams(state));
  const [answer, setAnswer] = useState({ query: null });
  useEffect(() => {
    let stale = false;
    spotifyService.searchArtists(JSON.parse(query))
      .then((data) => { if (!stale) setAnswer({ query, data }); })
      .catch(() => { if (!stale) setAnswer({ query, failed: true }); });
    return () => { stale = true; };
  }, [query]);

  const loading = answer.query !== query;
  const { data, failed } = answer;
  const total = data?.pagination.total;
  const countText = total === undefined ? '' : `${total} artist${total === 1 ? '' : 's'}`;

  const chips = artistChips(state, options.genre_tree);
  const removeChip = (key) => {
    const chip = chips.find((c) => c.key === key);
    if (chip) update(chip.patch);
  };
  const clearAll = () => {
    setDraft(textOf(NO_FILTERS));
    update(NO_FILTERS);
  };

  const setYear = (key) => (e) => setDraft({ ...draft, [key]: e.target.value.replace(/\D/g, '').slice(0, 4) });
  const years = options.year_range || {};

  const filterGroups = (
    <div className="sidebar-groups">
      <FilterSection title="Genre" hint="Pick a whole genre family, or open it to choose one sub-genre."
        count={state.parent_genres.length + state.genres.length}>
        <GenreFilterTree
          tree={options.genre_tree}
          selectedGenres={state.genres}
          selectedParents={state.parent_genres}
          onToggleGenre={(value, checked) => update(toggleGenre(state, value, checked, options.genre_tree))}
          onToggleParent={(value, checked, subValues) => update(toggleFamily(state, value, checked, subValues))}
          noun="artists"
        />
      </FilterSection>

      <div className="filter-inline">
        <div>
          <InfoTip text="From a band's first release on the playlist to its last. A band counts if that overlaps these years.">
            <span className="filter-inline-label">Active years</span>
          </InfoTip>
          <div className="range-inputs">
            <input type="number" aria-label="Active from year" placeholder={years.min_year ? String(years.min_year) : 'From'}
              value={draft.year_from} onChange={setYear('year_from')} min={years.min_year} max={years.max_year} />
            <span>to</span>
            <input type="number" aria-label="Active to year" placeholder={years.max_year ? String(years.max_year) : 'To'}
              value={draft.year_to} onChange={setYear('year_to')} min={years.min_year} max={years.max_year} />
          </div>
        </div>
      </div>

      {(options.countries?.length > 0 || state.countries.length > 0) && (
        <FilterSection title="Country" hint="Where the artists are from." count={state.countries.length}>
          <CountryFilter
            options={options.countries}
            noCountry={options.no_country}
            selected={state.countries}
            onToggle={(value, checked) => update({
              countries: checked ? [...state.countries, value] : state.countries.filter((c) => c !== value),
            })}
            noun="artist"
          />
        </FilterSection>
      )}
    </div>
  );

  return (
    <div className="page-container artists-page">
      <div className="artists-head">
        <h1>Artists</h1>
        <span>{countText}</span>
      </div>

      <div className="browse">
        <div className="browse-top">
          <div className="browse-search-row">
            <div className="search-container">
              <ClearableField value={draft.q} onClear={() => setDraft({ ...draft, q: '' })}>
                <input type="text" className="search-input" placeholder="Search artists…" aria-label="Search artists"
                  value={draft.q} onChange={(e) => setDraft({ ...draft, q: e.target.value })} />
              </ClearableField>
              <button ref={drawer.toggleRef} className="filter-toggle drawer-toggle" onClick={drawer.show}>
                Filters {chips.length > 0 && <span className="filter-badge">{chips.length}</span>}
              </button>
              {chips.length > 0 && <button className="clear-filters" onClick={clearAll}>Clear all</button>}
            </div>
            <div className="sort-container">
              <label htmlFor="artist-sort">Sort by:</label>
              <select id="artist-sort" value={state.sort_by} onChange={(e) => update({ sort_by: e.target.value })}>
                {SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
          </div>
        </div>

        <div className="browse-body">
          <FilterDrawer drawer={drawer}>{filterGroups}</FilterDrawer>
          <div className="browse-results" aria-busy={loading}>
            <FilterChips chips={chips} onRemove={removeChip} />
            <p className="visually-hidden" role="status">
              {loading ? 'Loading artists' : failed ? 'Could not load artists' : `${countText} found, page ${data.pagination.page}`}
            </p>
            {loading && !data && <div className="loading">Loading artists…</div>}
            {!loading && failed && <div className="error-message">Could not load artists.</div>}
            {data && total === 0 && <div className="no-results">No artists found. Try different filters or search terms.</div>}
            {data && total > 0 && (
              <>
                <ul className="artist-rows">
                  {data.artists.map((artist) => <ArtistRow key={artist.id} artist={artist} />)}
                </ul>
                {data.pagination.pages > 1 && (
                  <PaginationControls
                    currentPage={data.pagination.page}
                    totalPages={data.pagination.pages}
                    onPageChange={(page) => update({ page })}
                  />
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ArtistSearchResults;
