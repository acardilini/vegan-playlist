import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { adminFetch } from '../../api/adminApi';
import {
  TIERS, tierFrom, initialState, chooseCountry, toggle, tickedCount, savePayload, countrySearchUrl, sourceLabel, skippedMessage,
} from '../../utils/countryReviewModel';
import { saveInBatches, stoppedMessage } from '../../utils/batchSave';

// Artists > Review countries: confirm many artists' countries at once, in trust tiers. Only the Exact tab starts ticked.
// Nothing is saved until the curator clicks Save; an unticked row simply stays in the list.
function CountriesReview({ onChanged }) {
  const [params, setParams] = useSearchParams();
  const tier = tierFrom(params.get('tier'));
  const [data, setData] = useState(null);      // { tier, counts, rows, countries } for `tier`
  const [state, setState] = useState({});      // { [id]: { ticked, country } }
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState('');

  const latest = useRef(0); // a slow answer for a tab the curator has left must not replace the current tab's rows
  const load = useCallback(async () => {
    const mine = ++latest.current;
    setError('');
    try {
      const res = await adminFetch(`/api/admin/countries?tier=${tier}`);
      if (!res.ok) throw new Error('load');
      const d = await res.json();
      if (mine !== latest.current) return;
      setData(d);
      setState(initialState(d.rows, tier));
    } catch {
      if (mine !== latest.current) return;
      setData(null);
      setError('Could not load the countries to review.');
    }
  }, [tier]);

  useEffect(() => { setData(null); load(); }, [load]);

  const pickTier = (id) => setParams((prev) => { const n = new URLSearchParams(prev); n.set('queue', 'countries'); n.set('tier', id); return n; }, { replace: true });
  const ticked = useMemo(() => tickedCount(state), [state]);

  async function save() {
    setSaving(true);
    setResult('');
    setError('');
    const total = await saveInBatches(savePayload(state).items, async (items) => {
      const res = await adminFetch('/api/admin/countries/save', { method: 'POST', body: { items } });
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

  const rows = data ? data.rows : [];
  return (
    <div className="songs-main" style={{ flex: 1, minWidth: 0 }}>
      <div className="queue-toolbar"><h2>Review countries</h2></div>

      <div className="spotify-tabs">
        {TIERS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={tier === id} className={`btn btn-sm ${tier === id ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => pickTier(id)}>
            {label} {data ? data.counts[id] : ''}
          </button>
        ))}
      </div>

      {error && (
        <div className="admin-message error">
          {error} <button type="button" className="btn btn-ghost btn-sm" onClick={load}>Reload</button>
        </div>
      )}

      {!data && !error && <div className="queue-empty">Loading…</div>}
      {data && rows.length === 0 && <div className="queue-empty">Nothing left in this group.</div>}

      {data && rows.length > 0 && (
        <ul className="adm-list">
          <li className="adm-head" aria-hidden="true">
            <span className="adm-col-choice">Save</span>
            <span className="adm-col-name">Artist</span>
            <span className="cr-col-country">Country</span>
            <span className="cr-col-source">Source</span>
            <span className="cr-col-search">Check</span>
          </li>
          {rows.map((r) => {
            const s = state[r.id] || { ticked: false, country: '' };
            return (
              <li key={r.id} className="adm-row">
                <span className="adm-col-choice">
                  <input type="checkbox" checked={s.ticked} disabled={s.country === ''} aria-label={`Save a country for ${r.name}`}
                    onChange={() => setState((cur) => toggle(cur, r.id))} />
                </span>
                <span className="adm-col-name">
                  <Link to={`/admin/artist/${r.id}`} state={{ backTo: `/admin/artists?queue=countries&tier=${tier}`, backLabel: 'Back to Review countries' }}>{r.name}</Link>{' '}
                  <span className="adm-pill">{r.live_songs} {r.live_songs === 1 ? 'song' : 'songs'}</span>
                </span>
                <span className="cr-col-country">
                  <select className="input" value={s.country} aria-label={`Country for ${r.name}`}
                    onChange={(e) => setState((cur) => chooseCountry(cur, r.id, e.target.value))}>
                    <option value=""></option>
                    {data.countries.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </span>
                <span className="cr-col-source"><span className={`adm-pill${r.flagged ? ' is-warn' : ''}`}>{sourceLabel(r)}</span></span>
                <span className="cr-col-search">
                  <a href={countrySearchUrl(r.name)} target="_blank" rel="noopener noreferrer" aria-label={`Search the web for ${r.name}'s country`}>Search</a>
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {(ticked > 0 || result) && (
        <div className="cat-apply">
          {result && <div role="status" className="admin-message success">{result}</div>}
          <button type="button" className="btn btn-primary" disabled={saving || ticked === 0} onClick={save}>
            {saving ? 'Saving…' : `Save ${ticked} ${ticked === 1 ? 'country' : 'countries'}`}
          </button>
        </div>
      )}
    </div>
  );
}

export default CountriesReview;
