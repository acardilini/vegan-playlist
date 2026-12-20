import { Link } from 'react-router-dom';
import useSuggestionsStatus from './useSuggestionsStatus';
import { nudgeFor } from '../utils/suggestNudge';

// A quiet line pointing to the Suggest page. Shown only while suggestions are open (like the correction links on song and
// artist pages); while the status loads, or if it fails, it renders nothing.
function SuggestNudge({ context, inline = false }) {
  const status = useSuggestionsStatus();
  const nudge = nudgeFor(context);
  if (!status || !status.enabled || !nudge) return null;
  const body = <>{nudge.lead} <Link to={nudge.to}>{nudge.link}</Link>.</>;
  return inline ? <span className="suggest-nudge">{body}</span> : <p className="suggest-nudge">{body}</p>;
}

export default SuggestNudge;
