import { useState } from 'react';
import useWidth from './useWidth';

// The card around every Data chart: title, optional legend, the chart (drawn at the container's real width), a caption
// that states what the chart is based on, and a Table view of the same numbers.
// Optional: minChartWidth (below that measured width the table replaces the chart and the Chart/Table button is hidden;
// an unmeasured frame, width 0, is never narrow) and table.onRow(rowIndex) (the first cell of each row becomes a button).
function ChartFrame({ title, controls, legend, caption, table, empty, minChartWidth, children }) {
  const [ref, width] = useWidth();
  const [showTable, setShowTable] = useState(false);
  const narrow = !empty && Number.isFinite(minChartWidth) && width > 0 && width < minChartWidth;
  const tableShown = !empty && (narrow || showTable);
  const onRow = table && table.onRow;
  return (
    <section className="data-card">
      <header className="data-card-head">
        <h2>{title}</h2>
        {!empty && !narrow && (
          <button type="button" className="data-table-toggle" aria-pressed={showTable} onClick={() => setShowTable(v => !v)}>
            {showTable ? 'Chart' : 'Table'}
          </button>
        )}
      </header>
      {controls}
      {!empty && !tableShown && legend}
      {narrow && <p className="data-narrow-note">Shown as a table on narrow screens.</p>}
      <div ref={ref} className="data-chart">
        {empty && <p className="data-empty">{empty}</p>}
        {tableShown && (
          <div
            className="data-table-wrap"
            role="region"
            aria-label={`${title}, table`}
            // A table wider than the card scrolls sideways, so a keyboard user must be able to focus it (axe: scrollable-region-focusable).
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
            tabIndex={0}
          >
            <table className="data-table">
              <thead><tr>{table.head.map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
              <tbody>
                {table.rows.map((r, i) => (
                  <tr key={i}>
                    {r.map((c, j) => {
                      if (j !== 0) return <td key={j}>{c}</td>;
                      return (
                        <th key={j} scope="row">
                          {onRow ? <button type="button" className="data-table-rowbtn" onClick={() => onRow(i)}>{c}</button> : c}
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!empty && !tableShown && width > 0 && children(width)}
      </div>
      <p className="data-caption">{caption}</p>
    </section>
  );
}

export default ChartFrame;
