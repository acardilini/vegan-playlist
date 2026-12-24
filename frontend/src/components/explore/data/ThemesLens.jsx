import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { deriveThemes, formatThemes } from '../../../utils/lensUrlState';
import ChartFrame from './ChartFrame';
import LensTooltip from './LensTooltip';
import SongDrawer from './SongDrawer';
import ThemesChart from './ThemesChart';
import ThemesColumn from './ThemesColumn';
import Toggle from './Toggle';
import { arcsMinWidth } from './themesGeometry';
import { IDEAS, buildArcs } from './themesModel';
import {
  EMPTY_MESSAGE, KEY_PARTNER, KEY_SIZE, KEY_STANDOUT, ideaCard, resolveNode, themesCaption, themesDrawer, themesTable,
} from './themesText';

const NO_SONGS = [];
const IDEA_OPTIONS = IDEAS.map(i => [i.id, i.label]);

// Fixed-position layers (tooltip, drawer) go to <body>, so no transformed ancestor can offset them.
const toBody = node => (typeof document === 'undefined' ? node : createPortal(node, document.body));

function ArcsKey() {
  return (
    <p className="data-arcs-key">
      <span className="data-arcs-key-item">
        <svg width="34" height="14" viewBox="0 0 34 14" aria-hidden="true" focusable="false"><path className="data-arcs-arc is-standout" d="M2,12 Q17,-6 32,12" style={{ strokeWidth: 3.5 }} /></svg>
        {KEY_STANDOUT}
      </span>
      <span className="data-arcs-key-item">
        <svg width="34" height="14" viewBox="0 0 34 14" aria-hidden="true" focusable="false"><path className="data-arcs-arc is-partner" d="M2,12 Q17,-6 32,12" /></svg>
        {KEY_PARTNER}
      </span>
      <span className="data-arcs-key-item">
        <svg width="34" height="14" viewBox="0 0 34 14" aria-hidden="true" focusable="false">
          <circle className="data-arcs-dot" cx="8" cy="7" r="3" style={{ color: 'var(--text-secondary)' }} />
          <circle className="data-arcs-dot" cx="24" cy="7" r="6" style={{ color: 'var(--text-secondary)' }} />
        </svg>
        {KEY_SIZE}
      </span>
    </p>
  );
}

// The Theme Arcs lens: which themes (or moral arguments) travel together in the same songs. The idea kind, the selected
// idea and the open drawer live in the URL (replace, validated by lensUrlState, then checked against the loaded data).
function ThemesLens() {
  const ctx = useOutletContext();
  const songs = ctx && Array.isArray(ctx.songs) ? ctx.songs : NO_SONGS;
  const labels = ctx ? ctx.labels : null;
  const [params, setParams] = useSearchParams();
  const state = deriveThemes(params);
  const rootRef = useRef(null);
  const [tip, setTip] = useState(null);

  const model = useMemo(() => buildArcs(songs, labels, { idea: state.idea }), [songs, labels, state.idea]);
  const table = useMemo(() => themesTable(model), [model]);
  const empty = model.nodes.length < 2;

  const update = useCallback(
    patch => setParams(prev => formatThemes({ ...deriveThemes(prev), ...patch }, prev), { replace: true }),
    [setParams],
  );
  const open = useCallback((key) => {
    setTip(null);
    update({ drawer: key });
  }, [update]);
  const select = useCallback((code) => {
    setTip(null);
    update({ selected: code, drawer: null });
  }, [update]);
  const closeDrawer = useCallback(() => update({ drawer: null }), [update]);
  const changeIdea = (idea) => {
    setTip(null);
    update({ idea, selected: null, drawer: null });
  };

  const node = state.selected ? resolveNode(model, state.selected) : null;
  const card = node ? ideaCard(model, node) : null;
  const content = themesDrawer(model, state.drawer);

  // A sel or drw that fits nothing in the loaded data (stale or forged) is dropped from the URL once the data is here,
  // together with anything else the lens would not write itself (an invalid ide).
  const ready = Boolean(ctx && Array.isArray(ctx.songs));
  const staleSel = ready && state.selected !== null && node === null;
  const staleDrw = ready && state.drawer !== null && content === null;
  const dirty = ready && formatThemes(
    { ...state, selected: staleSel ? null : state.selected, drawer: staleDrw ? null : state.drawer },
    params,
  ).toString() !== params.toString();
  useEffect(() => {
    if (dirty) update({ selected: staleSel ? null : state.selected, drawer: staleDrw ? null : state.drawer });
  }, [dirty, staleSel, staleDrw, state.selected, state.drawer, update]);

  return (
    <div className="data-lens data-arcs-lens" ref={rootRef} tabIndex={-1}>
      <div className="data-lens-controls">
        <div className="data-lens-ctrl">
          <span className="data-lens-ctrl-label" aria-hidden="true">Ideas</span>
          <Toggle label="Ideas" value={model.idea} options={IDEA_OPTIONS} onChange={changeIdea} />
        </div>
      </div>
      <ChartFrame
        title="Theme arcs"
        legend={<ArcsKey />}
        caption={empty ? null : themesCaption(model)}
        empty={empty ? EMPTY_MESSAGE : null}
        table={{ head: table.head, rows: table.rows, onRow: i => open(table.arcKeys[i]) }}
      >
        {width => (width < arcsMinWidth() ? (
          <ThemesColumn width={width} model={model} selected={node ? node.code : null} onSelect={select} onOpenArc={open} />
        ) : (
          <ThemesChart width={width} model={model} selected={node ? node.code : null}
            onTip={setTip} onSelect={select} onOpenArc={open} />
        ))}
      </ChartFrame>
      {card && (
        <section className="data-card data-arcs-card" aria-label={`${card.title}: pairings`}>
          <header className="data-card-head">
            <h2>{card.title}</h2>
            <span className="data-arcs-card-count">{card.count.toLocaleString('en-US')} songs</span>
          </header>
          <p className="data-arcs-card-solo">{card.soloLine}</p>
          {card.partners.length === 0 ? (
            <p className="data-arcs-card-solo">No pairing shares 5+ songs.</p>
          ) : (
            <ul className="data-arcs-partners">
              {card.partners.map(p => (
                <li key={p.code}>
                  <button type="button" className="data-arcs-partner" onClick={() => select(p.code)}>{p.label}</button>
                  <span className="data-arcs-partner-n">{p.text}</span>
                </li>
              ))}
            </ul>
          )}
          {card.hidden > 0 && <p className="data-arcs-card-solo">+ {card.hidden} more in the Table view.</p>}
          <button type="button" className="data-arcs-open" onClick={() => open(node.code)}>
            Open {card.count.toLocaleString('en-US')} songs
          </button>
        </section>
      )}
      {toBody(
        <SongDrawer
          open={Boolean(content)}
          title={content ? content.title : ''}
          sub={content ? content.sub : null}
          songs={content ? content.songs : NO_SONGS}
          labels={labels}
          browseHref={content ? content.browseHref : null}
          note={content ? content.note : null}
          onClose={closeDrawer}
          returnFocusRef={rootRef}
        />,
      )}
      {tip && toBody(<LensTooltip tip={tip} />)}
    </div>
  );
}

export default ThemesLens;
