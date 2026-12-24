import { useState } from 'react';
import { Link } from 'react-router-dom';
import ChartFrame from '../ChartFrame';
import useSeen from './useSeen';
import { flowLayout, flowHeight, isolate, flowTable } from './targetChartModels';

const NOTHING = null;
const NAME_LINE = 12; // line height of a wrapped name on a phone

// Which animals are named alongside which industries. A ribbon joins an animal and an industry named together; pick a
// preset or click a dot to follow one thread. On a phone the side columns are narrow and each name wraps onto two lines.
function BipartiteFlowPanel({ chart }) {
  const { ref } = useSeen(0.2);
  const presets = Array.isArray(chart.presets) ? chart.presets : [];
  const animals = Array.isArray(chart.animals) ? chart.animals : [];
  const industries = Array.isArray(chart.industries) ? chart.industries : [];
  const labelOf = new Map([...animals, ...industries].map((n) => [n.code, n.label]));
  const [focus, setFocus] = useState(presets[0] ? { kind: presets[0].kind, code: presets[0].code } : NOTHING);
  const { activeEdges, activeNodes } = isolate(chart, focus);

  const same = (a, b) => (!a && !b) || (a && b && a.kind === b.kind && a.code === b.code);
  const toggle = (kind, code) => setFocus((f) => (same(f, { kind, code }) ? NOTHING : { kind, code }));
  const strongest = (chart.edges || [])
    .filter((e) => activeEdges.has(`${e.a}|${e.i}`) && labelOf.has(e.a) && labelOf.has(e.i))
    .sort((a, b) => b.count - a.count)[0] || null;
  const status = focus
    ? `Following ${labelOf.get(focus.code) || focus.code}: ${activeEdges.size} ${activeEdges.size === 1 ? 'link' : 'links'} to ${focus.kind === 'animal' ? 'industries' : 'animals'}.`
    : `Showing all ${activeEdges.size} links.`;

  return (
    <section className="story-panel story2-panel" ref={ref}>
      <ChartFrame title="Which animals go with which industries" caption={chart.caption} table={flowTable(chart)}>
        {(width) => {
          const height = flowHeight(chart, width);
          const L = flowLayout(chart, { width, height });
          const dim = (code) => !activeNodes.has(code);
          const node = (n, kind, x, anchor) => {
            const isFocus = focus && focus.kind === kind && focus.code === n.code;
            return (
              <g
                key={n.code}
                className={`story2-node is-${kind}${isFocus ? ' is-selected' : ''}${dim(n.code) ? ' is-dim' : ''}`}
                role="button"
                tabIndex={0}
                aria-pressed={!!isFocus}
                aria-label={`${n.label} ${n.count}. Named in ${n.count} songs. Select to follow its links.`}
                onClick={() => toggle(kind, n.code)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(kind, n.code); } }}
              >
                <rect className="story2-node-hit" x={anchor === 'end' ? 0 : x - 6} y={n.y - (L.narrow ? 20 : 16)} width={anchor === 'end' ? x + 6 : width - x + 6} height={L.narrow ? 40 : 32} />
                <circle className="story2-node-dot" cx={x} cy={n.y} r={isFocus ? 7 : 5.5} />
                {n.lines ? (
                  // Name lines then the count, centred on the dot.
                  <text className="story2-node-label is-wrapped" x={anchor === 'end' ? x - 11 : x + 11} y={n.y + 4 - (n.lines.length * NAME_LINE) / 2} textAnchor={anchor === 'end' ? 'end' : 'start'}>
                    {n.lines.map((line, i) => <tspan key={i} x={anchor === 'end' ? x - 11 : x + 11} dy={i ? NAME_LINE : 0}>{line}</tspan>)}
                    <tspan className="story2-node-n" x={anchor === 'end' ? x - 11 : x + 11} dy={NAME_LINE}>{n.count}</tspan>
                  </text>
                ) : (
                  <text className="story2-node-label" x={anchor === 'end' ? x - 12 : x + 12} y={n.y + 4} textAnchor={anchor === 'end' ? 'end' : 'start'}>
                    {n.label} <tspan className="story2-node-n">{n.count}</tspan>
                  </text>
                )}
              </g>
            );
          };
          return (
            <div className="story2-flow">
              <div className="story1-tray" role="group" aria-label="Trace a connection">
                <span className="story1-tray-label">Trace a connection</span>
                <div className="story1-tray-buttons">
                  <button type="button" className="story1-pill" aria-pressed={!focus} onClick={() => setFocus(NOTHING)}>All links</button>
                  {presets.map((p) => (
                    <button key={p.code} type="button" className="story1-pill" aria-pressed={same(focus, p)} onClick={() => setFocus({ kind: p.kind, code: p.code })}>
                      {labelOf.get(p.code) || p.code}
                    </button>
                  ))}
                </div>
              </div>
              <p className="story2-flow-status" aria-live="polite">{status}</p>
              <svg className="story2-flow-svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="group" aria-label="Animals on the left, industries on the right">
                <g>
                  {L.ribbons.map((r) => (
                    <path
                      key={`${r.a}|${r.i}`}
                      className={`story2-ribbon${activeEdges.has(`${r.a}|${r.i}`) ? ' is-active' : ''}`}
                      d={r.d}
                      style={{ strokeWidth: r.w }}
                    >
                      <title>{`${labelOf.get(r.a)} and ${labelOf.get(r.i)}: ${r.count} songs`}</title>
                    </path>
                  ))}
                </g>
                {L.animals.map((n) => node(n, 'animal', L.x1, 'end'))}
                {L.industries.map((n) => node(n, 'industry', L.x2, 'start'))}
              </svg>
              {strongest && (
                <div className="story2-spot" aria-live="polite">
                  <h3>
                    {labelOf.get(strongest.a)} and {labelOf.get(strongest.i)}
                    <span className="story2-tag">{strongest.count} songs{focus ? ' · strongest link shown' : ' · strongest link overall'}</span>
                  </h3>
                  {Array.isArray(strongest.examples) && strongest.examples.length > 0 && (
                    <ul className="story1-songs">
                      {strongest.examples.map((d) => (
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
          );
        }}
      </ChartFrame>
    </section>
  );
}

export default BipartiteFlowPanel;
