import { useMyPlaylist } from '../utils/myPlaylistStore';

// One toggle for every song surface. The visible text is "+ Add" / "✓ Added"; the accessible name starts with that
// text and ends with what pressing does, so a list of twenty buttons is not twenty identical "Add"s. There is no
// aria-pressed: the name carries the state.
function AddToPlaylistButton({ song }) {
  const { has, addSongs, removeSong } = useMyPlaylist();
  const added = has(song.id);
  return (
    <button
      type="button"
      className={`playlist-add${added ? ' is-added' : ''}`}
      onClick={() => (added ? removeSong(song.id, song.title) : addSongs([song]))}
    >
      <span aria-hidden="true">{added ? '✓ ' : '+ '}</span>
      {added ? 'Added' : 'Add'}
      <span className="visually-hidden">{added ? `, remove ${song.title} from my playlist` : ` ${song.title} to my playlist`}</span>
    </button>
  );
}

export default AddToPlaylistButton;
