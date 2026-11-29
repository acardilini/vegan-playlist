import { useState } from 'react';
import { AutoText } from './SavedField';
import EvidenceList from './EvidenceList';
import { confidenceLabel } from '../../utils/enrichmentText';
import { STANCE_OPTIONS, stanceLabel, storyStatus } from '../../utils/storyText';

const isBlank = (v) => typeof v !== 'string' || v.trim() === '';

// "Suggested by the analysis": the staged text, read-only, with one explicit button. Nothing here ever fills a box by itself.
function Suggestion({ children, replace, busy, onTake, warning }) {
  return (
    <div className="aw-suggest">
      <div className="aw-suggest-head">
        <span className="band-meta">Suggested by the analysis</span>
        <button className="aw-accept" disabled={busy} onClick={onTake}>{replace ? 'Replace with this' : 'Use this'}</button>
      </div>
      <div className="aw-suggest-text">{children}</div>
      {warning && <div className="enr-warn">{warning}</div>}
    </div>
  );
}

// Section 3 of the artist page: the short summary, advocacy notes and vegan stance (the curator's own values, editable), each
// with the analysis's suggestion beneath it when there is one, and the evidence the analysis staged. `enr` = useEnrichmentReview;
// an accept names only the field, the server writes the value it reads. An artist with no staged proposal just gets the editable fields.
function StorySection({ artist, enr, save }) {
  const [boxError, setBoxError] = useState('');
  const [stanceError, setStanceError] = useState('');
  const review = enr.review;
  const story = review && review.has_proposal ? review.story : null;
  const status = storyStatus(artist, story);
  const take = (field) => enr.acceptStory(field);

  const toggleNoNotes = async (checked) => {
    setBoxError('');
    const res = await save({ no_advocacy_notes_needed: checked });
    if (!res.ok) setBoxError(res.error || 'Save failed');
  };
  // The select is controlled by the artist: a failed save leaves the saved value showing and says so.
  const changeStance = async (value) => {
    setStanceError('');
    const res = await save({ vegan_stance: value || null });
    if (!res.ok) setStanceError(res.error || 'Save failed');
  };

  return (
    <section className="aw-section" aria-labelledby="aw-sec-story">
      <div className="aw-section-head">
        <span id="aw-sec-story">3 · Story</span>
        <span className={`adm-pill is-${status.tone}`}>{status.label}</span>
      </div>
      <div className="aw-section-body aw-story">
        {enr.error && enr.errorScope === 'story' && <div className="admin-message error">{enr.error}</div>}

        <AutoText label="Short summary" initial={artist.bio} multiline rows={5} onSave={(v) => save({ bio: v })} />
        {story && story.bio && (
          <Suggestion replace={!isBlank(artist.bio)} busy={enr.busy} onTake={() => take('bio')}
            warning={story.bio_ungrounded ? 'The analysis could not tie this summary to a source. Check it before using it.' : null}>{story.bio}</Suggestion>
        )}

        <AutoText label="Advocacy notes" initial={artist.vegan_advocacy_notes} multiline rows={4} onSave={(v) => save({ vegan_advocacy_notes: v })} />
        <label className="wb-check aw-nonotes">
          <input type="checkbox" checked={!!artist.no_advocacy_notes_needed} onChange={(e) => toggleNoNotes(e.target.checked)} />
          {' '}No advocacy notes needed
        </label>
        {boxError && <div className="admin-message error">{boxError}</div>}
        {story && story.advocacy_notes && (
          <Suggestion replace={!isBlank(artist.vegan_advocacy_notes)} busy={enr.busy} onTake={() => take('advocacy_notes')}>{story.advocacy_notes}</Suggestion>
        )}

        <label className="wb-field aw-stance">
          <span className="wb-field-label">Vegan stance</span>
          <select className="input" value={artist.vegan_stance || ''} onChange={(e) => changeStance(e.target.value)}>
            <option value="">Not set</option>
            {STANCE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        {stanceError && <div className="admin-message error">{stanceError}</div>}
        {story && story.stance && (
          <div className="aw-suggest">
            <div className="aw-suggest-head">
              <span className="band-meta">Suggested by the analysis</span>
              <button className="aw-accept" disabled={enr.busy} onClick={() => take('stance')}>Confirm</button>
            </div>
            <div className="aw-suggest-text">
              {stanceLabel(story.stance)}{story.stance_confidence && <span className="band-meta"> · {confidenceLabel(story.stance_confidence)} confidence</span>}
            </div>
          </div>
        )}

        {story && <EvidenceList rows={story.evidence} />}
      </div>
    </section>
  );
}
export default StorySection;
