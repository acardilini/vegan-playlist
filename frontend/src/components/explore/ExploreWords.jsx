import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import useWordsData from './useWordsData';
import { activeCounts, matchingSongSet } from '../../utils/wordsModel';
import { parseWordsSearchParams, serializeWordsQuery } from '../../utils/wordsUrlState';
import { cloudWidthFor, drawerWidthFor } from '../../utils/wordsLayout';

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
  const { selected, drawerOpen } = useWordsUrlState(index);

  const stageRef = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const read = () => {
      const r = el.getBoundingClientRect();
      setSize({ w: Math.round(r.width), h: Math.round(r.height) });
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const matchSet = useMemo(() => (index ? matchingSongSet(selected, index) : null), [index, selected]);
  const counts = useMemo(() => (index ? activeCounts(index, selected, matchSet) : null), [index, selected, matchSet]);

  const cloudW = cloudWidthFor(size.w, drawerOpen);
  const drawerCssW = size.w < 820 ? size.w : drawerWidthFor(size.w);
  const stageStyle = { '--cloud-cx': `${Math.round(cloudW * 0.5)}px`, '--drawer-w': `${drawerCssW}px` };

  let caption = '';
  if (index && counts) {
    const visibleWords = [...counts.values()].filter(n => n > 0).length;
    const songCount = matchSet ? matchSet.size : data.meta.totalSongs;
    caption = `${plural(visibleWords, 'word', 'words')} across ${plural(songCount, 'song', 'songs')}`;
  }

  let body = null;
  if (status === 'loading') body = <p className="ew-message">Loading the words…</p>;
  else if (status === 'error') body = <p className="ew-message">The words could not be loaded. Try again in a moment.</p>;
  else if (data.words.length === 0) body = <p className="ew-message">No words to show yet.</p>;

  return (
    <div className="explore-words-stage" ref={stageRef} style={stageStyle}>
      {caption && <div className="ew-caption">{caption}</div>}
      {body}
    </div>
  );
}

export default ExploreWords;
