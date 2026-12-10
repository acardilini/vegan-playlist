import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { deriveSound, formatSound } from '../../../utils/lensUrlState';
import BeeswarmChart from './BeeswarmChart';
import ChartFrame from './ChartFrame';
import LensTooltip from './LensTooltip';
import SongDrawer from './SongDrawer';
import Toggle from './Toggle';
import { MIN_CHART_WIDTH, MIN_N } from './lensCommon';
import { GROUPS, buildLanes } from './beeswarmModel';
import { labelFor } from './overTimeText';
import { measureNote, resolveLane, soundCaption, soundDrawer, soundTable } from './soundText';

const NO_SONGS = [];
const METRIC_OPTIONS = [['bpm', 'Speed (BPM)'], ['lufs', 'Loudness (LUFS)']];
const GROUP_OPTIONS = [['genre', 'Genre'], ['voice', 'Vocal style']];
const EMPTY = `Not enough sound-analysed songs yet (needs ${MIN_N} per group).`;

// Fixed-position layers (tooltip, drawer) go to <body>, so no transformed ancestor can offset them.
const toBody = node => (typeof document === 'undefined' ? node : createPortal(node, document.body));

// The Sound Shape lens: every sound-analysed song as a dot placed by speed or loudness, in lanes by genre or vocal
// style. Measure, grouping and the open lane drawer live in the URL (replace, validated by lensUrlState).
function SoundLens() {
  const ctx = useOutletContext();
  const songs = ctx && Array.isArray(ctx.songs) ? ctx.songs : NO_SONGS;
  const labels = ctx ? ctx.labels : null;
  const [params, setParams] = useSearchParams();
  const state = deriveSound(params);
  const rootRef = useRef(null);
  const [tip, setTip] = useState(null);

  const built = useMemo(() => buildLanes(songs, { metric: state.metric, group: state.group }), [songs, state.metric, state.group]);
  const labelKey = GROUPS[built.group].labelKey;
  const labelOf = useCallback(code => labelFor(labels, labelKey, code), [labels, labelKey]);
  const table = useMemo(() => soundTable(built, labelOf), [built, labelOf]);

  const update = useCallback(
    patch => setParams(prev => formatSound({ ...deriveSound(prev), ...patch }, prev), { replace: true }),
    [setParams],
  );
  const open = useCallback((key) => {
    setTip(null);
    update({ drawer: key });
  }, [update]);
  const closeDrawer = useCallback(() => update({ drawer: null }), [update]);

  const laneKey = resolveLane(built, state.drawer);
  const content = soundDrawer(built, laneKey, labelOf);
  // A drw that fits no current lane (stale, forged, or a key of the other grouping) is dropped from the URL.
  const ready = Boolean(ctx && Array.isArray(ctx.songs));
  const staleDrawer = ready && state.drawer !== null && laneKey === null;
  useEffect(() => { if (staleDrawer) update({ drawer: null }); }, [staleDrawer, update]);

  const change = patch => {
    setTip(null);
    update({ ...patch, drawer: null });
  };

  return (
    <div className="data-lens" ref={rootRef} tabIndex={-1}>
      <div className="data-lens-controls">
        <div className="data-lens-ctrl">
          <span className="data-lens-ctrl-label" aria-hidden="true">Measure</span>
          <Toggle label="Measure" value={built.metric} options={METRIC_OPTIONS} onChange={v => change({ metric: v })} />
        </div>
        <div className="data-lens-ctrl">
          <span className="data-lens-ctrl-label" aria-hidden="true">Group by</span>
          <Toggle label="Group by" value={built.group} options={GROUP_OPTIONS} onChange={v => change({ group: v })} />
        </div>
      </div>
      {measureNote(built.metric) && <p className="data-lens-note">{measureNote(built.metric)}</p>}
      <ChartFrame
        title="Sound shape"
        caption={soundCaption(built)}
        empty={built.lanes.length === 0 ? EMPTY : null}
        minChartWidth={MIN_CHART_WIDTH}
        table={{ head: table.head, rows: table.rows, onRow: i => open(table.laneOf[i]) }}
      >
        {width => (
          <BeeswarmChart width={width} built={built} labelOf={labelOf} labels={labels} onTip={setTip} onOpenLane={open} />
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

export default SoundLens;
