import { linkRows, topLinks } from '../../utils/artistLinks';

// The pages about this artist in one line of the pinned bar, so the curator can check something from anywhere on the page:
// the saved page, else the suggested one (marked), else a search (marked and muted).
function TopLinks({ artist, review, skipped }) {
  const links = topLinks(linkRows(artist, review, skipped));
  return (
    <nav aria-label="Pages about this artist" className="aw-links">
      {links.map((l) => (
        <a key={l.key} href={l.url} target="_blank" rel="noopener noreferrer" className={`aw-link${l.kind === 'search' ? ' is-search' : ''}`}>
          {l.label}{l.kind !== 'saved' && <span className="aw-link-kind">{` ${l.kind}`}</span>}
        </a>
      ))}
    </nav>
  );
}

export default TopLinks;
