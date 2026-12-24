import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { deriveMic, formatMic } from '../../../utils/lensUrlState';
import ChartFrame from './ChartFrame';
import LensTooltip from './LensTooltip';
import MicGrid from './MicGrid';
import SongDrawer from './SongDrawer';
import Toggle from './Toggle';
import { COMPARISONS, SIZE_REFS, buildMic, micDotRadius } from './micModel';
import {
  EMPTY_MESSAGE, KEY_STANDOUT, KEY_TYPICAL, micCaption, micDrawer, micTable, sizeRefLabels,
} from './micText';

const NO_SONGS = [];
const CMP_OPTIONS = COMPARISONS.map(c => [c.id, c.label]);

// Fixed-position layers (tooltip, drawer) go to <body>, so no transformed ancestor can offset them.
const toBody = node => (typeof document === 'undefined' ? node : createPortal(node, document.body));

// What the dots mean, as text plus sample dots: orange and ringed stands out, blue is typical, and the size references.
// The blue dot and the three sizes are short, so each sits over its label and the four share one line.
function MicKey() {
  const sample = (cls, r, ring) => (
    <svg width="34" height="34" viewBox="0 0 38 38" aria-hidden="true" focusable="false">
      <circle className={cls} cx="19" cy="19" r={r} />
      {ring && <circle className="data-punch-ring" cx="19" cy="19" r={r + 2.5} />}
    </svg>
  );
  return (
    <p className="data-mic-key">
      <span className="data-mic-key-item">Dot size = share of the voice's songs</span>
      <span className="data-mic-key-item">{sample('data-punch-dot is-standout', 8, true)}{KEY_STANDOUT}</span>
      <span className="data-mic-key-sizes">
        <span className="data-mic-key-size">{sample('data-punch-dot', 8, false)}{KEY_TYPICAL}</span>
        {SIZE_REFS.map((ref, i) => (
          <span key={ref} className="data-mic-key-size">{sample('data-punch-ref', micDotRadius(ref), false)}{sizeRefLabels[i]}</span>
        ))}
      </span>
    </p>
  );
}

// The Holding the Mic lens: who is speaking, and what each voice sounds like. The comparison and the open drawer live in
// the URL (replace, validated by lensUrlState, then checked against the loaded data here).
function MicLens() {
  const ctx = useOutletContext();
  const songs = ctx && Array.isArray(ctx.songs) ? ctx.songs : NO_SONGS;
  const labels = ctx ? ctx.labels : null;
  const [params, setParams] = useSearchParams();
  const state = deriveMic(params);
  const rootRef = useRef(null);
  const [tip, setTip] = useState(null);

  const model = useMemo(() => buildMic(songs, { cmp: state.cmp }), [songs, state.cmp]);
  const table = useMemo(() => micTable(model, labels), [model, labels]);
  const empty = model.voices.length < 2;

  const update = useCallback(
    patch => setParams(prev => formatMic({ ...deriveMic(prev), ...patch }, prev), { replace: true }),
    [setParams],
  );
  const open = useCallback((key) => {
    setTip(null);
    update({ drawer: key });
  }, [update]);
  const closeDrawer = useCallback(() => update({ drawer: null }), [update]);
  const changeCmp = (cmp) => {
    setTip(null);
    update({ cmp, drawer: null });
  };

  const content = micDrawer(model, state.drawer, labels);
  // A drw that fits nothing in the loaded data (stale or forged) is dropped from the URL once the data is here.
  const ready = Boolean(ctx && Array.isArray(ctx.songs));
  const staleDrawer = ready && state.drawer !== null && content === null;
  useEffect(() => {
    if (staleDrawer) update({ drawer: null });
  }, [staleDrawer, update]);

  return (
    <div className="data-lens" ref={rootRef} tabIndex={-1}>
      <div className="data-lens-controls">
        <div className="data-lens-ctrl">
          <span className="data-lens-ctrl-label" aria-hidden="true">Compare across</span>
          <Toggle label="Compare across" value={model.cmp} options={CMP_OPTIONS} onChange={changeCmp} />
        </div>
      </div>
      <ChartFrame
        title="Holding the mic"
        legend={<MicKey />}
        caption={empty ? null : micCaption(model)}
        empty={empty ? EMPTY_MESSAGE : null}
        table={{ head: table.head, rows: table.rows, onRow: i => open(table.cellKeys[i]) }}
      >
        {width => <MicGrid width={width} model={model} labels={labels} onTip={setTip} onOpen={open} />}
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

export default MicLens;
