import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import LoadError from '../LoadError';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import useWordsData from './useWordsData';
import WordsDock from './WordsDock';
import WordsDrawer from './WordsDrawer';
import useWordsCanvas, { WORDS_FONT } from './useWordsCanvas';
import WordsA11yMirror from './WordsA11yMirror';
import { activeCounts, matchingSongSet, matchingSongs, statusParts } from '../../utils/wordsModel';
import { PAGE, parseWordsSearchParams, serializeWordsQuery } from '../../utils/wordsUrlState';
import { cloudWidthFor, drawerWidthFor, layoutWords } from '../../utils/wordsLayout';
import { loadScroll, saveScroll, scrollKey } from '../../utils/wordsScroll';

const MIN_STAGE_H = 480;

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Selection, drawer and sort live in the URL and nowhere else: Back from a song page restores them for free.
// Updates replace the history entry, so clicking six words does not leave six Back steps.
function useWordsUrlState(index) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const validWords = useMemo(() => (index ? new Set(index.wordByKey.keys()) : null), [index]);
  const state = useMemo(() => parseWordsSearchParams(new URLSearchParams(search), validWords), [search, validWords]);

  const write = useCallback((next) => {
    const q = serializeWordsQuery(next);
    navigate({ pathname, search: q ? `?${q}` : '' }, { replace: true });
  }, [navigate, pathname]);

  const update = useCallback((patch) => write({ ...state, ...patch }), [write, state]);

  // Once the data is known, a link naming a word that no longer exists is cleaned up in place.
  useEffect(() => {
    if (!validWords) return;
    const raw = parseWordsSearchParams(new URLSearchParams(search), null);
    if (serializeWordsQuery(raw) !== serializeWordsQuery(state)) write(state);
  }, [validWords, search, state, write]);

  return { ...state, update, search, pathname };
}

