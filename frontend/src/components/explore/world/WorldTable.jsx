// The same numbers as the map, as a table: the keyboard and screen-reader path, and the phone-friendly one. Each country
// name is a button that opens the country panel. A labelled, focusable region so a wide table scrolls by keyboard.
function WorldTable({ rows, windowText, onOpen }) {
  return (
    // A table wider than its card scrolls sideways, so a keyboard user must be able to focus it (axe: scrollable-region-focusable).
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <div className="world-table-wrap" role="region" aria-label="World table" tabIndex={0}>
      <table className="world-table">
        <caption>Songs and artists by country, {windowText}</caption>
        <thead>
          <tr><th scope="col">Country</th><th scope="col">Songs</th><th scope="col">Artists</th><th scope="col">Songs per artist</th></tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.id}>
              <th scope="row"><button type="button" className="world-table-btn" onClick={() => onOpen(r.id)}>{r.name}</button></th>
              <td>{r.songs}</td>
              <td>{r.artists}</td>
              <td>{r.ratio.toFixed(1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p className="world-empty-table">No songs in this window.</p>}
    </div>
  );
}

export default WorldTable;
