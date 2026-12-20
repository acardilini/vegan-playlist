import { Link } from 'react-router-dom';
import WordsSelectionChips from './WordsSelectionChips';
import { orderedCardWords } from '../../utils/wordsModel';
import { listState } from '../../utils/songListNav';
import AddToPlaylistButton from '../AddToPlaylistButton';
import SongListActions from '../SongListActions';

const titleCase = (s) => String(s).replace(/(^|[ -])([a-z])/g, (m, sep, c) => sep + c.toUpperCase());

function SongCard({ song, selected, index, onToggleWord, onSongClick, stepState }) {
  const sel = new Set(selected);
  return (
    <article className="ew-card">
      <span className="ew-card-add"><AddToPlaylistButton song={{ id: song.id, title: song.t }} /></span>
      {/* The header is the link; the word pills are siblings, so there is no button inside a link and
          middle-click / Ctrl-click on a card open the song in a new tab. */}
      <Link className="ew-card-link" to={`/song/${song.id}`} state={{ fromLabel: 'Back to Words', ...stepState }} onClick={onSongClick}>
        <span className="ew-card-top">
          <span className="ew-card-title">{song.t}</span>
          <span className="ew-card-year">{song.y || '—'}</span>
        </span>
        <span className="ew-card-meta">
          <span>{song.a}</span>
          {song.g && <span className="ew-tag">{titleCase(song.g)}</span>}
          {song.tr
            ? <span className="ew-tag">Translated{song.lang ? ` · ${song.lang}` : ''}</span>
            : song.lang && <span className="ew-tag">{song.lang}</span>}
        </span>
        {song.s && <span className="ew-card-summary">{song.s}</span>}
      </Link>
      <div className="ew-card-words">
        {orderedCardWords(song, selected, index).map((w) => (
          <button key={w} type="button" className={`ew-card-word${sel.has(w) ? ' sel' : ''}`} aria-pressed={sel.has(w)} onClick={() => onToggleWord(w)}>
            {w}
          </button>
        ))}
      </div>
    </article>
  );
}

// The full-height songs drawer docked on the right of the stage (a full-screen sheet on narrow screens).
// Closed, it is inert so keyboard users cannot tab into it.
function WordsDrawer({
  open, narrow, songs, selected, index, sort, limit, listRef, titleRef,
  onSort, onMore, onToggleWord, onClear, onClose, onListScroll, onSongClick,
}) {
  const stepState = listState(songs.map((s) => s.id));
  return (
    <aside id="ew-drawer" className={`ew-drawer${open ? ' is-open' : ''}${narrow ? ' is-narrow' : ''}`} aria-label="Matching songs" inert={!open}>
      <div className="ew-drawer-head">
        <div className="ew-drawer-top">
          <h2 className="ew-drawer-title" ref={titleRef} tabIndex={-1}>{songs.length} song{songs.length === 1 ? '' : 's'}</h2>
          <button type="button" className="ew-drawer-close" onClick={onClose} aria-label="Hide songs drawer">Hide ›</button>
        </div>
        <div className="ew-selrow">
          {selected.length > 0
            ? <WordsSelectionChips selected={selected} onToggleWord={onToggleWord} onClear={onClear} />
            : <span className="ew-hint">Click words in the cloud to filter matching songs</span>}
        </div>
        <div className="ew-drawer-controls">
          <span className="ew-sub">{selected.length ? `Containing: ${selected.join(' + ')}` : 'All curated-lyric tracks'}</span>
          <select className="ew-sort" value={sort} onChange={(e) => onSort(e.target.value)} aria-label="Sort matching songs">
            <option value="relevance">Most relevant</option>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="title">Title A–Z</option>
          </select>
        </div>
      </div>
      <div className="ew-drawer-list" ref={listRef} onScroll={onListScroll}>
        {songs.length === 0 && <p className="ew-sub ew-empty">No songs match all selected words.</p>}
        {songs.length > 0 && <SongListActions key={`${songs.length}:${songs[0].id}:${songs[songs.length - 1].id}`} songs={songs} />}
        {songs.slice(0, limit).map((song) => (
          <SongCard key={song.id} song={song} selected={selected} index={index} onToggleWord={onToggleWord} onSongClick={onSongClick} stepState={stepState} />
        ))}
        {songs.length > limit && (
          <button type="button" className="ew-more" onClick={onMore}>Show more ({songs.length - limit} remaining)</button>
        )}
      </div>
    </aside>
  );
}

export default WordsDrawer;
