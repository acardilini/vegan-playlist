import { useState } from 'react';
import { adminFetch } from '../../api/adminApi';
import { fillSafeSummary } from '../../utils/enrichmentText';

// Enrichment > To review: fill the safe facts for many artists at once. It is a preview first: Preview asks the server
// what Accept all would do (nothing is written), and only Apply writes, 100 artists at a time. Fill-only: it never
// replaces a stored value and never touches the bio, advocacy notes or stance.
function FillSafePanel({ onApplied }) {
  const [step, setStep] = useState('idle'); // idle | working | preview | applied
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  async function call(dryRun) {
    setStep('working');
    setError('');
    try {
      const res = await adminFetch('/api/admin/enrichment/fill-safe', { method: 'POST', body: { dryRun, limit: 100 } });
      if (!res.ok) throw new Error('fill');
      const d = await res.json();
      setResult(d);
      if (dryRun) setStep('preview');
      else {
        setStep('applied');
        window.dispatchEvent(new Event('enrichment-changed'));
        if (onApplied) onApplied();
      }
    } catch {
      setError(dryRun ? 'Could not read what would be filled.' : 'Could not apply. Some artists may have been filled already; preview again to check.');
      setStep(dryRun ? 'idle' : 'preview');
    }
  }

  const busy = step === 'working';
  return (
    <div className="fs-panel">
      {step === 'idle' && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => call(true)}>Fill safe facts for all artists</button>
      )}
      {busy && <span role="status">Working…</span>}
      {step === 'preview' && result && (
        <>
          <span role="status">{fillSafeSummary(result)}</span>{' '}
          {result.artists > 0 && <button type="button" className="btn btn-primary btn-sm" onClick={() => call(false)}>Apply to the next {result.artists}</button>}{' '}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setStep('idle'); setResult(null); }}>Cancel</button>
        </>
      )}
      {step === 'applied' && result && (
        <>
          <span role="status">{fillSafeSummary(result)}</span>{' '}
          {result.remaining > 0 && <button type="button" className="btn btn-secondary btn-sm" onClick={() => call(true)}>Run again</button>}{' '}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setStep('idle'); setResult(null); }}>Done</button>
        </>
      )}
      {error && <div className="admin-message error">{error}</div>}
    </div>
  );
}
export default FillSafePanel;
