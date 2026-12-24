import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { derivePunchcard, formatPunchcard } from '../../../utils/lensUrlState';
import ChartFrame from './ChartFrame';
import LensTooltip from './LensTooltip';
import PunchcardChart from './PunchcardChart';
import SongDrawer from './SongDrawer';
import Toggle from './Toggle';
import { COUNT_MIN, DIMENSIONS, DIM_KEYS, LIFT_MIN, PRESETS, buildPunchcard, comparisonFor } from './punchcardModel';
import { EMPTY_MESSAGE, cellDrawer, punchCaption, punchTable } from './punchcardText';

const NO_SONGS = [];
const PRESET_OPTIONS = PRESETS.map(p => [p.id, p.label]);
// On a phone the grid is turned, so the same share reads "of column".
const sizeOptions = turned => [['pct', turned ? '% of column' : '% of row'], ['count', 'Song count']];

// Fixed-position layers (tooltip, drawer) go to <body>, so no transformed ancestor can offset them.
const toBody = node => (typeof document === 'undefined' ? node : createPortal(node, document.body));

// What the dot colours mean. Text plus two sample dots, so the chart stays readable without colour (the ring and the
// Table column carry "stands out" too).
function PunchKey() {
  return (
    <p className="data-punch-key">
      <span className="data-punch-key-item">
        <svg width="22" height="22" aria-hidden="true" focusable="false"><circle className="data-punch-dot is-standout" cx="11" cy="11" r="6" /><circle className="data-punch-ring" cx="11" cy="11" r="8.5" /></svg>
        Stands out: at least {LIFT_MIN}× the average, {COUNT_MIN}+ songs
      </span>
      <span className="data-punch-key-item">
        <svg width="22" height="22" aria-hidden="true" focusable="false"><circle className="data-punch-dot" cx="11" cy="11" r="6" /></svg>
        Typical
      </span>
    </p>
  );
}

// The Punchcard lens: two traits against each other as a grid of dots. Comparison, rows, columns, dot size and the open
// cell live in the URL (replace, validated by lensUrlState).
function PunchcardLens() {
  const ctx = useOutletContext();
  const songs = ctx && Array.isArray(ctx.songs) ? ctx.songs : NO_SONGS;
  const labels = ctx ? ctx.labels : null;
  const [params, setParams] = useSearchParams();
  const state = derivePunchcard(params);
  const rootRef = useRef(null);
  const [tip, setTip] = useState(null);
  const [turned, setTurned] = useState(false);

  const { rowDim, colDim } = comparisonFor(state);
  const built = useMemo(() => buildPunchcard(songs, { rowDim, colDim }), [songs, rowDim, colDim]);
  const table = useMemo(() => punchTable(built, labels), [built, labels]);

  const update = useCallback(
    patch => setParams(prev => formatPunchcard({ ...derivePunchcard(prev), ...patch }, prev), { replace: true }),
    [setParams],
  );
  const open = useCallback((key) => {
    setTip(null);
    update({ drawer: key });
  }, [update]);
  const closeDrawer = useCallback(() => update({ drawer: null }), [update]);

  const content = cellDrawer(built, state.drawer, labels);
  // A drw that fits no drawn, non-empty cell (stale, forged, or from another comparison) is dropped from the URL.
  const ready = Boolean(ctx && Array.isArray(ctx.songs));
  const staleDrawer = ready && state.drawer !== null && content === null;
  useEffect(() => { if (staleDrawer) update({ drawer: null }); }, [staleDrawer, update]);

  // Any change of comparison, rows, columns or dot size closes the drawer.
  const change = patch => {
    setTip(null);
    update({ ...patch, drawer: null });
  };
  const custom = state.preset === 'custom';
  const empty = built.rows.length === 0 || built.cols.length === 0;

  return (
    <div className="data-lens" ref={rootRef} tabIndex={-1}>
      <div className="data-punch-controls">
        <div className="data-lens-controls">
          <div className="data-lens-ctrl">
            <span className="data-lens-ctrl-label" aria-hidden="true">Comparison</span>
            <Toggle label="Comparison" value={state.preset} options={PRESET_OPTIONS}
              onChange={v => change({ preset: v, ...(v === 'custom' ? { row: state.row, col: state.col } : {}) })} />
          </div>
        </div>
        {custom && (
          <div className="data-lens-controls">
            <label className="data-lens-ctrl">
              <span className="data-lens-ctrl-label">Rows</span>
              <select className="data-punch-select" value={state.row} onChange={e => change({ row: e.target.value })}>
                {DIM_KEYS.filter(k => k !== state.col).map(k => <option key={k} value={k}>{DIMENSIONS[k].label}</option>)}
              </select>
            </label>
            <label className="data-lens-ctrl">
              <span className="data-lens-ctrl-label">Columns</span>
              <select className="data-punch-select" value={state.col} onChange={e => change({ col: e.target.value })}>
                {DIM_KEYS.filter(k => k !== state.row).map(k => <option key={k} value={k}>{DIMENSIONS[k].label}</option>)}
              </select>
            </label>
          </div>
        )}
        <div className="data-lens-controls">
          <div className="data-lens-ctrl">
            <span className="data-lens-ctrl-label" aria-hidden="true">Dot size</span>
            <Toggle label="Dot size" value={state.size} options={sizeOptions(turned)} onChange={v => change({ size: v })} />
          </div>
        </div>
      </div>
      <ChartFrame
        title="Punchcard"
        legend={<PunchKey />}
        caption={punchCaption(built)}
        empty={empty ? EMPTY_MESSAGE : null}
        table={{ head: table.head, rows: table.rows, onRow: i => open(table.cellKeys[i]) }}
      >
        {width => (
          <PunchcardChart width={width} built={built} size={state.size} labels={labels} onTip={setTip} onOpenCell={open} onTurn={setTurned} />
        )}
      </ChartFrame>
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

export default PunchcardLens;
