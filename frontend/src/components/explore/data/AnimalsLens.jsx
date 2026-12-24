import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { deriveAnimals, formatAnimals } from '../../../utils/lensUrlState';
import AnimalsChart from './AnimalsChart';
import ChartFrame from './ChartFrame';
import LensTooltip from './LensTooltip';
import SongDrawer from './SongDrawer';
import Toggle from './Toggle';
import { MODES, buildAnimals } from './animalsModel';
import {
  EMPTY_MESSAGE, animalsCaption, animalsTable, bubbleDrawer, defaultSelected, fingerprint, resolveBubble,
} from './animalsText';

const NO_SONGS = [];
const SHOW_OPTIONS = Object.values(MODES).map(m => [m.id, m.label]);

// Fixed-position layers (tooltip, drawer) go to <body>, so no transformed ancestor can offset them.
const toBody = node => (typeof document === 'undefined' ? node : createPortal(node, document.body));

// What the dot colours mean: group colours, or (with a Highlight) orange matches and muted-blue others. Text, so the
// chart is readable without colour too.
function AnimalsKey({ built }) {
  const hl = built.highlight !== 'none' ? built.options.find(o => o.id === built.highlight) : null;
  const swatch = (colour, cls) => (
    <svg width="14" height="14" aria-hidden="true" focusable="false"><circle className={cls} cx="7" cy="7" r="5" style={{ color: colour }} /></svg>
  );
  if (hl) {
    return (
      <p className="data-animals-key">
        <span className="data-animals-key-item">{swatch(undefined, 'data-animals-sw is-hl')}Matches {hl.label} (clustered in the centre)</span>
        <span className="data-animals-key-item">{swatch(undefined, 'data-animals-sw is-dim')}Other songs about that subject</span>
      </p>
    );
  }
  return (
    <p className="data-animals-key">
      <span className="data-animals-key-item">1 dot = 1 song, coloured by group:</span>
      {built.groups.map(g => (
        <span key={g.id} className="data-animals-key-item">{swatch(`var(--explore-cat-${g.colourIndex + 1})`, 'data-animals-sw')}{g.name}</span>
      ))}
    </p>
  );
}

function FingerprintList({ heading, rows }) {
  if (rows.length === 0) return null;
  return (
    <div className="data-animals-fp-col">
      <h4>{heading}</h4>
      <ul>{rows.map(r => <li key={r.label}><span>{r.label}</span> <span className="data-animals-fp-n">{r.text}</span></li>)}</ul>
    </div>
  );
}

// What the songs in the selected bubble have in common, and a button for the full list.
function FingerprintCard({ fp, onOpen }) {
  return (
    <section className="data-card data-animals-card" aria-label={`${fp.title}: what these songs share`}>
      <div className="data-card-head">
        <h3>{fp.title}</h3>
        <span className="data-animals-fp-count">{fp.count} songs</span>
      </div>
      <div className="data-animals-fp">
        <FingerprintList heading="Top genres" rows={fp.genres} />
        <FingerprintList heading="Top attitudes" rows={fp.attitudes} />
        <FingerprintList heading={fp.paired.heading} rows={fp.paired.items} />
      </div>
      <button type="button" className="data-table-toggle" onClick={onOpen}>Open {fp.count} songs</button>
    </section>
  );
}

