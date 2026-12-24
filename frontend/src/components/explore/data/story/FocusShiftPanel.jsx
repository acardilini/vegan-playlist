import { useState } from 'react';
import { Link } from 'react-router-dom';
import ChartFrame from '../ChartFrame';
import useSeen from './useSeen';
import { slopeRows, slopeLayout, filterRows, slopeTable, trendWords, gapWords } from './targetChartModels';

const FILTERS = [
  { id: 'all', label: 'All trends' },
  { id: 'care', label: 'Compassion and care' },
  { id: 'outrage', label: 'Outrage and indictment' },
  { id: 'sound', label: 'Vocal sound' },
];
const LINE_COLOURS = new Map([
  ['clean', 'var(--story2-farmed)'],
  ['compassion', 'var(--story2-entertainment)'],
  ['storyteller', 'var(--story2-wild)'],
  ['care_ethics', 'var(--story2-ocean)'],
  ['outrage', 'var(--story2-companions)'],
  ['harsh', 'var(--story2-testing)'],
  ['indictment', 'var(--story2-materials)'],
]);
const colourOf = (key) => LINE_COLOURS.get(key) || 'var(--text-secondary)';
const MIN_WIDTH = 560; // below this the lines become rows of dots
// The three groups in a row of dots: two hues and a neutral for "both", always listed in the same order.
const GROUP_COLOURS = ['var(--story2-farmed)', 'var(--text-secondary)', 'var(--story2-companions)'];
const TOP = 66;
const BOTTOM = 336;
const HEIGHT = 370;

