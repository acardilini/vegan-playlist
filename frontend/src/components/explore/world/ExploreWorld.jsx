import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import useWorldData from './useWorldData';
import useWorldCanvas from './useWorldCanvas';
import WorldLegend from './WorldLegend';
import YearRange from './YearRange';
import CountryDrawer from './CountryDrawer';
import WorldTable from './WorldTable';
import WorldFinder from './WorldFinder';
import Toggle from '../data/Toggle';
import { buildColours } from './worldColours';
import { deriveWorld, formatWorld } from './worldUrlState';
import {
  availableLayers, legendEntries, aggregate, hexItems, heatRange, notDrawn, coverageLine, histogram, tableRows, rankNeighbour,
} from './worldModel';

const HEATS = [['off', 'Off'], ['bpm', 'Tempo'], ['lufs', 'Loudness'], ['count', 'Count']];
const PLAY_MS = 300;

function hoverText(hit, model, idx) {
  if (!hit) return null;
  const c = idx.countryById.get(hit.cid);
  if (!c) return null;
  if (hit.hex && hit.hex.item) {
    const it = hit.hex.item;
    if (it.kind === 'song') {
      const s = idx.songById.get(it.id);
      return s ? { title: s.t, sub: `${s.a} · ${c.name}` } : null;
    }
    const a = idx.artistById.get(it.id);
    return a ? { title: a.n, sub: c.name } : null;
  }
  const rec = model.agg.countries.get(hit.cid);
  if (!rec) return { title: c.name, sub: 'No songs in this window' };
  const base = `${rec.songs} ${rec.songs === 1 ? 'song' : 'songs'} · ${rec.artists} ${rec.artists === 1 ? 'artist' : 'artists'}`;
  if (hit.slice) {
    const e = model.entries.find(x => x.code === hit.slice);
    return { title: c.name, sub: `${e ? e.label : hit.slice}: ${rec.cats.get(hit.slice) || 0} of ${rec.songs} · ${base}` };
  }
  return { title: c.name, sub: base };
}

