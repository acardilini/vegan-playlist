import { Link } from 'react-router-dom';
import useSuggestionsStatus from './useSuggestionsStatus';

// A quiet "something wrong here?" line on a song or artist page. Shown only while suggestions are open; each link opens
// the Suggest page already pointed at this song or artist.
const OPTIONS = {
  song: [['broken_link', 'a link that does not work'], ['song_details', 'something wrong about this song']],
  artist: [['artist_details', 'something wrong about this artist'], ['vegan_stance', "whether the band is vegan"]],
};

function SuggestCorrection({ type, id }) {
  const status = useSuggestionsStatus();
  if (!status || !status.enabled || !OPTIONS[type] || !Number.isSafeInteger(Number(id)) || Number(id) <= 0) return null;
  return (
    <p className="suggest-correction">
      Spotted a mistake? Tell us about{' '}
      {OPTIONS[type].map(([kind, label], i) => (
        <span key={kind}>
          {i > 0 && ' or '}
          <Link to={`/suggest?kind=${kind}&${type}=${Number(id)}`}>{label}</Link>
        </span>
      ))}.
    </p>
  );
}
export default SuggestCorrection;