// Three columns (animal-focused, both, industry-focused) and a line per measure. Pick a pattern to highlight a family
// of lines; click or press Enter on a line to read its numbers. On a phone each measure is a row instead: three dots on
// a 0 to 100% line with the three values under it.
function FocusShiftPanel({ chart }) {
  const { ref } = useSeen(0.2);
  const rows = slopeRows(chart);
  const groups = Array.isArray(chart.groups) ? chart.groups : [];
  const [filter, setFilter] = useState('all');
  const [picked, setPicked] = useState('compassion');
  const inFilter = filterRows(rows, filter);
  const selected = rows.find((r) => r.key === picked && inFilter.includes(r)) || inFilter[0] || rows[0] || null;
  const layout = slopeLayout(rows, { top: TOP, bottom: BOTTOM });
  const examples = chart.examples || {};

  function chooseFilter(id) {
    setFilter(id);
    const next = filterRows(rows, id);
    if (!next.some((r) => r.key === picked) && next[0]) setPicked(next[0].key);
  }

  function lineKey(e, key) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPicked(key); }
  }

  const tray = (
    <div className="story1-tray" role="group" aria-label="Highlight a pattern">
      <span className="story1-tray-label">Highlight a pattern</span>
      <div className="story1-tray-buttons">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" className="story1-pill" aria-pressed={f.id === filter} onClick={() => chooseFilter(f.id)}>{f.label}</button>
        ))}
      </div>
    </div>
  );

  const dotRows = (
    <>
      <ul className="story2-dots-key" aria-label="Key">
        {groups.map((g, i) => (
          <li key={g.key}><i style={{ background: GROUP_COLOURS[i] }} /> {g.label} ({g.n} songs)</li>
        ))}
      </ul>
      <ul className="story2-dots">
        {rows.map((r) => {
          const isSel = selected && r.key === selected.key;
          const note = [trendWords(r), gapWords(r, groups)].filter(Boolean).join(', ');
          return (
            <li key={r.key}>
              <button type="button" className={`story2-dots-row${inFilter.includes(r) ? '' : ' is-dim'}`} aria-pressed={!!isSel} onClick={() => setPicked(r.key)}
                aria-label={`${r.label}: ${groups.map((g, i) => `${g.label} ${r.texts[i]}`).join(', ')}`}>
                <span className="story2-dots-name">{r.label}</span>
                <span className="story2-dots-line" aria-hidden="true">
                  {r.values.map((v, i) => (v === null ? null : <i key={i} style={{ left: `${v}%`, background: GROUP_COLOURS[i] }} />))}
                </span>
                <span className="story2-dots-values">
                  {r.texts.map((t, i) => <span key={i}><i style={{ background: GROUP_COLOURS[i] }} aria-hidden="true" />{t}</span>)}
                </span>
              </button>
              {isSel && note && <p className="story2-dots-note" aria-live="polite">{note}</p>}
            </li>
          );
        })}
      </ul>
    </>
  );

  return (
    <section className="story-panel story2-panel" ref={ref}>
      <ChartFrame title="What changes as a song moves from animals to industries" caption={chart.caption} table={slopeTable(chart)}>
        {(width) => {
          const narrow = width < MIN_WIDTH;
          const margin = Math.min(215, Math.max(150, width * 0.3));
          const colX = [margin, width / 2, width - margin];
          return (
            <div className="story2-slope">
              {tray}
              {narrow ? dotRows : (
              <svg className="story2-slope-svg" width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} role="group" aria-label="Lines from animal-focused to industry-focused songs">
                {[0, 25, 50, 75].map((tick) => {
                  const yy = BOTTOM - (tick / 85) * (BOTTOM - TOP);
                  return <line key={tick} className="story2-guide" x1={colX[0]} x2={colX[2]} y1={yy} y2={yy} />;
                })}
                {groups.map((g, i) => (
                  <g key={g.key}>
                    <line className="story2-rail" x1={colX[i]} x2={colX[i]} y1={TOP - 10} y2={BOTTOM + 10} />
                    <text className="story2-col-title" x={colX[i]} y={24} textAnchor="middle">{g.label}</text>
                    <text className="story2-col-n" x={colX[i]} y={41} textAnchor="middle">{g.n} songs</text>
                  </g>
                ))}
                {rows.filter((r) => layout.y[r.key]).map((r) => {
                  const [y0, y1, y2] = layout.y[r.key];
                  const [ly, ry] = layout.labelY[r.key];
                  const isSel = selected && r.key === selected.key;
                  const lit = inFilter.includes(r);
                  const colour = colourOf(r.key);
                  const pts = `${colX[0]},${y0} ${colX[1]},${y1} ${colX[2]},${y2}`;
                  return (
                    <g
                      key={r.key}
                      className={`story2-line${isSel ? ' is-selected' : ''}${lit ? '' : ' is-dim'}`}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isSel}
                      // WCAG 2.5.3: the name is the visible text, in reading order (left label and figure, the middle figure only while it is drawn, right figure and label)
                      aria-label={`${r.label} · ${r.texts[0]}${isSel ? ` ${r.texts[1]}` : ''} ${r.texts[2]} · ${r.label}`}
                      onClick={() => setPicked(r.key)}
                      onKeyDown={(e) => lineKey(e, r.key)}
                    >
                      <polyline className="story2-line-hit" points={pts} />
                      <polyline className="story2-line-path" points={pts} style={{ stroke: colour, strokeWidth: isSel ? 4.2 : 2.4 }} />
                      <line className="story2-elbow" x1={colX[0] - 8} y1={y0} x2={colX[0] - 18} y2={ly} style={{ stroke: colour }} />
                      <line className="story2-elbow" x1={colX[2] + 8} y1={y2} x2={colX[2] + 18} y2={ry} style={{ stroke: colour }} />
                      {[y0, y1, y2].map((yy, i) => <circle key={i} cx={colX[i]} cy={yy} r={isSel ? 6.6 : 4.8} style={{ fill: colour }} className="story2-dot" />)}
                      <text className="story2-end" x={colX[0] - 22} y={ly + 4} textAnchor="end">{r.label} · {r.texts[0]}</text>
                      <text className="story2-mid" x={colX[1]} y={y1 - 9} textAnchor="middle" style={{ opacity: isSel ? 1 : 0 }}>{' '}{r.texts[1]}</text>
                      <text className="story2-end" x={colX[2] + 22} y={ry + 4} textAnchor="start">{' '}{r.texts[2]} · {r.label}</text>
                    </g>
                  );
                })}
              </svg>
              )}
              {selected && !narrow && (
                <div className="story2-spot" aria-live="polite">
                  <h3>
                    {selected.label}
                    {trendWords(selected) && <span className="story2-tag" style={{ borderColor: colourOf(selected.key) }}>{trendWords(selected)}</span>}
                  </h3>
                  <p className="story2-spot-nums">{groups.map((g, i) => `${g.label} ${selected.texts[i]}`).join(' · ')}</p>
                  {gapWords(selected, groups) && <p className="story2-spot-gap">{gapWords(selected, groups)}</p>}
                </div>
              )}
              {(examples.animal_only && examples.animal_only[0]) || (examples.industry_only && examples.industry_only[0]) ? (
                <div className="story2-examples">
                  <p className="story1-tray-label">One song from each end</p>
                  <ul className="story1-songs">
                    {['animal_only', 'industry_only'].map((k) => {
                      const d = examples[k] && examples[k][0];
                      if (!d) return null;
                      return (
                        <li key={k}>
                          <Link to={`/song/${d.id}`} state={{ fromLabel: 'Back to story' }}>{d.title}</Link>
                          <span>{k === 'animal_only' ? 'Names animals only' : 'Names industries only'} · {[d.artists, d.year, d.genre].filter(Boolean).join(' · ')}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}
            </div>
          );
        }}
      </ChartFrame>
    </section>
  );
}

export default FocusShiftPanel;