function WorldStage({ data, idx }) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const state = useMemo(() => deriveWorld(search, { data, idx }), [search, data, idx]);

  const stateRef = useRef(state);
  stateRef.current = state;
  const searchRef = useRef(search);
  searchRef.current = search;
  const write = useCallback((patch) => {
    const next = formatWorld({ ...stateRef.current, ...patch }, searchRef.current, data);
    navigate({ pathname, search: next }, { replace: true });
  }, [navigate, pathname, data]);

  // A link naming something that does not exist is cleaned in place once the data is here.
  useEffect(() => {
    const clean = formatWorld(state, search, data);
    if (clean !== (search || '')) navigate({ pathname, search: clean }, { replace: true });
  }, [state, search, data, navigate, pathname]);

  // ---- years: shown at once, written to the URL after 300 ms of calm; Play steps the end year ----
  const bounds = data.meta.yearRange;
  const [years, setYears] = useState([state.y0, state.y1]);
  const yearsRef = useRef(years);
  yearsRef.current = years;
  const timer = useRef(0);
  const [playing, setPlaying] = useState(false);
  const playEnd = useRef(0);
  useEffect(() => { setYears([state.y0, state.y1]); }, [state.y0, state.y1]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const commitYears = useCallback((a, b) => {
    setYears([a, b]);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => write({ y0: a, y1: b }), 300);
  }, [write]);
  useEffect(() => {
    if (!playing) return undefined;
    const id = setInterval(() => {
      const [a, b] = yearsRef.current;
      // The sweep runs inside the chosen window: the end grows from the start year up to where the end handle was.
      if (b + 1 >= playEnd.current) { setYears([a, playEnd.current]); setPlaying(false); return; }
      setYears([a, b + 1]);
    }, PLAY_MS);
    return () => {
      clearInterval(id);
      write({ y0: yearsRef.current[0], y1: yearsRef.current[1] });
    };
  }, [playing, bounds, write]);
  const onPlay = () => {
    if (playing) { setPlaying(false); return; }
    const [a, b] = yearsRef.current;
    if (b <= a) return; // nothing to sweep
    playEnd.current = b;
    setYears([a, a]);
    setPlaying(true);
  };

  // ---- the model the canvas and the legend share ----
  const [legendHover, setLegendHover] = useState(null);
  const layers = useMemo(() => availableLayers(data), [data]);
  const entries = useMemo(() => legendEntries(data, idx, state.layer), [data, idx, state.layer]);
  const colours = useMemo(() => buildColours(entries, state.layer), [entries, state.layer]);
  const agg = useMemo(
    () => aggregate(data, idx, { layer: state.layer, y0: years[0], y1: years[1], solo: state.solo, entries }),
    [data, idx, state.layer, years, state.solo, entries]);
  const items = useMemo(() => {
    const out = new Map();
    if (state.view !== 'hex') return out;
    const pack = data.cartograms && data.cartograms[state.metric];
    if (!pack) return out;
    for (const cid of Object.keys(pack.active)) {
      out.set(cid, hexItems(data, idx, cid, { metric: state.metric, layer: state.layer, y0: years[0], y1: years[1], solo: state.solo, entries }));
    }
    return out;
  }, [data, idx, state.view, state.metric, state.layer, years, state.solo, entries]);
  const range = useMemo(() => (state.heat === 'off' ? null : heatRange(agg, state.heat, state.metric)), [agg, state.heat, state.metric]);
  const model = useMemo(
    () => ({ agg, colours, hexItems: items, heatRange: range, order: entries.map(e => e.code), entries }),
    [agg, colours, items, range, entries]);
  const focusCat = state.solo || legendHover;
  const view = useMemo(
    () => ({ view: state.view, proj: state.proj, metric: state.metric, heat: state.heat, selected: state.c, focusCat }),
    [state.view, state.proj, state.metric, state.heat, state.c, focusCat]);

  const modelRef = useRef(model);
  modelRef.current = model;
  const flyRef = useRef(null);
  const [tip, setTip] = useState(null);
  const onHover = useCallback((hit, cx, cy) => {
    const text = hoverText(hit, modelRef.current, idx);
    setTip(text && cx != null ? { ...text, cx, cy } : null);
  }, [idx]);
  const onSelect = useCallback((hit) => {
    if (hit && idx.placed.has(hit.cid)) {
      write({ c: hit.cid });
      if (flyRef.current) flyRef.current(hit.cid);
    } else {
      write({ c: null });
    }
  }, [idx, write]);

  const { containerRef, canvasRef, rendererRef } = useWorldCanvas({ data, idx, view, model, onSelect, onHover });
  flyRef.current = (id) => { if (rendererRef.current) rendererRef.current.flyToCountry(id); };

  // ---- the same numbers as a table, the Finder, and the keyboard path through the countries ----
  const [showTable, setShowTable] = useState(false);
  const rows = useMemo(() => tableRows(agg, idx), [agg, idx]);
  const [kb, setKb] = useState(null); // the country the arrow keys are on (not yet opened)
  const [announce, setAnnounce] = useState('');
  const openCountry = useCallback((id) => {
    write({ c: id });
    if (flyRef.current) flyRef.current(id);
  }, [write]);
  const onPick = useCallback((hit) => {
    if (hit.kind === 'country') openCountry(hit.id);
    else if (hit.kind === 'artist') {
      const a = idx.artistById.get(hit.id);
      if (a && a.c && idx.placed.has(a.c)) openCountry(a.c);
      else navigate(`/artist/${hit.id}`, { state: { fromLabel: 'Back to World' } });
    } else navigate(`/song/${hit.id}`, { state: { fromLabel: 'Back to World' } });
  }, [idx, openCountry, navigate]);
  const onMapKey = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = rankNeighbour(rows, kb, e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1);
      if (!next) return;
      setKb(next.id);
      if (rendererRef.current) { rendererRef.current.hover({ cid: next.id, slice: null, hex: null }); rendererRef.current.flyToCountry(next.id); }
      setAnnounce(`${next.name}: ${next.songs} songs, ${next.artists} artists. Press Enter to open.`);
    } else if (e.key === 'Enter' && kb) {
      e.preventDefault();
      openCountry(kb);
    }
  };

  const bins = useMemo(() => histogram(data), [data]);
  const missing = useMemo(() => notDrawn(data, idx, state.metric), [data, idx, state.metric]);
  const [dockOpen, setDockOpen] = useState(false);
  const empty = agg.placedSongs === 0;
  const stageRect = containerRef.current ? containerRef.current.getBoundingClientRect() : null;

  return (
    <section className="world" aria-label="World map">
      <div className="world-bar">
        <Toggle label="View" value={state.view} options={[['geo', 'Globe / map'], ['hex', 'World hex']]} onChange={v => write({ view: v })} />
        {state.view === 'geo' && (
          <Toggle label="Projection" value={state.proj} options={[['globe', 'Globe'], ['flat', 'Flat']]} onChange={v => write({ proj: v })} />
        )}
        <Toggle label="Count" value={state.metric} options={[['songs', 'Songs'], ['artists', 'Artists']]} onChange={v => write({ metric: v })} />
        <Toggle label="Show" value={showTable ? 'table' : 'map'} options={[['map', 'Map'], ['table', 'Table']]} onChange={v => setShowTable(v === 'table')} />
        <WorldFinder data={data} idx={idx} onPick={onPick} />
        <button type="button" className="data-table-toggle world-layers-btn" aria-expanded={dockOpen} aria-controls="world-dock" onClick={() => setDockOpen(o => !o)}>
          Layers
        </button>
      </div>

      <div className="world-body">
        <div id="world-dock" className={`world-dock${dockOpen ? ' is-open' : ''}`}>
          <h2 className="world-dock-h">Colour by</h2>
          <Toggle label="Colour by" value={state.layer} options={layers.map(l => [l.key, l.label])} onChange={v => write({ layer: v, solo: null })} />
          <WorldLegend entries={entries} colours={colours} solo={state.solo} onSolo={s => write({ solo: s })} onHover={setLegendHover} />
          {state.view === 'geo' && (
            <>
              <h2 className="world-dock-h">Shade countries by</h2>
              <Toggle label="Shade countries by" value={state.heat} options={HEATS} onChange={v => write({ heat: v })} />
              {state.heat === 'bpm' || state.heat === 'lufs' ? (
                <p className="world-dock-note">Countries with fewer than 10 measured songs stay unshaded.</p>
              ) : null}
            </>
          )}
        </div>

        <div className="world-stage" ref={containerRef} hidden={showTable}>
          <canvas
            ref={canvasRef}
            className="world-canvas"
            role="img"
            aria-label={`Map of where the music comes from. ${coverageLine(data.meta)}. Arrow keys move between countries, Enter opens one. The Table view lists the same numbers.`}
            tabIndex={0}
            onKeyDown={onMapKey}
          />
          {empty && <p className="world-empty">No songs in this window.</p>}
          {tip && stageRect && (
            <div className="world-tip" style={{ left: Math.min(stageRect.width - 220, Math.max(8, tip.cx - stageRect.left + 14)), top: Math.max(8, tip.cy - stageRect.top - 10) }}>
              <strong>{tip.title}</strong>
              <span>{tip.sub}</span>
            </div>
          )}
        </div>
      </div>

      {showTable && <WorldTable rows={rows} windowText={`${years[0]} to ${years[1]}`} onOpen={openCountry} />}
      <div className="world-visually-hidden" role="status" aria-live="polite">{announce}</div>

      <YearRange bounds={bounds} bins={bins} y0={years[0]} y1={years[1]} onChange={commitYears} playing={playing} onPlay={onPlay} />

      <p className="world-coverage">{coverageLine(data.meta)}.</p>
      {state.view === 'hex' && (missing.noHexes.length > 0 || missing.overflow > 0) && (
        <p className="world-note">
          {missing.noHexes.length > 0 && <>Not on the hex map yet: {missing.noHexes.map(c => `${c.name} (${c.n})`).join(', ')}. </>}
          {missing.overflow > 0 && <>{missing.overflow} {state.metric === 'artists' ? 'artists have' : 'songs have'} no room in the atlas yet.</>}
        </p>
      )}
      <CountryDrawer countryId={state.c} data={data} idx={idx} agg={agg} layer={state.layer} onClose={() => write({ c: null })} />
    </section>
  );
}

function ExploreWorld() {
  const { status, data, idx } = useWorldData();
  if (status === 'loading') return <p className="world-status" role="status">Loading the map...</p>;
  if (status === 'error') return <p className="world-status" role="alert">The map could not load. Try again.</p>;
  return <WorldStage data={data} idx={idx} />;
}

export default ExploreWorld;
