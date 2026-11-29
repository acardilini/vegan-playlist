import { useState } from 'react';
import { evidenceDomain, visibleEvidence } from '../../utils/storyText';

// The sources the analysis staged for an artist's story: the site, what it says is supported, and the quoted passage.
// Read-only; five rows show and "+ n more" opens the rest in place. `rows` = the review's story.evidence ([{url, claim, snippet}]).
function EvidenceList({ rows }) {
  const [expanded, setExpanded] = useState(false);
  const { shown, hidden } = visibleEvidence(rows, expanded);
  if (shown.length === 0) return null;
  return (
    <div className="aw-evidence">
      <h3 className="aw-sub-head">Evidence</h3>
      <ul className="adm-list">
        {shown.map((e) => (
          <li key={e.url} className="aw-evidence-row">
            <div className="adm-row adm-wrap">
              <a className="aw-evidence-site" href={e.url} target="_blank" rel="noopener noreferrer">{evidenceDomain(e.url)} ↗</a>
              {e.claim && <span className="adm-col-name aw-evidence-claim">{e.claim}</span>}
            </div>
            {e.snippet && <div className="adm-sub aw-evidence-quote">“{e.snippet}”</div>}
          </li>
        ))}
      </ul>
      {hidden > 0 && <button className="btn btn-ghost btn-sm" onClick={() => setExpanded(true)}>+ {hidden} more</button>}
    </div>
  );
}
export default EvidenceList;