// The Animals & Industries lens: a bubble per subject, a dot per song. Show, Highlight, the selected bubble and the open
// drawer live in the URL (replace, validated by lensUrlState, then checked against the loaded data here).
function AnimalsLens() {
  const ctx = useOutletContext();
  const songs = ctx && Array.isArray(ctx.songs) ? ctx.songs : NO_SONGS;
  const labels = ctx ? ctx.labels : null;
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const state = deriveAnimals(params);
  const rootRef = useRef(null);
  const [tip, setTip] = useState(null);

  const built = useMemo(
    () => buildAnimals(songs, labels, { mode: state.show, highlight: state.highlight }),
    [songs, labels, state.show, state.highlight],
  );
  const table = useMemo(() => animalsTable(built), [built]);
  const caption = useMemo(() => animalsCaption(built), [built]);

  const update = useCallback(
    patch => setParams(prev => formatAnimals({ ...deriveAnimals(prev), ...patch }, prev), { replace: true }),
    [setParams],
  );
  const openDrawer = useCallback((code) => {
    setTip(null);
    update({ drawer: code });
  }, [update]);
  const closeDrawer = useCallback(() => update({ drawer: null }), [update]);
  // One write for both: two in the same tick would each start from this render's params.
  const openBubble = useCallback((code) => {
    setTip(null);
    update({ selected: code, drawer: code });
  }, [update]);
  const openSong = useCallback((id) => {
    setTip(null);
    navigate(`/song/${id}`, { state: { fromLabel: 'Back to Data' } });
  }, [navigate]);

  const selectedCode = resolveBubble(built, state.selected) ? state.selected : defaultSelected(built);
  const selectedBubble = resolveBubble(built, selectedCode);
  const content = bubbleDrawer(built, state.drawer);

  // A hl, sel or drw that fits nothing in the loaded data (stale, forged, or from the other Show) is dropped from the URL.
  const ready = Boolean(ctx && Array.isArray(ctx.songs));
  const staleHighlight = ready && state.highlight !== 'none' && built.highlight === 'none';
  const staleSelected = ready && state.selected !== null && !resolveBubble(built, state.selected);
  const staleDrawer = ready && state.drawer !== null && content === null;
  useEffect(() => {
    if (staleHighlight || staleSelected || staleDrawer) {
      update({
        ...(staleHighlight ? { highlight: 'none' } : {}),
        ...(staleSelected ? { selected: null } : {}),
        ...(staleDrawer ? { drawer: null } : {}),
      });
    }
  }, [staleHighlight, staleSelected, staleDrawer, update]);

  const changeShow = (show) => {
    setTip(null);
    update({ show, selected: null, drawer: null });
  };
  const changeHighlight = (highlight) => {
    setTip(null);
    update({ highlight });
  };
  const empty = built.bubbles.length === 0;

  return (
    <div className="data-lens" ref={rootRef} tabIndex={-1}>
      <div className="data-animals-controls">
        <div className="data-lens-controls">
          <div className="data-lens-ctrl">
            <span className="data-lens-ctrl-label" aria-hidden="true">Show</span>
            <Toggle label="Show" value={built.mode} options={SHOW_OPTIONS} onChange={changeShow} />
          </div>
        </div>
        <div className="data-lens-controls">
          <div className="data-lens-ctrl">
            <span className="data-lens-ctrl-label" aria-hidden="true">Highlight songs</span>
            <div className="data-animals-pills data-wide-only">
              <Toggle label="Highlight songs" value={built.highlight} options={built.options.map(o => [o.id, o.label])} onChange={changeHighlight} />
            </div>
            <select className="data-punch-select data-narrow-only" aria-label="Highlight songs" value={built.highlight} onChange={e => changeHighlight(e.target.value)}>
              {built.options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
          </div>
        </div>
      </div>
      <ChartFrame
        title="Animals & industries"
        legend={<AnimalsKey built={built} />}
        caption={empty ? null : caption}
        empty={empty ? EMPTY_MESSAGE : null}
        table={{ head: table.head, rows: table.rows, onRow: i => openDrawer(table.bubbleKeys[i]) }}
      >
        {width => (
          <AnimalsChart width={width} built={built} selected={selectedCode} labels={labels}
            onTip={setTip} onSelect={code => update({ selected: code })} onOpenSong={openSong} onOpenBubble={openBubble} />
        )}
      </ChartFrame>
      {selectedBubble && <FingerprintCard fp={fingerprint(built, selectedBubble, labels)} onOpen={() => openDrawer(selectedBubble.code)} />}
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

export default AnimalsLens;
