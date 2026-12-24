import { Link } from 'react-router-dom';
import useSuggestionsStatus from './useSuggestionsStatus';

// The quiet "something to tell us?" line at the end of a song or artist page. Shown only while suggestions are open; the button opens the
// Suggest page pointed at this song or artist, where the visitor picks what to say.
function SuggestCorrection({ type, id }) {
  const status = useSuggestionsStatus();
  if (!status || !status.enabled || (type !== 'song' && type !== 'artist') || !Number.isSafeInteger(Number(id)) || Number(id) <= 0) return null;
  return (
    <div className="suggest-correction">
      <p>Spotted a mistake or have something to share about this {type}?</p>
      <Link className="btn btn-secondary btn-sm" to={`/suggest?${type}=${Number(id)}`} aria-label={`Tell us about this ${type}`}>Tell us</Link>
    </div>
  );
}
export default SuggestCorrection;
