import { youtubeParts } from '../utils/playlistExport';

// Links that open a list of songs as a YouTube playlist. One link when the list fits, "Part 1, Part 2 ..." when it
// does not (YouTube keeps 50 per list). Songs with no video are left out and the line says how many.
// `compact` (drawers): a short label and a row of small "1-50" buttons instead of a note and long labels.
function YouTubeParts({ songs, compact = false }) {
  const { parts, skipped } = youtubeParts(songs);
  if (parts.length === 0 && skipped === 0) return null;
  const opens = <span className="visually-hidden"> (opens YouTube in a new tab)</span>;
  return (
    <div className="youtube-parts">
      {parts.length === 1 && (
        <a className="btn btn-primary" href={parts[0].url} target="_blank" rel="noopener noreferrer">
          Open in YouTube{opens}
        </a>
      )}
      {parts.length > 1 && compact && (
        <div className="youtube-parts-compact">
          <span className="youtube-parts-note">Open in YouTube, 50 at a time:</span>
          <ul className="youtube-parts-list">
            {parts.map(p => (
              <li key={p.url}>
                <a className="btn btn-secondary btn-sm" href={p.url} target="_blank" rel="noopener noreferrer">
                  {p.from}–{p.to}{opens}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      {parts.length > 1 && !compact && (
        <>
          <p className="youtube-parts-note">This list is too long for one YouTube list, so it opens in parts:</p>
          <ul className="youtube-parts-list">
            {parts.map((p, i) => (
              <li key={p.url}>
                <a className="btn btn-secondary btn-sm" href={p.url} target="_blank" rel="noopener noreferrer">
                  Part {i + 1} (songs {p.from} to {p.to}){opens}
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
      {skipped > 0 && (
        <p className="youtube-parts-note">
          {skipped} song{skipped === 1 ? ' has' : 's have'} no video, so YouTube leaves {skipped === 1 ? 'it' : 'them'} out.
        </p>
      )}
    </div>
  );
}

export default YouTubeParts;
