import { useEffect, useState } from 'react';
import { SaveTag } from './SavedField';
import { MAX_LENGTH, startText, counterText, canSave, tagText, allDecided } from '../../utils/summariesModel';

// The curator's wording of the two AI-written "In short" summaries (lyrics side, sound side). Saves go through
// PUT /api/admin/workbench/:id/summary; the server reads the AI text itself. Plain text only: every value is rendered as text.
const SIDES = [['lyrics', 'Lyrics'], ['sound', 'Sound']];

function SideEditor({ songId, sideKey, label, side, savePanel }) {
  const seed = startText(side);
  const [text, setText] = useState(seed);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');

  // A new song starts clean; an upstream change (our own save, a revert) re-seeds the box.
  useEffect(() => { setStatus('idle'); setError(''); }, [songId]);
  useEffect(() => { setText(seed); }, [seed, songId]);

  const act = async (action) => {
    setStatus('saving'); setError('');
    const res = await savePanel('summary', { side: sideKey, action, ...(action === 'save' ? { text } : {}) });
    if (res && res.ok) setStatus('saved');
    else { setStatus('error'); setError((res && res.error) || 'Could not save'); }
  };

  const tag = tagText(side);
  return (
    <div className="wb-sum-side">
      <div className="wb-sum-head">
        <span className="wb-field-label">{label}</span>
        {tag && <span className={`adm-pill ${side.decision === 'edited' ? 'is-ok' : ''}`}>{tag}</span>}
        <SaveTag status={status} error={error} />
      </div>
      {!side.available ? (
        <p className="wb-audio-hint">Nothing to summarise on this side yet.</p>
      ) : (
        <>
          <p className="wb-sum-ai"><span className="wb-sum-ai-label">AI</span>{side.ai || <em>No AI summary.</em>}</p>
          <textarea
            className="wb-sum-text" rows={3} value={text} maxLength={MAX_LENGTH * 2}
            aria-label={`${label} summary, your wording`}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="wb-sum-actions">
            <span className="wb-audio-hint">{counterText(text)}</span>
            <button type="button" className="btn btn-sm" disabled={!canSave(side, text) || status === 'saving'} onClick={() => act('save')}>Save</button>
            {!side.decision && side.ai && (
              <button type="button" className="btn btn-ghost btn-sm" disabled={status === 'saving'} onClick={() => act('accept')}>AI text is fine</button>
            )}
            {side.decision && (
              <button type="button" className="btn btn-ghost btn-sm" disabled={status === 'saving'} onClick={() => act('revert')}>Revert to AI</button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function SummariesPanel({ wb, savePanel }) {
  const s = wb.summaries;
  if (!s) return null;
  return (
    <section className="wb-panel">
      <h2>Summaries</h2>
      {SIDES.map(([key, label]) => (
        <SideEditor key={key} songId={wb.id} sideKey={key} label={label} side={s[key]} savePanel={savePanel} />
      ))}
      {allDecided(s) && <p className="wb-audio-hint">Both sides done. Use Next to move on.</p>}
    </section>
  );
}
export default SummariesPanel;
