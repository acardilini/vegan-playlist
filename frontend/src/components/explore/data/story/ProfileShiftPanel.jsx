import { useState } from 'react';
import { Link } from 'react-router-dom';
import ChartFrame from '../ChartFrame';
import useSeen from './useSeen';
import { profileRows, profileTable, valueText } from './storyChartModels';

// How one point of view sounds: a bar per measure, a tick for the whole catalogue and one for the comparison voice.
// Choosing a different point of view in the tray moves the bars (a CSS transition, instant under reduced motion).
function ProfileShiftPanel({ chart }) {
  const { ref, seen } = useSeen(0.2);
  const profiles = Array.isArray(chart.profiles) ? chart.profiles : [];
  const initial = profiles.some((p) => p.code === chart.defaultCode) ? chart.defaultCode : (profiles[0] && profiles[0].code);
  const [code, setCode] = useState(initial);
  const profile = profiles.find((p) => p.code === code) || null;
  const compare = profiles.find((p) => p.code === chart.compareCode) || null;
  const comparing = compare && profile && compare.code !== profile.code;
  const rows = profileRows(chart, code, chart.compareCode);

  return (
    <section className="story-panel story1-panel" ref={ref}>
      <ChartFrame title="How each voice sounds" caption={chart.caption} table={profileTable(chart)}>
        {() => (
          <div className="story1-profile">
            <div className="story1-tray" role="group" aria-label="Choose a perspective to inspect">
              <span className="story1-tray-label">Choose a perspective to inspect</span>
              <div className="story1-tray-buttons">
                {profiles.map((p) => (
                  <button key={p.code} type="button" className="story1-pill" aria-pressed={p.code === code} onClick={() => setCode(p.code)}>
                    {p.label} <b>{p.n}</b>
                  </button>
                ))}
              </div>
            </div>
            {profile && (
              <>
                <h3 className="story1-profile-title">
                  {profile.label} <span>{profile.n} songs{profile.sharePct != null ? ` · ${Math.round(profile.sharePct)}% of coded songs` : ''}</span>
                </h3>
                <ul className="story1-key" aria-label="Key">
                  <li><i className="story1-key-bar" /> {profile.label}</li>
                  <li><i className="story1-key-tick" /> Whole catalogue</li>
                  {comparing && <li><i className="story1-key-tick story1-key-tick-compare" /> {compare.label}</li>}
                </ul>
                <ul className="story1-metrics">
                  {rows.map((r) => (
                    <li key={r.key}>
                      <span className="story1-metric-label">{r.label}<small>{r.note === 'sound' ? ' · sound analysis' : ' · lyric analysis'}</small></span>
                      {r.value === null ? (
                        <span className="story1-metric-none">too few songs</span>
                      ) : (
                        <>
                          <span className="story1-track">
                            <i className="story1-fill" style={{ width: seen ? `${r.pct}%` : '0%' }} />
                            {r.averagePct !== null && <b className="story1-tick" style={{ left: `${r.averagePct}%` }} title="Whole catalogue" aria-hidden="true" />}
                            {comparing && r.comparePct !== null && <b className="story1-tick story1-tick-compare" style={{ left: `${r.comparePct}%` }} title={compare.label} aria-hidden="true" />}
                          </span>
                          <span className="story1-metric-value">{valueText(r.value, r.unit)}</span>
                          {r.deltaText && <span className="story1-metric-delta">{r.deltaText}</span>}
                        </>
                      )}
                    </li>
                  ))}
                </ul>
                {(profile.topTone || profile.topGenres.length > 0) && (
                  <p className="story1-facts">
                    {profile.topTone && <span>Most common tone: <b>{profile.topTone}</b>. </span>}
                    {profile.topGenres.length > 0 && <span>Most common genres: <b>{profile.topGenres.join(', ')}</b>.</span>}
                  </p>
                )}
                {profile.examples.length > 0 && (
                  <ul className="story1-songs">
                    {profile.examples.map((d) => (
                      <li key={d.id}>
                        <Link to={`/song/${d.id}`} state={{ fromLabel: 'Back to story' }}>{d.title}</Link>
                        <span>{[d.artists, d.year, d.genre].filter(Boolean).join(' · ')}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        )}
      </ChartFrame>
    </section>
  );
}

export default ProfileShiftPanel;
