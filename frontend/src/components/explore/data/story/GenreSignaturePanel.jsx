import { useState } from 'react';
import { Link } from 'react-router-dom';
import ChartFrame from '../ChartFrame';
import useSeen from './useSeen';
import { signatureRows, signatureTable } from './targetChartModels';

const MODES = [
  { id: 'lift', label: 'Most distinctive' },
  { id: 'freq', label: 'Most frequent' },
];

// Which animals and industries define each musical scene. Pick a genre, then a way of ranking; select a bar to see
// songs from that genre that name it. The panel only draws what the server sent: shares, lifts and examples.
function GenreSignaturePanel({ chart }) {
  const { ref, seen } = useSeen(0.2);
  const genres = Array.isArray(chart.genres) ? chart.genres : [];
  const [genreCode, setGenreCode] = useState(genres[0] ? genres[0].code : null);
  const [mode, setMode] = useState('lift');
  const [picked, setPicked] = useState(null);
  const genre = genres.find((g) => g.code === genreCode) || genres[0] || null;
  const rows = signatureRows(genre, mode);
  const chosen = rows.find((r) => r.code === picked) || rows[0] || null;

  function chooseGenre(code) {
    setGenreCode(code);
    setPicked(null);
  }
  function chooseMode(id) {
    setMode(id);
    setPicked(null);
  }
  function rowKey(e, code) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPicked(code); }
  }

  return (
    <section className="story-panel story2-panel" ref={ref}>
      <ChartFrame
        title="What each musical scene names"
        caption={chart.caption}
        table={signatureTable(chart, genre ? genre.code : null)}
        empty={genres.length ? null : 'No genre has enough songs to compare.'}
      >
        {() => (
          <div className="story2-sig">
            <div className="story1-tray" role="group" aria-label="Choose a genre">
              <span className="story1-tray-label">Choose a genre</span>
              <div className="story1-tray-buttons">
                {genres.map((g) => (
                  <button key={g.code} type="button" className="story1-pill" aria-pressed={genre && g.code === genre.code} onClick={() => chooseGenre(g.code)}>
                    {g.label} <b>{g.n}</b>
                  </button>
                ))}
              </div>
            </div>
            <div className="story2-modes" role="group" aria-label="Rank by">
              {MODES.map((m) => (
                <button key={m.id} type="button" className="story1-pill" aria-pressed={m.id === mode} onClick={() => chooseMode(m.id)}>{m.label}</button>
              ))}
            </div>
            {genre && (
              <p className="story2-sig-note">
                {genre.label} ({genre.n} songs) · {mode === 'lift' ? 'how many times the catalogue-wide rate (needs 3 or more songs)' : 'share of the genre’s songs'}
              </p>
            )}
            <ul className="story2-sig-list">
              {rows.map((r) => {
                const isSel = chosen && r.code === chosen.code;
                return (
                  <li
                    key={r.code}
                    className={`story2-sig-row${isSel ? ' is-selected' : ''}`}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSel}
                    onClick={() => setPicked(r.code)}
                    onKeyDown={(e) => rowKey(e, r.code)}
                  >
                    <span className="story2-sig-name">
                      <i className={`story2-sig-dot is-${r.kind}`} aria-hidden="true" />
                      {r.label}
                      <small>{r.kind === 'animal' ? 'animal' : 'industry'}</small>
                    </span>
                    <span className="story1-track">
                      <i className={`story1-fill story2-fill is-${r.kind}`} style={{ width: seen ? `${r.widthPct}%` : '0%' }} />
                    </span>
                    <span className="story2-sig-num">
                      {mode === 'lift' ? <b>{r.lift.toFixed(1)}x</b> : <b>{Math.round(r.pct)}%</b>}
                      <span> ({r.count} songs)</span>
                    </span>
                  </li>
                );
              })}
            </ul>
            {rows.length === 0 && <p className="story1-none">Nothing to rank for this genre.</p>}
            {chosen && (
              <div className="story2-spot" aria-live="polite">
                <h3>
                  {genre.label}: {chosen.label}
                  <span className="story2-tag">{chosen.kind === 'animal' ? 'Named animal' : 'Industry'}</span>
                </h3>
                <p>
                  Named in {chosen.count} of {genre.n} {genre.label.toLowerCase()} songs ({Math.round(chosen.pct)}%)
                  {chosen.liftText ? ` — ${chosen.liftText}.` : '.'}
                </p>
                {chosen.examples.length > 0 && (
                  <ul className="story1-songs">
                    {chosen.examples.map((d) => (
                      <li key={d.id}>
                        <Link to={`/song/${d.id}`} state={{ fromLabel: 'Back to story' }}>{d.title}</Link>
                        <span>{[d.artists, d.year, d.genre].filter(Boolean).join(' · ')}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </ChartFrame>
    </section>
  );
}

export default GenreSignaturePanel;
