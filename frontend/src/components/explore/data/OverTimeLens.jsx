import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { deriveOverTime, formatOverTime } from '../../../utils/lensUrlState';
import BumpChart from './BumpChart';
import ChartFrame from './ChartFrame';
import EraScrubber from './EraScrubber';
import LensLegend from './LensLegend';
import LensTooltip from './LensTooltip';
import SongDrawer from './SongDrawer';
import StreamChart from './StreamChart';
import Toggle from './Toggle';
import useEraDraft from './useEraDraft';
import useTweenedArray from './useTweenedArray';
import { MIN_CHART_WIDTH, MIN_N } from './lensCommon';
import { TRACKS, buildOverTime, eraReadout, streamLayout } from './overTimeModel';
import { activeFocus, bumpTarget, colourFor, decadeIndexForEra, pickEra, seriesKeys, streamTarget } from './overTimeGeometry';
import { bumpCaption, bumpTable, eraValueText, labelFor, readoutText, streamCaption, streamTable } from './overTimeText';
import { drawerContent, resolveDrawer } from './overTimeDrawer';

const TWEEN_MS = 950;
const NO_SONGS = [];
const TRACK_OPTIONS = Object.values(TRACKS).map(t => [t.id, t.label]);
const STYLE_OPTIONS = [['stream', 'Flowing stream'], ['share', '100% share']];
const FEW_DECADES = `Not enough songs per decade yet (needs ${MIN_N}).`;

// Fixed-position layers (tooltip, drawer) go to <body>, so no transformed ancestor can offset them.
const toBody = node => (typeof document === 'undefined' ? node : createPortal(node, document.body));

