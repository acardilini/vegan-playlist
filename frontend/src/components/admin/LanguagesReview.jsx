import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { adminFetch } from '../../api/adminApi';
import { anywhereUrl } from '../../utils/lyricsSearchUrls';
import {
  TIERS, tierFrom, initialState, toggle, tickAll, tickedCount, savePayload, skippedMessage, confidenceLabel, languagesText, listenHref,
} from '../../utils/languageReviewModel';
import { saveInBatches, stoppedMessage } from '../../utils/batchSave';

// Songs > Review languages: confirm the analysis project's detected language for many live songs at once. English and
// Other rows start ticked, Low rows do not. Nothing is saved until the curator clicks Save; an unticked row stays listed.
function LanguagesReview({ onChanged }) {
  const [params, setParams] = useSearchParams();
  const tier = tierFrom(params.get('tier'));
  const [counts, setCounts] = useState(null);
  const [rows, setRows] = useState(null);
  const [state, setState] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState('');

  const latest = useRef(0); // a slow answer for a tab the curator has left must not replace the current tab's rows
  const load = useCallback(async () => {
    const mine = ++latest.current;
    setError('');
    try {
      const [listRes, countRes] = await Promise.all([
        adminFetch(`/api/admin/language-review?tier=${tier}`),
        adminFetch('/api/admin/language-review/counts'),
      ]);
      if (!listRes.ok || !countRes.ok) throw new Error('load');
      const [list, c] = await Promise.all([listRes.json(), countRes.json()]);
      if (mine !== latest.current) return;
      setRows(list.rows);
      setCounts(c);
      setState(initialState(list.rows));
    } catch {
      if (mine !== latest.current) return;
      setRows(null);
      setError('Could not load the languages to review.');
    }
  }, [tier]);

  useEffect(() => { setRows(null); load(); }, [load]);

  const pickTier = (id) => setParams((prev) => { const n = new URLSearchParams(prev); n.set('queue', 'languages'); n.set('tier', id); return n; }, { replace: true });
  const ticked = useMemo(() => tickedCount(state), [state]);

  async function save() {
    setSaving(true);
    setResult('');
    setError('');
    const total = await saveInBatches(savePayload(state).items, async (items) => {
      const res = await adminFetch('/api/admin/language-review/save', { method: 'POST', body: { items } });
      if (!res.ok) throw new Error('save');
      return res.json();
    });
    if (total.answered) { // something reached the server: show what it said and the list as it now is
      setResult(skippedMessage(total));
      await load();
      if (onChanged) onChanged();
    }
    if (total.failed) setError(stoppedMessage(total)); // after load(), which clears the error
    setSaving(false);
  }

  const list = rows || [];
  return (
    <div className="songs-main" style={{ flex: 1, minWidth: 0 }}>
      <div className="queue-toolbar"><h2>Review languages</h2></div>

      <div className="spotify-tabs">
        {TIERS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={tier === id} className={`btn btn-sm ${tier === id ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => pickTier(id)}>
            {label} {counts ? counts[id] : ''}
          </button>
        ))}
      </div>
      {counts && counts.none > 0 && (
        <p className="lr-note">No suggestion: {counts.none} {counts.none === 1 ? 'song' : 'songs'} (use Needs language).</p>
      )}

      {error && (
        <div className="admin-message error">
          {error} <button type="button" className="btn btn-ghost btn-sm" onClick={load}>Reload</button>
        </div>
      )}

      {!rows && !error && <div className="queue-empty">Loading…</div>}
      {rows && list.length === 0 && <div className="queue-empty">Nothing left in this group.</div>}

      {rows && list.length > 0 && (
        <>
          <div className="adm-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setState((cur) => tickAll(cur, list, true))}>Select all</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setState((cur) => tickAll(cur, list, false))}>Select none</button>
          </div>
          <ul className="adm-list">
            <li className="adm-head" aria-hidden="true">
              <span className="adm-col-choice">Save</span>
              <span className="adm-col-name">Song</span>
              <span className="lr-col-lang">Suggested</span>
              <span className="lr-col-conf">Confidence</span>
              <span className="lr-col-check">Check</span>
            </li>
            {list.map((r) => (
              <li key={r.id} className="adm-row">
                <span className="adm-col-choice">
                  <input type="checkbox" checked={Boolean(state[r.id])} aria-label={`Save the suggested language for ${r.title}`}
                    onChange={() => setState((cur) => toggle(cur, r.id))} />
                </span>
                <span className="adm-col-name">
                  <Link to={`/admin/song/${r.id}`} state={{ backTo: `/admin/songs?queue=languages&tier=${tier}`, backLabel: 'Back to Review languages' }}>{r.title}</Link>
                  {r.artist ? <span className="lr-artist"> {r.artist}</span> : null}
                </span>
                <span className="lr-col-lang">{languagesText(r.languages)}{r.source === 'transcript' ? ' (from the audio)' : ''}</span>
                <span className="lr-col-conf"><span className={`adm-pill${r.tier === 'low' ? ' is-warn' : ''}`}>{confidenceLabel(r.confidence)}</span></span>
                <span className="lr-col-check">
                  {listenHref(r) && <a href={listenHref(r)} target="_blank" rel="noopener noreferrer" aria-label={`Listen to ${r.title}`}>Listen</a>}
                  <a href={anywhereUrl({ title: r.title, artist: r.artist })} target="_blank" rel="noopener noreferrer" aria-label={`Search the web for the lyrics of ${r.title}`}>Lyrics</a>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {(ticked > 0 || result) && (
        <div className="cat-apply">
          {result && <div role="status" className="admin-message success">{result}</div>}
          <button type="button" className="btn btn-primary" disabled={saving || ticked === 0} onClick={save}>
            {saving ? 'Saving…' : `Save ${ticked} ${ticked === 1 ? 'song' : 'songs'}`}
          </button>
        </div>
      )}
    </div>
  );
}

export default LanguagesReview;