function ExploreWords() {
  const { status, data, index } = useWordsData();
  const { selected, drawerOpen, drawerSort, update, search, pathname } = useWordsUrlState(index);
  const navType = useNavigationType();

  const stageRef = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  // The stage fills what is left of the window below the page header, so its bottom edge (the hint and the Songs
  // tab) is on screen when the page opens, with no scrolling. Never shorter than MIN_STAGE_H.
  const [fitH, setFitH] = useState(null);
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const fit = () => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      setFitH(Math.max(MIN_STAGE_H, Math.round(window.innerHeight - top - 16)));
    };
    const read = () => {
      const r = el.getBoundingClientRect();
      setSize({ w: Math.round(r.width), h: Math.round(r.height) });
    };
    fit();
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    window.addEventListener('resize', fit);
    // the header can change height once the web fonts arrive
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    return () => { ro.disconnect(); window.removeEventListener('resize', fit); };
  }, []);

  const matchSet = useMemo(() => (index ? matchingSongSet(selected, index) : null), [index, selected]);
  const counts = useMemo(() => (index ? activeCounts(index, selected, matchSet) : null), [index, selected, matchSet]);
  const songs = useMemo(() => (index ? matchingSongs(index, selected, drawerSort) : []), [index, selected, drawerSort]);

  // ---- the cloud: layout from the active counts, drawn by the canvas hook ----
  const canvasRef = useRef(null);
  const [hoverWord, setHoverWord] = useState(null);
  const [focusWord, setFocusWord] = useState(null);
  const [fontsTick, setFontsTick] = useState(0);
  useEffect(() => {
    // Text is measured for the layout, so measure again once the web font has loaded.
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setFontsTick(n => n + 1));
  }, []);
  const measure = useMemo(() => {
    const c = document.createElement('canvas').getContext('2d');
    return (text, fontSize, weight) => {
      c.font = `${weight} ${fontSize}px ${WORDS_FONT}`;
      return { w: c.measureText(text).width + 7, h: fontSize * 1.12 + 4 };
    };
  }, []);
  // Laying the cloud out takes tens of milliseconds, so it waits one frame: the click is shown first (the URL, the
  // chip, the drawer count), then the words glide to their new places. (useDeferredValue alone is not enough: React
  // starts the deferred render at once, so the browser never gets to paint in between.)
  const [laid, setLaid] = useState({ selected, counts });
  useEffect(() => {
    let timer = 0;
    const raf = requestAnimationFrame(() => { timer = setTimeout(() => setLaid({ selected, counts }), 0); });
    return () => { cancelAnimationFrame(raf); clearTimeout(timer); };
  }, [selected, counts]);
  const layoutSelected = laid.selected;
  const layoutCounts = laid.counts;
  const layout = useMemo(() => {
    if (!index || !layoutCounts || size.w <= 0 || size.h <= 0) return null;
    const words = index.words.map(w => ({ w: w.w, type: w.type, tx: w.tx, ty: w.ty, activeCount: layoutCounts.get(w.w) || 0 }));
    return layoutWords({ words, types: index.types, stageW: size.w, stageH: size.h, drawerOpen, selected: new Set(layoutSelected), measure });
    // fontsTick forces a re-measure when the font arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, layoutCounts, size.w, size.h, drawerOpen, layoutSelected, measure, fontsTick]);

  // ---- the drawer's list: paging, scroll saving and restoring after a trip to a song page ----
  const listRef = useRef(null);
  const titleRef = useRef(null);
  const toggleRef = useRef(null);
  // Restore only when arriving by Back/Forward (POP) with the drawer open; any other visit starts at the top.
  const restore = useRef(null);
  const restoreChecked = useRef(false);
  if (!restoreChecked.current) {
    restoreChecked.current = true;
    if (navType === 'POP' && drawerOpen) restore.current = loadScroll(window.sessionStorage, scrollKey(pathname, search));
  }
  const [limit, setLimit] = useState(() => (restore.current ? restore.current.limit : PAGE));
  const saveTimer = useRef(null);

  const saveNow = useCallback(() => {
    const el = listRef.current;
    if (el) saveScroll(window.sessionStorage, scrollKey(pathname, search), { top: el.scrollTop, limit });
  }, [pathname, search, limit]);
  const onListScroll = useCallback(() => {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(saveNow, 150);
  }, [saveNow]);
  useEffect(() => () => clearTimeout(saveTimer.current), []);

  // Once the list has rendered at the saved length AND the stage has been measured (before that the drawer
  // has no width, the cards are laid out absurdly tall, and the browser would clamp the offset), put the
  // scroll position back, once.
  const measured = size.w > 0;
  useEffect(() => {
    if (!index || !measured || !restore.current || !listRef.current) return;
    listRef.current.scrollTop = restore.current.top;
    restore.current = null;
  }, [index, measured]);

  const resetList = useCallback(() => {
    setLimit(PAGE);
    if (listRef.current) listRef.current.scrollTop = 0;
  }, []);

  const onToggleWord = useCallback((word) => {
    resetList();
    update({ selected: selected.includes(word) ? selected.filter(w => w !== word) : [...selected, word] });
  }, [resetList, update, selected]);
  const onClear = useCallback(() => { resetList(); update({ selected: [] }); }, [resetList, update]);
  const onSort = useCallback((drawerSortNext) => { resetList(); update({ drawerSort: drawerSortNext }); }, [resetList, update]);

  // ---- drawer open/close with focus: opening focuses the drawer title, closing returns to the dock opener ----
  const prevOpen = useRef(drawerOpen);
  useEffect(() => {
    if (prevOpen.current === drawerOpen) return;
    prevOpen.current = drawerOpen;
    (drawerOpen ? titleRef.current : toggleRef.current)?.focus();
  }, [drawerOpen]);
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') update({ drawerOpen: false }); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, update]);

  useWordsCanvas({
    canvasRef, size, layout, index, selected, highlightWord: focusWord, focusRing: !!focusWord, onToggleWord, onHoverWord: setHoverWord,
  });

  const narrow = size.w > 0 && size.w < 820;
  const cloudW = cloudWidthFor(size.w, drawerOpen);
  const drawerCssW = narrow ? size.w : drawerWidthFor(size.w);
  // Until the stage is measured the stylesheet defaults stand (a 0px drawer would lay its cards out far too tall).
  const stageStyle = {
    ...(fitH ? { height: `${fitH}px` } : {}),
    ...(size.w > 0 ? { '--cloud-cx': `${Math.round(cloudW * 0.5)}px`, '--drawer-w': `${drawerCssW}px` } : {}),
  };

  let caption = '';
  if (index && counts) {
    const activeWords = [...counts.values()].filter(n => n > 0).length;
    const songCount = matchSet ? matchSet.size : data.meta.totalSongs;
    const shown = layout ? layout.targets.size : activeWords;
    // On a narrow screen the cloud keeps only each island's most-used words; say so.
    const words = layout && layout.capPerIsland ? `${shown} of ${activeWords} words` : plural(activeWords, 'word', 'words');
    caption = `${words} across ${plural(songCount, 'song', 'songs')}`;
  }

  const highlight = index && (hoverWord || focusWord) ? index.wordByKey.get(hoverWord || focusWord) : null;
  const whisper = index ? statusParts({
    highlight,
    selected,
    matchCount: matchSet ? matchSet.size : data.meta.totalSongs,
    activeCount: highlight && counts ? counts.get(highlight.w) || 0 : 0,
  }) : null;

  // Spoken after each selection change (derived, so it changes exactly when the selection does).
  let live = null;
  if (index && matchSet) {
    live = selected.length === 0
      ? ''
      : matchSet.size === 0 ? `No songs match ${selected.join(' + ')}` : `${plural(matchSet.size, 'song', 'songs')} match ${selected.join(' + ')}`;
  } else if (index) live = '';

  let body = null;
  if (status === 'loading') body = <p className="ew-message">Loading the words…</p>;
  else if (status === 'error') body = <div className="ew-message"><LoadError /></div>;
  else if (data.words.length === 0) body = <p className="ew-message">No words to show yet.</p>;

  return (
    <div className="explore-words-stage" ref={stageRef} style={stageStyle}>
      <canvas className="ew-canvas" ref={canvasRef} aria-hidden="true" />
      {caption && <div className="ew-caption">{caption}</div>}
      {whisper && data.words.length > 0 && (
        <div className="ew-whisper">
          <div className="ew-whisper-pill">
            {whisper.lead && (highlight ? <strong>{whisper.lead}</strong> : <span>{whisper.lead}</span>)}
            {whisper.mono && <span className="ew-mono">{whisper.mono}</span>}
            {whisper.tail && <span className="ew-dim">{whisper.tail}</span>}
          </div>
        </div>
      )}
      {body}
      {live != null && <div className="visually-hidden" role="status" aria-live="polite">{live}</div>}
      {index && counts && data.words.length > 0 && (
        <WordsA11yMirror types={index.types} words={index.words} selected={selected} counts={counts} onToggleWord={onToggleWord} onFocusWord={setFocusWord} />
      )}
      {index && data.words.length > 0 && (
        <>
          <WordsDock
            selected={selected}
            count={songs.length}
            hidden={drawerOpen}
            toggleRef={toggleRef}
            onToggleWord={onToggleWord}
            onClear={onClear}
            onOpen={() => update({ drawerOpen: true })}
          />
          <WordsDrawer
            open={drawerOpen}
            narrow={narrow}
            songs={songs}
            selected={selected}
            index={index}
            sort={drawerSort}
            limit={limit}
            listRef={listRef}
            titleRef={titleRef}
            onSort={onSort}
            onMore={() => setLimit(l => l + PAGE)}
            onToggleWord={onToggleWord}
            onClear={onClear}
            onClose={() => update({ drawerOpen: false })}
            onListScroll={onListScroll}
            onSongClick={saveNow}
          />
        </>
      )}
    </div>
  );
}

export default ExploreWords;
