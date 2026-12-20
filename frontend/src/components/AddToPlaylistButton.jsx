import InfoTip from './InfoTip';
import { useMyPlaylist } from '../utils/myPlaylistStore';

// One quiet toggle for every song surface: a "+" (or a "✓" once added) with a tooltip. The glyph is decoration; the
// button's accessible name says what pressing does and names the song, so a list of twenty buttons is not twenty
// identical "+"s. There is no aria-pressed: the name carries the state.
function AddToPlaylistButton({ song }) {
  const { has, addSongs, removeSong } = useMyPlaylist();
  const added = has(song.id);
  return (
    <span className="playlist-tip">
      <InfoTip text={added ? 'In My playlist. Press to remove it.' : 'Add song to My playlist'} focusable={false}>
        <button
          type="button"
          className={`playlist-add${added ? ' is-added' : ''}`}
          aria-label={added ? `Added. Remove ${song.title} from my playlist` : `Add ${song.title} to my playlist`}
          onClick={() => (added ? removeSong(song.id, song.title) : addSongs([song]))}
        >
          <span aria-hidden="true">{added ? '✓' : '+'}</span>
        </button>
      </InfoTip>
    </span>
  );
}

export default AddToPlaylistButton;
