import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { spotifyService } from '../api/spotifyService';
import { readBrowseState, applyFilterState, writeStoredBrowseState, EMPTY_FILTERS, SCALAR_KEYS, AUDIO_KEYS } from '../utils/browseUrlState';
import GenreFilterTree from './GenreFilterTree';
import ThemeFacetTree from './ThemeFacetTree';
import ScalarFacetGroups from './ScalarFacetGroups';
import FilterChips from './FilterChips';
import FilterSection from './FilterSection';
import CountryFilter from './CountryFilter';
import InfoTip from './InfoTip';

const DIM_KEYS = ['themes', 'targets', 'actions', 'moral_frames'];

const DEFAULT_DIR = { title: 'asc', artist: 'asc', year: 'desc', date_added: 'desc' };
const DIR_LABELS = {
  title:      { asc: 'A–Z', desc: 'Z–A' },
  artist:     { asc: 'A–Z', desc: 'Z–A' },
  year:       { asc: 'Oldest', desc: 'Newest' },
  date_added: { asc: 'Oldest', desc: 'Newest' },
};

function SearchAndFilter({ onResults, onLoading, onError, initialQuery = '', currentPage = 1, onPageReset, children }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState(() => readBrowseState(searchParams).searchQuery || initialQuery);
  const [filters, setFilters] = useState(() => readBrowseState(searchParams).filters);
  const [filterOptions, setFilterOptions] = useState({});
  const [facets, setFacets] = useState({});
  const [scalarFacets, setScalarFacets] = useState({});
  const [audioFacets, setAudioFacets] = useState({});
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Below 900px the sidebar is an off-screen drawer: while closed it must not be reachable by Tab, while open it behaves as a dialog.
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches);
  const drawerToggleRef = useRef(null);
  const drawerCloseRef = useRef(null);
  const drawerWasOpen = useRef(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 900px)');
    const onChange = () => setNarrow(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  useEffect(() => {
    if (drawerOpen && narrow) {
      drawerWasOpen.current = true;
      drawerCloseRef.current?.focus();
      const onKey = (e) => { if (e.key === 'Escape') setDrawerOpen(false); };
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    }
    if (drawerWasOpen.current) { drawerWasOpen.current = false; drawerToggleRef.current?.focus(); }
    return undefined;
  }, [drawerOpen, narrow]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialQuery && initialQuery !== searchQuery) setSearchQuery(initialQuery);
  }, [initialQuery]);

  const performSearch = useCallback(async (searchParams) => {
    try {
      setLoading(true);
      onLoading(true);
      const results = await spotifyService.searchSongs(searchParams);
      onResults(results);
    } catch (error) {
      console.error('Search error:', error);
      onError('Failed to search songs: ' + error.message);
    } finally {
      setLoading(false);
      onLoading(false);
    }
  }, [onResults, onLoading, onError]);

  // Only send booleans when true (keeps the query string clean); arrays/strings pass through.
  const buildSearchParams = useCallback(() => {
    const p = { q: searchQuery, page: currentPage, limit: 20, sort_by: filters.sort_by };
    if (filters.dir) p.dir = filters.dir;
    if (filters.genres.length) p.genres = filters.genres;
    if (filters.year_from) p.year_from = filters.year_from;
    if (filters.year_to) p.year_to = filters.year_to;
    if (filters.lengths.length) p.lengths = filters.lengths;
    if (filters.has_youtube) p.has_youtube = 'true';
    if (filters.has_analysis) p.has_analysis = 'true';
    if (filters.on_spotify) p.on_spotify = 'true';
    if (filters.languages.length) p.languages = filters.languages;
    if (filters.countries.length) p.countries = filters.countries;
    DIM_KEYS.forEach(k => { if (filters[k].length) p[k] = filters[k]; });
    if (filters.facet_groups.length) p.facet_groups = filters.facet_groups;
    if (filters.facet_subdims.length) p.facet_subdims = filters.facet_subdims;
    SCALAR_KEYS.forEach(k => { if (filters[k].length) p[k] = filters[k]; });
    AUDIO_KEYS.forEach(k => { if (filters[k].length) p[k] = filters[k]; });
    if (filters.tempo_from) p.tempo_from = filters.tempo_from;
    if (filters.tempo_to) p.tempo_to = filters.tempo_to;
    return p;
  }, [searchQuery, filters, currentPage]);

  useEffect(() => {
    const params = buildSearchParams();
    const t = setTimeout(() => performSearch(params), 300);
    return () => clearTimeout(t);
  }, [buildSearchParams, performSearch]);

  // Mirror browse state into the URL (single source of truth for restore + sharing).
  // Functional updater + applyFilterState clone => the page writer's `page` key is preserved.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearchParams(prev => applyFilterState(prev, { searchQuery, filters }), { replace: true });
    }, 300);
    return () => clearTimeout(t);
  }, [searchQuery, filters, setSearchParams]);

  // Persist the full browse state (incl. page) for the visit, so a param-less nav to '/'
  // (the Home link / site title) restores it. Single writer — uses the currentPage prop.
  useEffect(() => {
    writeStoredBrowseState({ searchQuery, filters, page: currentPage });
  }, [searchQuery, filters, currentPage]);

  // Dynamic (cross-filtered) sidebar counts: refetch on every filter change, debounced
  // and stale-guarded. Page-less params — facets don't depend on page/limit.
  const facetsReq = useRef(0);
  useEffect(() => {
    const { page: _page, limit: _limit, ...facetParams } = buildSearchParams();
    const token = ++facetsReq.current;
    const t = setTimeout(async () => {
      const data = await spotifyService.getBrowseFacets(facetParams);
      if (token !== facetsReq.current) return; // stale — a newer request superseded this
      if (!data || !data.genre_tree) return; // failed/empty response — keep last-good counts
      setFilterOptions({
        genre_tree: data.genre_tree, year_range: data.year_range,
        languages: data.languages, length_buckets: data.length_buckets,
        availability: data.availability, tempo_range: data.tempo_range,
        countries: data.countries, no_country: data.no_country,
      });
      setFacets(data.facets || {});
      setScalarFacets(data.scalar_facets || {});
      setAudioFacets(data.audio_facets || {});
    }, 300);
    return () => clearTimeout(t);
  }, [buildSearchParams]);

  // Reset to page 1 when the query/filters actually change — but NOT on mount, or
  // the reset would wipe a page hydrated from the URL (?page=N) before it renders.
  // Compare against the previous value (not a mount flag) so StrictMode's double
  // mount-invoke, which sees an unchanged signature both times, never triggers a reset.
  const prevFilterSig = useRef(null);
  useEffect(() => {
    const sig = searchQuery + '|' + JSON.stringify(filters);
    if (prevFilterSig.current === null) { prevFilterSig.current = sig; return; }
    if (prevFilterSig.current !== sig) {
      prevFilterSig.current = sig;
      if (onPageReset && currentPage !== 1) onPageReset();
    }
  }, [searchQuery, filters]);

  // --- mutation helpers ---
  const toggleInArray = (key, value, checked) => setFilters(prev => ({
    ...prev,
    [key]: checked ? [...prev[key], value] : prev[key].filter(v => v !== value),
  }));

  const onToggleGenre = (value, checked) => toggleInArray('genres', value, checked);

  const onToggleParent = (parentValue, checked, subValues) => setFilters(prev => {
    const parents = checked
      ? [...prev.parent_genres, parentValue]
      : prev.parent_genres.filter(v => v !== parentValue);
    const genres = checked
      ? Array.from(new Set([...prev.genres, ...subValues]))
      : prev.genres.filter(v => !subValues.includes(v));
    return { ...prev, parent_genres: parents, genres };
  });

  const onToggleFacet = (dimKey, code, checked) => toggleInArray(dimKey, code, checked);

  const findSub = (dimKey, subId) => (facets[dimKey]?.sub_dimensions || []).find(s => s.id === subId);
  const findGroup = (dimKey, groupId) => {
    for (const s of (facets[dimKey]?.sub_dimensions || [])) {
      const g = s.groups.find(x => x.id === groupId);
      if (g) return g;
    }
    return null;
  };

  const onToggleGroup = (dimKey, groupId, checked) => setFilters(prev => {
    const k = `${dimKey}:${groupId}`;
    const facet_groups = checked ? [...prev.facet_groups, k] : prev.facet_groups.filter(v => v !== k);
    let codes = prev[dimKey];
    if (checked) {
      const g = findGroup(dimKey, groupId);
      const ids = g ? g.codes.map(c => c.code) : [];
      codes = prev[dimKey].filter(c => !ids.includes(c)); // ancestor covers -> clear own codes
    }
    return { ...prev, facet_groups, [dimKey]: codes };
  });

  const onToggleSubdim = (dimKey, subId, checked) => setFilters(prev => {
    const k = `${dimKey}:${subId}`;
    const facet_subdims = checked ? [...prev.facet_subdims, k] : prev.facet_subdims.filter(v => v !== k);
    let facet_groups = prev.facet_groups, codes = prev[dimKey];
    if (checked) {
      const s = findSub(dimKey, subId);
      const gKeys = s ? s.groups.map(g => `${dimKey}:${g.id}`) : [];
      const cIds = s ? s.groups.flatMap(g => g.codes.map(c => c.code)) : [];
      facet_groups = prev.facet_groups.filter(v => !gKeys.includes(v));
      codes = prev[dimKey].filter(c => !cIds.includes(c));
    }
    return { ...prev, facet_subdims, facet_groups, [dimKey]: codes };
  });

  const setScalar = (key, value) => setFilters(prev => ({ ...prev, [key]: value }));
  const toggleBool = (key) => setFilters(prev => ({ ...prev, [key]: !prev[key] }));

  const clearAllFilters = () => { setFilters(EMPTY_FILTERS); setSearchQuery(''); };

  // --- chips ---
  const codeLabelMap = useMemo(() => {
    const m = {};
    DIM_KEYS.forEach(dim => {
      m[dim] = {};
      (facets[dim]?.sub_dimensions || []).forEach(sub =>
        sub.groups.forEach(gr => gr.codes.forEach(c => { m[dim][c.code] = c.label; })));
    });
    return m;
  }, [facets]);

  const lengthLabelMap = useMemo(() => {
    const m = {};
    (filterOptions.length_buckets || []).forEach(b => { m[b.value] = b.label; });
    return m;
  }, [filterOptions]);

  const facetLabelMaps = useMemo(() => {
    const groups = {}, subdims = {};
    DIM_KEYS.forEach(dim => {
      groups[dim] = {}; subdims[dim] = {};
      (facets[dim]?.sub_dimensions || []).forEach(sub => {
        subdims[dim][sub.id] = sub.label;
        sub.groups.forEach(g => { groups[dim][g.id] = g.label; });
      });
    });
    return { groups, subdims };
  }, [facets]);

  const scalarLabelMap = useMemo(() => {
    const m = {};
    SCALAR_KEYS.forEach(k => {
      m[k] = {};
      (scalarFacets[k]?.options || []).forEach(o => { m[k][o.code] = o.label; });
    });
    return m;
  }, [scalarFacets]);

  const audioLabelMap = useMemo(() => {
    const m = {};
    AUDIO_KEYS.forEach(k => {
      m[k] = {};
      (audioFacets[k]?.options || []).forEach(o => { m[k][o.code] = o.label; });
    });
    return m;
  }, [audioFacets]);

  const chips = useMemo(() => {
    const list = [];
    if (searchQuery) list.push({ key: 'q:', label: `"${searchQuery}"` });
    filters.parent_genres.forEach(p => list.push({ key: `parent:${p}`, label: `Genre: ${p}` }));
    // subgenres selected on their own (parent not selected) get their own chip
    const parentSubs = new Set();
    (filterOptions.genre_tree?.parents || [])
      .filter(p => filters.parent_genres.includes(p.value))
      .forEach(p => p.subgenres.forEach(s => parentSubs.add(s.value)));
    filters.genres.filter(g => !parentSubs.has(g)).forEach(g => list.push({ key: `genre:${g}`, label: g }));
    if (filters.year_from || filters.year_to) {
      const label = filters.year_from && filters.year_to
        ? `${filters.year_from}–${filters.year_to}`
        : filters.year_from
          ? `From ${filters.year_from}`
          : `Up to ${filters.year_to}`;
      list.push({ key: 'year:', label });
    }
    filters.lengths.forEach(l => list.push({ key: `length:${l}`, label: lengthLabelMap[l] || l }));
    if (filters.has_youtube) list.push({ key: 'has_youtube:', label: 'Has YouTube' });
    if (filters.has_analysis) list.push({ key: 'has_analysis:', label: 'Has analysis' });
    if (filters.on_spotify) list.push({ key: 'on_spotify:', label: 'On Spotify' });
    filters.languages.forEach(l => list.push({ key: `language:${l}`, label: l }));
    filters.countries.forEach(c => list.push({ key: `country:${c}`, label: c }));
    filters.facet_subdims.forEach(v => {
      const [dk, id] = [v.slice(0, v.indexOf(':')), v.slice(v.indexOf(':') + 1)];
      list.push({ key: `subdim:${v}`, label: facetLabelMaps.subdims[dk]?.[id] || id });
    });
    filters.facet_groups.forEach(v => {
      const [dk, id] = [v.slice(0, v.indexOf(':')), v.slice(v.indexOf(':') + 1)];
      list.push({ key: `group:${v}`, label: facetLabelMaps.groups[dk]?.[id] || id });
    });
    DIM_KEYS.forEach(dim => filters[dim].forEach(code =>
      list.push({ key: `${dim}:${code}`, label: codeLabelMap[dim]?.[code] || code })));
    SCALAR_KEYS.forEach(k => filters[k].forEach(code =>
      list.push({ key: `${k}:${code}`, label: scalarLabelMap[k]?.[code] || code })));
    AUDIO_KEYS.forEach(k => filters[k].forEach(code =>
      list.push({ key: `${k}:${code}`, label: audioLabelMap[k]?.[code] || code })));
    // Spell the open-ended cases out rather than filling the missing bound with an ellipsis:
    // "150–… BPM" reads as a truncated chip, not as an open upper bound.
    if (filters.tempo_from || filters.tempo_to) {
      const label = filters.tempo_from && filters.tempo_to
        ? `${filters.tempo_from}–${filters.tempo_to} BPM`
        : filters.tempo_from
          ? `From ${filters.tempo_from} BPM`
          : `Up to ${filters.tempo_to} BPM`;
      list.push({ key: 'tempo:', label });
    }
    return list;
  }, [searchQuery, filters, filterOptions, lengthLabelMap, codeLabelMap, facetLabelMaps, scalarLabelMap, audioLabelMap]);

  const removeChip = (key) => {
    const [type, value] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
    if (type === 'q') return setSearchQuery('');
    if (type === 'year') return setFilters(prev => ({ ...prev, year_from: '', year_to: '' }));
    if (type === 'tempo') return setFilters(prev => ({ ...prev, tempo_from: '', tempo_to: '' }));
    if (type === 'parent') {
      const parent = (filterOptions.genre_tree?.parents || []).find(p => p.value === value);
      return onToggleParent(value, false, parent ? parent.subgenres.map(s => s.value) : []);
    }
    if (type === 'genre') return toggleInArray('genres', value, false);
    if (type === 'length') return toggleInArray('lengths', value, false);
    if (type === 'language') return toggleInArray('languages', value, false);
    if (type === 'country') return toggleInArray('countries', value, false);
    if (['has_youtube', 'has_analysis', 'on_spotify'].includes(type)) return setScalar(type, false);
    if (type === 'subdim') {
      const [dk, id] = [value.slice(0, value.indexOf(':')), value.slice(value.indexOf(':') + 1)];
      return onToggleSubdim(dk, id, false);
    }
    if (type === 'group') {
      const [dk, id] = [value.slice(0, value.indexOf(':')), value.slice(value.indexOf(':') + 1)];
      return onToggleGroup(dk, id, false);
    }
    if (SCALAR_KEYS.includes(type)) return toggleInArray(type, value, false);
    if (AUDIO_KEYS.includes(type)) return toggleInArray(type, value, false);
    if (DIM_KEYS.includes(type)) return toggleInArray(type, value, false);
  };

  const activeCount = chips.length;
  const yr = filterOptions.year_range || {};
  const tr = filterOptions.tempo_range || {};

  const availabilityOptions = [['on_spotify', 'On Spotify'], ['has_youtube', 'Has YouTube'], ['has_analysis', 'Has song analysis']];
  const availabilityOn = availabilityOptions.filter(([key]) => filters[key]).length;

  const filterGroups = (
    <div className="sidebar-groups">
      <FilterSection title="Genre" hint="Pick a whole genre family, or open it to choose one sub-genre." count={filters.parent_genres.length + filters.genres.length} defaultOpen>
        <GenreFilterTree
          tree={filterOptions.genre_tree}
          selectedGenres={filters.genres}
          selectedParents={filters.parent_genres}
          onToggleGenre={onToggleGenre}
          onToggleParent={onToggleParent}
        />
      </FilterSection>

      <div className="filter-inline">
        <div>
          <span className="filter-inline-label">Year</span>
          <div className="range-inputs">
            {/* Bare years, like Tempo: "From 1970" clips in these boxes. */}
            <input type="number" placeholder={yr.min_year ? String(yr.min_year) : 'From'}
              aria-label="Year from"
              value={filters.year_from} onChange={(e) => setScalar('year_from', e.target.value)}
              min={yr.min_year} max={yr.max_year} />
            <span>to</span>
            <input type="number" placeholder={yr.max_year ? String(yr.max_year) : 'To'}
              aria-label="Year to"
              value={filters.year_to} onChange={(e) => setScalar('year_to', e.target.value)}
              min={yr.min_year} max={yr.max_year} />
          </div>
        </div>
        <div>
          <span className="filter-inline-label">Length</span>
          <div className="filter-pills">
            {(filterOptions.length_buckets || []).map(b => {
              const selected = filters.lengths.includes(b.value);
              const zero = b.count === 0 && !selected;
              return (
                <button key={b.value} type="button" className={`filter-pill ${zero ? 'is-zero' : ''}`}
                  aria-pressed={selected} disabled={zero}
                  onClick={() => toggleInArray('lengths', b.value, !selected)}>
                  {b.label}<span className="filter-count">{b.count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <FilterSection
        title="Themes"
        hint={`Counts only songs with lyrics analysis (${filterOptions.availability?.coded_count || 0}). Pick a group or sub-dimension for any code inside it; picks narrow together.`}
        count={DIM_KEYS.reduce((n, k) => n + filters[k].length, 0) + filters.facet_groups.length + filters.facet_subdims.length}
      >
        <ThemeFacetTree
          facets={facets}
          selected={filters}
          onToggle={onToggleFacet}
          selectedGroups={filters.facet_groups}
          selectedSubdims={filters.facet_subdims}
          onToggleGroup={onToggleGroup}
          onToggleSubdim={onToggleSubdim}
        />
      </FilterSection>

      <FilterSection
        title="The lyrics"
        hint="What the words say: point of view, attitude, how direct and how central the message is, who it speaks to, and the emotions."
        count={SCALAR_KEYS.reduce((n, k) => n + filters[k].length, 0)}
      >
        <ScalarFacetGroups
          groups={scalarFacets}
          selected={filters}
          onToggle={(key, code, checked) => toggleInArray(key, code, checked)}
        />
      </FilterSection>

      <FilterSection
        title="Sound"
        hint="How the recording sounds, from the audio analysis: mood, voice, instruments, intensity, tempo and more."
        count={AUDIO_KEYS.reduce((n, k) => n + filters[k].length, 0) + ((filters.tempo_from || filters.tempo_to) ? 1 : 0)}
      >
        <ScalarFacetGroups
          groups={audioFacets}
          selected={filters}
          onToggle={(key, code, checked) => toggleInArray(key, code, checked)}
        />
        <FilterSection title="Tempo" hint="Estimated from the audio, in beats per minute." count={(filters.tempo_from || filters.tempo_to) ? 1 : 0}>
          <div className="range-inputs">
            {/* Bare numbers, not "From 45": these boxes are barely wide enough for the label
                plus a number-input spinner, and a clipped hint is worse than a terse one. The
                "to" separator already says which bound is which. */}
            <input type="number" placeholder={tr.min_bpm ? String(tr.min_bpm) : 'From'}
              aria-label="Tempo from (BPM)"
              value={filters.tempo_from} onChange={(e) => setScalar('tempo_from', e.target.value)}
              min={tr.min_bpm} max={tr.max_bpm} />
            <span>to</span>
            <input type="number" placeholder={tr.max_bpm ? String(tr.max_bpm) : 'To'}
              aria-label="Tempo to (BPM)"
              value={filters.tempo_to} onChange={(e) => setScalar('tempo_to', e.target.value)}
              min={tr.min_bpm} max={tr.max_bpm} />
          </div>
        </FilterSection>
      </FilterSection>

      <FilterSection title="Show only" hint="Narrow to songs that have all of the ticked things." count={availabilityOn}>
        <div className="filter-options">
          {availabilityOptions.map(([key, label]) => {
            const n = filterOptions.availability?.[key] || 0;
            const zero = n === 0 && !filters[key];
            return (
              <InfoTip key={key} text={key === 'has_analysis' ? 'Not every song has been analysed yet.' : undefined} focusable={false} block>
                <label className={`filter-option ${zero ? 'is-zero' : ''}`}>
                  <input type="checkbox" checked={filters[key]} disabled={zero} onChange={() => toggleBool(key)} />
                  <span className="filter-label">{label}<span className="filter-count">({n})</span></span>
                </label>
              </InfoTip>
            );
          })}
        </div>
      </FilterSection>

      {(filterOptions.languages?.length > 0) && (
        <FilterSection title="Language" hint="The language the lyrics are in." count={filters.languages.length}>
          <div className="filter-options">
            {filterOptions.languages.map(l => {
              const selected = filters.languages.includes(l.value);
              const zero = l.count === 0 && !selected;
              return (
                <label key={l.value} className={`filter-option ${zero ? 'is-zero' : ''}`}>
                  <input type="checkbox" checked={selected} disabled={zero}
                    onChange={(e) => toggleInArray('languages', l.value, e.target.checked)} />
                  <span className="filter-label">{l.value}<span className="filter-count">({l.count})</span></span>
                </label>
              );
            })}
          </div>
        </FilterSection>
      )}

      {(filterOptions.countries?.length > 0 || filters.countries.length > 0) && (
        <FilterSection title="Country" hint="Where the artists are from. A song counts if any of its artists is from a ticked country." count={filters.countries.length}>
          <CountryFilter
            options={filterOptions.countries}
            noCountry={filterOptions.no_country}
            selected={filters.countries}
            onToggle={(value, checked) => toggleInArray('countries', value, checked)}
          />
        </FilterSection>
      )}
    </div>
  );

  return (
    <div className="browse">
      <div className="browse-top">
        <div className="browse-search-row">
          <div className="search-container">
            <input type="text" className="search-input" placeholder="Search songs, artists, albums..."
              value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
            <button ref={drawerToggleRef} className="filter-toggle drawer-toggle" onClick={() => setDrawerOpen(true)}>
              Filters {activeCount > 0 && <span className="filter-badge">{activeCount}</span>}
            </button>
            {activeCount > 0 && (
              <button className="clear-filters" onClick={clearAllFilters}>Clear all</button>
            )}
          </div>
          <div className="sort-container">
            <label htmlFor="browse-sort-by">Sort by:</label>
            <select id="browse-sort-by" value={filters.sort_by}
              onChange={(e) => setFilters(prev => ({ ...prev, sort_by: e.target.value, dir: '' }))}>
              <option value="title">Title</option>
              <option value="artist">Artist</option>
              <option value="year">Year</option>
              <option value="date_added">Date added</option>
            </select>
            {(() => {
              const eff = filters.dir || DEFAULT_DIR[filters.sort_by] || 'asc';
              const label = (DIR_LABELS[filters.sort_by] || {})[eff] || (eff === 'asc' ? 'Asc' : 'Desc');
              return (
                <button type="button" className="sort-dir-toggle"
                  onClick={() => setScalar('dir', eff === 'asc' ? 'desc' : 'asc')}
                  title={`Sorted ${label} — click to reverse`}
                  aria-label={`Sort direction: ${label}. Click to reverse.`}>
                  {label} <span aria-hidden="true">{eff === 'asc' ? '↑' : '↓'}</span>
                </button>
              );
            })()}
          </div>
        </div>
      </div>

      <div className="browse-body">
        <aside
          className={`browse-sidebar ${drawerOpen ? 'open' : ''}`}
          aria-label="Filters"
          role={narrow && drawerOpen ? 'dialog' : undefined}
          aria-modal={narrow && drawerOpen ? 'true' : undefined}
          inert={narrow && !drawerOpen}
        >
          <div className="sidebar-drawer-head">
            <h2 className="sidebar-title">Filters</h2>
            <button ref={drawerCloseRef} className="drawer-close" onClick={() => setDrawerOpen(false)} aria-label="Close filters">✕</button>
          </div>
          {filterGroups}
        </aside>
        {/* A pointer shortcut only: the keyboard way to close the drawer is the Close filters button. */}
        {drawerOpen && <div className="drawer-scrim" role="presentation" onClick={() => setDrawerOpen(false)} />}
        <div className="browse-results">
          <FilterChips chips={chips} onRemove={removeChip} />
          {loading && <div className="search-loading">Searching...</div>}
          {children}
        </div>
      </div>
    </div>
  );
}

export default SearchAndFilter;
