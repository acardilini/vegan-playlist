import { useEffect, useState } from 'react';
import { SaveTag } from './SavedField';
import { MAX_LENGTH, startText, counterText, canSave, isDirty, tagText, allDecided } from '../../utils/summariesModel';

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
    if (action === 'revert' && side.decision === 'edited' && !window.confirm('Discard your wording and go back to the AI text?')) return;
    setStatus('saving'); setError('');
    const res = await savePanel('summary', { side: sideKey, action, ...(action === 'save' ? { text } : {}) });
    if (res && res.ok) {
      setStatus('saved');
      // Keeping or reverting to the AI text leaves the box on the AI text, whatever was typed (the seed may not have changed).
      if (action !== 'save') setText(side.ai || '');
    } else { setStatus('error'); setError((res && res.error) || 'Could not save'); }
  };

  // Leaving the box saves what was typed, as every other workbench field does, so Next or Back never drops a sentence.
  const onBlur = () => { if (status !== 'saving' && isDirty(side, text) && canSave(side, text)) act('save'); };
  // The buttons keep focus in the box on press, so clicking one does not first fire the save-on-leave.
  const keepFocus = (e) => e.preventDefault();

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
            onChange={(e) => setText(e.target.value)} onBlur={onBlur}
          />
          <div className="wb-sum-actions">
            <span className="wb-audio-hint">{counterText(text)}</span>
            <button type="button" className="btn btn-sm" onMouseDown={keepFocus} disabled={!canSave(side, text) || status === 'saving'} onClick={() => act('save')}>Save</button>
            {!side.decision && side.ai && (
              <button type="button" className="btn btn-ghost btn-sm" onMouseDown={keepFocus} disabled={status === 'saving'} onClick={() => act('accept')}>AI text is fine</button>
            )}
            {side.decision && (
              <button type="button" className="btn btn-ghost btn-sm" onMouseDown={keepFocus} disabled={status === 'saving'} onClick={() => act('revert')}>Revert to AI</button>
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
      {allDecided(s) && <p className="wb-audio-hint">Done here. Use Next to move on.</p>}
    </section>
  );
}
export default SummariesPanel;