// The Over Time lens: decade rankings (bump chart), an era scrubber and five-year volume (streamgraph), all reading
// one model. Track, stream style, era and spotlight live in the URL (replace, validated by lensUrlState).
function OverTimeLens() {
  const ctx = useOutletContext();
  const songs = ctx && Array.isArray(ctx.songs) ? ctx.songs : NO_SONGS;
  const labels = ctx ? ctx.labels : null;
  const years = ctx && ctx.meta && Array.isArray(ctx.meta.years) ? ctx.meta.years : [];
  const [y0, y1] = [years[0] ?? null, years[1] ?? null];
  const [params, setParams] = useSearchParams();
  const state = deriveOverTime(params);
  const track = TRACKS[state.track];
  const rootRef = useRef(null);
  const [tip, setTip] = useState(null);

  const model = useMemo(() => buildOverTime(songs, { track: state.track, years: [y0, y1] }), [songs, state.track, y0, y1]);
  const layout = useMemo(() => streamLayout(model, state.style), [model, state.style]);
  const focus = activeFocus(model, state.focus);
  const bumpGoal = useMemo(() => bumpTarget(model, focus), [model, focus]);
  const streamGoal = useMemo(() => streamTarget(model, layout, focus), [model, layout, focus]);
  const bumpValues = useTweenedArray(bumpGoal, TWEEN_MS);
  const streamValues = useTweenedArray(streamGoal, TWEEN_MS);

  const labelOf = useCallback(code => labelFor(labels, track.labelKey, code), [labels, track.labelKey]);
  const bumpT = useMemo(() => bumpTable(model, labelOf), [model, labelOf]);
  const streamT = useMemo(() => streamTable(model, labelOf), [model, labelOf]);
  const update = useCallback(
    patch => setParams(prev => formatOverTime({ ...deriveOverTime(prev), ...patch }, prev), { replace: true }),
    [setParams],
  );
  const commitEra = useCallback(i => update({ era: i }), [update]);
  const eraDraft = useEraDraft(state.era, commitEra);
  // The open drawer lives in the URL (`drw`, replace), so Back from a song reopens it. Opening writes a pending hover
  // era in the SAME update: two writes in one tick would each start from this render's params.
  const closeDrawer = useCallback(() => update({ drawer: null }), [update]);
  const open = (desc) => {
    const pending = eraDraft.take();
    setTip(null);
    update({ drawer: { kind: desc.kind, index: desc.index, code: desc.code ?? null }, ...(pending !== null ? { era: pending } : {}) });
  };
  const toggleFocus = key => update({ focus: focus === key ? null : key });

  const eraIndex = pickEra(model.eras.length, eraDraft.era);
  const era = model.eras[eraIndex];
  const drawer = resolveDrawer(model, state.drawer);
  const content = drawerContent(model, drawer, labelOf);
  // A drw that does not fit the loaded data (stale index, code not in this track) is dropped from the URL.
  const ready = Boolean(ctx && Array.isArray(ctx.songs));
  const staleDrawer = ready && state.drawer !== null && drawer === null;
  useEffect(() => { if (staleDrawer) update({ drawer: null }); }, [staleDrawer, update]);
  const legend = seriesKeys(model).map(key => ({ key, label: labelOf(key), colour: colourFor(model, key) }));

  let empty = null;
  if (model.eras.length === 0) empty = 'No dated songs yet.';
  else if (model.codes.length === 0) empty = `No dated songs are coded for ${track.label} yet.`;

  const streamEmpty = layout.eraIdx.length >= 2 ? null
    : state.style === 'share' ? `Not enough songs per era yet (needs ${MIN_N}).` : 'Not enough five-year eras to draw yet.';

  return (
    <div className="data-lens" ref={rootRef} tabIndex={-1}>
      <div className="data-lens-controls">
        <div className="data-lens-ctrl">
          <span className="data-lens-ctrl-label" aria-hidden="true">Track</span>
          <Toggle label="Track" value={state.track} options={TRACK_OPTIONS} onChange={v => update({ track: v, focus: null, drawer: null })} />
        </div>
        <div className="data-lens-ctrl">
          <span className="data-lens-ctrl-label" aria-hidden="true">Stream style</span>
          <Toggle label="Stream style" value={state.style} options={STYLE_OPTIONS} onChange={v => update({ style: v, drawer: null })} />
        </div>
      </div>
      {empty ? <p className="data-empty data-lens-empty">{empty}</p> : (
        <>
          <LensLegend items={legend} focus={focus} onToggle={toggleFocus} />
          <ChartFrame
            title="Decade rankings"
            caption={bumpCaption(model)}
            empty={model.decades.length < 2 ? FEW_DECADES : null}
            minChartWidth={MIN_CHART_WIDTH}
            table={{ ...bumpT, onRow: i => open({ kind: 'decade', index: i }) }}
          >
            {width => (
              <BumpChart width={width} model={model} values={bumpValues} labelOf={labelOf}
                cursorIndex={decadeIndexForEra(model.decades, era)}
                onDot={(code, di) => open({ kind: 'decade', index: di, code })} onTip={setTip} />
            )}
          </ChartFrame>
          <EraScrubber
            count={model.eras.length}
            index={eraIndex}
            valueText={eraValueText(era)}
            readout={readoutText(era, era ? eraReadout(era) : [], labelOf)}
            onChange={eraDraft.set}
            onOpen={() => open({ kind: 'era', index: eraIndex })}
          />
          <ChartFrame
            title="Five-year eras"
            caption={streamCaption(model, layout, state.style)}
            empty={streamEmpty}
            minChartWidth={MIN_CHART_WIDTH}
            table={{ head: streamT.head, rows: streamT.rows, onRow: i => open({ kind: 'era', index: streamT.eraOf[i] }) }}
          >
            {width => (
              <StreamChart width={width} model={model} layout={layout} values={streamValues} eraIndex={eraIndex}
                labelOf={labelOf} onScrub={eraDraft.preview} onLeave={eraDraft.flush} onLayer={toggleFocus}
                onOpen={(i, code) => open({ kind: 'era', index: i, code })} onTip={setTip} />
            )}
          </ChartFrame>
        </>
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

export default OverTimeLens;
