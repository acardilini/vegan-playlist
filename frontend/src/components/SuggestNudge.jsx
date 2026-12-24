import { Link, useLocation } from 'react-router-dom';
import useSuggestionsStatus from './useSuggestionsStatus';
import { nudgeFor } from '../utils/suggestNudge';
import useSiteText from './useSiteText';

// The footer's quiet link to the Suggest page. Shown only while suggestions are open (like the correction links on song and
// artist pages); while the status loads, or if it fails, it renders nothing.
function SuggestNudge({ context, inline = false }) {
  const status = useSuggestionsStatus();
  const text = useSiteText();
  const { pathname } = useLocation();
  const nudge = nudgeFor(context, pathname);
  if (!status || !status.enabled || !nudge) return null;
  const body = <Link to={nudge.to}>{text('footer.feedback', nudge.link)}</Link>;
  return inline ? <span className="suggest-nudge">{body}</span> : <p className="suggest-nudge">{body}</p>;
}

export default SuggestNudge;
