import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ChartFrame from '../ChartFrame';
import useSeen from './useSeen';
import { dotLayout, unitFieldRows, unitFieldTable } from './storyChartModels';

const NARROW = 560;   // below this the picture gives way to a grouped list
const PITCH = 8;      // distance between dot centres
const RADIUS = 3;
const PAD = 8;
const LABEL_H = 22;
const BAND_GAP = 14;
const SHOWN = 5;      // example songs listed for a chosen group

const songLine = (d) => [d.artists, d.year, d.genre].filter(Boolean).join(' · ');

// Which colour a group's dots wear: highlighted groups are warm, the rest stone. Highlight order picks ember then amber.
function colourOf(row, highlightIndex) {
  if (!row.isHighlight) return 'var(--story1-stone)';
  return highlightIndex === 0 ? 'var(--story1-ember)' : 'var(--story1-amber)';
}

function SongList({ songs, total }) {
  if (!songs.length) return <p className="story1-none">no songs</p>;
  return (
    <ul className="story1-songs">
      {songs.slice(0, SHOWN).map((d) => (
        <li key={d.id}>
          <Link to={`/song/${d.id}`} state={{ fromLabel: 'Back to story' }}>{d.title}</Link>
          <span>{songLine(d)}</span>
        </li>
      ))}
      {total > SHOWN && <li className="story1-more">and {total - SHOWN} more</li>}
    </ul>
  );
}

// One dot per song, grouped by the point of view each song speaks from. Choosing a group in the tray spotlights it and
// lists a few of its songs. Dots are for mouse and touch; the tray, the lists and the Table view are the keyboard path.
function UnitFieldPanel({ chart }) {
  const { ref, seen } = useSeen(0.2);
  const rows = useMemo(() => unitFieldRows(chart), [chart]);
  const [sel, setSel] = useState(null);
  const [pinned, setPinned] = useState(null);
  const selected = rows.find((r) => r.code === sel) || null;
  const highlightIndex = (row) => rows.filter((r) => r.isHighlight).findIndex((r) => r.code === row.code);

  return (
    <section className="story-panel story1-panel" ref={ref}>
      <ChartFrame title="Who is speaking?" caption={chart.caption} table={unitFieldTable(chart)}>
        {(width) => {
          const narrow = width < NARROW;
          const cols = Math.max(1, Math.floor((width - 2 * PAD) / PITCH));
          let y = PAD;
          const bands = rows.map((r) => {
            const grid = dotLayout(r.count, cols);
            const dotRows = grid.length ? grid[grid.length - 1].y + 1 : 0;
            const band = { row: r, grid, top: y, height: LABEL_H + Math.max(dotRows, 1) * PITCH };
            y += band.height + BAND_GAP;
            return band;
          });
          return (
            <div className="story1-field">
              <ul className="story1-key" aria-label="Key">
                <li><i style={{ background: 'var(--story1-stone)' }} /> One song</li>
                {rows.some((r) => r.isHighlight) && <li><i style={{ background: 'var(--story1-ember)' }} /> The animal's own voice</li>}
              </ul>
              {narrow ? (
                <ul className="story1-list">
                  {rows.map((r) => (
                    <li key={r.code}>
                      <span className="story1-list-name">{r.label}</span>
                      <span className="story1-list-count">{r.count === 0 ? 'no songs' : `${r.count} songs${r.sharePct === null ? '' : ` · ${r.sharePct}%`}`}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <svg className="story1-svg" width={width} height={Math.max(y, 1)} viewBox={`0 0 ${width} ${Math.max(y, 1)}`} role="img"
                  aria-label={`One dot for each of ${chart.total} songs, grouped by point of view. The table view lists the same counts.`}>
                  {bands.map(({ row, grid, top }) => {
                    const hi = highlightIndex(row);
                    const dim = selected && selected.code !== row.code;
                    return (
                      <g key={row.code}>
                        <text x={PAD} y={top + 14} className="story1-band-label">{row.label} · {row.count === 0 ? 'no songs' : row.count}</text>
                        {grid.map((p, i) => {
                          const d = row.songs[i];
                          return (
                            <circle
                              key={d ? d.id : i}
                              className="story1-dot"
                              cx={PAD + RADIUS + p.x * PITCH}
                              cy={top + LABEL_H + RADIUS + p.y * PITCH}
                              r={RADIUS}
                              fill={colourOf(row, hi)}
                              opacity={seen ? (dim ? 0.15 : 1) : 0}
                              onMouseEnter={() => d && setPinned(d)}
                              onClick={() => d && setPinned(d)}
                            />
                          );
                        })}
                      </g>
                    );
                  })}
                </svg>
              )}
              <p className="story1-readout" aria-live="polite">
                {pinned ? (
                  <>
                    <Link to={`/song/${pinned.id}`} state={{ fromLabel: 'Back to story' }}>{pinned.title}</Link>
                    <span> — {songLine(pinned)}</span>
                  </>
                ) : (narrow ? '' : 'Point at or tap a dot to see the song.')}
              </p>
              <div className="story1-tray" role="group" aria-label="Choose a perspective to inspect">
                <span className="story1-tray-label">Choose a perspective to inspect</span>
                <div className="story1-tray-buttons">
                  {rows.map((r) => (
                    <button key={r.code} type="button" className="story1-pill" aria-pressed={sel === r.code}
                      onClick={() => setSel(sel === r.code ? null : r.code)}>
                      {r.label} <b>{r.count}</b>
                    </button>
                  ))}
                </div>
                {selected && (
                  <div className="story1-chosen">
                    <h3>{selected.label}</h3>
                    <SongList songs={selected.songs} total={selected.count} />
                  </div>
                )}
              </div>
            </div>
          );
        }}
      </ChartFrame>
    </section>
  );
}

export default UnitFieldPanel;
