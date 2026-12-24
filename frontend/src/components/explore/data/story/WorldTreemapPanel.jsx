import { useState } from 'react';
import { Link } from 'react-router-dom';
import ChartFrame from '../ChartFrame';
import { treemapLayout, treemapTable, worldBars, TREEMAP_MIN_WIDTH } from './targetChartModels';

const WORLD_COLOURS = new Map([
  ['farmed', 'var(--story2-farmed)'],
  ['companions', 'var(--story2-companions)'],
  ['wild_land', 'var(--story2-wild)'],
  ['ocean', 'var(--story2-ocean)'],
  ['agriculture', 'var(--story2-farmed)'],
  ['entertainment', 'var(--story2-entertainment)'],
  ['testing', 'var(--story2-testing)'],
  ['materials', 'var(--story2-materials)'],
]);
const colourOf = (key) => WORLD_COLOURS.get(key) || 'var(--text-secondary)';
const KINDS = [
  { id: 'animal', label: 'Animals' },
  { id: 'industry', label: 'Industries' },
];

// The whole map of who and what gets named: four worlds of animals and four of industries, drawn as nested blocks.
// Area is how many songs name the group (a song naming two groups counts in both). Select a block for its numbers,
// the scenes it lives in and example songs. On a phone the blocks become bars under each world (every group named),
// and the numbers and songs open under the bar that was tapped.
function WorldTreemapPanel({ chart }) {
  const [kind, setKind] = useState('animal');
  const [picked, setPicked] = useState(null);
  const data = chart.kinds ? chart.kinds[kind] : null;
  const worlds = Array.isArray(data && data.worlds) ? data.worlds : [];
  const all = worlds.flatMap((w) => (w.children || []).map((c) => ({ ...c, world: w })));
  const chosen = all.find((c) => c.code === picked) || all.slice().sort((a, b) => b.count - a.count)[0] || null;
  const total = chart.total;

  function chooseKind(id) {
    setKind(id);
    setPicked(null);
  }

  const spot = chosen && (
    <div className="story2-spot" aria-live="polite">
      <h3>
        {chosen.label}
        <span className="story2-tag" style={{ borderColor: colourOf(chosen.world.key) }}>{chosen.world.title}</span>
      </h3>
      <p>
        Named in {chosen.count} of {total} songs{total >= 10 ? ` (${Math.round((chosen.count / total) * 100)}%)` : ''}.
        {chosen.world.pct != null ? ` ${chosen.world.title}: ${Math.round(chosen.world.pct)}% of songs (${chosen.world.songs}).` : ''}
        {chosen.topGenres && chosen.topGenres.length > 0 ? ` Most often in ${chosen.topGenres.join(' and ')}.` : ''}
      </p>
      {chosen.examples && chosen.examples.length > 0 && (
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
  );

  return (
    <section className="story-panel story2-panel">
      <ChartFrame title="Who and what gets named" caption={chart.caption} table={treemapTable(chart, kind)}>
        {(width) => {
          const narrow = width < TREEMAP_MIN_WIDTH;
          const height = Math.round(Math.min(460, Math.max(320, width * 0.55)));
          const L = narrow ? null : treemapLayout(data, { width, height });
          return (
            <div className="story2-tree">
              <div className="story2-modes" role="group" aria-label="Show">
                {KINDS.map((k) => (
                  <button key={k.id} type="button" className="story1-pill" aria-pressed={k.id === kind} onClick={() => chooseKind(k.id)}>
                    {k.label} <b>{chart.kinds && chart.kinds[k.id] ? chart.kinds[k.id].songs : 0}</b>
                  </button>
                ))}
              </div>
              {!narrow && (
                <ul className="story2-tree-key" aria-label="Key">
                  {worlds.map((w) => (
                    <li key={w.key}><i style={{ background: colourOf(w.key) }} /> {w.title}</li>
                  ))}
                </ul>
              )}
              <p className="story2-sig-note">{narrow ? 'Bar length shows how many songs name each group. Tap one for its songs.' : 'Block size shows how many songs name each group.'}</p>
              {narrow ? worldBars(data).map((w) => (
                <div key={w.key} className="story2-bars">
                  <h3 style={{ color: colourOf(w.key) }}>{w.title} <span>{w.songs} songs</span></h3>
                  <ul>
                    {w.rows.map((r) => {
                      const isSel = chosen && r.code === chosen.code;
                      return (
                        <li key={r.code}>
                          <button type="button" className="story2-bar" aria-pressed={!!isSel} onClick={() => setPicked(r.code)}>
                            <span className="story2-bar-name">{r.label}</span>
                            <span className="story2-bar-track"><i style={{ width: `${r.widthPct}%`, background: colourOf(w.key) }} /></span>
                            <span className="story2-bar-n">{r.count}</span>
                          </button>
                          {isSel && spot}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )) : (
              <svg className="story2-tree-svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="group" aria-label="Blocks sized by how many songs name each group">
                {L.worlds.map((w) => (
                  <g key={w.key}>
                    <rect className="story2-world" x={w.x + 1} y={w.y + 1} width={Math.max(0, w.w - 2)} height={Math.max(0, w.h - 2)} style={{ stroke: colourOf(w.key) }} />
                    {w.headerH > 0 && <text className="story2-world-title" x={w.x + 8} y={w.y + 15} style={{ fill: colourOf(w.key) }}>{w.title}</text>}
                    {w.cells.map((c, i) => {
                      const isSel = chosen && c.code === chosen.code;
                      // WCAG 2.5.3: the accessible name starts with the words and number the cell shows
                      const shown = c.showLabel ? `${c.text}${c.h >= 40 ? ` ${c.count}` : ''}. ` : '';
                      return (
                        <g
                          key={c.code}
                          className={`story2-cell${isSel ? ' is-selected' : ''}`}
                          role="button"
                          tabIndex={0}
                          aria-pressed={!!isSel}
                          aria-label={`${shown}${c.label}, named in ${c.count} songs. Select to read more.`}
                          onClick={() => setPicked(c.code)}
                          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPicked(c.code); } }}
                        >
                          <title>{`${c.label}: ${c.count} songs`}</title>
                          <rect x={c.x + 0.75} y={c.y + 0.75} width={Math.max(0, c.w - 1.5)} height={Math.max(0, c.h - 1.5)} rx={3} style={{ fill: colourOf(w.key), fillOpacity: Math.max(0.5, 1 - i * 0.1) }} />
                          {c.showLabel && (
                            <>
                              <text className="story2-cell-label" x={c.x + 6} y={c.y + 15}>{c.text}</text>
                              {c.h >= 40 && <text className="story2-cell-n" x={c.x + 6} y={c.y + 30}>{' '}{c.count}</text>}
                            </>
                          )}
                        </g>
                      );
                    })}
                  </g>
                ))}
              </svg>
              )}
              {!narrow && spot}
            </div>
          );
        }}
      </ChartFrame>
    </section>
  );
}

export default WorldTreemapPanel;
